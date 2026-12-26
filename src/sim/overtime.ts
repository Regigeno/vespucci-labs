/**
 * Rules for the five overtime rooms, with no drawing or input in them.
 * Each `tick` returns what just happened so the room can sound and show it.
 */
export type OvertimeResult = "playing" | "won" | "dead";

export type OvertimeEvent =
  | "twitch"
  | "progress"
  | "wrong"
  | "closer"
  | "shock"
  | "logged"
  | "spent"
  | "approach"
  | "retreat"
  | "won"
  | "dead";

export type Rand = () => number;

abstract class Shift {
  result: OvertimeResult = "playing";

  protected win(events: OvertimeEvent[]): void {
    if (this.result !== "playing") return;
    this.result = "won";
    events.push("won");
  }

  protected die(events: OvertimeEvent[]): void {
    if (this.result !== "playing") return;
    this.result = "dead";
    events.push("dead");
  }
}

const TWITCH_LENGTH = 1.55;

/** OT1. Read a four-line checklist. Reading while GPT moves lets it close in; watching it move sends it back. */
export class DisposalShift extends Shift {
  static readonly LINES = 4;
  /** Seconds of reading per line. Long enough that nobody can read straight through two movements. */
  static readonly LINE_TIME = 2.6;
  threat = 0.2;
  lines = 0;
  /** Progress through the current line, 0 to 1. */
  fill = 0;
  /** Seconds into the current movement, or null when GPT is still. */
  twitch: number | null = null;
  private wait = 3.4;

  constructor(private readonly rand: Rand = Math.random) {
    super();
  }

  get moving(): boolean {
    return this.twitch !== null && this.twitch > 0.2 && this.twitch < 1.4;
  }

  tick(dt: number, reading: boolean): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing") return events;
    if (this.twitch === null) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.twitch = 0;
        events.push("twitch");
      }
    } else {
      this.twitch += dt;
      // The first quarter second is grace: the knock comes before the movement counts.
      if (this.twitch > 0.25 && this.twitch < 1.35) {
        this.threat = reading ? this.threat + dt * 0.7 : Math.max(0.12, this.threat - dt * 0.34);
      }
      if (this.twitch >= TWITCH_LENGTH) {
        this.twitch = null;
        this.wait = 3.6 + this.rand() * 1.4;
      }
    }
    if (reading && this.twitch === null) {
      this.fill += dt / DisposalShift.LINE_TIME;
      if (this.fill >= 1) {
        this.fill = 0;
        this.lines += 1;
        events.push("progress");
        if (this.lines >= DisposalShift.LINES) this.win(events);
      }
    }
    if (this.threat >= 1) {
      this.threat = 1;
      this.die(events);
    }
    return events;
  }
}

/** OT2. Dust six spots. Muse stands while you dust and sits while you look at her. */
export class PianoShift extends Shift {
  static readonly SPOTS = 6;
  readonly dust: number[] = new Array(PianoShift.SPOTS).fill(1);
  stare = 0;

  get left(): number {
    return this.dust.filter((d) => d > 0.05).length;
  }

  tick(dt: number, input: { spot: number | null; watching: boolean }): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing") return events;
    const spot = input.watching ? null : input.spot;
    const dusting = spot !== null && this.dust[spot] > 0.05;
    if (input.watching) this.stare = Math.max(0, this.stare - dt * 1.4);
    else if (dusting) this.stare += dt * 0.34;
    else this.stare = Math.max(0, this.stare - dt * 0.08);
    if (dusting) {
      this.dust[spot] = Math.max(0, this.dust[spot] - dt * 0.55);
      if (this.dust[spot] <= 0.05) events.push("progress");
    }
    if (this.stare >= 1) {
      this.stare = 1;
      this.die(events);
    } else if (this.left === 0) {
      this.win(events);
    }
    return events;
  }
}

/** OT3. Five sound checks. Shock Nemotron if it moved, log it if it didn't. */
export class SoundShift extends Shift {
  static readonly STRIKES = 3;
  readonly checks = [false, true, false, true, true];
  round = 0;
  strikes = 0;
  /** Seconds into the current check. */
  listen = 0;
  knocked = false;
  answered = false;
  private pause = 0;

  /** Nemotron is visibly moving and nobody has answered yet. */
  get moving(): boolean {
    return this.checks[this.round] === true && this.knocked && !this.answered;
  }

  get ready(): boolean {
    return this.result === "playing" && !this.answered && this.listen >= 0.35;
  }

