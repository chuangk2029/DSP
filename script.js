"use strict";

// A tolerance of 0.01 percentage points accommodates rounded syllabus weights.
const WEIGHT_TOLERANCE = 0.01;
const itemsBody = document.querySelector("#items");
const targetInput = document.querySelector("#target");
let nextId = 0;
let nextAssignmentId = 0;
const STORAGE_KEY = "gradegoal-inputs-v1";

function readNumber(value) {
  // Number("") is zero, so explicitly reject an empty field first.
  return value.trim() === "" ? NaN : Number(value);
}

function format(value) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function calculateGrades(items, target) {
  let completedContribution = 0;
  let projected = 0;
  let remainingWeight = 0;
  for (const item of items) {
    // A score contributes score × weight / 100 percentage points to the course.
    const contribution = item.score * item.weight / 100;
    projected += contribution;
    if (item.status === "completed") completedContribution += contribution;
    else remainingWeight += item.weight;
  }
  // Zero-weight upcoming items do not count as remaining graded work.
  const required = remainingWeight > 0
    ? (target - completedContribution) / (remainingWeight / 100)
    : null;
  return { projected, completedContribution, remainingWeight, required };
}

function calculateAssignments(assignments, method, dropValue) {
  const drop = readNumber(String(dropValue));
  if (!Number.isInteger(drop) || drop < 0) {
    return { error: "Drop count must be a whole number of zero or more." };
  }
  if (!assignments.length) return { error: "Add at least one assignment to calculate this category." };
  const parsed = assignments.map((assignment) => ({
    name: assignment.name.trim(),
    earned: readNumber(String(assignment.earned)),
    possible: readNumber(String(assignment.possible))
  }));
  if (parsed.some(a => !a.name || !Number.isFinite(a.earned) || !Number.isFinite(a.possible)
    || a.possible <= 0 || a.earned < 0 || a.earned > a.possible)) {
    return { error: "Complete each assignment: add a name, points possible greater than zero, and points earned from zero to points possible. Blank points are not zero." };
  }
  if (drop >= parsed.length) return { error: "Keep at least one assignment: drop fewer assignments than you have entered." };

  // Rank by percentage for BOTH methods. For tied percentages, drop earlier entries first.
  const ranked = parsed.map((a, index) => ({ index, percent: a.earned / a.possible * 100 }))
    .sort((a, b) => a.percent - b.percent || a.index - b.index);
  const dropped = ranked.slice(0, drop).map(a => a.index);
  const kept = parsed.filter((a, index) => !dropped.includes(index));
  // Total points gives larger assignments more influence. Equal weighting averages percentages.
  const average = method === "equal"
    ? kept.reduce((sum, a) => sum + a.earned / a.possible * 100, 0) / kept.length
    : kept.reduce((sum, a) => sum + a.earned, 0) / kept.reduce((sum, a) => sum + a.possible, 0) * 100;
  if (!Number.isFinite(average)) return { error: "These point totals are too large to calculate. Use smaller values." };
  return { average, dropped, percentages: parsed.map(a => a.earned / a.possible * 100), error: "" };
}

function assignmentValues(row) {
  return [...row.assignmentPanel.querySelectorAll(".assignment")].map(assignment => ({
    name: assignment.querySelector(".assignment-name").value,
    earned: assignment.querySelector(".earned").value,
    possible: assignment.querySelector(".possible").value
  }));
}

function addAssignment(row, values = {}) {
  const id = ++nextAssignmentId;
  const assignment = document.createElement("div");
  assignment.className = "assignment";
  assignment.innerHTML = `
    <div><label for="assignment-name-${id}">Assignment name</label><input id="assignment-name-${id}" class="assignment-name" placeholder="e.g. Problem set 1" required></div>
    <div><label for="earned-${id}">Points earned</label><input id="earned-${id}" class="earned" type="number" min="0" step="any" required></div>
    <div><label for="possible-${id}">Points possible</label><input id="possible-${id}" class="possible" type="number" min="0" step="any" required></div>
    <span class="assignment-result"></span><button type="button" class="button subtle remove-assignment">Remove assignment</button>`;
  assignment.querySelector(".assignment-name").value = values.name ?? "";
  assignment.querySelector(".earned").value = values.earned ?? "";
  assignment.querySelector(".possible").value = values.possible ?? "";
  for (const input of assignment.querySelectorAll("input")) {
    input.setAttribute("aria-describedby", row.assignmentPanel.querySelector(".assignment-error").id);
  }
  row.assignmentPanel.querySelector(".assignment-list").append(assignment);
  return assignment;
}

