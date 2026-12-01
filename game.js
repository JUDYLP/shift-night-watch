"use strict";

const shiftLength = 7;
const systems = {
  oxygen: { name: "Oxygen", capacity: 5, unit: "reserve" },
  beacon: { name: "Beacon", capacity: 2, unit: "bursts", deadline: 4 },
  cargo: { name: "Cargo", capacity: 3, unit: "locks", deadline: 7 },
};
const objectives = ["beacon", "cargo"];
const keys = { 1: "oxygen", 2: "beacon", 3: "cargo" };

const byId = (id) => document.getElementById(id);
const cards = [...document.querySelectorAll("[data-system]")];

const deviceButtons = [...document.querySelectorAll("[data-device]")];

const confirmButton = byId("confirm");
const restartButton = byId("restart");
const restartEnd = byId("restart-end");
const soundButton = byId("sound");
const command = byId("command");

let committed;
let selected;
let lastEffects;

function freshShift() {
  return { turn: 0, oxygen: 4, beacon: 0, cargo: 0, route: null, result: null };
}

function advance(state, route) {
  const next = {
    ...state,
    turn: state.turn + 1,
    oxygen: Math.min(systems.oxygen.capacity, state.oxygen + (route === "oxygen" ? 3 : -1)),
    route,
  };
  if (objectives.includes(route)) {
    next[route] = Math.min(systems[route].capacity, state[route] + 1);
  }

  const missed = objectives.find((id) => next.turn === systems[id].deadline && next[id] < systems[id].capacity);
  let deadlineDetail;
  if (missed) {
    const { name, capacity, unit, deadline } = systems[missed];
    deadlineDetail = name + " needs " + capacity + " " + unit + " by the end of turn " + deadline +
      ". You reached " + next[missed] + "/" + capacity + ".";
  }
  if (next.oxygen === 0) {
    next.result = {
      tone: "lost",
      title: "Oxygen depleted",
      detail: "Oxygen must stay above 0 every turn. The reserve reached 0 on turn " + next.turn +
        "." + (deadlineDetail ? " " + deadlineDetail : ""),
    };
  } else if (missed) {
    next.result = {
      tone: "lost",
      title: systems[missed].name + " deadline missed",
      detail: deadlineDetail,
    };
  } else if (next.turn === shiftLength) {
    next.result = {
      tone: "won",
      title: "Shift complete",
      detail: "You made it to morning with air left, the signal sent, and the cargo secure.",
    };
  }
  return next;
}

function describeEffects(before, after) {
  const order = [after.route, ...Object.keys(systems).filter((id) => id !== after.route)];
  return order.filter((id) => id === after.route || before[id] !== after[id]).map((id) => {
    const change = after[id] - before[id];
    const delta = change < 0 ? "−" + Math.abs(change) : "+" + change;
    const full = change === 0 && after[id] === systems[id].capacity ? " (full)" : "";
    return systems[id].name + " " + delta + full;
  }).join(" · ");
}

function outcomeMessage(state) {
  if (state.oxygen === 0) return "Oxygen reached 0 on turn " + state.turn + " and must stay above 0.";
  const missed = objectives.find((id) => state.turn === systems[id].deadline && state[id] < systems[id].capacity);
  if (missed) {
    const { name, capacity, unit, deadline } = systems[missed];
    return name + " had " + state[missed] + " of " + capacity + " required " + unit + " at the end of turn " + deadline + ".";
  }
  return "The signal is out, the cargo is secure, and you have air to spare.";
}

