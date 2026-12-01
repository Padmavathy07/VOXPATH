from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass
class RawRouteOption:
    summary: str
    distance_m: float
    duration_s: float
    geometry_geojson: dict[str, Any]
    steps: list[dict[str, Any]] = field(default_factory=list)


class RoutingProviderError(Exception):
    pass


class BaseRoutingProvider(ABC):
    provider_name: str = "base"

    @abstractmethod
    async def get_pedestrian_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        dest_lat: float,
        dest_lng: float,
    ) -> list[RawRouteOption]:
        raise NotImplementedError
