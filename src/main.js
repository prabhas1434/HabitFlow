
import './style.css';

const STORAGE_KEY = "habitflow_data";

const today = () => dateKey(new Date());

function dateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const defaultData = { goals: [], habits: [], logs: {} };

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return { ...defaultData };

    return {
      goals: Array.isArray(saved.goals) ? saved.goals : [],
      habits: Array.isArray(saved.habits) ? saved.habits : [],
      logs: saved.logs && typeof saved.logs === "object" ? saved.logs : {}
    };
  } catch {
    return { ...defaultData };
  }
}

let data = loadData();
let currentPage = "dashboard";
let historyMonth = new Date();
let selectedHistoryDate = today();

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function getEligibleHabits(date) {
  return data.habits.filter(habit => habit.createdAt <= date);
}

function isCompleted(habitId, date = today()) {
  return Boolean(data.logs[date]?.includes(habitId));
}

function getCompletedCount(date) {
  return getEligibleHabits(date).filter(habit =>
    isCompleted(habit.id, date)
  ).length;
}

function getDayPercentage(date) {
  const eligible = getEligibleHabits(date).length;
  if (!eligible) return 0;
  return Math.round(getCompletedCount(date) / eligible * 100);
}

function toggleHabit(habitId, date = today()) {
  if (!data.logs[date]) data.logs[date] = [];

  if (data.logs[date].includes(habitId)) {
    data.logs[date] = data.logs[date].filter(id => id !== habitId);
  } else {
    data.logs[date].push(habitId);
  }

  saveData();
  render();
}

function getStreak(habitId) {
  const habit = data.habits.find(h => h.id === habitId);
  if (!habit) return 0;

  const date = new Date();

  if (!isCompleted(habitId, today())) {
    date.setDate(date.getDate() - 1);
  }

  let streak = 0;

  while (dateKey(date) >= habit.createdAt) {
    if (!isCompleted(habitId, dateKey(date))) break;

    streak++;
    date.setDate(date.getDate() - 1);
  }

  return streak;
}

function getGoalProgress(goalId) {
  const goal = data.goals.find(g => g.id === goalId);

  // A manually completed goal always has 100% progress.
  if (goal?.completed) return 100;

  const goalHabits = data.habits.filter(h => h.goalId === goalId);
  if (!goalHabits.length) return 0;

  let possible = 0;
  let completed = 0;

  for (const habit of goalHabits) {
    const start = new Date();
    start.setDate(start.getDate() - 29);

    const created = new Date(`${habit.createdAt}T00:00:00`);
    if (created > start) start.setTime(created.getTime());

    const end = new Date();

    for (
      const date = new Date(start);
      date <= end;
      date.setDate(date.getDate() + 1)
    ) {
      const key = dateKey(date);
      possible++;

      if (isCompleted(habit.id, key)) completed++;
    }
  }

  return possible ? Math.round(completed / possible * 100) : 0;
}

function completeGoal(id) {
  const goal = data.goals.find(g => g.id === id);
  if (!goal || goal.completed) return;

  goal.completed = true;
  goal.completedAt = today();

  saveData();
  render();
}

function undoCompleteGoal(id) {
  const goal = data.goals.find(g => g.id === id);
  if (!goal || !goal.completed) return;

  goal.completed = false;
  delete goal.completedAt;

  saveData();
  render();
}

function addGoal(event) {
  event.preventDefault();

  const input = document.getElementById("goalName");
  const name = input.value.trim();

  if (!name) return;

  data.goals.push({
    id: crypto.randomUUID(),
    name,
    createdAt: today(),
    completed: false
  });

  saveData();
  render();
}

function editGoal(id) {
  const goal = data.goals.find(g => g.id === id);
  if (!goal) return;

  const newName = prompt("Edit goal name:", goal.name);
  if (newName === null) return;

  const name = newName.trim();

  if (!name) {
    alert("Goal name cannot be empty.");
    return;
  }

  goal.name = name;
  saveData();
  render();
}

