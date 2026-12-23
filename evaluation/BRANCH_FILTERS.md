# Faster R-CNN branch filtering

The comparison used the local frcnn_best.pth checkpoint, CUDA, batches of four and the seed-42 split from ml/dataset_frcnn.py. The local pool contained 7,767 images, yielding 1,554 validation images. The earlier audit describes 8,333 images. Reconstructing a split from a different pool can include training examples, so these are paired tuning results. Independent field accuracy remains unknown.

| Confidence | Cross-class IoU | Signed count bias | Count MAE | Maturity MAE (points) | Scored images |
|---|---|---|---|---|---|
| 0.25 | Off | +14.675% | 3.633 | 4.504 | 1,553 |
| 0.25 | 0.65 | +3.999% | 2.481 | 4.382 | 1,553 |
| 0.25 | 0.50 | -1.182% | 2.229 | 4.333 | 1,553 |
| 0.35 | 0.50 | -6.271% | 2.382 | 4.026 | 1,551 |
| 0.55 | Off | -11.748% | 3.071 | 3.751 | 1,547 |

The selected 0.25 / 0.50 combination minimized count MAE among 12 settings and retained baseline score coverage. It can suppress two different cherries when their boxes overlap substantially. Signed count bias divides net count error by total annotated fruit. Negative bias means undercounting. Maturity uses red and dark brown at full weight, yellow at half weight and green at zero. The denominator excludes uncertain labels. Images without evaluable fruit on either side contribute to count metrics only.

Run `python evaluation/compare_filters.py` from the project root for all settings. These metrics cover raw branch predictions before upload quality guards and score rounding. They do not evaluate tiled canopy inference, unrelated-image rejection or Coorg field performance. The comparison tunes postprocessing and leaves trained weights unchanged.

## Branch v2.2 green detections

Run `python evaluation/green_filter.py` using the same checkpoint and reconstructed split. The comparison applies cross-class suppression and a 0.25 confidence cutoff first. Within each image it matches green boxes, highest score first, to unmatched green labels at IoU of at least 0.50. MAE covers fruit counts across all classes.

| Policy | Green true positives | Green false positives | Green missed | Count MAE |
|---|---:|---:|---:|---:|
| v2.1 | 7008 | 1514 | 1831 | 2.2291 |
| Green cutoff 0.45 | 6787 | 873 | 2052 | 2.2420 |
| Green cutoff 0.65 | 6396 | 498 | 2443 | 2.4646 |
| Large green filter | 7005 | 1468 | 1834 | 2.2233 |
| Large filter and 0.45 | 6785 | 852 | 2054 | 2.2439 |

The selected branch rule uses at least eight detections and removes green boxes above 2.5 times the median detected box area when confidence is below 0.80. It can still remove nearby large fruit and retain some leaves. Tiled canopy processing is unchanged. The historical maturity scores above used the previous scoring formula, which credited brown fruit. Do not compare those scores directly with the new index.
