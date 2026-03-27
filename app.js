const STORAGE_KEY = "relationship-regulator-v1";

const CHANNEL_OPTIONS = ["In Person", "Text", "Call", "Video", "Other"];
const STATE_OPTIONS = ["Regulated", "Neutral", "Activated", "Drained"];
const STATE_TAG_OPTIONS = ["Calm", "Tired", "Irritated", "Focused", "Overwhelmed"];
const TOPIC_OPTIONS = ["Logistics", "Emotional", "Conflict", "Identity", "Relationship", "Financial", "Other"];
const FRICTION_OPTIONS = [
  "Cognitive mismatch",
  "Emotional mismatch",
  "Expectation mismatch",
  "Tone / interpretation issue",
  "Resource / stress spillover",
  "Communication breakdown",
  "Values mismatch",
  "Other"
];
const RESPONSE_OPTIONS = ["Engage", "Clarify", "De-escalate", "Delay", "Exit"];
const OUTCOME_OPTIONS = ["Improved", "Stable", "Unchanged", "Worse"];

const els = {
  form: document.getElementById("entryForm"),
  formTitle: document.getElementById("formTitle"),
  entryId: document.getElementById("entryId"),
  date: document.getElementById("date"),
  time: document.getElementById("time"),
  channel: document.getElementById("channel"),
  state: document.getElementById("state"),
  topicType: document.getElementById("topicType"),
  responseMode: document.getElementById("responseMode"),
  outcome: document.getElementById("outcome"),
  signal: document.getElementById("signal"),
  notes: document.getElementById("notes"),
  stateTagsGroup: document.getElementById("stateTagsGroup"),
  frictionTypeGroup: document.getElementById("frictionTypeGroup"),
  resetBtn: document.getElementById("resetBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  entriesList: document.getElementById("entriesList"),
  emptyState: document.getElementById("emptyState"),
  resultsCount: document.getElementById("resultsCount"),

  filterDate: document.getElementById("filterDate"),
  filterChannel: document.getElementById("filterChannel"),
  filterFriction: document.getElementById("filterFriction"),
  filterOutcome: document.getElementById("filterOutcome"),
  filterResponse: document.getElementById("filterResponse"),
  searchInput: document.getElementById("searchInput"),
  clearFiltersBtn: document.getElementById("clearFiltersBtn"),

  statTodayTotal: document.getElementById("statTodayTotal"),
  statOutcomeMix: document.getElementById("statOutcomeMix"),
  statTopFriction: document.getElementById("statTopFriction"),
  statTopResponse: document.getElementById("statTopResponse"),
  recentSignalsList: document.getElementById("recentSignalsList"),
  weeklySignalsList: document.getElementById("weeklySignalsList"),
  patternHighlight: document.getElementById("patternHighlight"),
  effectiveResponse: document.getElementById("effectiveResponse"),

  exportJsonBtn: document.getElementById("exportJsonBtn"),
  importJsonInput: document.getElementById("importJsonInput"),
  focusFormBtn: document.getElementById("focusFormBtn"),
  quickScrollBtn: document.getElementById("quickScrollBtn"),
  quickAddSection: document.getElementById("quickAddSection"),

  template: document.getElementById("entryCardTemplate")
};

let entries = loadEntries();
let editingId = null;

init();

function init() {
  renderChipGroup(els.stateTagsGroup, "stateTags", STATE_TAG_OPTIONS);
  renderChipGroup(els.frictionTypeGroup, "frictionTypes", FRICTION_OPTIONS);

  populateFilterOptions();
  setDefaultDateTime();
  bindEvents();
  renderApp();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("service-worker.js").catch(console.error);
    });
  }
}