function deleteGoal(id) {
  if (!confirm("Delete this goal? Its connected habits will remain.")) return;

  data.goals = data.goals.filter(goal => goal.id !== id);

  data.habits.forEach(habit => {
    if (habit.goalId === id) habit.goalId = "";
  });

  saveData();
  render();
}

function addHabit(event) {
  event.preventDefault();

  const name = document.getElementById("habitName").value.trim();
  const goalId = document.getElementById("habitGoal").value;

  if (!name) return;

  data.habits.push({
    id: crypto.randomUUID(),
    name,
    goalId,
    createdAt: today()
  });

  saveData();
  render();
}

function editHabit(id) {
  const habit = data.habits.find(h => h.id === id);
  if (!habit) return;

  const newName = prompt("Edit habit name:", habit.name);
  if (newName === null) return;

  const name = newName.trim();

  if (!name) {
    alert("Habit name cannot be empty.");
    return;
  }

  const choices = ["No goal", ...data.goals.map(g => g.name)];

  const currentIndex = Math.max(
    0,
    data.goals.findIndex(g => g.id === habit.goalId) + 1
  );

  const choice = prompt(
    "Enter the number of the goal to connect:\n" +
    choices.map((label, i) => `${i}: ${label}`).join("\n"),
    String(currentIndex)
  );

  if (choice === null) return;

  const index = Number(choice);

  if (!Number.isInteger(index) || index < 0 || index >= choices.length) {
    alert("Invalid goal selection.");
    return;
  }

  habit.name = name;
  habit.goalId = index === 0 ? "" : data.goals[index - 1].id;

  saveData();
  render();
}

function deleteHabit(id) {
  if (!confirm("Delete this habit and its tracking history?")) return;

  data.habits = data.habits.filter(habit => habit.id !== id);

  Object.keys(data.logs).forEach(date => {
    data.logs[date] = data.logs[date].filter(item => item !== id);
  });

  saveData();
  render();
}

function getLastSevenDays() {
  const days = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    days.push({
      key: dateKey(date),
      label: date.toLocaleDateString("en-IN", { weekday: "short" })
    });
  }

  return days;
}

function renderSidebar() {
  const pages = [
    ["dashboard", "▦", "Dashboard"],
    ["goals", "◎", "Goals"],
    ["habits", "✓", "Habits"],
    ["analytics", "▥", "Analytics"],
    ["history", "▦", "History"]
  ];

  return `
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-icon">H</div>
        <span>HabitFlow</span>
      </div>

      <div class="nav-label">MENU</div>

      <nav>
        ${pages.map(([id, icon, label]) => `
          <button class="nav-link ${currentPage === id ? "active" : ""}"
            onclick="navigate('${id}')">
            <span class="nav-icon">${icon}</span>
            ${label}
          </button>
        `).join("")}
      </nav>

      <div class="sidebar-bottom">
        <div class="small-circle">✦</div>
        <div>
          <strong>Stay consistent</strong>
          <p>Small steps every day.</p>
        </div>
      </div>
    </aside>
  `;
}

function renderHeader(title, subtitle) {
  return `
    <header class="page-header">
      <div>
        <h1>${title}</h1>
        <p>${subtitle}</p>
      </div>
      <div class="today-label">${formatDate(today())}</div>
    </header>
  `;
}

function renderHabitRow(habit, date = today()) {
  const checked = isCompleted(habit.id, date);
  const goal = data.goals.find(g => g.id === habit.goalId);

  return `
    <div class="habit-row">
      <button class="tick-button ${checked ? "checked" : ""}"
        onclick="toggleHabit('${habit.id}', '${date}')"
        aria-label="${checked ? "Mark incomplete" : "Mark complete"}">
        ${checked ? "✓" : ""}
      </button>

      <div class="habit-info">
        <strong class="${checked ? "completed-text" : ""}">
          ${escapeHTML(habit.name)}
        </strong>
        <span>${escapeHTML(goal?.name || "Personal habit")}</span>
      </div>

      <span class="streak">🔥 ${getStreak(habit.id)} day streak</span>
    </div>
  `;
}

