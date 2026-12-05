import { NIGHT_ONE, type NightConfig, type PowerConfig, type PromptSchedule } from "./config";
import type { AgentId } from "./types";

/** A full fuse lasts about two in-game hours at the desk. The spare refills in about 90 seconds. */
export const STATION_POWER: PowerConfig = {
  baseDrain: 100 / 120,
  terminalBonus: 0.42,
  sealBonus: 0.42,
  nemotronBonus: 0.35,
  recharge: 100 / 90,
};

const ROSTER_BY_NIGHT: readonly AgentId[][] = [
  ["gpt"],
  ["gpt", "gemini"],
  ["gpt", "gemini", "claude"],
  ["gpt", "gemini", "claude", "grok"],
  ["gpt", "gemini", "claude", "grok", "muse"],
  ["gpt", "gemini", "claude", "grok", "muse", "nemotron"],
  ["gpt", "gemini", "claude", "grok", "muse", "nemotron", "inkling"],
];

function scaleGaps(night: number): PromptSchedule["gapByHour"] {
  const pull = 1 - Math.min(0.4, (night - 1) * 0.06);
  return NIGHT_ONE.gpt.gapByHour.map(([min, max]) => [Math.round(min * pull), Math.round(max * pull)] as const);
}

function schedule(night: number, firstAt: number, window: number): PromptSchedule {
  return {
    firstAt,
    gapByHour: scaleGaps(night).map(([min, max]) => [min + 8, max + 12] as const),
    windowByHour: NIGHT_ONE.gpt.windowByHour.map(() => window),
  };
}

export interface NightBuild {
  night: number;
  /** Last hour of Night 7, Mercury awake. */
  diffusion?: boolean;
  /** OT6: 6:00 to 7:00 against the seven active residents. */
  extraHour?: boolean;
}

/** Campaign night. Night 1 keeps the demo's GPT tuning and adds the fuse pair. */
export function buildNight(options: NightBuild): NightConfig {
  const night = options.night;
  const diffusion = Boolean(options.diffusion);
  const extra = Boolean(options.extraHour);
  const active = extra
    ? ROSTER_BY_NIGHT[6]
    : diffusion
      ? [...ROSTER_BY_NIGHT[6], "mercury" as const]
      : ROSTER_BY_NIGHT[night - 1];
  const gaps = scaleGaps(night);
  return {
    ...NIGHT_ONE,
    seed: 1971 + night * 17 + (diffusion ? 3 : 0) + (extra ? 9 : 0),
    hours: diffusion || extra ? 1 : 6,
    night,
    active,
    power: STATION_POWER,
    clockOffsetHours: diffusion ? 5 : extra ? 6 : 0,
    openingLog: extra
      ? "Overtime. One more hour. Be very sure."
      : diffusion
        ? "The recorder clicks on. Mercury is awake."
        : `Night ${night} begins. All eight agents contained.`,
    dawnLog: extra ? "7:00 AM. The extra hour is over." : "6:00 AM. Shift complete.",
    gpt: {
      ...NIGHT_ONE.gpt,
      firstContactAt: extra || diffusion ? 18 : night === 1 ? NIGHT_ONE.gpt.firstContactAt : 48,
      gapByHour: gaps,
      windowByHour: NIGHT_ONE.gpt.windowByHour.map((w) => Math.max(6, w - (night - 1))),
    },
    gemini: night >= 2 || extra || diffusion ? schedule(night, extra ? 8 : 28, 16) : undefined,
    claude: night >= 3 || extra || diffusion ? schedule(night, extra ? 16 : 55, 8) : undefined,
    grok: night >= 4 || extra || diffusion ? schedule(night, extra ? 14 : 36, 7) : undefined,
    muse: night >= 5 || extra || diffusion ? { step: Math.max(16, 28 - night), hold: 6 } : undefined,
    nemotron: night >= 6 || extra || diffusion ? { step: Math.max(18, 34 - night), hold: 6, heatMultiplier: 1.55 } : undefined,
    inkling: night >= 7 || extra || diffusion ? schedule(night, extra ? 20 : 30, 7) : undefined,
    mercury: diffusion ? { step: 22 } : undefined,
  };
}
