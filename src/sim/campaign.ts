export const NIGHT_PAY = 400;
export const OT_PAY = 200;

const KEY = "vespucci.campaign.v1";

export interface Campaign {
  night: number;
  money: number;
  /** False after the player skips any overtime. */
  streak: boolean;
  cleared: number[];
}

export function newCampaign(): Campaign {
  return { night: 1, money: 0, streak: true, cleared: [] };
}

export function loadCampaign(): Campaign | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Campaign;
    if (!parsed || typeof parsed.night !== "number") return null;
    parsed.night = Math.min(7, Math.max(1, parsed.night));
    parsed.cleared = Array.isArray(parsed.cleared) ? parsed.cleared.filter((n) => n >= 1 && n <= 6) : [];
    parsed.money = Number.isFinite(parsed.money) ? parsed.money : 0;
    parsed.streak = Boolean(parsed.streak);
    return parsed;
  } catch {
    return null;
  }
}

export function saveCampaign(campaign: Campaign): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(campaign));
  } catch {
    // private mode; the run stays in memory
  }
}

export function clearCampaign(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

export function overtimeComplete(campaign: Campaign): boolean {
  return [1, 2, 3, 4, 5, 6].every((n) => campaign.cleared.includes(n));
}
