import { getChampion } from '../data/champions.ts';
import { COUNTER_EDGES, SYNERGY_PAIRS } from '../data/matchups.ts';
import { getGameTeams } from './fearlessDraft.ts';
import type {
  ChampionProfile,
  DamageComposition,
  DimensionMetrics,
  DraftPick,
  MonteCarloResult,
  SeriesState,
  TeamProfile,
} from './types.ts';

export const MIN_WIN_PROB = 0.05;
export const MAX_WIN_PROB = 0.95;
export const DEFAULT_ROLLOUTS = 2000;

/**
 * Deterministic 32-bit FNV-1a hash used to derive a repeatable PRNG seed from the
 * exact draft board state (so identical boards always produce identical Monte Carlo outputs).
 */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Mulberry32 fast deterministic PRNG (<1ns per call).
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextGaussian(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function avg(values: number[], fallback = 72): number {
  if (values.length === 0) return fallback;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function computeDamageComposition(champs: ChampionProfile[]): DamageComposition {
  if (champs.length === 0) {
    return { apPct: 45, adPct: 50, truePct: 5, warning: null };
  }

  // Weight carry roles slightly heavier than tank/support roles in damage share
  let totalAp = 0;
  let totalAd = 0;
  let totalTrue = 0;
  let weightSum = 0;

  for (const c of champs) {
    const isSupportPrimary = c.roles[0] === 'SUPPORT';
    const w = isSupportPrimary ? 0.45 : 1.0;
    totalAp += c.damage.ap * w;
    totalAd += c.damage.ad * w;
    totalTrue += c.damage.trueDmg * w;
    weightSum += w;
  }

  const apPct = Math.round(totalAp / weightSum);
  const truePct = Math.round(totalTrue / weightSum);
  const adPct = Math.max(0, 100 - apPct - truePct);

  let warning: string | null = null;
  if (champs.length >= 3) {
    if (adPct >= 82 && truePct < 8) {
      warning = `Heavy AD skew (${adPct}% AD) — vulnerable to Plated Steelcaps & Armor stacking`;
    } else if (apPct >= 82 && truePct < 8) {
      warning = `Heavy AP skew (${apPct}% AP) — vulnerable to Force of Nature / Kaenic Rookern`;
    }
  }
  return { apPct, adPct, truePct, warning };
}

function computeDamageBalanceScore(comp: DamageComposition, pickCount: number): number {
  if (pickCount === 0) return 75;
  // Ideal pro damage split is roughly 30-55% AP and 40-65% AD (true damage always helps)
  const effectiveAp = comp.apPct + comp.truePct * 0.7;
  const effectiveAd = comp.adPct + comp.truePct * 0.7;
  const minProfile = Math.min(effectiveAp, effectiveAd);
  if (pickCount <= 2) {
    // Don't heavily penalize incomplete drafts after only 1-2 picks
    return clamp(72 + (minProfile - 15) * 0.4, 62, 90);
  }
  if (minProfile >= 32) return clamp(86 + comp.truePct * 0.4, 80, 98);
  if (minProfile >= 22) return clamp(72 + (minProfile - 22) * 1.4, 68, 86);
  // Severe mono-damage penalty
  return clamp(44 + minProfile * 1.15, 38, 68);
}

function computePlayerComfortScore(picks: readonly DraftPick[], team: TeamProfile): number {
  if (picks.length === 0) return 75;
  let total = 0;
  for (const p of picks) {
    const player = team.roster[p.assignedRole];
    const entry = player?.pool.find((e) => e.championId === p.championId);
    if (entry) {
      total += entry.mastery;
    } else {
      // Off-comfort pocket pick under Fearless pressure
      const champ = getChampion(p.championId);
      const roleMatch = champ?.roles.includes(p.assignedRole);
      total += roleMatch ? 64 : 50;
    }
  }
  return total / picks.length;
}

function computeSynergyAndCounters(
  ownPicks: readonly DraftPick[],
  enemyPicks: readonly DraftPick[],
  ownLabel: string,
): {
  synergyBonus: number;
  counterBonus: number;
  synergyNotes: string[];
  counterNotes: string[];
} {
  const ownIds = new Set(ownPicks.map((p) => p.championId));
  const enemyIds = new Set(enemyPicks.map((p) => p.championId));
  let synergyBonus = 0;
  let counterBonus = 0;
  const synergyNotes: string[] = [];
  const counterNotes: string[] = [];

  for (const pair of SYNERGY_PAIRS) {
    if (ownIds.has(pair.a) && ownIds.has(pair.b)) {
      synergyBonus += pair.bonus;
      synergyNotes.push(`[${ownLabel}] ${pair.reason} (+${pair.bonus.toFixed(1)})`);
    }
  }

  for (const edge of COUNTER_EDGES) {
    if (ownIds.has(edge.winner) && enemyIds.has(edge.loser)) {
      counterBonus += edge.bonus;
      counterNotes.push(`[${ownLabel}] ${edge.reason} (+${edge.bonus.toFixed(1)})`);
    }
  }

  return { synergyBonus, counterBonus, synergyNotes, counterNotes };
}

function computeSideMetrics(
  picks: readonly DraftPick[],
  enemyPicks: readonly DraftPick[],
  team: TeamProfile,
  sideLabel: string,
): {
  metrics: DimensionMetrics;
  damage: DamageComposition;
  synergyNotes: string[];
  counterNotes: string[];
  warnings: string[];
} {
  const champs = picks
    .map((p) => getChampion(p.championId))
    .filter((c): c is ChampionProfile => Boolean(c));

  const earlyTempo = avg(champs.map((c) => c.stats.earlyTempo), 75);
  const midTeamfight = avg(champs.map((c) => c.stats.midTeamfight), 75);
  const lateScaling = avg(champs.map((c) => c.stats.lateScaling), 75);

  const maxEngage = champs.length > 0 ? Math.max(...champs.map((c) => c.stats.engage)) : 75;
  const avgEngage = avg(champs.map((c) => c.stats.engage), 72);
  const avgPeel = avg(champs.map((c) => c.stats.peel), 72);
  const engagePeel = clamp(maxEngage * 0.4 + avgEngage * 0.3 + avgPeel * 0.3, 35, 98);

  const damage = computeDamageComposition(champs);
  const damageBalance = computeDamageBalanceScore(damage, champs.length);
  const playerComfort = computePlayerComfortScore(picks, team);

  const { synergyBonus, counterBonus, synergyNotes, counterNotes } = computeSynergyAndCounters(
    picks,
    enemyPicks,
    sideLabel,
  );
  const synergyCounter = clamp(70 + (synergyBonus + counterBonus) * 3.1, 50, 99);

  const warnings: string[] = [];
  if (damage.warning) {
    warnings.push(`${sideLabel}: ${damage.warning}`);
  }
  if (champs.length >= 4 && maxEngage < 70) {
    warnings.push(`${sideLabel}: Low hard-engage ceiling (max ${maxEngage}) — reliant on enemy mistakes`);
  }
  if (champs.length >= 4 && !champs.some((c) => c.tags.includes('Frontline') || c.tags.includes('Tank'))) {
    warnings.push(`${sideLabel}: Fragile frontline — vulnerable to poke & Baron face-check traps`);
  }

  return {
    metrics: {
      earlyTempo: Math.round(earlyTempo * 10) / 10,
      midTeamfight: Math.round(midTeamfight * 10) / 10,
      lateScaling: Math.round(lateScaling * 10) / 10,
      damageBalance: Math.round(damageBalance * 10) / 10,
      engagePeel: Math.round(engagePeel * 10) / 10,
      synergyCounter: Math.round(synergyCounter * 10) / 10,
      playerComfort: Math.round(playerComfort * 10) / 10,
    },
    damage,
    synergyNotes,
    counterNotes,
    warnings,
  };
}

export interface MonteCarloOptions {
  rollouts?: number;
  seed?: number;
}

/**
 * Evaluates Blue vs Red Win Probability via N=2,000 deterministic Monte Carlo rollouts.
 * Models 3 stochastic game-state regimes (Early Snowball 0-15m, Mid Objective Fights 15-28m,
 * Late 5v5 Scaling 28m+) plus damage-profile balance, engage/peel structure, synergy/counter
 * delta, player Fearless comfort mastery, and subtle pro Blue-side objective priority (+0.6 pts).
 */
export function evaluateDraftMonteCarlo(
  series: SeriesState,
  gameIndex = series.currentGameIndex,
  options: MonteCarloOptions = {},
): MonteCarloResult {
  const t0 = performance.now();
  const game = series.games[gameIndex];
  const { blue, red } = getGameTeams(series, gameIndex);
  const rollouts = Math.max(100, options.rollouts ?? DEFAULT_ROLLOUTS);

  const stateFingerprint = [
    series.seriesId,
    game.gameNumber,
    blue.id,
    red.id,
    game.bluePicks.map((p) => `${p.championId}:${p.assignedRole}`).join(','),
    game.redPicks.map((p) => `${p.championId}:${p.assignedRole}`).join(','),
    game.blueBans.join(','),
    game.redBans.join(','),
  ].join('|');

  const seed = options.seed ?? hashString(stateFingerprint);
  const rng = createSeededRng(seed);

  const blueEval = computeSideMetrics(game.bluePicks, game.redPicks, blue, blue.code);
  const redEval = computeSideMetrics(game.redPicks, game.bluePicks, red, red.code);

  const bm = blueEval.metrics;
  const rm = redEval.metrics;

  const dEarly = bm.earlyTempo - rm.earlyTempo;
  const dMid = bm.midTeamfight - rm.midTeamfight;
  const dLate = bm.lateScaling - rm.lateScaling;
  const dDamage = bm.damageBalance - rm.damageBalance;
  const dEngage = bm.engagePeel - rm.engagePeel;
  const dSyn = bm.synergyCounter - rm.synergyCounter;
  const dComfort = bm.playerComfort - rm.playerComfort;

  // Draft completion factor scales variance: early in draft (0-2 picks), uncertainty is higher
  const totalPicks = game.bluePicks.length + game.redPicks.length;
  const completionRatio = totalPicks / 10;
  const sideBias = totalPicks === 0 ? 0.0 : 0.45 * completionRatio; // Subtle pro Blue-side map edge

  // Base noise sigma calibrated so a realistic +8 composite edge yields ~66-72% win prob
  const executionSigma = 12.5 + (1 - completionRatio) * 5.0;

  let blueWins = 0;
  const distributionBins = new Array<number>(10).fill(0);

  for (let i = 0; i < rollouts; i += 1) {
    // Stochastic game-pace regime: shifts emphasis across Early / Mid / Late
    const paceRoll = rng();
    let wEarly: number;
    let wMid: number;
    let wLate: number;

    if (paceRoll < 0.28) {
      // Fast snowball game (<26 min)
      wEarly = 0.48;
      wMid = 0.37;
      wLate = 0.15;
    } else if (paceRoll < 0.72) {
      // Standard pro mid-game objective clash (26-34 min)
      wEarly = 0.24;
      wMid = 0.48;
      wLate = 0.28;
    } else {
      // Late Elder/Soul 5v5 scaling game (35+ min)
      wEarly = 0.12;
      wMid = 0.32;
      wLate = 0.56;
    }

    const tempoDelta = wEarly * dEarly + wMid * dMid + wLate * dLate;
    const structuralDelta =
      0.22 * dDamage + 0.20 * dEngage + 0.28 * dSyn + 0.24 * dComfort + sideBias;

    const deterministicMargin = (tempoDelta * 0.62 + structuralDelta * 0.85) * (0.35 + 0.65 * completionRatio);
    const simulatedMargin = deterministicMargin + nextGaussian(rng) * executionSigma;

    if (simulatedMargin > 0) {
      blueWins += 1;
    }

    // Map simulatedMargin [-30, +30] into 10 histogram bins
    const normalized = clamp((simulatedMargin + 30) / 60, 0, 0.9999);
    const bin = Math.floor(normalized * 10);
    distributionBins[bin] += 1;
  }

  const rawProb = blueWins / rollouts;
  const blueWinProb = clamp(Math.round(rawProb * 1000) / 1000, MIN_WIN_PROB, MAX_WIN_PROB);
  const redWinProb = Math.round((1 - blueWinProb) * 1000) / 1000;

  const se = Math.sqrt((blueWinProb * (1 - blueWinProb)) / rollouts);
  const ciLo = clamp(Math.round((blueWinProb - 1.96 * se) * 1000) / 1000, MIN_WIN_PROB, MAX_WIN_PROB);
  const ciHi = clamp(Math.round((blueWinProb + 1.96 * se) * 1000) / 1000, MIN_WIN_PROB, MAX_WIN_PROB);

  const computeMs = Math.max(0.1, Math.round((performance.now() - t0) * 100) / 100);

  return {
    blueWinProb,
    redWinProb,
    rollouts,
    computeMs,
    seed,
    confidenceInterval95: [ciLo, ciHi],
    distributionBins,
    blueMetrics: bm,
    redMetrics: rm,
    blueDamage: blueEval.damage,
    redDamage: redEval.damage,
    synergyHighlights: [...blueEval.synergyNotes, ...redEval.synergyNotes],
    counterHighlights: [...blueEval.counterNotes, ...redEval.counterNotes],
    compWarnings: [...blueEval.warnings, ...redEval.warnings],
  };
}
