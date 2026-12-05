import type { AgentId } from "./types";

export interface PowerConfig {
  /** Charge lost per second while the desk is powered, terminal down, seal open. */
  baseDrain: number;
  terminalBonus: number;
  sealBonus: number;
  nemotronBonus: number;
  /** Charge gained per second by the unseated fuse. */
  recharge: number;
}

export interface PromptSchedule {
  firstAt: number;
  gapByHour: ReadonlyArray<readonly [number, number]>;
  windowByHour: readonly number[];
}

export interface WatchSchedule {
  /** Seconds of not watching before the agent steps forward. */
  step: number;
  /** Seconds of watching before the agent steps back. */
  hold: number;
  heatMultiplier?: number;
}

export interface NightConfig {
  seed: number;
  secondsPerHour: number;
  hours: number;
  gpt: {
    firstContactAt: number;
    /** Contact gap range [min, max] in seconds, indexed by in-game hour (0 = 12 AM). */
    gapByHour: ReadonlyArray<readonly [number, number]>;
    /** Response window in seconds, indexed by in-game hour. */
    windowByHour: readonly number[];
    linkHold: number;
  };
  seal: {
    heatGainShut: number;
    coolOpen: number;
    forceOpenAt: number;
    relockBelow: number;
    warnAt: number;
  };
  /** 1–7. Defaults to 1. */
  night?: number;
  /** Agents allowed to leave their cells. Defaults to GPT only. */
  active?: readonly AgentId[];
  power?: PowerConfig;
  gemini?: PromptSchedule;
  claude?: PromptSchedule;
  grok?: PromptSchedule;
  muse?: WatchSchedule;
  nemotron?: WatchSchedule;
  inkling?: PromptSchedule;
  /** Present only on the Diffusion finale. */
  mercury?: { step: number };
  clockOffsetHours?: number;
  dawnLog?: string;
  openingLog?: string;
}

/**
 * Night 1 demo tuning. Only GPT is aggressive; it ramps up through the night.
 * The first contact waits for Amos to finish walking Milo through the terminal.
 */
export const NIGHT_ONE: NightConfig = {
  seed: 1971,
  secondsPerHour: 60,
  hours: 6,
  gpt: {
    firstContactAt: 72,
    gapByHour: [
      [40, 50],
      [38, 48],
      [34, 44],
      [30, 40],
      [27, 36],
      [24, 32],
    ],
    windowByHour: [12, 12, 11, 10, 9, 8],
    linkHold: 6,
  },
  seal: {
    heatGainShut: 1.25,
    coolOpen: 4,
    forceOpenAt: 100,
    relockBelow: 40,
    warnAt: 75,
  },
};