function renderDashboard() {
  const completed = getCompletedCount(today());
  const total = getEligibleHabits(today()).length;
  const percentage = total ? Math.round(completed / total * 100) : 0;

  return `
    ${renderHeader("Dashboard", "Your daily progress at a glance.")}

    <section class="stats-grid">
      <div class="stat-card">
        <span class="stat-icon purple">◎</span>
        <p>Total Goals</p>
        <h2>${data.goals.length}</h2>
      </div>

      <div class="stat-card">
        <span class="stat-icon blue">✓</span>
        <p>Total Habits</p>
        <h2>${data.habits.length}</h2>
      </div>

      <div class="stat-card">
        <span class="stat-icon green">↗</span>
        <p>Completed Today</p>
        <h2>${completed}/${total}</h2>
      </div>

      <div class="stat-card">
        <span class="stat-icon orange">%</span>
        <p>Today's Progress</p>
        <h2>${percentage}%</h2>
      </div>
    </section>

    <section class="panel daily-panel">
      <div class="section-heading">
        <div>
          <h2>Today's Habits</h2>
          <p>Tick the habits you have completed.</p>
        </div>
        <span class="count-pill">${completed} / ${total}</span>
      </div>

      ${total ? `
        <div class="progress-track">
          <div class="progress-fill" style="width:${percentage}%"></div>
        </div>
        <div class="habit-list">
          ${getEligibleHabits(today())
            .map(habit => renderHabitRow(habit)).join("")}
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-icon">✓</div>
          <h3>No habits added yet</h3>
          <p>Add your first habit to start tracking your progress.</p>
          <button class="primary-btn" onclick="navigate('habits')">Add Habit</button>
        </div>
      `}
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>Your Goals</h2>
          <p>Progress based on the last 30 days of connected habits.</p>
        </div>
        <button class="text-btn" onclick="navigate('goals')">View all →</button>
      </div>

      ${data.goals.length ? `
        <div class="goal-list">
          ${data.goals.slice(0, 4).map(goal => `
            <div class="goal-row">
              <div class="goal-dot"></div>
              <span>${escapeHTML(goal.name)}</span>
              <strong class="goal-progress-label">
                ${goal.completed ? "Completed ✓" : `${getGoalProgress(goal.id)}%`}
              </strong>
            </div>
          `).join("")}
        </div>
      ` : `<div class="empty-mini">No goals added yet.</div>`}
    </section>

    <section class="panel backup-panel">
      <div class="section-heading">
        <div>
          <h2>Data Backup</h2>
          <p>Save a copy of your goals, habits and history.</p>
        </div>
      </div>
      <div class="backup-actions">
        <button class="primary-btn" onclick="exportBackup()">↓ Download Backup</button>
        <label class="secondary-btn">
          ↑ Restore Backup
          <input type="file" accept=".json,application/json"
            onchange="importBackup(event)" hidden>
        </label>
      </div>
      <p class="backup-note">Restoring a backup replaces your current HabitFlow data.</p>
    </section>
  `;
}

function renderGoals() {
  return `
    ${renderHeader("Goals", "Set the things you want to achieve.")}

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>Add a New Goal</h2>
          <p>Create a goal to organize your habits.</p>
        </div>
      </div>

      <form class="add-form" onsubmit="addGoal(event)">
        <input id="goalName" type="text"
          placeholder="Example: Learn Python" required maxlength="80">
        <button class="primary-btn" type="submit">+ Add Goal</button>
      </form>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>My Goals</h2>
          <p>${data.goals.length} goals created</p>
        </div>
      </div>

      ${data.goals.length ? `
        <div class="goal-grid">
          ${data.goals.map(goal => {
            const progress = getGoalProgress(goal.id);
            const count = data.habits.filter(h => h.goalId === goal.id).length;

            return `
              <div class="goal-card ${goal.completed ? "goal-completed" : ""}">
                <div class="goal-card-top">
                  <div class="goal-dot large"></div>
                  <div class="card-actions">
                    <button class="edit-btn" onclick="editGoal('${goal.id}')">Edit</button>
                    <button class="delete-btn" onclick="deleteGoal('${goal.id}')">×</button>
                  </div>
                </div>

                <h3>${escapeHTML(goal.name)}</h3>
                <p>${count} connected habits</p>

                <div class="goal-progress-heading">
                  <span>${goal.completed ? "Goal completed" : "Last 30-day progress"}</span>
                  <strong>${progress}%</strong>
                </div>

                <div class="progress-track">
                  <div class="progress-fill" style="width:${progress}%"></div>
                </div>

                <span class="date-created">Created ${formatDate(goal.createdAt)}</span>

                ${goal.completed ? `
                  <button class="goal-complete-btn completed"
                    onclick="undoCompleteGoal('${goal.id}')">
                    ✓ Completed — Undo
                  </button>
                  <span class="date-created">
                    Completed ${formatDate(goal.completedAt || goal.createdAt)}
                  </span>
                ` : `
                  <button class="goal-complete-btn"
                    onclick="completeGoal('${goal.id}')">
                    ✓ Complete Goal
                  </button>
                `}
              </div>
            `;
          }).join("")}
        </div>
      ` : `<div class="empty-mini">Your goals will appear here.</div>`}
    </section>
  `;
}