  tick(dt: number): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing") return events;
    if (this.answered) {
      this.pause -= dt;
      if (this.pause > 0) return events;
      this.round += 1;
      this.listen = 0;
      this.answered = this.knocked = false;
      if (this.round >= this.checks.length) this.win(events);
      return events;
    }
    this.listen += dt;
    if (this.checks[this.round] && !this.knocked && this.listen > 0.4) {
      this.knocked = true;
      events.push("twitch");
    }
    // Doing nothing is an answer too: it goes in the log as quiet.
    if (this.listen >= 2.8) events.push(...this.answer(false));
    return events;
  }

  answer(shock: boolean): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (!this.ready) return events;
    this.answered = true;
    this.pause = 0.45;
    events.push(shock ? "shock" : "logged");
    if (shock !== this.checks[this.round]) {
      this.strikes += 1;
      events.push("wrong");
      if (this.strikes >= SoundShift.STRIKES) this.die(events);
    }
    return events;
  }
}

/** The five frames that are not the office, in the order they turn up. */
export const ANOMALIES = ["bay", "piano", "wave", "game", "cam10"] as const;
export type Anomaly = (typeof ANOMALIES)[number];

/** OT4. Four monitors, one of them wrong. Misses and dawdling both bring Inkling closer. */
export class AnomalyShift extends Shift {
  static readonly SCREENS = 4;
  found = 0;
  misses = 0;
  odd: number;
  /** 0 is across the room, 1 is on top of you. */
  near = 0;
  /** Seconds of static left while the feeds change over. */
  settling = 0;

  constructor(private readonly rand: Rand = Math.random) {
    super();
    this.odd = this.roll();
  }

  get kind(): Anomaly {
    return ANOMALIES[Math.min(this.found, ANOMALIES.length - 1)];
  }

  tick(dt: number): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing") return events;
    this.settling = Math.max(0, this.settling - dt);
    this.creep(dt * 0.012, events);
    return events;
  }

  pick(screen: number): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing" || this.settling > 0) return events;
    if (screen === this.odd) {
      this.found += 1;
      events.push("progress");
      if (this.found >= ANOMALIES.length) this.win(events);
      else {
        this.odd = this.roll();
        this.settling = 0.7;
      }
    } else {
      this.misses += 1;
      events.push("wrong", "closer");
      this.creep(1 / 3 + 0.001, events);
    }
    return events;
  }

  private roll(): number {
    return Math.floor(this.rand() * AnomalyShift.SCREENS);
  }

  private creep(amount: number, events: OvertimeEvent[]): void {
    this.near = Math.min(1, this.near + amount);
    if (this.near >= 1) this.die(events);
  }
}

export const DOORWAY = ["absent", "peeking", "watching", "inside"] as const;

/** OT5. Finish Grok's game while Inkling tries the doorway: four approaches, three flashes, one feint. */
export class ArcadeShift extends Shift {
  static readonly HITS = 6;
  static readonly APPROACHES = 4;
  static readonly BAND: readonly [number, number] = [0.62, 0.84];
  private static readonly FEINT = 1;
  marker = 0;
  hits = 0;
  flashes = 3;
  approach = 0;
  /** Index into `DOORWAY`. */
  phase = 0;
  private held = 0;

  tick(dt: number): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing") return events;
    this.marker = (this.marker + dt * 0.42) % 1;
    if (this.approach < ArcadeShift.APPROACHES) {
      this.held += dt;
      if (this.held >= 1.7) {
        this.held = 0;
        if (this.approach === ArcadeShift.FEINT && this.phase === 1) {
          this.phase = 0;
          this.approach += 1;
          events.push("retreat");
        } else {
          this.phase += 1;
          events.push("approach");
          if (this.phase >= 4) {
            this.phase = 3;
            this.die(events);
          }
        }
      }
    }
    this.check(events);
    return events;
  }

  /** Press the game's one button. */
  hit(): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing" || this.hits >= ArcadeShift.HITS) return events;
    const [from, to] = ArcadeShift.BAND;
    if (this.marker > from && this.marker < to) {
      this.hits += 1;
      events.push("progress");
      // One hit per sweep.
      this.marker = to;
      this.check(events);
    } else {
      events.push("wrong");
    }
    return events;
  }

  flash(): OvertimeEvent[] {
    const events: OvertimeEvent[] = [];
    if (this.result !== "playing" || this.flashes <= 0) return events;
    this.flashes -= 1;
    events.push("spent");
    if (DOORWAY[this.phase] === "watching") {
      this.phase = 0;
      this.held = 0;
      this.approach += 1;
      events.push("retreat");
      this.check(events);
    }
    return events;
  }

  private check(events: OvertimeEvent[]): void {
    if (this.approach >= ArcadeShift.APPROACHES && this.hits >= ArcadeShift.HITS && this.phase === 0) this.win(events);
  }
}