function updateAssignments(row) {
  const panel = row.assignmentPanel;
  const active = row.dataset.mode === "assignments";
  const result = calculateAssignments(assignmentValues(row), panel.querySelector(".method").value, panel.querySelector(".drop-count").value);
  const error = panel.querySelector(".assignment-error");
  error.textContent = active ? result.error : "";
  const drop = panel.querySelector(".drop-count");
  const dropNumber = readNumber(drop.value);
  drop.setAttribute("aria-invalid", String(active && (!Number.isInteger(dropNumber) || dropNumber < 0 || dropNumber >= assignmentValues(row).length)));
  for (const [index, assignment] of [...panel.querySelectorAll(".assignment")].entries()) {
    const dropped = active && !result.error && result.dropped.includes(index);
    assignment.classList.toggle("dropped", dropped);
    assignment.querySelector(".assignment-result").textContent = !active || result.error ? "" : `${format(result.percentages[index])}%${dropped ? " · Dropped" : " · Included"}`;
    const name = assignment.querySelector(".assignment-name");
    const earned = assignment.querySelector(".earned");
    const possible = assignment.querySelector(".possible");
    const e = readNumber(earned.value);
    const p = readNumber(possible.value);
    name.setAttribute("aria-invalid", String(active && !name.value.trim()));
    earned.setAttribute("aria-invalid", String(active && (!Number.isFinite(e) || e < 0 || (Number.isFinite(p) && e > p))));
    possible.setAttribute("aria-invalid", String(active && (!Number.isFinite(p) || p <= 0)));
  }
  const summary = result.error ? "Category average: unavailable — check assignments below." : `Category average: ${format(result.average)}%`;
  row.querySelector(".assignment-average").textContent = summary;
  panel.querySelector(".assignment-summary").textContent = summary;
  // Never overwrite the manual score with a calculated average, including on errors.
  return result;
}

function addItem(values = {}) {
  const id = ++nextId;
  const row = document.createElement("tr");
  row.className = "category-row";
  row.dataset.mode = values.mode === "assignments" ? "assignments" : "manual";
  // Only fixed markup goes into innerHTML; user-provided names use .value below.
  row.innerHTML = `
    <td data-label="Item name"><label class="sr-only" for="name-${id}">Item name</label><input id="name-${id}" class="item-name" placeholder="e.g. Homework" required><span class="field-error"></span></td>
    <td data-label="Weight (%)"><label class="sr-only" for="weight-${id}">Weight (%)</label><input id="weight-${id}" class="weight" type="number" min="0" step="any" placeholder="0" required><span class="field-error"></span></td>
    <td data-label="Status"><label class="sr-only" for="status-${id}">Status</label><select id="status-${id}" class="status"><option value="completed">Completed</option><option value="upcoming">Upcoming</option></select></td>
    <td data-label="Score (%)"><div class="score-controls"><label class="sr-only" for="slider-${id}">What-if score slider (%)</label><input id="slider-${id}" class="slider" type="range" min="0" max="100" step="0.1"><label class="sr-only" for="score-${id}">Score (%)</label><input id="score-${id}" class="score" type="number" min="0" max="100" step="any" placeholder="0" required></div><span class="field-error"></span><p class="assignment-average" hidden></p><p class="mode-label"></p><button type="button" class="mode-toggle" aria-controls="assignments-${id}" aria-expanded="false">Calculate from assignments</button></td>
    <td><button class="remove" type="button">×<span class="sr-only"> Remove item</span></button></td>`;
  row.querySelector(".item-name").value = values.name ?? "";
  row.querySelector(".weight").value = values.weight ?? "";
  row.querySelector(".status").value = values.status ?? "upcoming";
  row.querySelector(".score").value = values.score ?? "";
  itemsBody.append(row);
  const details = document.createElement("tr");
  details.className = "assignment-details";
  details.id = `assignments-${id}`;
  details.hidden = true;
  details.innerHTML = `<td colspan="5"><section class="assignment-panel" aria-labelledby="assignment-heading-${id}">
    <h3 id="assignment-heading-${id}" class="assignment-heading">Assignment calculator</h3>
    <p>Choose the method and drop policy that match your syllabus. Only this category’s assignments are needed. For upcoming work, enter estimated points.</p>
    <div class="assignment-settings"><div><label for="method-${id}">Calculation method</label><select id="method-${id}" class="method"><option value="points">Total points</option><option value="equal">Equal assignment percentages</option></select></div>
    <div><label for="drop-${id}">Drop lowest assignments</label><input id="drop-${id}" class="drop-count" type="number" min="0" step="1" value="0" required aria-describedby="assignment-error-${id}"></div></div>
    <p class="method-help">Total points divides all kept points earned by all kept points possible, so larger assignments count more. Equal percentages gives each kept assignment the same influence.</p>
    <p>Lowest means lowest percentage. Ties are dropped in entry order.</p>
    <div class="assignment-list"></div><button type="button" class="button secondary add-assignment">+ Add assignment</button>
    <p class="field-error assignment-error" id="assignment-error-${id}" role="status"></p><p class="assignment-summary" aria-live="polite"></p>
  </section></td>`;
  row.assignmentPanel = details;
  details.categoryRow = row;
  itemsBody.append(details);
  details.querySelector(".method").value = values.method === "equal" ? "equal" : "points";
  details.querySelector(".drop-count").value = values.drop ?? "0";
  for (const assignment of values.assignments ?? []) addAssignment(row, assignment);
  for (const input of row.querySelectorAll("input:not([type='range'])")) {
    const error = input.closest("td").querySelector(".field-error");
    error.id = `${input.id}-error`;
    input.setAttribute("aria-describedby", error.id);
  }
  updateRow(row);
  return row;
}

