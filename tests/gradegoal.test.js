"use strict";

const checks = [];
function check(name, condition) {
  if (!condition) throw new Error(name);
  checks.push(`PASS: ${name}`);
}
function closeTo(actual, expected) { return Math.abs(actual - expected) < 1e-9; }
function edit(input, value) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}
function text(selector) { return document.querySelector(selector).textContent; }

try {
  const assignments = [
    { name: "Small", earned: "9", possible: "10" },
    { name: "Large", earned: "50", possible: "100" }
  ];
  check("Total points weights by points possible", closeTo(calculateAssignments(assignments, "points", "0").average, 59 / 110 * 100));
  check("Equal percentages gives 70%", calculateAssignments(assignments, "equal", "0").average === 70);
  for (const method of ["points", "equal"]) {
    const result = calculateAssignments(assignments, method, "1");
    check(`${method}: drop lowest by percentage`, result.average === 90 && result.dropped[0] === 1);
  }
  const ties = [{ name: "First", earned: "1", possible: "2" }, { name: "Second", earned: "50", possible: "100" }];
  check("Ties drop in entry order", calculateAssignments(ties, "points", "1").dropped[0] === 0);
  for (const drop of ["", "-1", "0.5", "2", "3"]) {
    check(`Reject invalid drop count '${drop}'`, Boolean(calculateAssignments(assignments, "points", drop).error));
  }
  for (const entry of [
    { name: "A", earned: "", possible: "10" },
    { name: "A", earned: "0", possible: "0" },
    { name: "A", earned: "-1", possible: "10" },
    { name: "A", earned: "11", possible: "10" },
    { name: "", earned: "5", possible: "10" }
  ]) check("Reject incomplete or invalid assignment " + JSON.stringify(entry), Boolean(calculateAssignments([entry], "points", "0").error));
  check("An explicit zero is valid", calculateAssignments([{ name: "A", earned: "0", possible: "10" }], "points", "0").average === 0);
  check("Blank numeric fields are not zero", Number.isNaN(readNumber(" ")));

  document.querySelector("#load-example").click();
  check("Manual mode remains the default", [...itemsBody.querySelectorAll(".category-row")].every(row => row.dataset.mode === "manual" && row.assignmentPanel.hidden));
  check("Original example still gives 82% and 86%", text("#projected") === "82%" && text("#required") === "86%");
  const final = itemsBody.querySelectorAll(".category-row")[2];
  edit(final.querySelector(".slider"), "100");
  check("Upcoming slider updates projection without changing required average", text("#projected") === "92%" && text("#required") === "86%" && final.querySelector(".score").value === "100");
  edit(final.querySelector(".score"), "80");
  check("Upcoming number input synchronizes the slider", final.querySelector(".slider").value === "80" && text("#projected") === "82%");
  final.querySelector(".mode-toggle").click();
  const estimate = final.assignmentPanel.querySelector(".assignment");
  edit(estimate.querySelector(".assignment-name"), "Estimated final");
  edit(estimate.querySelector(".earned"), "100");
  edit(estimate.querySelector(".possible"), "100");
  check("Upcoming assignment estimates update projection only", text("#projected") === "92%" && text("#required") === "86%");
  final.querySelector(".mode-toggle").click();
  check("Returning to upcoming manual mode restores its score and slider", final.querySelector(".score").value === "80" && !final.querySelector(".slider").disabled && text("#projected") === "82%");
  const homework = itemsBody.querySelector(".category-row");
  homework.querySelector(".mode-toggle").click();
  check("Assignment calculator expands only on selection", !homework.assignmentPanel.hidden && homework.querySelector(".score-controls").hidden);
  check("Incomplete assignments clear results immediately", text("#projected") === "—");
  const first = homework.assignmentPanel.querySelector(".assignment");
  edit(first.querySelector(".assignment-name"), "Small");
  edit(first.querySelector(".earned"), "9");
  edit(first.querySelector(".possible"), "10");
  homework.assignmentPanel.querySelector(".add-assignment").click();
  const second = homework.assignmentPanel.querySelectorAll(".assignment")[1];
  edit(second.querySelector(".assignment-name"), "Large");
  edit(second.querySelector(".earned"), "50");
  edit(second.querySelector(".possible"), "100");
  edit(homework.assignmentPanel.querySelector(".method"), "equal");
  check("Mixed modes count each category once", text("#projected") === "78%" && text("#required") === "94%");
  edit(homework.querySelector(".score"), "1");
  check("Inactive manual score has no effect", text("#projected") === "78%");
  homework.querySelector(".mode-toggle").click();
  check("Switching restores the separate manual value", homework.querySelector(".score").value === "1" && text("#projected") === "64.2%");
  edit(homework.querySelector(".score"), "90");
  check("Inactive assignment average has no effect", text("#projected") === "82%");
  homework.querySelector(".mode-toggle").click();
  check("Switching preserves assignments and method", assignmentValues(homework)[1].earned === "50" && homework.assignmentPanel.querySelector(".method").value === "equal" && text("#projected") === "78%");
  edit(homework.assignmentPanel.querySelector(".drop-count"), "1");
  check("Dropped assignment is visibly marked", second.classList.contains("dropped") && second.querySelector(".assignment-result").textContent.includes("Dropped"));
  check("Dropped work is excluded from course calculation", text("#projected") === "82%");
  edit(second.querySelector(".earned"), "");
  check("Invalid dropped assignment cannot reuse old average", text("#projected") === "—" && homework.querySelector(".assignment-average").textContent.includes("unavailable"));
  homework.querySelector(".mode-toggle").click();
  check("Inactive assignment errors do not block manual mode", text("#projected") === "82%");
  homework.querySelector(".mode-toggle").click();
  edit(second.querySelector(".earned"), "50");

  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  check("Storage includes modes and separate manual values", saved.items[0].mode === "assignments" && saved.items[0].score === "90" && saved.items[0].drop === "1");
  itemsBody.replaceChildren();
  targetInput.value = "0";
  check("Saved inputs restore", restoreInputs());
  updateResults();
  const restored = itemsBody.querySelector(".category-row");
  check("Restore rebuilds mixed modes, entries, method, and drop policy", restored.dataset.mode === "assignments" && assignmentValues(restored)[1].earned === "50" && restored.assignmentPanel.querySelector(".method").value === "equal" && restored.assignmentPanel.querySelector(".drop-count").value === "1" && targetInput.value === "85" && text("#projected") === "82%");
  restored.assignmentPanel.querySelector(".remove-assignment").click();
  check("Removing assignments validates the remaining drop count", assignmentValues(restored).length === 1 && text("#projected") === "—");
  edit(restored.assignmentPanel.querySelector(".drop-count"), "0");
  check("Correcting the drop count recalculates", text("#projected") === "74%");
  restored.querySelector(".remove").click();
  check("Removing a category removes its assignment panel", itemsBody.querySelectorAll(".category-row").length === 2 && itemsBody.querySelectorAll(".assignment-details").length === 2);
  document.querySelector("#reset").click();
  check("Reset clears saved assignments and uses manual mode", itemsBody.querySelectorAll(".category-row").length === 1 && itemsBody.querySelector(".category-row").dataset.mode === "manual" && JSON.parse(localStorage.getItem(STORAGE_KEY)).items[0].assignments.length === 0);
  document.querySelector("#add-item").click();
  check("Adding a category starts in manual mode", itemsBody.querySelectorAll(".category-row").length === 2 && itemsBody.querySelectorAll(".category-row")[1].dataset.mode === "manual");
  localStorage.setItem(STORAGE_KEY, "invalid JSON");
  check("Corrupt saved data is handled without crashing", restoreInputs() === false && text("#storage-status").includes("could not be restored"));
  localStorage.setItem = () => { throw new Error("Storage blocked"); };
  saveInputs();
  check("Unavailable storage shows a helpful notice", text("#storage-status").includes("storage is unavailable"));
  document.querySelector("#test-results").textContent = `${checks.length} checks passed.\n\n${checks.join("\n")}`;
} catch (error) {
  document.querySelector("#test-results").textContent = `${checks.join("\n")}\nFAIL: ${error.message}\n${error.stack}`;
  console.error(error);
}
