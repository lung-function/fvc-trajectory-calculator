# Early FVC Trajectory Probability Calculator — Updated Version

This static website preserves the frozen multinomial probability model and adds the revised adjunctive point-of-care interpretation from the corrected eMethods 14.

## Unchanged primary model

- Same 3 inputs: baseline FVC % predicted, follow-up FVC % predicted, and 3- or 6-month timing.
- Same coefficients, stable softmax calculation, trajectory assignment, and confidence thresholds.
- Required QA case: 82, 74, 6 gives P1 0.00674; P2 0.58889; P3 0.40269; P4 0.00168; Trajectory 2; Probable.

## Updated adjunctive interpretation

- MDC95: 14.27 percentage points.
- Preserved-FVC sensitivity MDC95: 12.14 percentage points.
- Rounded baseline severity bands: ≥90, 70–89, 55–69, and <55.
- Clinically actionable early worsening: decline of at least 5 percentage points.
- Updated crossing and intermediate-band interpretation.

The adjunctive section never changes or overrides the probability-based assignment.

## Deployment

Replace the existing `index.html`, `styles.css`, and `script.js` files in the GitHub Pages repository with the files in this folder, commit the changes, and test the live page after GitHub Pages redeploys.
