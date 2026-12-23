"""Paired green detection checks on the locally reconstructed validation split."""

import sys
from pathlib import Path
import torch
from torchvision.ops import nms, box_iou, box_area

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from ml.dataset_frcnn import build_datasets, NUM_CLASSES
from ml.model_frcnn import build_fasterrcnn, load_checkpoint


@torch.inference_mode()
def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    _, val = build_datasets(seed=42, augment_train=False)
    model = build_fasterrcnn(num_classes=NUM_CLASSES, pretrained=False)
    load_checkpoint(model, str(ROOT / "ml/weights/frcnn_best.pth"), device)
    model.to(device).eval()
    counts = {name: [0, 0, 0, 0] for name in ("current", "green45", "green65", "large", "large45")}
    for start in range(0, len(val), 4):
        samples = [val[i] for i in range(start, min(start + 4, len(val)))]
        for (_, target), out in zip(samples, model([im.to(device) for im, _ in samples])):
            boxes, scores, labels = [out[k].cpu() for k in ("boxes", "scores", "labels")]
            idx = nms(boxes, scores, 0.5)
            idx = idx[scores[idx] >= 0.25]
            green = idx[labels[idx] == 2]
            area = box_area(boxes)
            median = area[idx].median()
            large = (area[green] > 2.5 * median) & (scores[green] < 0.80) & (len(idx) >= 8)
            truth = target["boxes"][target["labels"] == 2]
            checks = [
                scores[green] >= 0,
                scores[green] >= 0.45,
                scores[green] >= 0.65,
                ~large,
                ~large & (scores[green] >= 0.45),
            ]
            for values, mask in zip(counts.values(), checks):
                kept = green[mask]
                matches = box_iou(boxes[kept], truth)
                tp = 0
                for row in matches:
                    if len(row) and row.max() >= 0.5:
                        matches[:, row.argmax()] = 0
                        tp += 1
                values[0] += tp
                values[1] += len(kept) - tp
                values[2] += len(truth) - tp
                values[3] += abs(len(idx) - len(green) + len(kept) - len(target["labels"]))
    print("policy green_TP green_FP green_FN all_count_MAE")
    for name, (tp, fp, fn, mae) in counts.items():
        print(name, tp, fp, fn, round(mae / len(val), 4))


if __name__ == "__main__":
    main()
