/** D71-D73: random potlis, who gets an arrow, and the boost. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ColyseusTestServer } from "@colyseus/testing";
import { BOOST_STEPS, CONFIG, ClientMsg, GameState, Phase, PlayerState, ROOM_NAME, type MoveInput } from "@gully/shared";
import { Round } from "../src/game/round";
import appConfig from "../src/app.config";
import { bootOn } from "./boot";

const DT = 1 / CONFIG.movement.tickRate;

function setup() {
  const state = new GameState();
  for (const id of ["b0", "b1", "b2", "b3", "g0", "g1", "g2", "g3"]) {
    state.players.set(id, new PlayerState({ id, nickname: id, isBot: true, connected: true }));
  }
  const round = new Round(state);
  round.start();
  for (const [id, p] of state.players) {
    p.team = p.realTeam = id.startsWith("b") ? "blue" : "green";
    p.role = id.endsWith("0") ? "leader" : "";
    p.secretRole = "";
  }
  state.phase = Phase.Playing;
  const P = (id: string) => state.players.get(id)!;
  const grab = (id: string) => {
    const potli = state.potlis.get("north")!;
    P(id).x = potli.x;
    P(id).y = potli.y;
    return round.act(id, { kind: "grab", targetId: "north" });
  };
  return { state, round, P, grab };
}

describe("boost (D73)", () => {
  it("lasts exactly BOOST_STEPS steps at 1.5x, then needs the cooldown", () => {
    const { round, P } = setup();
    let boosted = 0;
    for (let i = 0; i < 100; i++) if (round.useBoost(P("b1"), true)) boosted++;
    expect(boosted).toBe(BOOST_STEPS); // asking non-stop gives no more than one boost
    expect(round.speedFor(P("b1"), true)).toBe(CONFIG.movement.boost.multiplier);
    for (let t = 0; t < CONFIG.movement.boost.cooldownSec - 0.2; t += DT) round.tick(DT);
    expect(round.useBoost(P("b1"), true)).toBe(false);
    for (let t = 0; t < 0.4; t += DT) round.tick(DT);
    expect(P("b1").boostCooldown).toBe(0);
    expect(round.useBoost(P("b1"), true)).toBe(true);
  });

  it("is off while carrying, even if a hacked client asks", () => {
    const { round, P, grab } = setup();
    expect(grab("b1")).toBe(true);
    expect(round.useBoost(P("b1"), true)).toBe(false);
    expect(round.speedFor(P("b1"), true)).toBe(CONFIG.movement.carrierSpeedMultiplier);
    expect(P("b1").boostCooldown).toBe(0); // the refused press costs nothing
  });

  it("the Leader can't boost while carrying either", () => {
    const { round, P, grab } = setup();
    grab("b0");
    expect(round.useBoost(P("b0"), true)).toBe(false);
  });

  it("picking up a potli or being frozen ends it", () => {
    const { round, P, grab } = setup();
    expect(round.useBoost(P("b1"), true)).toBe(true);
    grab("b1");
    expect(round.useBoost(P("b1"), true)).toBe(false);
    expect(P("b1").boosting).toBe(false);

    expect(round.useBoost(P("g1"), true)).toBe(true);
    P("g1").frozen = true;
    round.tick(DT);
    expect(P("g1").boosting).toBe(false);
  });

  it("lets a chaser catch a carrier who has a head start", () => {
    const gap = 180;
    const v = CONFIG.movement.playerSpeed;
    const gain = BOOST_STEPS * DT * v * (CONFIG.movement.boost.multiplier - CONFIG.movement.carrierSpeedMultiplier);
    expect(gap - gain).toBeLessThan(CONFIG.distances.snatch);
  });
});

describe("arrows (D72)", () => {
  it("nobody gets a public arrow until a potli is picked up, then it stays even when dropped", () => {
    const { state, round, P, grab } = setup();
    round.tick(DT);
    expect(state.lootArrows.size).toBe(0);
    grab("b1");
    round.tick(DT);
    expect([...state.lootArrows.keys()]).toEqual(["north"]); // only the one that was touched
    state.potlis.get("north")!.carrierId = "";
    P("b1").x += 300;
    round.tick(DT);
    expect(state.lootArrows.size).toBe(1);
    expect(Math.abs(state.lootArrows.get("north")!.x - state.potlis.get("north")!.x)).toBeLessThanOrEqual(20);
  });
});

describe("over the network", () => {
  let colyseus: ColyseusTestServer<any>;
  beforeAll(async () => {
    colyseus = await bootOn(appConfig, 2598);
  });
  afterAll(async () => colyseus.shutdown());
  beforeEach(async () => colyseus.cleanup());

  async function play() {
    const room = await colyseus.createRoom(ROOM_NAME, {});
    const host = await colyseus.connectTo(room, { nickname: "Host" });
    host.send(ClientMsg.AddBots, { count: 7 });
    await room.waitForNextMessage();
    host.send(ClientMsg.Start);
    await room.waitForNextMessage();
    const me = room.state.players.get(host.sessionId)!;
    // A normal player, far from both potlis, with bots standing still.
    (room as any).brains.forEach((b: any) => (b.next = () => ({ move: { moveX: 0, moveY: 0 } })));
    me.role = "";
    me.secretRole = "";
    me.realTeam = me.team;
    return { room, host, me };
  }

  it("a non-Leader learns a potli's position only once it's picked up, and never who carries it", async () => {
    const { room, host } = await play();
    for (let i = 0; i < 3; i++) await room.waitForNextPatch();
    expect(host.state.potlis?.size ?? 0).toBe(0);
    expect(host.state.lootArrows?.size ?? 0).toBe(0);

    const bot = [...room.state.players.values()].find((p: any) => p.isBot) as any;
    const potli = room.state.potlis.get("north")!;
    bot.frozen = false;
    bot.x = potli.x;
    bot.y = potli.y;
    expect((room as any).round.act(bot.id, { kind: "grab", targetId: "north" })).toBe(true);
    for (let i = 0; i < 4; i++) await room.waitForNextPatch();
    expect(host.state.lootArrows.size).toBe(1);
    expect(host.state.potlis?.size ?? 0).toBe(0); // the full potli (with its carrier) stays private
    expect(JSON.stringify(host.state.lootArrows.toJSON())).not.toContain(bot.id);
  });

  it("a boosted input moves you 1.5x as far", async () => {
    const { room, host, me } = await play();
    const input = host.input<MoveInput>({ mode: "reliable" });
    const step = async (boost: number) => {
      const before = me.x;
      input.data.moveX = me.team === "blue" ? 127 : -127;
      input.data.moveY = 0;
      input.data.boost = boost;
      input.send();
      for (let i = 0; i < 3; i++) await room.waitForNextTimestep();
      return Math.abs(me.x - before);
    };
    const normal = await step(0);
    expect(normal).toBeGreaterThan(5);
    expect(await step(1)).toBeCloseTo(normal * CONFIG.movement.boost.multiplier, 1);
  });
});
