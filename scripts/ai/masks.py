"""CPU-only, numerical segmentation benchmark. Run one process per model."""
import hashlib
import json
import os
from pathlib import Path
import resource
import sys
from time import perf_counter

if os.getenv("NODE_ENV") != "development":
    raise SystemExit("Set NODE_ENV=development for offline evaluation")

import numpy as np
import onnxruntime as ort

ort.disable_telemetry_events()
checksums = {
    "u2net": "8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491",
    "u2netp": "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8",
}
root = Path(".wishora-ai")
name = sys.argv[1]
if name not in checksums:
    raise SystemExit("Choose u2net or u2netp")
weights = root / "models" / (name + ".onnx")
with weights.open("rb") as stream:
    if hashlib.file_digest(stream, "sha256").hexdigest() != checksums[name]:
        raise SystemExit("Unexpected weights")
options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
start = perf_counter()
session = ort.InferenceSession(str(weights), options, providers=["CPUExecutionProvider"])
report = {"model": name, "bytes": weights.stat().st_size, "ort": ort.__version__,
          "load_ms": round(1000 * (perf_counter() - start)), "cases": {}}

# Analytic masks give exact ground truth without photos or labels from another model.
y, x = np.mgrid[-160:160, -160:160]
r = np.hypot(x, y)
theta = np.arctan2(y, x)
flower = r < 82 + 32 * np.cos(8 * theta)
filigree = (abs(r - 98) < 3) | (abs(r - 80 - 25 * np.cos(9 * theta)) < 3)
for label, mask, color in [
    ("flower", flower, [166, 30, 68]),
    ("pale_flower", flower, [235, 215, 190]),
    ("filigree", filigree, [168, 120, 40]),
]:
    rgb = np.where(mask[..., None], color, [250, 245, 231]).astype(np.float32)
    inp = ((rgb / rgb.max() - [.485, .456, .406]) / [.229, .224, .225])
    feed = {session.get_inputs()[0].name: inp.transpose(2, 0, 1)[None].astype(np.float32)}
    times = []
    for _ in range(4):
        start = perf_counter()
        prob = session.run(None, feed)[0][0, 0]
        times.append(1000 * (perf_counter() - start))
    pred = (prob - prob.min()) / max(float(np.ptp(prob)), 1e-8) >= .5
    report["cases"][label] = {
        "iou": round(float((pred & mask).sum() / (pred | mask).sum()), 4),
        "median_ms": round(float(np.median(times[1:])), 1),
    }
report["peak_rss_mib"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1)
(root / (name + ".json")).write_text(json.dumps(report, indent=2))
print(json.dumps(report))