function bindEvents() {
  els.form.addEventListener("submit", handleSubmit);
  els.resetBtn.addEventListener("click", () => resetForm(true));
  els.cancelEditBtn.addEventListener("click", cancelEdit);

  [
    els.filterDate,
    els.filterChannel,
    els.filterFriction,
    els.filterOutcome,
    els.filterResponse,
    els.searchInput
  ].forEach((el) => el.addEventListener("input", renderApp));

  els.clearFiltersBtn.addEventListener("click", clearFilters);
  els.exportJsonBtn.addEventListener("click", exportJson);
  els.importJsonInput.addEventListener("change", importJson);

  els.focusFormBtn.addEventListener("click", focusQuickAdd);
  els.quickScrollBtn.addEventListener("click", focusQuickAdd);
}

function renderChipGroup(container, groupName, options) {
  container.innerHTML = "";
  options.forEach((option, index) => {
    const id = `${groupName}-${index}`;
    const wrap = document.createElement("div");
    wrap.className = "chip-option";

    wrap.innerHTML = `
      <input type="checkbox" id="${id}" name="${groupName}" value="${escapeHtml(option)}" />
      <label for="${id}">${escapeHtml(option)}</label>
    `;
    container.appendChild(wrap);
  });
}

function populateFilterOptions() {
  populateSelect(els.filterChannel, CHANNEL_OPTIONS);
  populateSelect(els.filterFriction, FRICTION_OPTIONS);
  populateSelect(els.filterOutcome, OUTCOME_OPTIONS);
  populateSelect(els.filterResponse, RESPONSE_OPTIONS);
}

function populateSelect(select, options) {
  const current = select.value;
  select.innerHTML = `<option value="">All</option>`;
  options.forEach((option) => {
    const el = document.createElement("option");
    el.value = option;
    el.textContent = option;
    select.appendChild(el);
  });
  select.value = current;
}

function setDefaultDateTime() {
  const now = new Date();
  els.date.value = formatDateInput(now);
  els.time.value = formatTimeInput(now);
}

function handleSubmit(event) {
  event.preventDefault();

  const payload = collectFormData();
  if (!payload) return;

  if (editingId) {
    entries = entries.map((entry) => (entry.id === editingId ? { ...entry, ...payload, updatedAt: new Date().toISOString() } : entry));
  } else {
    entries.unshift({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...payload
    });
  }

  saveEntries();
  renderApp();
  resetForm(true);
}

function collectFormData() {
  const signal = els.signal.value.trim();
  const frictionTypes = getCheckedValues("frictionTypes");
  const stateTags = getCheckedValues("stateTags");

  if (!els.date.value || !els.time.value || !signal) {
    alert("Date, time, and signal are required.");
    return null;
  }

  if (frictionTypes.length === 0) {
    alert("Select at least one friction type.");
    return null;
  }

  return {
    date: els.date.value,
    time: els.time.value,
    channel: els.channel.value,
    state: els.state.value,
    stateTags,
    topicType: els.topicType.value,
    frictionTypes,
    responseMode: els.responseMode.value,
    outcome: els.outcome.value,
    signal,
    notes: els.notes.value.trim()
  };
}

function getCheckedValues(groupName) {
  return Array.from(document.querySelectorAll(`input[name="${groupName}"]:checked`)).map((input) => input.value);
}

function renderApp() {
  renderDashboard();
  renderEntries();
}

function renderDashboard() {
  const today = formatDateInput(new Date());
  const todayEntries = entries.filter((entry) => entry.date === today);

  els.statTodayTotal.textContent = String(todayEntries.length);
  els.statOutcomeMix.textContent = buildOutcomeMix(todayEntries);
  els.statTopFriction.textContent = mostCommon(todayEntries.flatMap((entry) => entry.frictionTypes)) || "—";
  els.statTopResponse.textContent = mostCommon(todayEntries.map((entry) => entry.responseMode)) || "—";

  renderSignalList(els.recentSignalsList, entries.slice(0, 5).map((entry) => entry.signal));
  renderSignalList(els.weeklySignalsList, topSignalsThisWeek(entries));
  els.patternHighlight.textContent = buildPatternHighlight(entries);
  els.effectiveResponse.textContent = buildEffectiveResponse(entries);
}

