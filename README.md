# GradeGoal

GradeGoal is a beginner-friendly course grade planner built with HTML, CSS, and vanilla JavaScript. Enter completed grades, explore upcoming scores, and see the weighted average you need to reach your target.

## Run it

Open `index.html` in a modern web browser. No installation, backend, internet connection, or build tools are required.

1. Enter your target course grade.
2. Add grading items using the weights from your syllabus.
3. Choose Completed and enter an earned score, or choose Upcoming and adjust its what-if slider or number input.
4. When weights total 100%, the result cards update immediately.

Use **Load Example** for a worked scenario. **Reset** restores a target of 85% and one empty upcoming item, clearing the current categories and assignments. Inputs, assignment entries, and selected modes save automatically in localStorage in this browser on this device and survive a refresh. If browser storage is blocked or full, a notice explains that changes may not be saved. Storage behavior for directly opened files can vary by browser; use the same browser and file location to restore your work.

## Optional assignment calculator

Entering individual assignments is **optional**. Manual category averages are the default: you can enter Homework as 92% and continue using the planner as before. You can mix manual categories and assignment-based categories in the same course.

Choose **Calculate from assignments** in a category to expand its calculator. Enter assignment names, points earned, and points possible, then add or remove assignments as needed. For an upcoming category, use estimated points to explore outcomes.

- **Total points**: divide the sum of kept points earned by the sum of kept points possible. Larger assignments have more influence. For 9/10 and 50/100, the category average is **53.64%**.
- **Equal assignment percentages**: average the kept percentages so every assignment has the same influence. For 9/10 and 50/100, the category average is **70%**.
- **Drop lowest assignments** defaults to zero. Assignments are ranked by percentage for both methods; ties are dropped in entry order. Dropped assignments stay visible and are marked **Dropped**. At least one assignment must remain.

Choose the method and drop policy that match your syllabus. Assignment names and both point fields are required; points possible must be greater than zero, and earned points must be between zero and points possible (extra credit is not supported). Drop counts must be nonnegative whole numbers smaller than the number of entered assignments. Invalid or incomplete active assignment data clears the course results rather than reusing a previous average, even if that assignment would be dropped.

Choose **Enter average manually** to return to the direct input and upcoming slider. Your manual score and assignment entries are preserved separately. Only the active mode contributes to the course grade; a category is counted once. Inactive assignment errors do not block a manual average, and an inactive manual score does not affect an assignment-based category.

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

For the automated browser checks, open `tests/gradegoal.test.html`. It runs the real app logic against a test page and uses isolated in-memory storage so it does not change your saved course data. No dependencies are needed.

- Load Example: Homework 20% at 90, Midterm 30% at 80, and upcoming Final 50% at 80, target 85. Projected grade: **82%**. Required final score: **86%**.
- Change the final weight to 40: total 90%; calculations are withheld. Negative or blank weights show errors.
- With the example loaded, set the target to 100: required average **116%**, with an impossible-target message.
- Set the target to 40: required average **0%**, with an already-secured message.
- Reload the example and mark Final completed: final grade **82%**, target 85 not met, required average **N/A**. Set target to 80 to see a met target.
- Clear a score or enter a score/target outside 0–100: an error appears and result cards clear.
- In Homework, choose Calculate from assignments and enter 9/10 and 50/100 with names. Total points gives **53.64%**, equal percentages gives **70%**. Drop one: the 50% assignment is marked Dropped, and the average is **90%** for either method.
- Switch to manual: the original manual score returns. Switch back: the assignment entries, method, and drop count remain. Edit the active values and confirm only those change the projection.
- Clear earned points, set possible points to zero, or use a blank, negative, fractional, or too-large drop count: results are withheld. Returning to manual mode restores calculations if manual inputs are valid.
- Refresh with mixed modes: category inputs, hidden manual scores, assignments, methods, and drop counts restore.
