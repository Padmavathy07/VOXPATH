"""Download YOLOv8n weights into models/yolov8n.pt for local VOX Vision detection."""
from pathlib import Path
from ultralytics import YOLO

MODELS_DIR = Path(__file__).resolve().parent
TARGET = MODELS_DIR / "yolov8n.pt"


def main() -> None:
    if TARGET.exists():
        print(f"YOLO weights already present at {TARGET}")
        return
    print(f"Downloading yolov8n.pt to {TARGET}...")
    model = YOLO("yolov8n.pt")
    downloaded = Path("yolov8n.pt")
    if downloaded.exists() and not TARGET.exists():
        downloaded.replace(TARGET)
    print(f"Ready: {TARGET} (classes={len(model.names)})")


if __name__ == "__main__":
    main()