function renderSignalList(container, signals) {
  container.innerHTML = "";
  if (!signals.length) {
    const li = document.createElement("li");
    li.textContent = "No signals yet.";
    container.appendChild(li);
    return;
  }

  signals.forEach((signal) => {
    const li = document.createElement("li");
    li.textContent = signal;
    container.appendChild(li);
  });
}

function renderEntries() {
  const filtered = getFilteredEntries();
  els.entriesList.innerHTML = "";
  els.resultsCount.textContent = String(filtered.length);

  if (!filtered.length) {
    els.emptyState.style.display = "block";
    return;
  }

  els.emptyState.style.display = "none";

  filtered.forEach((entry) => {
    const fragment = els.template.content.cloneNode(true);
    const card = fragment.querySelector(".entry-card");

    fragment.querySelector(".entry-time").textContent = `${entry.date} · ${entry.time}`;
    fragment.querySelector(".entry-meta").textContent = `${entry.channel} · ${entry.topicType}`;
    fragment.querySelector(".entry-state").textContent = entry.state;
    fragment.querySelector(".entry-response").textContent = entry.responseMode;
    fragment.querySelector(".entry-signal").textContent = entry.signal;

    const notesEl = fragment.querySelector(".entry-notes");
    const notesBlock = fragment.querySelector(".notes-block");

    if (entry.notes) {
      notesEl.textContent = entry.notes;
      notesBlock.style.display = "block";
    }

    const outcomeBadge = fragment.querySelector(".outcome-badge");
    outcomeBadge.textContent = entry.outcome;
    outcomeBadge.classList.add(`outcome-${entry.outcome.toLowerCase()}`);

    fillTags(fragment.querySelector(".state-tags-row"), entry.stateTags);
    fillTags(fragment.querySelector(".friction-tags-row"), entry.frictionTypes);

    fragment.querySelector(".edit-btn").addEventListener("click", () => startEdit(entry.id));
    fragment.querySelector(".delete-btn").addEventListener("click", () => deleteEntry(entry.id));

    card.dataset.id = entry.id;
    els.entriesList.appendChild(fragment);
  });
}

function fillTags(container, items) {
  container.innerHTML = "";
  items.forEach((item) => {
    const span = document.createElement("span");
    span.className = "mini-tag";
    span.textContent = item;
    container.appendChild(span);
  });
}

function getFilteredEntries() {
  const filterDate = els.filterDate.value;
  const filterChannel = els.filterChannel.value;
  const filterFriction = els.filterFriction.value;
  const filterOutcome = els.filterOutcome.value;
  const filterResponse = els.filterResponse.value;
  const search = els.searchInput.value.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filterDate && entry.date !== filterDate) return false;
    if (filterChannel && entry.channel !== filterChannel) return false;
    if (filterFriction && !entry.frictionTypes.includes(filterFriction)) return false;
    if (filterOutcome && entry.outcome !== filterOutcome) return false;
    if (filterResponse && entry.responseMode !== filterResponse) return false;

    if (search) {
      const haystack = [
        entry.signal,
        entry.notes,
        entry.topicType,
        entry.channel,
        entry.state,
        entry.responseMode,
        entry.outcome,
        ...(entry.frictionTypes || []),
        ...(entry.stateTags || [])
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(search)) return false;
    }

    return true;
  });
}

function buildOutcomeMix(dayEntries) {
  if (!dayEntries.length) return "0% / 0% / 0%";

  const improved = percentage(dayEntries.filter((e) => e.outcome === "Improved").length, dayEntries.length);
  const stable = percentage(dayEntries.filter((e) => e.outcome === "Stable").length, dayEntries.length);
  const worse = percentage(dayEntries.filter((e) => e.outcome === "Worse").length, dayEntries.length);

  return `${improved}% / ${stable}% / ${worse}%`;
}