function renderHabits() {
  return `
    ${renderHeader("Habits", "Build consistency, one day at a time.")}

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>Add a New Habit</h2>
          <p>Create a habit and optionally connect it to a goal.</p>
        </div>
      </div>

      <form class="add-form habit-form" onsubmit="addHabit(event)">
        <input id="habitName" type="text"
          placeholder="Example: Study Python" required maxlength="80">

        <select id="habitGoal">
          <option value="">No goal</option>
          ${data.goals.map(goal => `
            <option value="${goal.id}">${escapeHTML(goal.name)}</option>
          `).join("")}
        </select>

        <button class="primary-btn" type="submit">+ Add Habit</button>
      </form>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>My Habits</h2>
          <p>${data.habits.length} habits in total</p>
        </div>
      </div>

      ${data.habits.length ? `
        <div class="habit-list">
          ${data.habits.map(habit => `
            <div class="habit-row">
              <div class="habit-symbol">✓</div>
              <div class="habit-info">
                <strong>${escapeHTML(habit.name)}</strong>
                <span>${escapeHTML(data.goals.find(g => g.id === habit.goalId)?.name || "Personal habit")}</span>
              </div>
              <span class="streak">🔥 ${getStreak(habit.id)} day streak</span>
              <div class="card-actions">
                <button class="edit-btn" onclick="editHabit('${habit.id}')">Edit</button>
                <button class="delete-btn" onclick="deleteHabit('${habit.id}')">×</button>
              </div>
            </div>
          `).join("")}
        </div>
      ` : `<div class="empty-mini">Add your first habit to get started.</div>`}
    </section>
  `;
}