function updateRow(row) {
  const upcoming = row.querySelector(".status").value === "upcoming";
  const slider = row.querySelector(".slider");
  const score = row.querySelector(".score");
  const manual = row.dataset.mode === "manual";
  row.querySelector(".score-controls").hidden = !manual;
  score.disabled = !manual;
  slider.hidden = !upcoming;
  slider.disabled = !upcoming || !manual;
  slider.labels[0].hidden = !upcoming;
  row.assignmentPanel.hidden = manual;
  for (const input of row.assignmentPanel.querySelectorAll("input, select, button")) input.disabled = manual;
  row.querySelector(".assignment-average").hidden = manual;
  row.querySelector(".mode-label").textContent = manual ? "Manual average active" : "Assignments active";
  const toggle = row.querySelector(".mode-toggle");
  toggle.textContent = manual ? "Calculate from assignments" : "Enter average manually";
  toggle.setAttribute("aria-expanded", String(!manual));
  const categoryName = row.querySelector(".item-name").value.trim() || "this category";
  row.assignmentPanel.querySelector(".assignment-heading").textContent = `Assignments for ${categoryName}`;
  const value = readNumber(score.value);
  if (Number.isFinite(value) && value >= 0 && value <= 100) slider.value = value;
  score.labels[0].textContent = upcoming ? "What-if score (%)" : "Completed score (%)";
}

function showFieldError(input, message) {
  input.setAttribute("aria-invalid", String(Boolean(message)));
  document.getElementById(input.getAttribute("aria-describedby")).textContent = message;
}

