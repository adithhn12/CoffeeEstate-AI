"""Compare branch detection filters on the deterministic Croppie validation split."""
from pathlib import Path
import sys
import torch
from torchvision.ops import nms

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from ml.dataset_frcnn import build_datasets, NUM_CLASSES
from ml.model_frcnn import build_fasterrcnn, load_checkpoint


def maturity(labels):
    usable = labels[labels != 3]
    if not len(usable):
        return None
    return 100 * ((usable == 1).sum() + (usable == 4).sum() + 0.5 * (usable == 5).sum()).item() / len(usable)


@torch.inference_mode()
def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    _, val = build_datasets(seed=42, augment_train=False)
    model = build_fasterrcnn(num_classes=NUM_CLASSES, pretrained=False)
    load_checkpoint(model, str(ROOT / "ml/weights/frcnn_best.pth"), device)
    model.to(device).eval()
    policies = {(score, iou): [] for score in (.25, .35, .45, .55) for iou in (1., .65, .5)}
    indices = list(range(0, len(val), int(sys.argv[1]) if len(sys.argv) > 1 else 1))
    print(device, len(indices))
    for start in range(0, len(indices), 4):
        samples = [val[i] for i in indices[start:start+4]]
        outputs = model([x.to(device) for x, _ in samples])
        for (_, target), out in zip(samples, outputs):
            boxes, scores, labels = [out[k].cpu() for k in ("boxes", "scores", "labels")]
            truth = target["labels"]
            actual = maturity(truth)
            for (score, iou), rows in policies.items():
                keep = nms(boxes, scores, iou)
                pred = labels[keep[scores[keep] >= score]]
                estimate = maturity(pred)
                rows.append((len(pred)-len(truth), len(truth), None if actual is None or estimate is None else abs(estimate-actual)))
    print("confidence IoU count_bias_pct count_MAE score_MAE scored_images")
    for policy, rows in policies.items():
        errors, totals, scores = zip(*rows)
        valid = [x for x in scores if x is not None]
        print(*policy, round(100*sum(errors)/sum(totals), 3), round(sum(map(abs, errors))/len(rows), 3),
              round(sum(valid)/len(valid), 3) if valid else None, len(valid))


if __name__ == "__main__":
    main()
