import { CHAMPION_MAP, getChampion } from '../data/champions.ts';
import {
  ROLES,
  type DraftPhase,
  type DraftPick,
  type DraftStepDef,
  type GameDraftState,
  type Role,
  type SeriesState,
  type Side,
  type TeamProfile,
} from './types.ts';

/**
 * Official League of Legends Pro Tournament 20-step Draft Order:
 * - Ban Phase 1 (6):  B1, R1, B2, R2, B3, R3
 * - Pick Phase 1 (6): B1, R1, R2, B2, B3, R3
 * - Ban Phase 2 (4):  R4, B4, R5, B5
 * - Pick Phase 2 (4): R4, B4, B5, R5
 */
export const DRAFT_SEQUENCE: readonly DraftStepDef[] = [
  // Ban Phase 1
  { stepIndex: 0, side: 'BLUE', type: 'BAN', phase: 'BAN_PHASE_1', slotIndex: 0, label: 'Blue Ban 1' },
  { stepIndex: 1, side: 'RED', type: 'BAN', phase: 'BAN_PHASE_1', slotIndex: 0, label: 'Red Ban 1' },
  { stepIndex: 2, side: 'BLUE', type: 'BAN', phase: 'BAN_PHASE_1', slotIndex: 1, label: 'Blue Ban 2' },
  { stepIndex: 3, side: 'RED', type: 'BAN', phase: 'BAN_PHASE_1', slotIndex: 1, label: 'Red Ban 2' },
  { stepIndex: 4, side: 'BLUE', type: 'BAN', phase: 'BAN_PHASE_1', slotIndex: 2, label: 'Blue Ban 3' },
  { stepIndex: 5, side: 'RED', type: 'BAN', phase: 'BAN_PHASE_1', slotIndex: 2, label: 'Red Ban 3' },
  // Pick Phase 1
  { stepIndex: 6, side: 'BLUE', type: 'PICK', phase: 'PICK_PHASE_1', slotIndex: 0, label: 'Blue Pick 1' },
  { stepIndex: 7, side: 'RED', type: 'PICK', phase: 'PICK_PHASE_1', slotIndex: 0, label: 'Red Pick 1' },
  { stepIndex: 8, side: 'RED', type: 'PICK', phase: 'PICK_PHASE_1', slotIndex: 1, label: 'Red Pick 2' },
  { stepIndex: 9, side: 'BLUE', type: 'PICK', phase: 'PICK_PHASE_1', slotIndex: 1, label: 'Blue Pick 2' },
  { stepIndex: 10, side: 'BLUE', type: 'PICK', phase: 'PICK_PHASE_1', slotIndex: 2, label: 'Blue Pick 3' },
  { stepIndex: 11, side: 'RED', type: 'PICK', phase: 'PICK_PHASE_1', slotIndex: 2, label: 'Red Pick 3' },
  // Ban Phase 2
  { stepIndex: 12, side: 'RED', type: 'BAN', phase: 'BAN_PHASE_2', slotIndex: 3, label: 'Red Ban 4' },
  { stepIndex: 13, side: 'BLUE', type: 'BAN', phase: 'BAN_PHASE_2', slotIndex: 3, label: 'Blue Ban 4' },
  { stepIndex: 14, side: 'RED', type: 'BAN', phase: 'BAN_PHASE_2', slotIndex: 4, label: 'Red Ban 5' },
  { stepIndex: 15, side: 'BLUE', type: 'BAN', phase: 'BAN_PHASE_2', slotIndex: 4, label: 'Blue Ban 5' },
  // Pick Phase 2
  { stepIndex: 16, side: 'RED', type: 'PICK', phase: 'PICK_PHASE_2', slotIndex: 3, label: 'Red Pick 4' },
  { stepIndex: 17, side: 'BLUE', type: 'PICK', phase: 'PICK_PHASE_2', slotIndex: 3, label: 'Blue Pick 4' },
  { stepIndex: 18, side: 'BLUE', type: 'PICK', phase: 'PICK_PHASE_2', slotIndex: 4, label: 'Blue Pick 5' },
  { stepIndex: 19, side: 'RED', type: 'PICK', phase: 'PICK_PHASE_2', slotIndex: 4, label: 'Red Pick 5' },
] as const;

