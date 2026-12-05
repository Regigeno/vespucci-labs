export type AgentId =
  | "gpt"
  | "gemini"
  | "claude"
  | "grok"
  | "muse"
  | "nemotron"
  | "inkling"
  | "mercury";

export type CellId =
  | "cell_gpt"
  | "cell_gemini"
  | "cell_claude"
  | "cell_grok"
  | "cell_muse"
  | "cell_nemotron"
  | "cell_inkling"
  | "cell_mercury";

export type NodeId = "office" | "airlock" | "spine" | CellId;

export const ROSTER: readonly AgentId[] = [
  "gpt",
  "gemini",
  "claude",
  "grok",
  "muse",
  "nemotron",
  "inkling",
  "mercury",
];

export const AGENT_NAMES: Record<AgentId, string> = {
  gpt: "GPT",
  gemini: "Gemini",
  claude: "Claude",
  grok: "Grok",
  muse: "Muse",
  nemotron: "Nemotron",
  inkling: "Inkling",
  mercury: "Mercury",
};

export function homeCell(agent: AgentId): CellId {
  return `cell_${agent}` as CellId;
}

export type NightPhase = "active" | "dawn" | "breached";

export interface SealState {
  shut: boolean;
  /** 0–100 */
  heat: number;
  /** True after a thermal force-open, until heat drops below the relock threshold. */
  forcedOpen: boolean;
}

export interface GptContact {
  openedAt: number;
  deadline: number;
  /** Index into the night's contact sequence, used to pick dialogue. */
  index: number;
}

export interface GptState {
  nextContactAt: number;
  contact: GptContact | null;
  linkProgress: number;
  contactsOpened: number;
  linksCompleted: number;
  contactsMissed: number;
}

export interface LogEntry {
  at: number;
  text: string;
}

export interface FuseState {
  a: number;
  b: number;
  seated: "a" | "b";
  blackout: boolean;
}

export interface GeminiPrompt {
  deadline: number;
  /** The real Gemini is the left figure when true. */
  realLeft: boolean;
}

export interface TimedPrompt {
  deadline: number;
  camera?: NodeId;
}

export interface PromptState {
  gemini: GeminiPrompt | null;
  nextGemini: number;
  claude: TimedPrompt | null;
  nextClaude: number;
  grok: TimedPrompt | null;
  nextGrok: number;
  inkling: TimedPrompt | null;
  nextInkling: number;
  museAway: number;
  museWatch: number;
  nemoAway: number;
  nemoWatch: number;
  nextMercury: number;
}

export interface NightState {
  phase: NightPhase;
  elapsed: number;
  hour: number;
  seal: SealState;
  locations: Record<AgentId, NodeId>;
  gpt: GptState;
  power: FuseState | null;
  prompts: PromptState;
  breachedBy: AgentId | null;
  log: LogEntry[];
}

export interface NightInput {
  /** True while the player is holding "Maintain link" on the Comms page. */
  holdLink: boolean;
  /** One-shot seal command for this tick. */
  sealCommand: "shut" | "open" | null;
  /** Terminal is raised. Increases fuse drain. */
  terminalUp?: boolean;
  /** Player is turned around to the fuse wall. */
  facingBack?: boolean;
  /** One-shot: seat the spare fuse. Ignored unless facing the fuse wall. */
  swapFuse?: boolean;
  /** Camera the player is actually looking at, if the terminal is up on Cameras. */
  watched?: NodeId | null;
  /** One-shot mark on Gemini's double. */
  geminiMark?: "left" | "right" | null;
  /** One-shot answer to Claude. */
  claudeChoice?: "costly" | "selfish" | null;
  /** One-shot: the player obeyed Inkling's forged prompt. */
  obeyFake?: boolean;
}

export type SimEvent =
  | { type: "hour"; hour: number }
  | { type: "contactOpened"; index: number; deadline: number }
  | { type: "linkStarted" }
  | { type: "linkBroken" }
  | { type: "linkCompleted"; from: NodeId; to: NodeId }
  | { type: "contactMissed"; from: NodeId }
  | { type: "agentMoved"; agent: AgentId; from: NodeId; to: NodeId }
  | { type: "entryBlocked"; agent: AgentId }
  | { type: "sealShut" }
  | { type: "sealOpened" }
  | { type: "sealRejected"; reason: "forcedOpen" | "linkActive" | "blackout" }
  | { type: "sealForcedOpen" }
  | { type: "blackout" }
  | { type: "powerRestored" }
  | { type: "fuseSwapped"; seated: "a" | "b" }
  | { type: "geminiPrompt"; realLeft: boolean; deadline: number }
  | { type: "geminiResolved"; correct: boolean }
  | { type: "claudePrompt"; deadline: number }
  | { type: "claudeResolved"; costly: boolean }
  | { type: "grokBlackout"; camera: NodeId; deadline: number }
  | { type: "grokResolved"; caught: boolean }
  | { type: "inklingPrompt"; deadline: number }
  | { type: "inklingResolved"; obeyed: boolean }
  | { type: "sealRelockable" }
  | { type: "heatWarning" }
  | { type: "breach"; agent: AgentId }
  | { type: "dawn" };