function renderAnalytics() {
  const days = getLastSevenDays();

  const completedThisWeek = days.reduce((sum, day) =>
    sum + getCompletedCount(day.key), 0
  );

  let possibleThisWeek = 0;

  days.forEach(day => {
    possibleThisWeek += getEligibleHabits(day.key).length;
  });

  const weeklyPercentage = possibleThisWeek
    ? Math.round(completedThisWeek / possibleThisWeek * 100)
    : 0;

  const year = historyMonth.getFullYear();
  const month = historyMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let monthCompleted = 0;
  let monthPossible = 0;

  const monthlyBars = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(new Date(year, month, day));
    const count = getCompletedCount(key);
    const eligible = getEligibleHabits(key).length;
    const percentage = eligible ? Math.round(count / eligible * 100) : 0;

    monthCompleted += count;
    monthPossible += eligible;

    monthlyBars.push({ day, count, percentage });
  }

  const monthlyPercentage = monthPossible
    ? Math.round(monthCompleted / monthPossible * 100)
    : 0;

  const monthName = historyMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric"
  });

  return `
    ${renderHeader("Analytics", "Understand your consistency and progress.")}

    <section class="stats-grid">
      <div class="stat-card">
        <span class="stat-icon green">✓</span>
        <p>Completed This Week</p>
        <h2>${completedThisWeek}</h2>
      </div>

      <div class="stat-card">
        <span class="stat-icon purple">%</span>
        <p>Weekly Completion</p>
        <h2>${weeklyPercentage}%</h2>
      </div>

      <div class="stat-card">
        <span class="stat-icon blue">▥</span>
        <p>Monthly Completion</p>
        <h2>${monthlyPercentage}%</h2>
      </div>

      <div class="stat-card">
        <span class="stat-icon orange">◎</span>
        <p>Total Habits</p>
        <h2>${data.habits.length}</h2>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>Weekly Activity</h2>
          <p>Number of habits completed each day.</p>
        </div>
        <span class="count-pill">Last 7 days</span>
      </div>

      <div class="chart">
        ${days.map(day => {
          const count = getCompletedCount(day.key);
          const eligible = getEligibleHabits(day.key).length;
          const percent = eligible ? count / eligible * 100 : 0;

          return `
            <div class="chart-column">
              <span class="chart-value">${count}</span>
              <div class="chart-bar-area">
                <div class="chart-bar" style="height:${percent}%"></div>
              </div>
              <span class="chart-label">${day.label}</span>
            </div>
          `;
        }).join("")}
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>Monthly Activity</h2>
          <p>Daily completion percentage for ${monthName}.</p>
        </div>
        <div class="month-controls">
          <button class="month-arrow" onclick="changeAnalyticsMonth(-1)">‹</button>
          <button class="month-arrow" onclick="changeAnalyticsMonth(1)">›</button>
        </div>
      </div>

      <div class="monthly-chart">
        ${monthlyBars.map(item => `
          <div class="monthly-column" title="Day ${item.day}: ${item.percentage}% completed">
            <div class="monthly-bar-area">
              <div class="monthly-bar" style="height:${item.percentage}%"></div>
            </div>
            <span>${item.day}</span>
          </div>
        `).join("")}
      </div>

      <div class="monthly-summary">
        <span>${monthCompleted} completed habit-days</span>
        <strong>${monthlyPercentage}% overall completion</strong>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>Habit Consistency</h2>
          <p>Completion rate for each habit over the last 7 days.</p>
        </div>
      </div>

      ${data.habits.length ? data.habits.map(habit => {
        const eligibleDays = days.filter(day => habit.createdAt <= day.key);
        const count = eligibleDays.filter(day => isCompleted(habit.id, day.key)).length;
        const percent = eligibleDays.length
          ? Math.round(count / eligibleDays.length * 100)
          : 0;

        return `
          <div class="consistency-row">
            <div class="consistency-heading">
              <strong>${escapeHTML(habit.name)}</strong>
              <span>${percent}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${percent}%"></div>
            </div>
          </div>
        `;
      }).join("") : `<div class="empty-mini">Add habits to see analytics.</div>`}
    </section>
  `;
}

function renderHistory() {
  const year = historyMonth.getFullYear();
  const month = historyMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthName = historyMonth.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric"
  });

  let calendarCells = "";

  for (let i = 0; i < firstDay; i++) {
    calendarCells += `<div class="calendar-cell blank"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(new Date(year, month, day));
    const count = getCompletedCount(key);
    const isToday = key === today();
    const selected = key === selectedHistoryDate;
    const percentage = getDayPercentage(key);

    calendarCells += `
      <button class="calendar-cell ${isToday ? "is-today" : ""} ${selected ? "selected" : ""}"
        onclick="selectHistoryDate('${key}')">
        <span>${day}</span>
        ${count > 0 ? `<i class="calendar-dot" style="opacity:${Math.max(.35, percentage / 100)}"></i>` : ""}
      </button>
    `;
  }

  return `
    ${renderHeader("History", "Look back at your daily progress.")}

    <section class="panel">
      <div class="calendar-heading">
        <button class="month-arrow" onclick="changeMonth(-1)">‹</button>
        <h2>${monthName}</h2>
        <button class="month-arrow" onclick="changeMonth(1)">›</button>
      </div>

      <div class="calendar-grid weekday-grid">
        ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
          .map(day => `<div>${day}</div>`).join("")}
      </div>

      <div class="calendar-grid">
        ${calendarCells}
      </div>

      <div class="calendar-legend">
        <span><i class="legend-dot"></i> Completed habits</span>
        <span><i class="legend-today"></i> Today</span>
      </div>
    </section>

    <section class="panel">
      <div class="section-heading">
        <div>
          <h2>${formatDate(selectedHistoryDate)}</h2>
          <p>${getCompletedCount(selectedHistoryDate)} of ${getEligibleHabits(selectedHistoryDate).length} habits completed</p>
        </div>
        <span class="count-pill">${getDayPercentage(selectedHistoryDate)}%</span>
      </div>

      ${getEligibleHabits(selectedHistoryDate).length ? `
        <div class="habit-list">
          ${getEligibleHabits(selectedHistoryDate).map(habit => {
            const checked = isCompleted(habit.id, selectedHistoryDate);

            return `
              <div class="habit-row">
                <div class="tick-display ${checked ? "checked" : ""}">
                  ${checked ? "✓" : ""}
                </div>
                <div class="habit-info">
                  <strong>${escapeHTML(habit.name)}</strong>
                  <span>${checked ? "Completed" : "Not completed"}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      ` : `<div class="empty-mini">No habits were available on this date.</div>`}
    </section>
  `;
}