function percentage(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

function mostCommon(items) {
  if (!items.length) return "";
  const countMap = new Map();
  items.forEach((item) => countMap.set(item, (countMap.get(item) || 0) + 1));

  let topItem = "";
  let topCount = 0;

  countMap.forEach((count, item) => {
    if (count > topCount) {
      topItem = item;
      topCount = count;
    }
  });

  return topItem;
}

function buildPatternHighlight(allEntries) {
  const last14 = entriesWithinDays(allEntries, 14);
  if (last14.length < 3) return "No repeated pattern yet.";

  const pairCount = new Map();

  last14.forEach((entry) => {
    entry.frictionTypes.forEach((friction) => {
      const key = `${friction}__${entry.responseMode}`;
      pairCount.set(key, (pairCount.get(key) || 0) + 1);
    });
  });

  let topPair = null;
  let topCount = 0;

  pairCount.forEach((count, key) => {
    if (count > topCount) {
      topPair = key;
      topCount = count;
    }
  });

  if (!topPair || topCount < 2) return "No repeated pattern yet.";

  const [friction, response] = topPair.split("__");
  return `${friction} paired with ${response} appeared ${topCount} times in the last 14 days.`;
}

function buildEffectiveResponse(allEntries) {
  const last30 = entriesWithinDays(allEntries, 30);
  if (last30.length < 4) return "Not enough data yet.";

  const summary = new Map();

  last30.forEach((entry) => {
    if (!summary.has(entry.responseMode)) {
      summary.set(entry.responseMode, { total: 0, improved: 0 });
    }
    const row = summary.get(entry.responseMode);
    row.total += 1;
    if (entry.outcome === "Improved") row.improved += 1;
  });

  let best = null;

  summary.forEach((value, response) => {
    if (value.total < 2) return;
    const rate = value.improved / value.total;
    if (!best || rate > best.rate) {
      best = { response, rate, total: value.total };
    }
  });

  if (!best) return "Not enough repeat-response data yet.";

  return `${best.response} has the highest improved rate over the last 30 days (${Math.round(best.rate * 100)}% across ${best.total} entries).`;
}

function topSignalsThisWeek(allEntries) {
  const weekly = entriesWithinDays(allEntries, 7);
  if (!weekly.length) return [];

  const signalCounts = new Map();

  weekly.forEach((entry) => {
    const key = entry.signal.trim();
    signalCounts.set(key, (signalCounts.get(key) || 0) + 1);
  });

  return Array.from(signalCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([signal, count]) => (count > 1 ? `${signal} (${count})` : signal));
}

function entriesWithinDays(allEntries, days) {
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));

  return allEntries.filter((entry) => {
    const entryDate = new Date(`${entry.date}T00:00:00`);
    return entryDate >= cutoff;
  });
}

function startEdit(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) return;

  editingId = id;
  els.formTitle.textContent = "Edit Interaction";
  els.cancelEditBtn.classList.remove("hidden");

  els.entryId.value = entry.id;
  els.date.value = entry.date;
  els.time.value = entry.time;
  els.channel.value = entry.channel;
  els.state.value = entry.state;
  els.topicType.value = entry.topicType;
  els.responseMode.value = entry.responseMode;
  els.outcome.value = entry.outcome;
  els.signal.value = entry.signal;
  els.notes.value = entry.notes || "";

  setCheckedValues("stateTags", entry.stateTags || []);
  setCheckedValues("frictionTypes", entry.frictionTypes || []);

  focusQuickAdd();
}

function setCheckedValues(groupName, values) {
  document.querySelectorAll(`input[name="${groupName}"]`).forEach((input) => {
    input.checked = values.includes(input.value);
  });
}

function cancelEdit() {
  editingId = null;
  els.formTitle.textContent = "Quick Add Interaction";
  els.cancelEditBtn.classList.add("hidden");
  resetForm(true);
}

