import asyncio
import httpx

from app.core.config import get_settings
from app.services.routing.base import (
    BaseRoutingProvider,
    RawRouteOption,
    RoutingProviderError,
)


def _format_maneuver_instruction(
    m_type: str,
    modifier: str | None,
    street_name: str,
) -> str:
    street = street_name.strip()
    mod_clean = (modifier or "").replace("_", " ").strip()

    if m_type == "depart":
        base = f"Start walking {mod_clean}".strip() if mod_clean else "Start walking"
    elif m_type == "arrive":
        return f"Arrive at your destination{f' on {street}' if street else ''}"
    elif m_type == "turn":
        base = f"Turn {mod_clean}".strip() if mod_clean else "Turn"
    elif m_type == "new name":
        base = f"Continue {mod_clean}".strip() if mod_clean else "Continue"
    elif m_type == "continue":
        base = f"Continue {mod_clean}".strip() if mod_clean else "Continue straight"
    elif m_type == "fork":
        base = f"Keep {mod_clean} at fork".strip() if mod_clean else "Continue at fork"
    elif m_type == "end of road":
        base = f"Turn {mod_clean} at end of road".strip() if mod_clean else "Turn at end of road"
    elif m_type == "roundabout" or m_type == "rotary":
        base = "Take the crossing roundabout"
    else:
        base = f"{m_type.replace('_', ' ').title()} {mod_clean}".strip()

    if street:
        return f"{base} onto {street}"
    return base


class OSRMRoutingProvider(BaseRoutingProvider):
    provider_name = "osrm"

    def __init__(self) -> None:
        self.settings = get_settings()

    async def get_pedestrian_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
        max_retries: int = 2,
    ) -> list[RawRouteOption]:
        base = self.settings.ROUTING_API_URL.rstrip("/")
        url = (
            f"{base}/route/v1/foot/"
            f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
            "?alternatives=true&overview=full&geometries=geojson&steps=true"
        )
        headers = {}
        if self.settings.ROUTING_API_KEY:
            headers["Authorization"] = f"Bearer {self.settings.ROUTING_API_KEY}"

        payload = None
        last_exc: Exception | None = None

        async with httpx.AsyncClient(timeout=12.0) as client:
            for attempt in range(max_retries + 1):
                try:
                    resp = await client.get(url, headers=headers)
                    if resp.status_code in (429, 500, 502, 503, 504) and attempt < max_retries:
                        await asyncio.sleep(0.6 * (2 ** attempt))
                        continue
                    if resp.status_code >= 400:
                        raise RoutingProviderError(
                            f"Routing provider returned HTTP {resp.status_code}."
                        )
                    payload = resp.json()
                    break
                except RoutingProviderError:
                    raise
                except (httpx.TimeoutException, httpx.RequestError) as exc:
                    last_exc = exc
                    if attempt < max_retries:
                        await asyncio.sleep(0.6 * (2 ** attempt))
                        continue
                    raise RoutingProviderError(f"Routing service unreachable: {exc}") from exc
                except Exception as exc:
                    raise RoutingProviderError(f"Routing service error: {exc}") from exc

        if not payload:
            raise RoutingProviderError(f"Routing service failed: {last_exc}")

        if payload.get("code") != "Ok" or not payload.get("routes"):
            raise RoutingProviderError(
                payload.get("message") or "No pedestrian routes returned by routing provider."
            )

        options: list[RawRouteOption] = []
        for idx, route in enumerate(payload["routes"]):
            steps_out = []
            legs = route.get("legs") or []
            leg_summary = ""
            if legs:
                leg_summary = legs[0].get("summary") or ""
                for step in legs[0].get("steps", []):
                    maneuver = step.get("maneuver", {})
                    m_type = str(maneuver.get("type", "continue"))
                    modifier = maneuver.get("modifier")
                    name = str(step.get("name") or "")
                    steps_out.append(
                        {
                            "instruction": _format_maneuver_instruction(m_type, modifier, name),
                            "maneuver_type": m_type,
                            "modifier": modifier,
                            "name": name,
                            "distance_m": round(float(step.get("distance", 0.0)), 1),
                            "duration_s": round(float(step.get("duration", 0.0)), 1),
                            "location": maneuver.get("location"),
                        }
                    )
            options.append(
                RawRouteOption(
                    summary=leg_summary or f"Pedestrian Route {idx + 1}",
                    distance_m=round(float(route.get("distance", 0.0)), 1),
                    duration_s=round(float(route.get("duration", 0.0)), 1),
                    geometry_geojson=route.get("geometry") or {"type": "LineString", "coordinates": []},
                    steps=steps_out,
                )
            )
        return options