export interface FearlessLockRecord {
  championId: string;
  gameNumber: 1 | 2 | 3 | 4 | 5;
  teamId: string;
  teamCode: string;
  side: Side;
  role: Role;
}

export function createEmptyGame(
  gameNumber: 1 | 2 | 3 | 4 | 5,
  blueTeamId: string,
  redTeamId: string,
): GameDraftState {
  return {
    gameNumber,
    blueTeamId,
    redTeamId,
    blueBans: [],
    redBans: [],
    bluePicks: [],
    redPicks: [],
    history: [],
    winner: null,
  };
}

export function createSeries(params: {
  seriesId: string;
  title: string;
  tournament: string;
  patch: string;
  teamA: TeamProfile;
  teamB: TeamProfile;
}): SeriesState {
  const games: GameDraftState[] = ([1, 2, 3, 4, 5] as const).map((gameNumber) => {
    // Alternate default starting sides across Bo5 (overridable per game)
    const blueTeamId = gameNumber % 2 === 1 ? params.teamA.id : params.teamB.id;
    const redTeamId = gameNumber % 2 === 1 ? params.teamB.id : params.teamA.id;
    return createEmptyGame(gameNumber, blueTeamId, redTeamId);
  });

  return {
    seriesId: params.seriesId,
    title: params.title,
    tournament: params.tournament,
    format: 'BO5_FEARLESS',
    patch: params.patch,
    teamA: params.teamA,
    teamB: params.teamB,
    currentGameIndex: 0,
    games,
  };
}

export function getTeamById(series: SeriesState, teamId: string): TeamProfile {
  return series.teamA.id === teamId ? series.teamA : series.teamB;
}

export function getGameTeams(
  series: SeriesState,
  gameIndex: number,
): { blue: TeamProfile; red: TeamProfile } {
  const game = series.games[gameIndex];
  return {
    blue: getTeamById(series, game.blueTeamId),
    red: getTeamById(series, game.redTeamId),
  };
}

export function getCurrentStep(game: GameDraftState): DraftStepDef | null {
  if (game.history.length >= DRAFT_SEQUENCE.length) {
    return null;
  }
  return DRAFT_SEQUENCE[game.history.length];
}

export function getCurrentPhase(game: GameDraftState): DraftPhase {
  const step = getCurrentStep(game);
  return step ? step.phase : 'COMPLETE';
}

export function isGameDraftComplete(game: GameDraftState): boolean {
  return game.history.length >= DRAFT_SEQUENCE.length;
}

/**
 * Core Hard Fearless Draft Invariant:
 * Any champion PICKED by EITHER team in Games 1..(gameIndex) is permanently locked
 * for Games (gameIndex + 1)..5. Bans from previous games do NOT lock champions.
 */
export function getFearlessLockRecords(
  series: SeriesState,
  targetGameIndex: number,
): FearlessLockRecord[] {
  const records: FearlessLockRecord[] = [];
  for (let i = 0; i < targetGameIndex; i += 1) {
    const game = series.games[i];
    if (!game) continue;
    const blueTeam = getTeamById(series, game.blueTeamId);
    const redTeam = getTeamById(series, game.redTeamId);
    for (const pick of game.bluePicks) {
      records.push({
        championId: pick.championId,
        gameNumber: game.gameNumber,
        teamId: blueTeam.id,
        teamCode: blueTeam.code,
        side: 'BLUE',
        role: pick.assignedRole,
      });
    }
    for (const pick of game.redPicks) {
      records.push({
        championId: pick.championId,
        gameNumber: game.gameNumber,
        teamId: redTeam.id,
        teamCode: redTeam.code,
        side: 'RED',
        role: pick.assignedRole,
      });
    }
  }
  return records;
}

