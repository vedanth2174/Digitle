const DAY_MS = 86_400_000;
const codeDate = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

function answerForDay(day) {
  const elapsed = Math.floor(Date.parse(day) / DAY_MS);
  // Visit each of the 9 × 9 × 8 × 7 valid codes once before repeating.
  let index = ((elapsed * 173 + 947) % 4536 + 4536) % 4536;
  const first = String(1 + Math.floor(index / 504));
  const available = Array.from("0123456789").filter(digit => digit !== first);
  index %= 504;
  let answer = first;
  for (const groupSize of [56, 7, 1]) {
    answer += available.splice(Math.floor(index / groupSize), 1)[0];
    index %= groupSize;
  }
  return answer;
}

function outcome(guesses) {
  if (guesses.at(-1)?.inPlace === 4) return "solved";
  return guesses.length === 10 ? "missed" : "in progress";
}

function streaks(history, today) {
  const solved = Object.keys(history).filter(day => outcome(history[day]) === "solved").sort();
  let best = 0;
  let run = 0;
  let previous = -Infinity;
  for (const day of solved) {
    const time = Date.parse(day);
    run = time - previous === DAY_MS ? run + 1 : 1;
    best = Math.max(run, best);
    previous = time;
  }
  const elapsed = Date.parse(today) - previous;
  return { best, current: elapsed === 0 || (elapsed === DAY_MS && outcome(history[today] || []) !== "missed") ? run : 0 };
}

function readHistory() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}

function saveHistory() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(history));
  } catch {
    // The current page remains playable when browser storage is unavailable.
  }
}