function updateResults() {
  const rows = [...itemsBody.querySelectorAll(".category-row")];
  const target = readNumber(targetInput.value);
  const targetError = !Number.isFinite(target) ? "Enter a target grade." : target < 0 || target > 100 ? "Use a target from 0 to 100%." : "";
  showFieldError(targetInput, targetError);
  let hasErrors = Boolean(targetError);
  let totalWeight = 0;
  let weightsValid = true;
  const items = rows.map((row, index) => {
    const name = row.querySelector(".item-name");
    const weightInput = row.querySelector(".weight");
    const scoreInput = row.querySelector(".score");
    const weight = readNumber(weightInput.value);
    const manual = row.dataset.mode === "manual";
    const assignmentResult = updateAssignments(row);
    const score = manual ? readNumber(scoreInput.value) : assignmentResult.average;
    const nameError = name.value.trim() ? "" : "Give this item a name.";
    const weightError = !Number.isFinite(weight) ? "Enter a weight." : weight < 0 ? "Weight cannot be negative." : "";
    const scoreError = manual ? (!Number.isFinite(score) ? "Enter a score from 0 to 100%." : score < 0 || score > 100 ? "Use a score from 0 to 100%." : "") : "";
    showFieldError(name, nameError);
    showFieldError(weightInput, weightError);
    showFieldError(scoreInput, scoreError);
    hasErrors ||= Boolean(nameError || weightError || scoreError || (!manual && assignmentResult.error));
    if (weightError) weightsValid = false;
    else totalWeight += weight;
    row.querySelector(".remove").setAttribute("aria-label", `Remove ${name.value.trim() || `item ${index + 1}`}`);
    return { weight, score, status: row.querySelector(".status").value };
  });

  const weightMatches = weightsValid && rows.length > 0 && Math.abs(totalWeight - 100) <= WEIGHT_TOLERANCE + 1e-9;
  const weightSummary = document.querySelector("#weight-summary");
  weightSummary.textContent = weightsValid ? `Total weight: ${format(totalWeight)}% / 100%` : "Total weight: check your entries";
  weightSummary.classList.toggle("valid", weightMatches);
  const validation = document.querySelector("#validation");
  const messages = [];
  if (!rows.length) messages.push("Add at least one grading item to get started.");
  if (hasErrors) messages.push("Check the highlighted fields and assignment messages. Each category needs a name, weight, and a valid score from its active input mode.");
  if (rows.length && !weightMatches && weightsValid) messages.push("Your weights need to total 100% (within 0.01 percentage points) before we can calculate.");
  validation.textContent = messages.join(" ");
  validation.hidden = messages.length === 0;

  const projectedEl = document.querySelector("#projected");
  const requiredEl = document.querySelector("#required");
  const outlook = document.querySelector("#outlook");
  document.querySelector("#projected-label").textContent = "Projected overall grade";
  document.querySelector("#projected-note").textContent = "Based on completed and what-if scores.";
  document.querySelector("#required-note").textContent = "Weighted by each item’s share of the course.";
  outlook.dataset.state = "neutral";
  if (hasErrors || !weightMatches) {
    projectedEl.textContent = "—";
    requiredEl.textContent = "—";
    outlook.textContent = "Your results will appear when your inputs are valid and weights total 100%.";
    return;
  }

  const result = calculateGrades(items, target);
  projectedEl.textContent = `${format(result.projected)}%`;
  if (result.required === null) {
    document.querySelector("#projected-label").textContent = "Final overall grade";
    document.querySelector("#projected-note").textContent = "All course weight has been completed.";
    requiredEl.textContent = "N/A";
    document.querySelector("#required-note").textContent = "There is no upcoming work with a positive weight.";
    const met = result.projected + 1e-9 >= target;
    outlook.textContent = met ? "Course complete — you met your target!" : "Course complete — your final grade is below your target.";
    outlook.dataset.state = met ? "success" : "warning";
  } else if (result.required <= 1e-9) {
    requiredEl.textContent = "0%";
    outlook.textContent = "Your target is already secured! Even with zeros on all upcoming work, you’ll reach your goal.";
    outlook.dataset.state = "success";
  } else {
    requiredEl.textContent = `${format(result.required)}%`;
    if (result.required > 100 + 1e-9) {
      outlook.textContent = `This target requires more than 100% on upcoming work (${format(result.required)}% on average), so it isn’t achievable with these weights. Try a lower target.`;
      outlook.dataset.state = "warning";
    } else {
      outlook.textContent = `Your target is achievable. Aim for a weighted average of ${format(result.required)}% across upcoming work to reach ${format(target)}% overall.`;
      outlook.dataset.state = "success";
    }
  }
}

