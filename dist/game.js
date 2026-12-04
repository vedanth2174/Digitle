"use strict";

const length = 4;
const attempts = 10;
const board = document.querySelector("#board");
const keyboard = document.querySelector("#keyboard");
const status = document.querySelector("#status");
const rules = document.querySelector("#rules");
const welcome = document.querySelector("#welcome");
const gameScreen = document.querySelector("#game");
let accountId = null;
let storageKey = "digitle.daily.guest";
let history = readHistory();
let day = codeDate();
let game = makePuzzle();

function preferSynced(local, remote) {
  if (outcome(local) === "solved") return outcome(remote) === "solved";
  return outcome(remote) === "solved" || remote.length >= local.length;
}

window.addEventListener("digitle-synced", event => {
  const { userId, day: syncedDay, guesses } = event.detail;
  if (userId !== accountId || !Array.isArray(guesses) ||
      !preferSynced(history[syncedDay] || [], guesses)) return;
  history[syncedDay] = guesses;
  saveHistory();
  if (syncedDay === day) {
    game.guesses = guesses;
    render();
  }
});

function scoreGuess(guess, answer) {
  let correct = 0;
  let inPlace = 0;
  for (let index = 0; index < guess.length; index++) {
    const digit = guess[index];
    if (answer.includes(digit)) correct++;
    if (digit === answer[index]) inPlace++;
  }
  return { correct, inPlace };
}

function makePuzzle() {
  return { answer: answerForDay(day), guesses: history[day] || [], draft: "", message: "" };
}

function refreshDay() {
  const today = codeDate();
  if (today === day) return;
  day = today;
  game = makePuzzle();
  render();
}

window.addEventListener("digitle-account", event => {
  const { userId, records } = event.detail;
  accountId = userId;
  storageKey = "digitle.daily." + (userId || "guest");
  history = readHistory();
  for (const record of records) {
    if (preferSynced(history[record.play_day] || [], record.guesses)) {
      history[record.play_day] = record.guesses;
    }
  }
  saveHistory();
  game = makePuzzle();
  render();
  if (userId) {
    const remote = new Map(records.map(record => [record.play_day, record.guesses]));
    for (const [savedDay, guesses] of Object.entries(history)) {
      const stored = remote.get(savedDay) || [];
      if (!preferSynced(guesses, stored)) {
        window.dispatchEvent(new CustomEvent("digitle-progress", { detail: { userId, day: savedDay, guesses } }));
      }
    }
  }
});

for (const key of [..."1234567890", "Backspace", "Enter"]) {
  const button = document.createElement("button");
  button.textContent = key === "Backspace" ? "Delete" : key;
  if (key === "Backspace") button.className = "action";
  if (key === "Enter") button.className = "action submit";
  button.addEventListener("click", () => play(key));
  keyboard.append(button);
}

function finished() {
  return game.guesses.at(-1)?.inPlace === length || game.guesses.length === attempts;
}

function render() {
  const done = finished();
  board.replaceChildren();
  for (let index = 0; index < attempts; index++) {
    const guess = game.guesses[index];
    const active = index === game.guesses.length && !done;
    const row = board.insertRow();
    if (active) row.className = "current";

    const digits = row.insertCell();
    digits.className = "digits";
    const value = guess?.value || (active ? game.draft : "");
    const tiles = document.createElement("div");
    tiles.className = "tiles";
    tiles.setAttribute("aria-hidden", "true");
    for (let position = 0; position < length; position++) {
      const tile = document.createElement("span");
      tile.className = "tile";
      tile.textContent = value[position] || "";
      tiles.append(tile);
    }
    digits.append(tiles);
    digits.setAttribute("aria-label", value || "Empty guess");

    row.insertCell().textContent = guess?.correct ?? "–";
    row.insertCell().textContent = guess?.inPlace ?? "–";
  }
  const result = outcome(game.guesses);
  const totals = streaks(history, day);
  const date = document.querySelector("#puzzle-date");
  date.dateTime = day;
  date.textContent = day;
  document.querySelector("#daily-result").textContent = result === "solved" ? "Solved today" : result === "missed" ? "Unsolved today" : "Today’s puzzle";
  document.querySelector("#streak").textContent = "Streak: " + totals.current;
  document.querySelector("#best-streak").textContent = "Best: " + totals.best;
  const fallback = result === "solved" ? "Solved in " + game.guesses.length + " of 10 guesses."
    : result === "missed" ? "The code was " + game.answer + "." : "Guess " + (game.guesses.length + 1) + " of " + attempts;
  const feedback = game.message || fallback;
  if (status.textContent !== feedback) status.textContent = feedback;
}

function play(key) {
  refreshDay();
  if (finished()) return;
  game.message = "";
  if (key === "Backspace") {
    game.draft = game.draft.slice(0, -1);
  } else if (key === "Enter") {
    if (game.draft.length !== length) {
      game.message = "Enter four digits.";
    } else if (game.draft.startsWith("0")) {
      game.message = "The first digit must be 1–9.";
    } else if (new Set(game.draft).size !== length) {
      game.message = "Use four different digits.";
    } else {
      const result = scoreGuess(game.draft, game.answer);
      game.guesses.push({ value: game.draft, ...result });
      game.draft = "";
      history[day] = game.guesses;
      saveHistory();
      window.dispatchEvent(new CustomEvent("digitle-progress", { detail: { userId: accountId, day, guesses: [...game.guesses] } }));
      const count = game.guesses.length;
      if (result.inPlace === length) {
        game.message = "Code cracked in " + count + (count === 1 ? " guess!" : " guesses!");
      } else if (finished()) {
        game.message = "The code was " + game.answer + ".";
      } else {
        game.message = result.correct + " correct, " + result.inPlace + " in place. " + (attempts - count) + (count === attempts - 1 ? " try left." : " tries left.");
      }
    }
  } else if (game.draft.length < length) {
    game.draft += key;
  }
  render();
}

const helpContent = document.querySelector("#instructions").cloneNode(true);
helpContent.removeAttribute("id");
helpContent.querySelector("h2").id = "rules-title";
document.querySelector("#dialog-instructions").append(helpContent);

document.querySelector("#start").addEventListener("click", () => {
  welcome.hidden = true;
  gameScreen.hidden = false;
  refreshDay();
  document.querySelector("#game-title").focus();
});

const accountDialog = document.querySelector("#account-dialog");
document.querySelector("#account").addEventListener("click", () => accountDialog.showModal());
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshDay();
});
setInterval(refreshDay, 30_000);
document.querySelector("#help").addEventListener("click", () => rules.showModal());
document.addEventListener("keydown", event => {
  if (gameScreen.hidden || rules.open || accountDialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Enter" && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return;
  if (/^[0-9]$/.test(event.key) || event.key === "Backspace" || event.key === "Enter") {
    event.preventDefault();
    play(event.key);
  }
});
render();



