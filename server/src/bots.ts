/**
 * Dev bots: server-side players with a small "brain" so you can test a full
 * game alone. They're beatable on purpose: they react after a short random
 * delay and don't coordinate much.
 *
 * Positions, like a football team (re-decided every tick from the team list,
 * so they stay balanced as players freeze and thaw):
 *  - LEADER:    rescues frozen teammates, otherwise plays attacker.
 *  - DEFENDERS: about half the team. Stay on our half, guard our den, tag
 *               intruders and chase the enemy carrier.
 *  - ATTACKERS: the rest. Go for the potli, escort our carrier, carry it into
 *               the ENEMY den (D39), and back off from nearby defenders.
 * Whenever the smart button has something to do, the bot presses it.
 */
import {
  CONFIG,
  MAP,
  bestAction,
  bestRoleAction,
  carrying,
  canSee,
  visionRadius,
  dist,
  enemyOf,
  goalDen,
  halfAt,
  passTarget,
  type Action,
  type GameState,
  type MoveCommand,
  type PlayerState,
  type Point,
  type RoleAction,
  type Team,
  canBoost,
  type PotliState,
} from "@gully/shared";
import { randomSpot, steer } from "./nav";

const IDLE: MoveCommand = { moveX: 0, moveY: 0 };

export interface BotDecision {
  move: MoveCommand;
  action?: Action;
  roleAction?: RoleAction;
  pass?: boolean;
  /** Sprint (D73). */
  boost?: boolean;
}

function nearestFireplace(p: Point): Point {
  const fires = MAP.circles.filter((c) => c.kind === "fireplace");
  return fires.sort((a, b) => dist(p, a) - dist(p, b))[0];
}

export class BotBrain {
  private wanderTo: Point | null = null;
  private wanderTicks = 0;
  /** Reaction delay before pressing the button, in ticks. */
  private reactIn = -1;

  constructor(private readonly random: () => number = Math.random) {}

  next(me: PlayerState, s: GameState, tickRate: number): BotDecision {
    if (me.frozen) {
      this.reactIn = -1;
      return { move: IDLE };
    }
    const players = [...s.players.values()];
    // Bots play by the arrow rules too (D72): they only know a potli's spot if they lead,
    // it has been picked up before, or they can see it.
    const potlis = [...s.potlis.values()].filter(
      (p) => me.role === "leader" || s.lootArrows.has(p.id) || p.carrierId === me.id || canSee(me, p, visionRadius(me)),
    );
    const team = me.team as Team;
    const enemy = enemyOf(team);
    const onOurHalf = (p: Point) => halfAt(p.x) === team;
    const d: BotDecision = { move: IDLE };
    // Two potlis (D68).
    const mine = carrying(me, potlis);
    const carriers = potlis.map((p) => s.players.get(p.carrierId)).filter((p): p is PlayerState => !!p);
    const enemyCarrier = nearestOf(me, carriers, (p) => p.team === enemy);
    const mateCarrier = nearestOf(me, carriers, (p) => p.team === team && p.id !== me.id);
    /** Loose potlis our team still needs: not carried, not already scored by us. */
    const wanted = potlis
      .filter((p) => !p.carrierId && p.scoredBy !== team)
      .sort((a, b) => dist(me, a) - dist(me, b));

    // Press the smart button after a short, human-ish delay.
    const action = bestAction(me, players, potlis);
    if (action) {
      if (this.reactIn < 0) this.reactIn = Math.floor((0.35 + this.random() * 0.55) * tickRate);
      if (this.reactIn-- === 0) d.action = action;
    } else {
      this.reactIn = -1;
    }

    // Easy bots (D52) never take the potli, so a human can test roles without the bots winning.
    if (s.easyBots && (d.action?.kind === "grab" || d.action?.kind === "snatch")) d.action = undefined;

    // ---- role play (M3)
    const roleAct = bestRoleAction(me, players);

    // Dragging a shamed Detective: head for the nearest fire.
    if (roleAct?.kind === "release") return { ...d, move: steer(me, nearestFireplace(me)) };
    if (roleAct?.kind === "drag") d.roleAction = roleAct;
    // A teammate Detective is shame-frozen: the closest free teammate goes to drag them.
    const shamed = players.find((p) => p.team === team && p.freeze === "shame" && !p.draggedBy && !p.rescueUsed);
    if (shamed && !d.roleAction) {
      const helper = players
        .filter((p) => p.team === team && !p.frozen && p.id !== shamed.id)
        .sort((a, b) => dist(a, shamed) - dist(b, shamed))[0];
      if (helper?.id === me.id && dist(me, shamed) < 900) return { ...d, move: steer(me, shamed) };
    }

    if (me.secretRole === "spy") {
      const unwatched = (exceptId: string) =>
        !players.some(
          (w) => w.team === team && w.realTeam === team && !w.frozen && w.id !== exceptId && canSee(w, me, visionRadius(w)),
        );
      if (roleAct?.kind === "free" && unwatched("")) d.roleAction = roleAct;
      if (roleAct?.kind === "ice" && unwatched(roleAct.targetId) && this.random() < 0.03) d.roleAction = roleAct;
      // Fake loyalty (GDD) only when it buys cover: freeze a real teammate ONLY if a
      // fake teammate is watching, and even then only sometimes. Never when unwatched.
      const tagTarget = d.action?.kind === "tag" ? s.players.get(d.action.targetId) : null;
      if (tagTarget && tagTarget.realTeam === me.realTeam && (unwatched("") || this.random() < 0.5)) {
        d.action = undefined;
      }

      // Carrying as a spy: we can never score (D2). Get it to our real team.
      if (mine) {
        const mate = passTarget(me, players, potlis);
        if (mate && mate.team !== me.team) return { ...d, pass: true };
        const friend = nearestOf(me, players, (p) => p.realTeam === me.realTeam && p.team !== team && !p.frozen);
        if (friend) return { ...d, move: steer(me, friend) };
        return { ...d, move: this.wander(me, team, tickRate, "attack") };
      }
    }

    if (me.secretRole === "detective") {
      // An iced hand up close is the big clue: chase and arrest.
      const suspect = nearestOf(
        me,
        players,
        (p) => p.team === team && p.id !== me.id && p.icedHand && dist(me, p) <= CONFIG.vision.nearRadius && canSee(me, p, visionRadius(me)),
      );
      if (suspect) {
        if (roleAct?.kind === "arrest" && roleAct.targetId === suspect.id) d.roleAction = roleAct;
        return { ...d, move: steer(me, suspect) };
      }
    }

    // Carrying: into the enemy den (it's dropped there, D68). Pass if a defender is right on us.
    if (mine) {
      const goal = goalDen(team);
      d.move = steer(me, { x: goal.x + goal.w / 2, y: goal.y + goal.h / 2 });
      const threatened = players.some((p) => p.team === enemy && !p.frozen && dist(p, me) < 90);
      if (threatened && passTarget(me, players, potlis) && this.random() < 0.1) d.pass = true;
      return d;
    }

    // Leader: rescue the nearest frozen teammate.
    if (me.role === "leader") {
      const frozenMate = nearestOf(me, players, (p) => p.team === team && p.frozen && p.id !== me.id);
      if (frozenMate && dist(me, frozenMate) < 1000) return { ...d, move: steer(me, frozenMate) };
    }

    const defender = this.isDefender(me, players);

    if (defender) {
      // An enemy carrier is heading for OUR den: stop them.
      if (enemyCarrier) return { ...d, move: steer(me, enemyCarrier), boost: this.shouldBoost(me, enemyCarrier, potlis) };
      // Tag intruders on our half.
      const intruder = nearestOf(me, players, (p) => p.team === enemy && !p.frozen && onOurHalf(p));
      if (intruder && dist(me, intruder) < 700) return { ...d, move: steer(me, intruder) };
      // A potli the enemy scored in our den: steal it back out (D68). Otherwise clear loose ones nearby.
      const stolenBack = wanted.find((p) => p.scoredBy === enemy);
      if (stolenBack) return { ...d, move: steer(me, stolenBack) };
      const loose = wanted.find((p) => onOurHalf(p) && dist(me, p) < 400);
      if (loose) return { ...d, move: steer(me, loose) };
      return { ...d, move: this.wander(me, team, tickRate, "defend") };
    }

    // ---- attacker
    // Back off from a nearby defender while on their half (they can tag us there).
    if (!onOurHalf(me)) {
      const threat = nearestOf(me, players, (p) => p.team === enemy && !p.frozen && dist(p, me) < 180);
      if (threat && !(mateCarrier && dist(me, mateCarrier) < 150)) {
        const away = { x: me.x + (me.x - threat.x) * 3, y: me.y + (me.y - threat.y) * 3 };
        return { ...d, move: steer(me, away) };
      }
    }
    if (enemyCarrier) return { ...d, move: steer(me, enemyCarrier), boost: this.shouldBoost(me, enemyCarrier, potlis) };
    if (wanted[0]) return { ...d, move: steer(me, wanted[0]) };
    if (mateCarrier && dist(me, mateCarrier) > 110) return { ...d, move: steer(me, mateCarrier) };
    return { ...d, move: this.wander(me, team, tickRate, "attack") };
  }