function saveInputs() {
  const items = [...itemsBody.querySelectorAll(".category-row")].map(row => ({
    name: row.querySelector(".item-name").value,
    weight: row.querySelector(".weight").value,
    status: row.querySelector(".status").value,
    score: row.querySelector(".score").value,
    mode: row.dataset.mode,
    method: row.assignmentPanel.querySelector(".method").value,
    drop: row.assignmentPanel.querySelector(".drop-count").value,
    assignments: assignmentValues(row)
  }));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, target: targetInput.value, items }));
    document.querySelector("#storage-status").textContent = "Saved in this browser on this device.";
  } catch {
    document.querySelector("#storage-status").textContent = "Browser storage is unavailable. You can still calculate, but your changes may not survive a refresh.";
  }
}

function refresh() {
  updateResults();
  saveInputs();
}

function categoryFor(element) {
  const row = element.closest("tr");
  return row.classList.contains("category-row") ? row : row.categoryRow;
}

itemsBody.addEventListener("input", (event) => {
  const row = categoryFor(event.target);
  if (event.target.classList.contains("slider")) row.querySelector(".score").value = event.target.value;
  updateRow(row);
  refresh();
});
itemsBody.addEventListener("change", (event) => {
  updateRow(categoryFor(event.target));
  refresh();
});
itemsBody.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const row = categoryFor(button);
  if (button.classList.contains("mode-toggle")) {
    row.dataset.mode = row.dataset.mode === "manual" ? "assignments" : "manual";
    if (row.dataset.mode === "assignments" && !row.assignmentPanel.querySelector(".assignment")) addAssignment(row);
    updateRow(row);
  } else if (button.classList.contains("add-assignment")) {
    addAssignment(row).querySelector("input").focus();
  } else if (button.classList.contains("remove-assignment")) {
    const assignment = button.closest(".assignment");
    const focusTarget = assignment.nextElementSibling?.querySelector("input") || assignment.previousElementSibling?.querySelector("input") || row.assignmentPanel.querySelector(".add-assignment");
    assignment.remove();
    focusTarget.focus();
  } else if (button.classList.contains("remove")) {
    const rows = [...itemsBody.querySelectorAll(".category-row")];
    const index = rows.indexOf(row);
    const focusTarget = rows[index + 1]?.querySelector(".item-name") || rows[index - 1]?.querySelector(".item-name") || document.querySelector("#add-item");
    row.assignmentPanel.remove();
    row.remove();
    focusTarget.focus();
  }
  refresh();
});
targetInput.addEventListener("input", refresh);
document.querySelector("#add-item").addEventListener("click", () => {
  const row = addItem();
  refresh();
  row.querySelector(".item-name").focus();
});
document.querySelector("#load-example").addEventListener("click", () => {
  itemsBody.replaceChildren();
  targetInput.value = 85;
  addItem({ name: "Homework", weight: 20, status: "completed", score: 90 });
  addItem({ name: "Midterm", weight: 30, status: "completed", score: 80 });
  addItem({ name: "Final", weight: 50, status: "upcoming", score: 80 });
  refresh();
});
document.querySelector("#reset").addEventListener("click", () => {
  itemsBody.replaceChildren();
  targetInput.value = 85;
  addItem();
  refresh();
});

function restoreInputs() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return false;
    const data = JSON.parse(saved);
    // Check stored structure before building controls; numeric input validation runs normally.
    const isTextOrNumber = value => typeof value === "string" || typeof value === "number";
    if (data.version !== 1 || !isTextOrNumber(data.target) || !Array.isArray(data.items)
      || !data.items.every(item => item && typeof item.name === "string"
        && isTextOrNumber(item.weight) && isTextOrNumber(item.score)
        && ["manual", "assignments"].includes(item.mode)
        && ["completed", "upcoming"].includes(item.status)
        && ["points", "equal"].includes(item.method) && isTextOrNumber(item.drop)
        && Array.isArray(item.assignments) && item.assignments.every(a => a && typeof a.name === "string"
          && isTextOrNumber(a.earned) && isTextOrNumber(a.possible)))) {
      throw new Error("Invalid saved inputs");
    }
    targetInput.value = data.target;
    data.items.forEach(addItem);
    document.querySelector("#storage-status").textContent = "Restored your saved inputs from this browser.";
    return true;
  } catch {
    itemsBody.replaceChildren();
    targetInput.value = 85;
    document.querySelector("#storage-status").textContent = "Saved inputs could not be restored. Start again below; new changes will be saved if browser storage is available.";
    return false;
  }
}

if (!restoreInputs()) addItem();
updateResults();
