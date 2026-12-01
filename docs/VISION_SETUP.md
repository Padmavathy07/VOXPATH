# VOX Vision – Computer Vision Setup

VOX Vision (`backend/app/services/vision/`) runs real object detection via **Ultralytics YOLOv8** (with an **ONNX Runtime** fallback adapter) and maps detected objects to VOXPATH pedestrian obstacle categories.

## Installing & Downloading Weights

CPU PyTorch and Ultralytics are installed in `backend/.venv`. To download `yolov8n.pt` into `models/yolov8n.pt`:

```powershell
cd models
..\backend\.venv\Scripts\python.exe download_yolo.py
```

Configure thresholds in `backend/.env`:

```env
VISION_MODEL_PATH=../models/yolov8n.pt
VISION_CONFIDENCE_THRESHOLD=0.35
VISION_IOU_THRESHOLD=0.45
```

## Using a Custom Fine-Tuned Accessibility Model (`.pt` or `.onnx`)

To detect domain-specific hazards such as potholes, open drains, tactile paving, or curb ramps with higher accuracy, train or export a YOLOv8 model with matching class labels (`pothole`, `construction_materials`, `road_barrier`, `stairs`, `ramp`) and point `VISION_MODEL_PATH` to your `.pt` or `.onnx` file.

## Safety & Privacy Guarantees

- **Zero fabricated detections:** If weights or runtime are unavailable, `GET /api/vision/status` and `POST /api/vision/detect` honestly return `available: false`.
- **Supplementary information only:** Confidence scores reflect model object classification confidence, **not** a probability that a path is safe or obstacle-free.
- **No continuous video storage:** Camera frames are analyzed transiently and never saved to disk unless the user confirms a report and explicitly checks image evidence consent.