  /** About half of each team (not the Leader) defends; chosen by a stable order. */
  private isDefender(me: PlayerState, players: PlayerState[]): boolean {
    if (me.role === "leader") return false;
    const mates = players.filter((p) => p.team === me.team && p.role !== "leader").sort((a, b) => (a.id < b.id ? -1 : 1));
    return mates.findIndex((p) => p.id === me.id) % 2 === 0;
  }

  /** Sprint after a carrier who is close enough to catch but out of reach (D73). */
  private shouldBoost(me: PlayerState, target: Point, potlis: PotliState[]): boolean {
    if (me.boosting) return true; // finish the one we started
    const d = dist(me, target);
    return canBoost(me, potlis) && d > CONFIG.distances.snatch && d < 400;
  }

  /** Defenders roam between our den and the middle; attackers search the whole map for loot (D71). */
  private wander(me: PlayerState, team: Team, tickRate: number, mode: "defend" | "attack"): MoveCommand {
    if (!this.wanderTo || this.wanderTicks-- <= 0 || dist(me, this.wanderTo) < 30) {
      const den = MAP.dens[team];
      const anchor =
        mode === "defend"
          ? { x: (den.x + den.w / 2 + MAP.halfLine) / 2, y: MAP.middleZone.y }
          : { x: MAP.middleZone.x, y: MAP.middleZone.y };
      this.wanderTo =
        mode === "defend" ? randomSpot(anchor, 350, this.random, team) : randomSpot(anchor, MAP.width * 0.35, this.random);
      this.wanderTicks = Math.floor((mode === "defend" ? 3 : 8) * tickRate);
    }
    return steer(me, this.wanderTo);
  }
}

function nearestOf(me: Point, players: PlayerState[], ok: (p: PlayerState) => boolean): PlayerState | null {
  let best: PlayerState | null = null;
  let bestD = Infinity;
  for (const p of players) {
    if (!ok(p)) continue;
    const d = dist(me, p);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}
