export type Role = 'TOP' | 'JUNGLE' | 'MID' | 'BOT' | 'SUPPORT';

export const ROLES: readonly Role[] = ['TOP', 'JUNGLE', 'MID', 'BOT', 'SUPPORT'] as const;

export const ROLE_LABELS: Record<Role, string> = {
  TOP: 'Top',
  JUNGLE: 'Jungle',
  MID: 'Mid',
  BOT: 'Bot',
  SUPPORT: 'Support',
};

export type Side = 'BLUE' | 'RED';
export type DraftActionType = 'BAN' | 'PICK';
export type DraftPhase =
  | 'BAN_PHASE_1'
  | 'PICK_PHASE_1'
  | 'BAN_PHASE_2'
  | 'PICK_PHASE_2'
  | 'COMPLETE';

export interface DamageProfile {
  ap: number;
  ad: number;
  trueDmg: number;
}

export interface ChampionStats {
  earlyTempo: number;
  midTeamfight: number;
  lateScaling: number;
  engage: number;
  peel: number;
  waveclear: number;
  objectiveControl: number;
}

export interface ChampionProfile {
  id: string;
  name: string;
  roles: Role[];
  tier: 'S' | 'A' | 'B';
  damage: DamageProfile;
  stats: ChampionStats;
  tags: string[];
}

export interface DraftStepDef {
  stepIndex: number;
  side: Side;
  type: DraftActionType;
  phase: DraftPhase;
  slotIndex: number;
  label: string;
}

export interface DraftPick {
  championId: string;
  assignedRole: Role;
  stepIndex: number;
}

export interface DraftHistoryEntry {
  stepIndex: number;
  side: Side;
  type: DraftActionType;
  championId: string;
}

export interface GameDraftState {
  gameNumber: 1 | 2 | 3 | 4 | 5;
  blueTeamId: string;
  redTeamId: string;
  blueBans: string[];
  redBans: string[];
  bluePicks: DraftPick[];
  redPicks: DraftPick[];
  history: DraftHistoryEntry[];
  winner: Side | null;
}

export interface PlayerComfortEntry {
  championId: string;
  mastery: number; // 0..100
  tier: 'S' | 'A' | 'B';
  gamesPlayed: number;
  winRate: number; // 0..1
}

export interface PlayerProfile {
  handle: string;
  role: Role;
  pool: PlayerComfortEntry[];
}

export interface TeamProfile {
  id: string;
  code: string;
  name: string;
  region: string;
  primaryColor: string;
  roster: Record<Role, PlayerProfile>;
}

export interface SeriesState {
  seriesId: string;
  title: string;
  tournament: string;
  format: 'BO5_FEARLESS';
  patch: string;
  teamA: TeamProfile;
  teamB: TeamProfile;
  currentGameIndex: number; // 0..4
  games: GameDraftState[];
}

export interface DimensionMetrics {
  earlyTempo: number;
  midTeamfight: number;
  lateScaling: number;
  damageBalance: number;
  engagePeel: number;
  synergyCounter: number;
  playerComfort: number;
}

export interface DamageComposition {
  apPct: number;
  adPct: number;
  truePct: number;
  warning: string | null;
}

export interface MonteCarloResult {
  blueWinProb: number; // strictly [0.05, 0.95]
  redWinProb: number; // 1 - blueWinProb
  rollouts: number;
  computeMs: number;
  seed: number;
  confidenceInterval95: [number, number];
  distributionBins: number[]; // 10 bins across margin space
  blueMetrics: DimensionMetrics;
  redMetrics: DimensionMetrics;
  blueDamage: DamageComposition;
  redDamage: DamageComposition;
  synergyHighlights: string[];
  counterHighlights: string[];
  compWarnings: string[];
}

export interface DraftRecommendation {
  championId: string;
  championName: string;
  action: DraftActionType;
  side: Side;
  suggestedRole: Role;
  winProbDelta: number; // e.g. +0.038
  projectedWinProb: number;
  preservationPenalty: number; // negative if burning late-series pocket early, positive if pinching opponent cliff
  compositeScore: number;
  rationale: string;
  tags: string[];
}

export interface RolePoolSnapshot {
  role: Role;
  playerHandle: string;
  availableCount: number;
  sTierLeft: number;
  aTierLeft: number;
  comfortIndex: number; // 0..100
  cliffAlert: 'CRITICAL' | 'WARNING' | 'STABLE';
  remainingTopChamps: string[];
}

export interface TeamExhaustionGamePoint {
  gameNumber: 1 | 2 | 3 | 4 | 5;
  lockedCountPrior: number;
  aggregateComfort: number; // 0..100
  roles: Record<Role, RolePoolSnapshot>;
}

export interface PoolExhaustionReport {
  teamAId: string;
  teamBId: string;
  teamASeries: TeamExhaustionGamePoint[];
  teamBSeries: TeamExhaustionGamePoint[];
  cliffAlerts: Array<{
    teamCode: string;
    role: Role;
    playerHandle: string;
    gameNumber: number;
    severity: 'CRITICAL' | 'WARNING';
    message: string;
  }>;
}

export type GridObjectiveType =
  | 'VOIDGRUB'
  | 'HERALD'
  | 'DRAGON_INFERNAL'
  | 'DRAGON_MOUNTAIN'
  | 'DRAGON_OCEAN'
  | 'DRAGON_CLOUD'
  | 'DRAGON_HEXTECH'
  | 'DRAGON_CHEMTECH'
  | 'ATAKHAN'
  | 'BARON'
  | 'TOWER';

export interface GridObjectiveEvent {
  minute: number;
  side: Side;
  type: GridObjectiveType;
  goldSwing: number;
}

export interface GridGoldPoint {
  minute: number;
  blueGoldDiff: number; // positive = blue ahead
}

export interface GridGameTelemetry {
  gameNumber: 1 | 2 | 3 | 4 | 5;
  durationMinutes: number;
  blueTeamCode: string;
  redTeamCode: string;
  winner: Side;
  draftEquityBlue: number; // pre-game win prob [0.05, 0.95]
  goldDiffAt15: number; // blue - red
  goldTimeline: GridGoldPoint[];
  objectives: GridObjectiveEvent[];
  bluePicks: string[];
  redPicks: string[];
}

export interface GridSeriesTelemetry {
  schemaVersion: 'grid-lol-v1';
  seriesId: string;
  tournament: string;
  patch: string;
  teams: Array<{ id: string; code: string; name: string }>;
  games: GridGameTelemetry[];
}

export interface GridAttributionRow {
  gameNumber: number;
  blueTeamCode: string;
  redTeamCode: string;
  winner: Side;
  draftEquityBlue: number;
  goldDiffAt15: number;
  expectedGoldDiff15: number;
  executionDeltaGold: number;
  objectiveControlBluePct: number;
  verdict: string;
}

export interface GridValidationResult {
  valid: boolean;
  errors: string[];
  data: GridSeriesTelemetry | null;
}

export interface SeriesPreset {
  id: string;
  label: string;
  subtitle: string;
  badge: string;
  createSeries: () => SeriesState;
  gridTelemetry: GridSeriesTelemetry;
}