function render(previous = null) {
  const preview = selected ? advance(committed, selected) : null;
  const result = committed.result;
  document.body.dataset.reserve = String(committed.oxygen);
  document.body.dataset.low = String(committed.oxygen === 1);
  document.body.dataset.preview = String(Boolean(preview));
  document.body.dataset.result = result?.tone ?? "";
  document.body.dataset.deadline = String(!result && objectives.some((id) =>
    committed.turn + 1 === systems[id].deadline && committed[id] < systems[id].capacity));
  byId("watch-status").textContent = result ? result.title : committed.oxygen === 1 ? "Low oxygen" : "Watch active";
  byId("clock").textContent = String(committed.turn).padStart(2, "0") + " / " + String(shiftLength).padStart(2, "0");
  byId("last-system").textContent = committed.route ? systems[committed.route].name : "None";
  byId("next-system").textContent = selected ? systems[selected].name : "None";
  for (const card of cards) {
    const id = card.dataset.system;
    card.setAttribute("aria-pressed", String(id === selected));
    card.disabled = Boolean(result);
    const delta = preview ? preview[id] - committed[id] : 0;
    card.dataset.change = delta < 0 ? "down" : delta > 0 ? "up" : "";
    byId(id + "-value").textContent = committed[id] + "/" + systems[id].capacity;
    const segments = card.querySelectorAll(".segments i");
    segments.forEach((segment, index) => {
      const newlyLit = previous && index >= previous[id] && index < committed[id];
      segment.classList.toggle("ghost-loss", delta < 0 && index >= preview[id] && index < committed[id]);
      segment.classList.toggle("ghost-gain", delta > 0 && index >= committed[id] && index < preview[id]);
      segment.classList.toggle("lit", index < committed[id]);
      segment.classList.toggle("new", Boolean(newlyLit));
      if (newlyLit) segment.style.setProperty("--step", (index - previous[id]) * 0.065 + "s");
    });
    byId(id + "-projection").hidden = delta === 0;
    byId(id + "-next").textContent = delta ? preview[id] + "/" + systems[id].capacity : "";
  }
  for (const button of deviceButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.device === selected));
    button.disabled = Boolean(result);
  }
  window.renderScene(committed, preview, previous);
  confirmButton.hidden = Boolean(result);
  confirmButton.disabled = !preview;
  restartEnd.hidden = !result;

  let title = "Turn " + (committed.turn + 1) + " · Awaiting route";
  let effects = "Select a system. No turn is spent until you confirm.";
  let detail = "";
  let tone = "";
  if (result) {
    title = result.title;
    effects = lastEffects;
    detail = outcomeMessage(committed);
    tone = result.tone;
  } else if (preview) {
    title = "Turn " + preview.turn + " preview · " + systems[selected].name;
    effects = describeEffects(committed, preview);
    if (preview.result?.tone === "lost") {
      detail = "Would end shift: " + outcomeMessage(preview);
      tone = "warning";
    } else if (preview.result?.tone === "won") {
      detail = "This route brings the shift to dawn.";
    }
  } else if (committed.route) {
    title = "Turn " + committed.turn + " confirmed · " + systems[committed.route].name;
    effects = lastEffects;
  }
  command.dataset.tone = tone;
  command.dataset.phase = result ? "ended" : preview ? "preview" : committed.route ? "confirmed" : "ready";
  confirmButton.setAttribute("aria-label", preview ? "Confirm " + systems[selected].name + ", turn " + preview.turn : "Confirm");
  byId("status-title").textContent = title;
  byId("status-effects").textContent = effects;
  byId("status-detail").textContent = detail;
  byId("status-detail").hidden = !detail;
}

function selectRoute(route) {
  if (committed.result || selected === route) return;
  selected = route;
  shiftAudio.play(route ? "select" : "cancel");
  render();
}

function confirmRoute() {
  if (!selected || committed.result) return;
  const previous = committed;
  committed = advance(previous, selected);
  lastEffects = describeEffects(previous, committed);
  selected = null;
  render(previous);
  shiftAudio.play("confirm", committed.route);
  if (committed.oxygen === 1 && previous.oxygen !== 1) shiftAudio.play("low");
  if (committed.result) {
    shiftAudio.play(committed.result.tone);
    byId("debrief-title").textContent = committed.result.title;
    byId("debrief-detail").textContent = committed.result.detail;
    byId("debrief").showModal();
    return;
  }
  command.focus({ preventScroll: true });
}

function restartShift(moveFocus = false) {
  if (byId("debrief").open) byId("debrief").close();
  shiftAudio.clearCues();
  committed = freshShift();
  selected = null;
  lastEffects = "";
  render();
  if (moveFocus) cards[0].focus();
}

function renderSound() {
  soundButton.disabled = !shiftAudio.supported;
  soundButton.textContent = shiftAudio.enabled ? "Sound on" : "Sound off";
  soundButton.setAttribute("aria-pressed", String(shiftAudio.enabled));
}

for (const card of cards) card.addEventListener("click", () => selectRoute(card.dataset.system));
for (const button of deviceButtons) button.addEventListener("click", () => selectRoute(button.dataset.device));
confirmButton.addEventListener("click", confirmRoute);
restartButton.addEventListener("click", () => restartShift(true));
byId("report-restart").addEventListener("click", () => restartShift(true));
restartEnd.addEventListener("click", () => restartShift(true));
soundButton.addEventListener("click", () => {
  shiftAudio.toggle();
  renderSound();
});

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (event.key === "Enter" && event.repeat) {
    event.preventDefault();
    return;
  }
  // Native button activation selects a scene device or activates Confirm.
  if (event.key === "Enter" && (deviceButtons.includes(event.target) || event.target === confirmButton)) return;
  if (Object.hasOwn(keys, event.key)) {
    event.preventDefault();
    if (committed.result) return;
    const route = keys[event.key];
    selectRoute(route);
    cards.find((card) => card.dataset.system === route).focus();
  } else if (event.key === "Escape" && !committed.result) {
    if (!selected && !event.repeat) shiftAudio.play("cancel");
    selectRoute(null);
  } else if (event.key === "Enter" && !selected && !committed.result &&
      !event.target.closest("button")) {
    event.preventDefault();
    shiftAudio.play("cancel");
  } else if (event.key === "Enter" && selected && ![restartButton, soundButton, restartEnd].includes(event.target)) {
    event.preventDefault();
    confirmRoute();
  }
});


renderSound();
restartShift();
