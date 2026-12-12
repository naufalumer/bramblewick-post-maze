// Pure maze logic for Bramblewick Post: seeded generation, solving and
// placement. No DOM, no three.js, so the same module runs in the browser
// game and in the headless solvability tests.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

// Recursive-backtracker maze with a few loops knocked through so a wrong
// turn is a detour, not a dead stop. Every cell is reachable by construction.
export function generateMaze(cols, rows, seed, loopChance = 0.08) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.cell && !o.cell.seen);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    cur.walls[pick.d.wall] = false;
    pick.cell.walls[pick.d.opp] = false;
    pick.cell.seen = true;
    stack.push(pick.cell);
  }
  for (const cell of cells) {
    for (const d of DIRS) {
      const n = at(cell.x + d.dx, cell.y + d.dy);
      if (n && cell.walls[d.wall] && rng() < loopChance) {
        cell.walls[d.wall] = false;
        n.walls[d.opp] = false;
      }
    }
  }
  return { cols, rows, cells, at };
}

export function neighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const n = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n) out.push(n);
  }
  return out;
}

// Breadth-first shortest path; returns an array of cells or null.
export function solve(maze, from, to) {
  const key = (c) => c.y * maze.cols + c.x;
  const prev = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const n of neighbours(maze, cur)) {
      if (!prev.has(key(n))) {
        prev.set(key(n), cur);
        queue.push(n);
      }
    }
  }
  if (!prev.has(key(to))) return null;
  const path = [];
  let cur = to;
  while (cur) {
    path.push(cur);
    cur = prev.get(key(cur));
  }
  return path.reverse();
}

export function distances(maze, from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(maze, cur)) {
      if (!dist.has(n)) {
        dist.set(n, dist.get(cur) + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

// Pick spread-out cells for letters, keys and hazards: far from the start,
// far from each other, never on the exit cell.
export function pickSpots(maze, start, exit, count, seed, minDist = 4) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const dist = distances(maze, start);
  const pool = maze.cells
    .filter((c) => c !== start && c !== exit && (dist.get(c) ?? 0) >= minDist)
    .sort(() => rng() - 0.5);
  const chosen = [];
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (chosen.every((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= 3)) {
      chosen.push(cell);
    }
  }
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}

export const LEVELS = [
  { name: 'Dawn Lane', cols: 9, rows: 9, letters: 2, keys: 0, beetles: 0, puddles: 2, thorns: 0, theme: 'dawn' },
  { name: 'Clover Court', cols: 11, rows: 9, letters: 3, keys: 1, beetles: 1, puddles: 3, thorns: 2, theme: 'spring' },
  { name: 'Puddlewick Row', cols: 11, rows: 11, letters: 3, keys: 1, beetles: 1, puddles: 6, thorns: 3, theme: 'spring' },
  { name: 'Amber Hollow', cols: 13, rows: 11, letters: 4, keys: 1, beetles: 2, puddles: 4, thorns: 5, theme: 'autumn' },
  { name: 'Lantern Steps', cols: 13, rows: 13, letters: 4, keys: 2, beetles: 2, puddles: 5, thorns: 6, theme: 'dusk' },
  { name: 'Frostberry Maze', cols: 15, rows: 13, letters: 5, keys: 2, beetles: 3, puddles: 4, thorns: 7, theme: 'frost' },
  { name: 'Firefly Hollow', cols: 15, rows: 15, letters: 5, keys: 2, beetles: 3, puddles: 6, thorns: 8, theme: 'night' },
  { name: 'The Long Hedge', cols: 17, rows: 15, letters: 6, keys: 2, beetles: 4, puddles: 7, thorns: 10, theme: 'autumn' },
  { name: 'Moonpost Garden', cols: 17, rows: 17, letters: 6, keys: 3, beetles: 4, puddles: 8, thorns: 12, theme: 'night' },
  { name: 'Bramblewick Final Round', cols: 19, rows: 17, letters: 7, keys: 3, beetles: 5, puddles: 9, thorns: 14, theme: 'dawn' },
];

// Build one level's full layout. Doors sit on the solution path and their
// keys are placed on the start side of each door, so a level can always be
// finished: collect letters in any order, take each key, open its door.
export function buildLevel(index, seed) {
  const spec = LEVELS[index % LEVELS.length];
  const maze = generateMaze(spec.cols, spec.rows, seed + index * 7919);
  const start = maze.at(0, spec.rows - 1);
  const exit = maze.at(spec.cols - 1, 0);
  const solution = solve(maze, start, exit);
  const doors = [];
  if (spec.keys > 0 && solution && solution.length > 8) {
    for (let i = 0; i < spec.keys; i++) {
      const atIdx = Math.floor(((i + 1) * solution.length) / (spec.keys + 1));
      const a = solution[atIdx];
      const b = solution[atIdx + 1];
      if (a && b) doors.push({ a, b, open: false });
    }
  }
  const blocked = new Set(doors.flatMap((d) => [d.a, d.b]));
  const spots = pickSpots(maze, start, exit, spec.letters + spec.keys + spec.puddles + spec.thorns + spec.beetles + 6, seed + index * 104729)
    .filter((c) => !blocked.has(c));
  let cursor = 0;
  const take = (n) => spots.slice(cursor, (cursor += n));
  const letters = take(spec.letters);
  // Keys must be reachable without passing their own door: keep every key in
  // the region reachable from the start with all doors shut.
  const edgeKey = (p, q) => [p, q]
    .sort((a, b) => a.y * 100 + a.x - (b.y * 100 + b.x))
    .map((c) => `${c.x},${c.y}`)
    .join('-');
  const doorEdges = new Set(doors.map((d) => edgeKey(d.a, d.b)));
  const reachable = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.pop();
    for (const n of neighbours(maze, cur)) {
      const edge = edgeKey(cur, n);
      if (doorEdges.has(edge) || reachable.has(n)) continue;
      reachable.add(n);
      queue.push(n);
    }
  }
  const used = new Set([...letters, ...blocked, start, exit]);
  const dist = distances(maze, start);
  const fallback = maze.cells
    .filter((c) => !used.has(c) && (dist.get(c) ?? 0) >= 2)
    .sort((a, b) => (dist.get(b) ?? 0) - (dist.get(a) ?? 0));
  const fill = (pool, n) => {
    const out = [];
    for (const c of [...pool, ...fallback]) {
      if (out.length >= n) break;
      if (used.has(c) || out.includes(c)) continue;
      out.push(c);
      used.add(c);
    }
    return out;
  };
  const keyPool = spots.slice(cursor).filter((c) => reachable.has(c));
  const keyFallback = fallback.filter((c) => reachable.has(c));
  const keys = [];
  for (const c of [...keyPool, ...keyFallback]) {
    if (keys.length >= spec.keys) break;
    if (used.has(c) || keys.includes(c)) continue;
    keys.push(c);
    used.add(c);
  }
  const rest = spots.slice(cursor);
  return {
    spec,
    maze,
    start,
    exit,
    solution,
    doors,
    letters,
    keys,
    puddles: fill(rest, spec.puddles),
    thorns: fill(rest, spec.thorns),
    beetleHomes: fill(rest, spec.beetles),
  };
}