export function getFearlessLockedSet(series: SeriesState, targetGameIndex: number): Set<string> {
  return new Set(getFearlessLockRecords(series, targetGameIndex).map((r) => r.championId));
}

/**
 * Returns all champions locked across ALL games other than targetGameIndex when checking
 * cross-game uniqueness (in chronological play, prior games strictly lock later games).
 */
export function getCurrentGameBannedSet(game: GameDraftState): Set<string> {
  return new Set([...game.blueBans, ...game.redBans]);
}

export function getCurrentGamePickedSet(game: GameDraftState): Set<string> {
  return new Set([
    ...game.bluePicks.map((p) => p.championId),
    ...game.redPicks.map((p) => p.championId),
  ]);
}

export function getUnavailableChampions(series: SeriesState, gameIndex: number): Set<string> {
  const game = series.games[gameIndex];
  const unavailable = getFearlessLockedSet(series, gameIndex);
  for (const b of game.blueBans) unavailable.add(b);
  for (const b of game.redBans) unavailable.add(b);
  for (const p of game.bluePicks) unavailable.add(p.championId);
  for (const p of game.redPicks) unavailable.add(p.championId);
  return unavailable;
}

/**
 * Checks whether picking or banning a champion in targetGameIndex is strictly legal
 * under official Bo5 Hard Fearless rules.
 */
export function validateDraftAction(
  series: SeriesState,
  gameIndex: number,
  championId: string,
): { ok: true } | { ok: false; reason: string } {
  const game = series.games[gameIndex];
  if (!game) {
    return { ok: false, reason: `Invalid game index ${gameIndex}` };
  }
  if (!CHAMPION_MAP.has(championId)) {
    return { ok: false, reason: `Unknown champion ID: ${championId}` };
  }
  const step = getCurrentStep(game);
  if (!step) {
    return { ok: false, reason: `Game ${game.gameNumber} draft is already complete` };
  }
  const fearlessLocked = getFearlessLockedSet(series, gameIndex);
  if (fearlessLocked.has(championId)) {
    return {
      ok: false,
      reason: `${championId} is Fearless-locked from an earlier game in this Bo5`,
    };
  }
  if (getCurrentGameBannedSet(game).has(championId)) {
    return { ok: false, reason: `${championId} is already banned in Game ${game.gameNumber}` };
  }
  if (getCurrentGamePickedSet(game).has(championId)) {
    return { ok: false, reason: `${championId} is already picked in Game ${game.gameNumber}` };
  }
  return { ok: true };
}

/**
 * Optimal exact role assignment (backtracking over at most 5 picks) so multi-role flex picks
 * automatically resolve to the highest-priority valid role permutation without collisions.
 */
export function resolveOptimalRoles(picks: readonly DraftPick[]): DraftPick[] {
  if (picks.length === 0) return [];

  let bestScore = -Infinity;
  let bestAssignment: Role[] | null = null;
  const used = new Set<Role>();
  const current: Role[] = new Array(picks.length);

  function dfs(idx: number, score: number): void {
    if (idx === picks.length) {
      if (score > bestScore) {
        bestScore = score;
        bestAssignment = [...current];
      }
      return;
    }

    const pick = picks[idx];
    const champ = getChampion(pick.championId);
    const preferredRoles = champ ? champ.roles : [pick.assignedRole];

    for (const role of ROLES) {
      if (used.has(role)) continue;
      const prefIdx = preferredRoles.indexOf(role);
      const roleScore = prefIdx === 0 ? 10 : prefIdx === 1 ? 6 : prefIdx >= 2 ? 3 : -8;
      // Slight tie-breaker preserving explicit user-assigned role
      const stickyBonus = pick.assignedRole === role ? 0.5 : 0;
      used.add(role);
      current[idx] = role;
      dfs(idx + 1, score + roleScore + stickyBonus);
      used.delete(role);
    }
  }

  dfs(0, 0);

  const finalRoles: Role[] = bestAssignment ?? picks.map((p) => p.assignedRole);
  return picks.map((pick, i) => ({
    ...pick,
    assignedRole: finalRoles[i],
  }));
}

