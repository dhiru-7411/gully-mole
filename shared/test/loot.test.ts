import { describe, expect, it } from "vitest";
import { LOOT_RULES, MAP, TEAMS, dist, isBlocked, makeLootPicker } from "../src";

const pick = makeLootPicker(MAP, isBlocked);
const drops = Array.from({ length: 300 }, () => pick(Math.random));
const centre = (t: "blue" | "green") => ({ x: MAP.dens[t].x + MAP.dens[t].w / 2, y: MAP.dens[t].y + MAP.dens[t].h / 2 });

describe("random potli spots (D71)", () => {
  it("are never inside a wall or a den", () => {
    for (const d of drops) {
      for (const p of [d.north, d.south]) {
        expect(isBlocked(p.x, p.y, 22)).toBe(false);
        for (const t of TEAMS) {
          const den = MAP.dens[t];
          expect(p.x > den.x && p.x < den.x + den.w && p.y > den.y && p.y < den.y + den.h).toBe(false);
        }
      }
    }
  });

  it("are far from each other and from both dens", () => {
    const full = MAP.width - MAP.dens.blue.w; // the real walk is at least this long
    for (const d of drops) {
      expect(d.apart).toBeGreaterThanOrEqual(full * LOOT_RULES.apart);
      for (const p of [d.north, d.south]) for (const t of TEAMS) expect(dist(p, centre(t))).toBeGreaterThan(full * 0.2);
    }
  });

  it("change from round to round", () => {
    expect(new Set(drops.map((d) => `${d.north.x},${d.north.y}`)).size).toBeGreaterThan(100);
  });
});
