from typing import TypedDict


class ObstacleMapping(TypedDict):
    category: str
    severity: str
    warning_title: str
    warning_message: str


# Accurate COCO-80 object mappings for YOLOv8n.
# NOTE: Pretrained COCO does NOT detect potholes, road cracks, stairs, ramps, or tactile paving.
CLASS_TO_OBSTACLE: dict[str, ObstacleMapping] = {
    "person": {
        "category": "pedestrian",
        "severity": "low",
        "warning_title": "PERSON IN CAMERA VIEW",
        "warning_message": "Person detected in camera view. Detection does not confirm exact distance or path obstruction.",
    },
    "bicycle": {
        "category": "bicycle",
        "severity": "medium",
        "warning_title": "BICYCLE IN CAMERA VIEW",
        "warning_message": "Bicycle detected in camera view. Please check surrounding space carefully.",
    },
    "motorcycle": {
        "category": "vehicle",
        "severity": "high",
        "warning_title": "MOTORCYCLE IN CAMERA VIEW",
        "warning_message": "Two-wheeler detected in camera view. Stay alert near driveways or walkways.",
    },
    "car": {
        "category": "vehicle",
        "severity": "high",
        "warning_title": "VEHICLE IN CAMERA VIEW",
        "warning_message": "Car detected in camera view. Detection is supplementary only — verify before stepping.",
    },
    "bus": {
        "category": "vehicle",
        "severity": "high",
        "warning_title": "BUS IN CAMERA VIEW",
        "warning_message": "Large vehicle (bus) detected in camera view. Remain on safe sidewalk space.",
    },
    "truck": {
        "category": "vehicle",
        "severity": "high",
        "warning_title": "TRUCK IN CAMERA VIEW",
        "warning_message": "Heavy vehicle (truck) detected in camera view. Exercise extra caution.",
    },
    "traffic light": {
        "category": "road_barrier",
        "severity": "low",
        "warning_title": "TRAFFIC SIGNAL IN CAMERA VIEW",
        "warning_message": "Traffic signal detected in view. Confirm signal state safely before crossing.",
    },
    "stop sign": {
        "category": "road_barrier",
        "severity": "medium",
        "warning_title": "STREET SIGN IN CAMERA VIEW",
        "warning_message": "Street sign or post detected in camera view.",
    },
    "fire hydrant": {
        "category": "footpath_obstruction",
        "severity": "medium",
        "warning_title": "LOW FIXTURE IN CAMERA VIEW",
        "warning_message": "Fire hydrant or low fixture detected in camera view.",
    },
    "bench": {
        "category": "footpath_obstruction",
        "severity": "medium",
        "warning_title": "BENCH IN CAMERA VIEW",
        "warning_message": "Bench detected in camera view; check whether it borders your walking lane.",
    },
    "chair": {
        "category": "footpath_obstruction",
        "severity": "medium",
        "warning_title": "CHAIR / OBJECT IN CAMERA VIEW",
        "warning_message": "Chair or movable furniture detected in camera view.",
    },
    "potted plant": {
        "category": "footpath_obstruction",
        "severity": "medium",
        "warning_title": "PLANTER IN CAMERA VIEW",
        "warning_message": "Potted plant detected in camera view.",
    },
    "suitcase": {
        "category": "footpath_obstruction",
        "severity": "medium",
        "warning_title": "LUGGAGE / OBJECT IN CAMERA VIEW",
        "warning_message": "Suitcase or bag detected in camera view.",
    },
    "backpack": {
        "category": "footpath_obstruction",
        "severity": "low",
        "warning_title": "BAG / OBJECT IN CAMERA VIEW",
        "warning_message": "Backpack detected in camera view.",
    },
    "dog": {
        "category": "pedestrian",
        "severity": "medium",
        "warning_title": "DOG IN CAMERA VIEW",
        "warning_message": "Animal (dog) detected in camera view. Proceed cautiously.",
    },
    "cat": {
        "category": "pedestrian",
        "severity": "low",
        "warning_title": "ANIMAL IN CAMERA VIEW",
        "warning_message": "Animal (cat) detected in camera view.",
    },
}


def map_class_to_obstacle(class_name: str) -> ObstacleMapping:
    key = class_name.strip().lower()
    if key in CLASS_TO_OBSTACLE:
        return CLASS_TO_OBSTACLE[key]
    return {
        "category": "other",
        "severity": "low",
        "warning_title": f"{class_name.upper()} IN CAMERA VIEW",
        "warning_message": f"{class_name} detected in camera view. Detection does not confirm path obstruction.",
    }
