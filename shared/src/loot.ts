/**
 * Where the two loot bags drop this round. Random, but always fair:
 *  1. far from BOTH dens        (at least 28% of the den-to-den walk)
 *  2. far from EACH OTHER       (at least 45% of it)
 *  3. equal total work for both teams (within 5%)
 * All distances are real walking routes around walls, not straight lines.
 */
import type { Point, Rect } from "./map";

interface LootMap { width: number; height: number; dens: { blue: Rect; green: Rect } }
export const LOOT_RULES = { fromDen: 0.28, apart: 0.45, balance: 0.05 };

export function makeLootPicker(map: LootMap, isBlocked: (x: number, y: number, r: number) => boolean, avoid: readonly Rect[] = []) {
  const CELL = 30;
  const cols = Math.floor(map.width / CELL);
  const rows = Math.floor(map.height / CELL);
  const at = (i: number): Point => ({ x: (i % cols) * CELL + CELL / 2, y: Math.floor(i / cols) * CELL + CELL / 2 });
  const free = new Uint8Array(cols * rows);
  const roomy: number[] = [];
  for (let i = 0; i < free.length; i++) {
    const p = at(i);
    if (isBlocked(p.x, p.y, 23)) continue;
    free[i] = 1;
    // Loot needs elbow room, and never lands on a live train track.
    if (!isBlocked(p.x, p.y, 40) && !avoid.some((r) => p.x > r.x - 40 && p.x < r.x + r.w + 40 && p.y > r.y && p.y < r.y + r.h)) roomy.push(i);
  }

  /** Walking distance from one cell to every other (-1 = unreachable). */
  const walkFrom = (p: Point): Float32Array => {
    const d = new Float32Array(cols * rows).fill(-1);
    const start = Math.floor(p.y / CELL) * cols + Math.floor(p.x / CELL);
    const buckets: number[][] = [[start]];
    for (let cost = 0; cost < buckets.length; cost++) {
      for (const i of buckets[cost] ?? []) {
        if (d[i] >= 0) continue;
        d[i] = (cost * CELL) / 5;
        const c = i % cols;
        const r = Math.floor(i / cols);
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if ((!dr && !dc) || c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue;
            const j = (r + dr) * cols + c + dc;
            if (!free[j] || d[j] >= 0 || (dr && dc && (!free[r * cols + c + dc] || !free[(r + dr) * cols + c]))) continue;
            (buckets[cost + (dr && dc ? 7 : 5)] ??= []).push(j);
          }
        }
      }
    }
    return d;
  };

  const centre = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const fromBlue = walkFrom(centre(map.dens.blue));
  const fromGreen = walkFrom(centre(map.dens.green));
  const greenDen = centre(map.dens.green);
  const full = fromBlue[Math.floor(greenDen.y / CELL) * cols + Math.floor(greenDen.x / CELL)];
  const spots = roomy.filter((i) => fromBlue[i] >= full * LOOT_RULES.fromDen && fromGreen[i] >= full * LOOT_RULES.fromDen);
  const lean = (i: number) => fromBlue[i] - fromGreen[i];

  return (random: () => number): { north: Point; south: Point; apart: number } => {
    for (let tries = 0; tries < 200; tries++) {
      const a = spots[Math.floor(random() * spots.length)];
      const walk = walkFrom(at(a));
      const ok = spots.filter((b) => walk[b] >= full * LOOT_RULES.apart && Math.abs(lean(a) + lean(b)) <= 2 * full * LOOT_RULES.balance);
      if (!ok.length) continue;
      const b = ok[Math.floor(random() * ok.length)];
      return { north: at(a), south: at(b), apart: walk[b] };
    }
    throw new Error("No fair loot spots on this map");
  };
}