function exportBackup() {
  const backup = {
    app: "HabitFlow",
    version: 1,
    exportedAt: new Date().toISOString(),
    data
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `HabitFlow-Backup-${today()}.json`;
  link.click();

  URL.revokeObjectURL(url);
}

async function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const contents = await file.text();
    const parsed = JSON.parse(contents);
    const incoming = parsed.data || parsed;

    if (
      !Array.isArray(incoming.goals) ||
      !Array.isArray(incoming.habits) ||
      !incoming.logs ||
      typeof incoming.logs !== "object"
    ) {
      throw new Error("This file is not a valid HabitFlow backup.");
    }

    if (!confirm("Restore this backup? Your current HabitFlow data will be replaced.")) {
      event.target.value = "";
      return;
    }

    data = {
      goals: incoming.goals,
      habits: incoming.habits,
      logs: incoming.logs
    };

    saveData();
    alert("Backup restored successfully!");
    render();
  } catch (error) {
    alert(error.message || "Could not restore this backup.");
  }

  event.target.value = "";
}

function navigate(page) {
  currentPage = page;
  render();
}

function changeMonth(amount) {
  historyMonth = new Date(
    historyMonth.getFullYear(),
    historyMonth.getMonth() + amount,
    1
  );
  render();
}

function changeAnalyticsMonth(amount) {
  historyMonth = new Date(
    historyMonth.getFullYear(),
    historyMonth.getMonth() + amount,
    1
  );
  render();
}

function selectHistoryDate(date) {
  selectedHistoryDate = date;
  render();
}

function render() {
  const app = document.querySelector("#app");

  if (!app) {
    console.error('HabitFlow: Element with id="app" not found.');
    return;
  }

  let content = "";

  switch (currentPage) {
    case "dashboard":
      content = renderDashboard();
      break;
    case "goals":
      content = renderGoals();
      break;
    case "habits":
      content = renderHabits();
      break;
    case "analytics":
      content = renderAnalytics();
      break;
    case "history":
      content = renderHistory();
      break;
    default:
      content = renderDashboard();
  }

  app.innerHTML = `
    <div class="app-layout">
      ${renderSidebar()}
      <main class="main-content">
        ${content}
      </main>
    </div>
  `;
}

window.navigate = navigate;
window.addGoal = addGoal;
window.editGoal = editGoal;
window.deleteGoal = deleteGoal;
window.completeGoal = completeGoal;
window.undoCompleteGoal = undoCompleteGoal;
window.addHabit = addHabit;
window.editHabit = editHabit;
window.deleteHabit = deleteHabit;
window.toggleHabit = toggleHabit;
window.changeMonth = changeMonth;
window.changeAnalyticsMonth = changeAnalyticsMonth;
window.selectHistoryDate = selectHistoryDate;
window.exportBackup = exportBackup;
window.importBackup = importBackup;

render();
