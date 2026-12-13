// Trace a loop on a four-column board. Each turn rotates the piece clockwise.
const board = document.querySelector('.board');
const hint = document.querySelector('.feedback');
const again = document.querySelector('.again');
const reveal = document.querySelector('.reveal');
const prompt = hint.textContent;
const rounds = [
  // Start cell, steps per move, repetitions
  [0, 2, 3], [5, 2, 2], [0, 3, 3], [4, 2, 2], [0, 3, 2], [1, 2, 3],
];
let round = 0;
let path;

function coordinate(index) {
  return 'ABCD'[index % 4] + (1 + Math.floor(index / 4));
}

function start() {
  const [origin, steps, turns] = rounds[round % rounds.length];
  path = [origin];
  for (const direction of [1, 4, -1].slice(0, turns)) {
    for (let i = 0; i < steps; i++) path.push(path.at(-1) + direction);
  }
  document.getElementById('origin').textContent = coordinate(origin);
  document.getElementById('steps').textContent = steps;
  document.getElementById('turns').textContent = turns;
  hint.textContent = prompt;
  again.hidden = true;
  reveal.hidden = false;
  board.replaceChildren();
  for (let i = 0; i < 16; i++) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.textContent = coordinate(i);
    if (i === origin) cell.className = 'origin';
    cell.addEventListener('click', () => guess(i));
    board.append(cell);
  }
  if (round) board.children[origin].focus({ preventScroll: true });
}

function guess(i) {
  if (i === path.at(-1)) {
    showPath(hint.dataset.win);
    return;
  }
  const firstTurn = path[rounds[round % rounds.length][1]];
  hint.textContent = coordinate(i) + ' · ' + hint.dataset.retry + ' ' + coordinate(firstTurn) + '.';
  board.children[firstTurn].classList.add('turn');
}

function showPath(message) {
  for (const cell of board.children) cell.disabled = true;
  path.forEach((position, step) => {
    const tile = board.children[position];
    tile.style.transitionDelay = step * 110 + 'ms';
    tile.className = 'visited';
    const direction = path[step + 1] - position;
    tile.dataset.direction = ({ 1: '→', 4: '↓', '-1': '←' })[direction] || '●';
  });
  hint.textContent = message + ' ' + path.map(coordinate).join(' → ');
  reveal.hidden = true;
  again.hidden = false;
  again.focus({ preventScroll: true });
}

reveal.addEventListener('click', () => showPath(hint.dataset.path));
again.addEventListener('click', () => { round++; start(); });
start();