function resetForm(resetDateTime = false) {
  els.form.reset();
  editingId = null;
  els.entryId.value = "";
  els.formTitle.textContent = "Quick Add Interaction";
  els.cancelEditBtn.classList.add("hidden");

  document.querySelectorAll('input[name="stateTags"], input[name="frictionTypes"]').forEach((input) => {
    input.checked = false;
  });

  if (resetDateTime) {
    setDefaultDateTime();
    els.channel.value = "In Person";
    els.state.value = "Regulated";
    els.topicType.value = "Logistics";
    els.responseMode.value = "Engage";
    els.outcome.value = "Stable";
  }
}

function deleteEntry(id) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) return;

  const confirmed = window.confirm(`Delete this snapshot?\n\n${entry.date} ${entry.time} · ${entry.signal}`);
  if (!confirmed) return;

  entries = entries.filter((item) => item.id !== id);
  saveEntries();
  renderApp();

  if (editingId === id) {
    cancelEdit();
  }
}

function clearFilters() {
  els.filterDate.value = "";
  els.filterChannel.value = "";
  els.filterFriction.value = "";
  els.filterOutcome.value = "";
  els.filterResponse.value = "";
  els.searchInput.value = "";
  renderApp();
}

function focusQuickAdd() {
  els.quickAddSection.scrollIntoView({ behavior: "smooth", block: "start" });
  setTimeout(() => els.signal.focus(), 220);
}

function exportJson() {
  const dataStr = JSON.stringify(entries, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = formatDateInput(new Date());
  a.href = url;
  a.download = `relationship-regulator-${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(String(e.target.result));
      if (!Array.isArray(parsed)) throw new Error("Invalid format.");

      const normalized = parsed
        .map(normalizeImportedEntry)
        .filter(Boolean);

      if (!normalized.length) throw new Error("No valid entries found.");

      const shouldMerge = confirm(`Import ${normalized.length} entries? This will merge with existing data.`);
      if (!shouldMerge) return;

      const merged = new Map(entries.map((entry) => [entry.id, entry]));
      normalized.forEach((entry) => merged.set(entry.id, entry));
      entries = Array.from(merged.values()).sort(sortNewestFirst);

      saveEntries();
      renderApp();
      alert("Import complete.");
    } catch (error) {
      alert("Import failed. Please use a valid Relationship Regulator JSON export.");
      console.error(error);
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function normalizeImportedEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  if (!entry.date || !entry.time || !entry.signal) return null;

  return {
    id: entry.id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: entry.updatedAt || new Date().toISOString(),
    date: entry.date,
    time: entry.time,
    channel: CHANNEL_OPTIONS.includes(entry.channel) ? entry.channel : "Other",
    state: STATE_OPTIONS.includes(entry.state) ? entry.state : "Neutral",
    stateTags: Array.isArray(entry.stateTags) ? entry.stateTags.filter((x) => STATE_TAG_OPTIONS.includes(x)) : [],
    topicType: TOPIC_OPTIONS.includes(entry.topicType) ? entry.topicType : "Other",
    frictionTypes: Array.isArray(entry.frictionTypes) ? entry.frictionTypes.filter((x) => FRICTION_OPTIONS.includes(x)) : ["Other"],
    responseMode: RESPONSE_OPTIONS.includes(entry.responseMode) ? entry.responseMode : "Clarify",
    outcome: OUTCOME_OPTIONS.includes(entry.outcome) ? entry.outcome : "Unchanged",
    signal: String(entry.signal).trim().slice(0, 140),
    notes: entry.notes ? String(entry.notes).trim().slice(0, 240) : ""
  };
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort(sortNewestFirst);
  } catch (error) {
    console.error("Load failed:", error);
    return [];
  }
}

function saveEntries() {
  entries.sort(sortNewestFirst);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function sortNewestFirst(a, b) {
  const aValue = `${a.date}T${a.time}`;
  const bValue = `${b.date}T${b.time}`;
  return bValue.localeCompare(aValue);
}

function formatDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTimeInput(date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}