"use strict";

const length = 4;
const attempts = 10;
const board = document.querySelector("#board");
const keyboard = document.querySelector("#keyboard");
const status = document.querySelector("#status");
const rules = document.querySelector("#rules");
const welcome = document.querySelector("#welcome");
const gameScreen = document.querySelector("#game");
let game = makePuzzle();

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
  let answer = String(1 + Math.floor(Math.random() * 9));
  const available = Array.from("0123456789").filter(digit => digit !== answer);
  while (answer.length < length) {
    const index = Math.floor(Math.random() * available.length);
    answer += available.splice(index, 1)[0];
  }
  return { answer, guesses: [], draft: "", message: "" };
}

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
  const feedback = game.message || "Guess " + (game.guesses.length + 1) + " of " + attempts;
  if (status.textContent !== feedback) status.textContent = feedback;
}

function play(key) {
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
  document.querySelector("#game-controls").hidden = false;
  document.querySelector("#game-title").focus();
});

document.querySelector("#new").addEventListener("click", () => {
  game = makePuzzle();
  render();
});
document.querySelector("#help").addEventListener("click", () => rules.showModal());
document.addEventListener("keydown", event => {
  if (gameScreen.hidden || rules.open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Enter" && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible")) return;
  if (/^[0-9]$/.test(event.key) || event.key === "Backspace" || event.key === "Enter") {
    event.preventDefault();
    play(event.key);
  }
});
render();