export function getOpenRoles(picks: readonly DraftPick[]): Role[] {
  const taken = new Set(picks.map((p) => p.assignedRole));
  return ROLES.filter((r) => !taken.has(r));
}

export function inferBestRoleForPick(championId: string, existingPicks: readonly DraftPick[]): Role {
  const champ = getChampion(championId);
  const open = getOpenRoles(existingPicks);
  if (champ) {
    for (const r of champ.roles) {
      if (open.includes(r)) return r;
    }
  }
  return open[0] ?? champ?.roles[0] ?? 'MID';
}

export function applyDraftAction(
  series: SeriesState,
  championId: string,
  gameIndex = series.currentGameIndex,
): SeriesState {
  const validation = validateDraftAction(series, gameIndex, championId);
  if (!validation.ok) {
    throw new Error(validation.reason);
  }

  const game = series.games[gameIndex];
  const step = getCurrentStep(game)!;

  const nextGame: GameDraftState = {
    ...game,
    blueBans: [...game.blueBans],
    redBans: [...game.redBans],
    bluePicks: [...game.bluePicks],
    redPicks: [...game.redPicks],
    history: [
      ...game.history,
      {
        stepIndex: step.stepIndex,
        side: step.side,
        type: step.type,
        championId,
      },
    ],
  };

  if (step.type === 'BAN') {
    if (step.side === 'BLUE') {
      nextGame.blueBans.push(championId);
    } else {
      nextGame.redBans.push(championId);
    }
  } else {
    if (step.side === 'BLUE') {
      const assignedRole = inferBestRoleForPick(championId, nextGame.bluePicks);
      nextGame.bluePicks = resolveOptimalRoles([
        ...nextGame.bluePicks,
        { championId, assignedRole, stepIndex: step.stepIndex },
      ]);
    } else {
      const assignedRole = inferBestRoleForPick(championId, nextGame.redPicks);
      nextGame.redPicks = resolveOptimalRoles([
        ...nextGame.redPicks,
        { championId, assignedRole, stepIndex: step.stepIndex },
      ]);
    }
  }

  const nextGames = series.games.map((g, idx) => (idx === gameIndex ? nextGame : g));
  return {
    ...series,
    games: nextGames,
  };
}

export function undoLastDraftAction(
  series: SeriesState,
  gameIndex = series.currentGameIndex,
): SeriesState {
  const game = series.games[gameIndex];
  if (!game || game.history.length === 0) return series;

  const last = game.history[game.history.length - 1];
  const nextGame: GameDraftState = {
    ...game,
    blueBans: last.type === 'BAN' && last.side === 'BLUE' ? game.blueBans.slice(0, -1) : [...game.blueBans],
    redBans: last.type === 'BAN' && last.side === 'RED' ? game.redBans.slice(0, -1) : [...game.redBans],
    bluePicks:
      last.type === 'PICK' && last.side === 'BLUE'
        ? resolveOptimalRoles(game.bluePicks.filter((p) => p.championId !== last.championId))
        : [...game.bluePicks],
    redPicks:
      last.type === 'PICK' && last.side === 'RED'
        ? resolveOptimalRoles(game.redPicks.filter((p) => p.championId !== last.championId))
        : [...game.redPicks],
    history: game.history.slice(0, -1),
    winner: null,
  };

  return {
    ...series,
    games: series.games.map((g, idx) => (idx === gameIndex ? nextGame : g)),
  };
}

