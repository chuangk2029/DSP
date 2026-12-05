# GradeGoal

GradeGoal is a beginner-friendly course grade planner built with HTML, CSS, and vanilla JavaScript. Enter completed grades, explore upcoming scores, and see the weighted average you need to reach your target.

## Run it

Open `index.html` in a modern web browser. No installation, backend, internet connection, or build tools are required.

1. Enter your target course grade.
2. Add grading items using the weights from your syllabus.
3. Choose Completed and enter an earned score, or choose Upcoming and adjust its what-if slider or number input.
4. When weights total 100%, the result cards update immediately.

Use **Load Example** for a worked scenario. **Reset** restores a target of 85% and one empty upcoming item. Data stays in the current page only; refreshing clears it.

## How the math works

Each item contributes `score × weight / 100` percentage points. The projected overall grade adds all completed and what-if contributions.

The average needed on upcoming work is:

`(target − completed contribution) / (remaining weight / 100)`

This is a weighted average across upcoming work, not a requirement for every individual item. Upcoming what-if scores affect the projection; they do not affect the average needed to meet the target.

Weights must total 100%, with a tolerance of 0.01 percentage points for rounding. Accepted weights are used as entered, without normalization. Names, weights, and scores are required; weights cannot be negative, and scores and targets must be between 0 and 100. A blank score is never treated as zero. Zero-weight items are allowed but do not affect the grade. If no positive-weight upcoming work remains, GradeGoal shows the final grade and whether the target was met.

## Files

- `index.html`: accessible page structure and controls.
- `style.css`: responsive layout, colors, and focus states.
- `script.js`: row controls, validation, and commented grade calculations.

## Manual verification

- Load Example: Homework 20% at 90, Midterm 30% at 80, and upcoming Final 50% at 80, target 85. Projected grade: **82%**. Required final score: **86%**.
- Change the final weight to 40: total 90%; calculations are withheld. Negative or blank weights show errors.
- With the example loaded, set the target to 100: required average **116%**, with an impossible-target message.
- Set the target to 40: required average **0%**, with an already-secured message.
- Reload the example and mark Final completed: final grade **82%**, target 85 not met, required average **N/A**. Set target to 80 to see a met target.
- Clear a score or enter a score/target outside 0–100: an error appears and result cards clear.
