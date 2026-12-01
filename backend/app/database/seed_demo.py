from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User, UserPreference, SavedLocation
from app.models.report import AccessibilityReport
from app.models.system import AppMeta, Notification


SEED_MARKER_KEY = "initial_seed_completed"

DEMO_REPORTS = [
    {
        "category": "construction_materials",
        "title": "[Sample] Construction debris blocking T. Nagar footpath",
        "description": "Sample demonstration data: Cement bags and steel rods occupying the pedestrian walkway near Pondy Bazaar junction.",
        "severity": "high",
        "latitude": 13.0418,
        "longitude": 80.2341,
        "address_hint": "Pondy Bazaar, T. Nagar, Chennai",
        "status": "pending_verification",
    },
    {
        "category": "pothole",
        "title": "[Sample] Deep waterlogged pothole near Anna Salai crossing",
        "description": "Sample demonstration data: Uneven sunken curb and deep pothole right next to the tactile paving edge.",
        "severity": "high",
        "latitude": 13.0604,
        "longitude": 80.2518,
        "address_hint": "Anna Salai, Thousand Lights, Chennai",
        "status": "pending_verification",
    },
    {
        "category": "blocked_footpath",
        "title": "[Sample] Parked vehicles obstructing Guindy pedestrian path",
        "description": "Sample demonstration data: Two-wheelers parked across the entire sidewalk forcing pedestrians onto the carriageway.",
        "severity": "medium",
        "latitude": 13.0102,
        "longitude": 80.2155,
        "address_hint": "GST Road, Guindy, Chennai",
        "status": "pending_verification",
    },
    {
        "category": "ramp",
        "title": "[Sample] Accessible kerb ramp with tactile tiles",
        "description": "Sample demonstration data: Low-slope wheelchair ramp and tactile warning strip at bus stop.",
        "severity": "low",
        "latitude": 13.0524,
        "longitude": 80.2812,
        "address_hint": "Marina Beach Promenade, Chennai",
        "status": "submitted",
    },
    {
        "category": "road_barrier",
        "title": "[Sample] Temporary metro barricade on footpath",
        "description": "Sample demonstration data: Metal barriers narrowing pedestrian passage to less than 60cm.",
        "severity": "high",
        "latitude": 13.0358,
        "longitude": 80.2449,
        "address_hint": "Nandanam Signal, Chennai",
        "status": "submitted",
    },
    {
        "category": "stairs",
        "title": "[Sample] Unmarked stepped subway entrance without handrail",
        "description": "Sample demonstration data: Steep steps lacking high-contrast nosing and continuous handrail on west side.",
        "severity": "medium",
        "latitude": 13.0067,
        "longitude": 80.2571,
        "address_hint": "Adyar Sardar Patel Road, Chennai",
        "status": "pending_verification",
    },
    {
        "category": "footpath_obstruction",
        "title": "[Sample] Fallen tree branch cleared by corporation crew",
        "description": "Sample demonstration data: Previously blocked pedestrian sidewalk near Mylapore tank has been cleared.",
        "severity": "low",
        "latitude": 13.0339,
        "longitude": 80.2699,
        "address_hint": "Mylapore Tank Road, Chennai",
        "status": "resolved",
    },
    {
        "category": "pothole",
        "title": "[Sample] Broken drainage slab on pedestrian walkway",
        "description": "Sample demonstration data: Cracked concrete slab exposing open storm drain edge along corner.",
        "severity": "high",
        "latitude": 13.0475,
        "longitude": 80.2405,
        "address_hint": "Kodambakkam High Road, Chennai",
        "status": "pending_verification",
    },
]


def seed_demo_data(db: Session, force: bool = False) -> bool:
    """Seed demo accounts & clearly labelled sample reports ONCE on initial DB setup.

    Returns True if seeding ran, False if already seeded earlier.
    """
    marker = db.query(AppMeta).filter(AppMeta.key == SEED_MARKER_KEY).first()
    if marker and marker.value == "true" and not force:
        return False

    admin = db.query(User).filter(User.email == "admin@voxpath.demo").first()
    if not admin:
        admin = User(
            email="admin@voxpath.demo",
            full_name="VOXPATH Demo Admin",
            password_hash=hash_password("VoxAdmin123!"),
            role="admin",
        )
        db.add(admin)
        db.flush()
        db.add(
            UserPreference(
                user_id=admin.id,
                visual_assist=True,
                hearing_assist=True,
                language="en",
            )
        )

    demo_user = db.query(User).filter(User.email == "user@voxpath.demo").first()
    if not demo_user:
        demo_user = User(
            email="user@voxpath.demo",
            full_name="Ananya (Demo Traveller)",
            password_hash=hash_password("VoxUser123!"),
            role="user",
        )
        db.add(demo_user)
        db.flush()
        db.add(
            UserPreference(
                user_id=demo_user.id,
                visual_assist=True,
                hearing_assist=False,
                language="tanglish",
                speech_rate=1.0,
            )
        )
        db.add(
            SavedLocation(
                user_id=demo_user.id,
                label="T. Nagar Bus Terminus",
                address="Usman Road, T. Nagar, Chennai",
                latitude=13.0418,
                longitude=80.2341,
            )
        )

    existing_any_reports = db.query(AccessibilityReport).count()
    existing_samples = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.is_sample.is_(True))
        .count()
    )
    # Only insert demo sample records when database has no sample data and has not been seeded before
    if existing_samples == 0 and (existing_any_reports == 0 or force):
        now = datetime.now(timezone.utc)
        for idx, item in enumerate(DEMO_REPORTS):
            created = now - timedelta(hours=idx * 6 + 2)
            report = AccessibilityReport(
                category=item["category"],
                title=item["title"],
                description=item["description"],
                severity=item["severity"],
                latitude=item["latitude"],
                longitude=item["longitude"],
                address_hint=item["address_hint"],
                status=item["status"],
                source="sample_demo",
                is_sample=True,
                reporter_id=demo_user.id,
                created_at=created,
                updated_at=created,
            )
            db.add(report)

        db.add(
            Notification(
                user_id=demo_user.id,
                title="Welcome to VOXPATH Demo",
                message="Sample accessibility reports are labelled with a SAMPLE DATA badge. Live user reports are tracked separately.",
                spoken_message="Welcome to VOXPATH. Sample demonstration reports are marked clearly on the map.",
                severity="info",
                category="system",
            )
        )

    if marker:
        marker.value = "true"
    else:
        db.add(AppMeta(key=SEED_MARKER_KEY, value="true"))
    db.commit()
    return True


if __name__ == "__main__":
    from app.database.session import SessionLocal

    session = SessionLocal()
    try:
        ran = seed_demo_data(session, force=False)
        print("Demo seed executed." if ran else "Database already initialized; skipped re-seeding.")
    finally:
        session.close()