export function resetCurrentGame(
  series: SeriesState,
  gameIndex = series.currentGameIndex,
): SeriesState {
  const game = series.games[gameIndex];
  if (!game) return series;
  const cleared = createEmptyGame(game.gameNumber, game.blueTeamId, game.redTeamId);
  return {
    ...series,
    games: series.games.map((g, idx) => (idx === gameIndex ? cleared : g)),
  };
}

export function swapGameSides(
  series: SeriesState,
  gameIndex = series.currentGameIndex,
): SeriesState {
  const game = series.games[gameIndex];
  if (!game) return series;
  const swapped: GameDraftState = {
    ...game,
    blueTeamId: game.redTeamId,
    redTeamId: game.blueTeamId,
  };
  return {
    ...series,
    games: series.games.map((g, idx) => (idx === gameIndex ? swapped : g)),
  };
}

export function assignPickRole(
  series: SeriesState,
  side: Side,
  championId: string,
  targetRole: Role,
  gameIndex = series.currentGameIndex,
): SeriesState {
  const game = series.games[gameIndex];
  if (!game) return series;
  const picks = side === 'BLUE' ? [...game.bluePicks] : [...game.redPicks];
  const currentIdx = picks.findIndex((p) => p.championId === championId);
  if (currentIdx === -1) return series;

  const previousRole = picks[currentIdx].assignedRole;
  const conflictIdx = picks.findIndex((p) => p.assignedRole === targetRole);

  picks[currentIdx] = { ...picks[currentIdx], assignedRole: targetRole };
  if (conflictIdx !== -1 && conflictIdx !== currentIdx) {
    picks[conflictIdx] = { ...picks[conflictIdx], assignedRole: previousRole };
  }

  const nextGame: GameDraftState = {
    ...game,
    bluePicks: side === 'BLUE' ? picks : game.bluePicks,
    redPicks: side === 'RED' ? picks : game.redPicks,
  };
  return {
    ...series,
    games: series.games.map((g, idx) => (idx === gameIndex ? nextGame : g)),
  };
}

export function recordGameWinner(
  series: SeriesState,
  winner: Side,
  gameIndex = series.currentGameIndex,
): SeriesState {
  const game = series.games[gameIndex];
  if (!game) return series;
  const nextGame: GameDraftState = {
    ...game,
    winner,
  };
  return {
    ...series,
    games: series.games.map((g, idx) => (idx === gameIndex ? nextGame : g)),
  };
}

export function getSeriesScore(series: SeriesState): {
  teamAWins: number;
  teamBWins: number;
  seriesWinnerId: string | null;
} {
  let teamAWins = 0;
  let teamBWins = 0;

  for (const game of series.games) {
    if (!game.winner) continue;
    const winningTeamId = game.winner === 'BLUE' ? game.blueTeamId : game.redTeamId;
    if (winningTeamId === series.teamA.id) {
      teamAWins += 1;
    } else if (winningTeamId === series.teamB.id) {
      teamBWins += 1;
    }
  }

  const seriesWinnerId =
    teamAWins >= 3 ? series.teamA.id : teamBWins >= 3 ? series.teamB.id : null;
  return { teamAWins, teamBWins, seriesWinnerId };
}

/**
 * Verifies the Bo5 Fearless Draft global invariant across Games 1..5:
 * No champion may appear as a pick in more than one game of the series.
 */
export function verifySeriesFearlessInvariant(series: SeriesState): {
  valid: boolean;
  duplicates: Array<{ championId: string; games: number[] }>;
} {
  const seen = new Map<string, number[]>();
  for (const game of series.games) {
    for (const p of [...game.bluePicks, ...game.redPicks]) {
      const list = seen.get(p.championId) ?? [];
      list.push(game.gameNumber);
      seen.set(p.championId, list);
    }
  }

  const duplicates: Array<{ championId: string; games: number[] }> = [];
  for (const [championId, games] of seen.entries()) {
    if (games.length > 1) {
      duplicates.push({ championId, games });
    }
  }
  return { valid: duplicates.length === 0, duplicates };
}
