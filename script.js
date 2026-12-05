"use strict";

// A tolerance of 0.01 percentage points accommodates rounded syllabus weights.
const WEIGHT_TOLERANCE = 0.01;
const itemsBody = document.querySelector("#items");
const targetInput = document.querySelector("#target");
let nextId = 0;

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

function addItem(values = {}) {
  const id = ++nextId;
  const row = document.createElement("tr");
  // Only fixed markup goes into innerHTML; user-provided names use .value below.
  row.innerHTML = `
    <td data-label="Item name"><label class="sr-only" for="name-${id}">Item name</label><input id="name-${id}" class="item-name" placeholder="e.g. Homework" required><span class="field-error"></span></td>
    <td data-label="Weight (%)"><label class="sr-only" for="weight-${id}">Weight (%)</label><input id="weight-${id}" class="weight" type="number" min="0" step="any" placeholder="0" required><span class="field-error"></span></td>
    <td data-label="Status"><label class="sr-only" for="status-${id}">Status</label><select id="status-${id}" class="status"><option value="completed">Completed</option><option value="upcoming">Upcoming</option></select></td>
    <td data-label="Score (%)"><div class="score-controls"><label class="sr-only" for="slider-${id}">What-if score slider (%)</label><input id="slider-${id}" class="slider" type="range" min="0" max="100" step="0.1"><label class="sr-only" for="score-${id}">Score (%)</label><input id="score-${id}" class="score" type="number" min="0" max="100" step="any" placeholder="0" required></div><span class="field-error"></span></td>
    <td><button class="remove" type="button">×<span class="sr-only"> Remove item</span></button></td>`;
  row.querySelector(".item-name").value = values.name ?? "";
  row.querySelector(".weight").value = values.weight ?? "";
  row.querySelector(".status").value = values.status ?? "upcoming";
  row.querySelector(".score").value = values.score ?? "";
  itemsBody.append(row);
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
  slider.hidden = !upcoming;
  slider.disabled = !upcoming;
  slider.labels[0].hidden = !upcoming;
  const value = readNumber(score.value);
  if (Number.isFinite(value) && value >= 0 && value <= 100) slider.value = value;
  score.labels[0].textContent = upcoming ? "What-if score (%)" : "Completed score (%)";
}

function showFieldError(input, message) {
  input.setAttribute("aria-invalid", String(Boolean(message)));
  document.getElementById(input.getAttribute("aria-describedby")).textContent = message;
}

function updateResults() {
  const rows = [...itemsBody.querySelectorAll("tr")];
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
    const score = readNumber(scoreInput.value);
    const nameError = name.value.trim() ? "" : "Give this item a name.";
    const weightError = !Number.isFinite(weight) ? "Enter a weight." : weight < 0 ? "Weight cannot be negative." : "";
    const scoreError = !Number.isFinite(score) ? "Enter a score from 0 to 100%." : score < 0 || score > 100 ? "Use a score from 0 to 100%." : "";
    showFieldError(name, nameError);
    showFieldError(weightInput, weightError);
    showFieldError(scoreInput, scoreError);
    hasErrors ||= Boolean(nameError || weightError || scoreError);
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
  if (hasErrors) messages.push("Check the highlighted fields. Every item needs a name, weight, and score.");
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

itemsBody.addEventListener("input", (event) => {
  const row = event.target.closest("tr");
  if (event.target.classList.contains("slider")) row.querySelector(".score").value = event.target.value;
  updateRow(row);
  updateResults();
});
itemsBody.addEventListener("change", (event) => {
  updateRow(event.target.closest("tr"));
  updateResults();
});
itemsBody.addEventListener("click", (event) => {
  const button = event.target.closest(".remove");
  if (!button) return;
  const row = button.closest("tr");
  const focusTarget = row.nextElementSibling?.querySelector(".item-name") || row.previousElementSibling?.querySelector(".item-name") || document.querySelector("#add-item");
  row.remove();
  focusTarget.focus();
  updateResults();
});
targetInput.addEventListener("input", updateResults);
document.querySelector("#add-item").addEventListener("click", () => {
  const row = addItem();
  updateResults();
  row.querySelector(".item-name").focus();
});
document.querySelector("#load-example").addEventListener("click", () => {
  itemsBody.replaceChildren();
  targetInput.value = 85;
  addItem({ name: "Homework", weight: 20, status: "completed", score: 90 });
  addItem({ name: "Midterm", weight: 30, status: "completed", score: 80 });
  addItem({ name: "Final", weight: 50, status: "upcoming", score: 80 });
  updateResults();
});
document.querySelector("#reset").addEventListener("click", () => {
  itemsBody.replaceChildren();
  targetInput.value = 85;
  addItem();
  updateResults();
});

addItem();
updateResults();
