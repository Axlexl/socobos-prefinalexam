/**
 * Pure Minesweeper logic — no React, no UI.
 * Imported by the screen component to keep concerns separated.
 */

/** Returns indices of all valid neighbours (up to 8) for a given cell. */
export function getNeighbors(index: number, size: number): number[] {
  const row = Math.floor(index / size);
  const col = index % size;
  const result: number[] = [];
  for (let r = row - 1; r <= row + 1; r++) {
    for (let c = col - 1; c <= col + 1; c++) {
      if (r === row && c === col) continue;
      if (r >= 0 && r < size && c >= 0 && c < size) result.push(r * size + c);
    }
  }
  return result;
}

/**
 * Randomly places `count` bombs, guaranteeing `safeIdx` and its neighbours
 * are always bomb-free (first-click safety rule).
 */
export function placeBombs(
  total: number,
  count: number,
  safeIdx: number,
  size: number
): Set<number> {
  const safeZone = new Set([safeIdx, ...getNeighbors(safeIdx, size)]);
  const bombs = new Set<number>();
  const max = Math.min(count, total - safeZone.size);
  while (bombs.size < max) {
    const idx = Math.floor(Math.random() * total);
    if (!safeZone.has(idx)) bombs.add(idx);
  }
  return bombs;
}

/** Counts how many neighbours of `index` are bombs. */
export function adjacentBombCount(
  index: number,
  size: number,
  bombs: Set<number>
): number {
  return getNeighbors(index, size).filter(n => bombs.has(n)).length;
}

/**
 * BFS flood-reveal starting from `startIdx`.
 * Cells with 0 adjacent bombs keep spreading; numbered cells stop.
 */
export function floodReveal(
  startIdx: number,
  size: number,
  bombs: Set<number>,
  alreadyRevealed: Set<number>
): Set<number> {
  const revealed = new Set(alreadyRevealed);
  const queue = [startIdx];
  while (queue.length > 0) {
    const idx = queue.shift()!;
    if (revealed.has(idx) || bombs.has(idx)) continue;
    revealed.add(idx);
    if (adjacentBombCount(idx, size, bombs) === 0) {
      for (const n of getNeighbors(idx, size)) {
        if (!revealed.has(n)) queue.push(n);
      }
    }
  }
  return revealed;
}

/** Classic Minesweeper number colours (1–8). */
export const NUMBER_COLORS: Record<number, string> = {
  1: '#0000FF',
  2: '#007B00',
  3: '#FF0000',
  4: '#00007B',
  5: '#7B0000',
  6: '#007B7B',
  7: '#000000',
  8: '#808080',
};

export type GameStatus = 'idle' | 'playing' | 'won' | 'lost';
