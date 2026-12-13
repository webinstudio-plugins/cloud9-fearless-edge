import { getChampion } from '../data/champions.ts';
import { getFearlessLockedSet } from './fearlessDraft.ts';
import {
  ROLES,
  type PoolExhaustionReport,
  type Role,
  type RolePoolSnapshot,
  type SeriesState,
  type TeamExhaustionGamePoint,
  type TeamProfile,
} from './types.ts';

function evaluateRolePool(
  team: TeamProfile,
  role: Role,
  lockedSet: Set<string>,
): RolePoolSnapshot {
  const player = team.roster[role];
  const remaining = player.pool
    .filter((entry) => !lockedSet.has(entry.championId))
    .sort((a, b) => b.mastery - a.mastery);

  const sTierLeft = remaining.filter((e) => e.tier === 'S').length;
  const aTierLeft = remaining.filter((e) => e.tier === 'A').length;

  // Comfort index compares remaining top-3 mastery capacity against starting top-3 capacity
  const initialTop3 = [...player.pool]
    .sort((a, b) => b.mastery - a.mastery)
    .slice(0, 3)
    .reduce((acc, e) => acc + e.mastery, 0);

  const remainingTop3 = remaining.slice(0, 3).reduce((acc, e) => acc + e.mastery, 0);
  const depthFactor = Math.min(1, remaining.length / 4);
  const rawIndex =
    initialTop3 > 0 ? (remainingTop3 / initialTop3) * 80 + depthFactor * 20 : 0;
  const comfortIndex = Math.max(0, Math.min(100, Math.round(rawIndex)));

  let cliffAlert: 'CRITICAL' | 'WARNING' | 'STABLE' = 'STABLE';
  if (sTierLeft === 0 && aTierLeft <= 1) {
    cliffAlert = 'CRITICAL';
  } else if (sTierLeft === 0 || remaining.length <= 2) {
    cliffAlert = 'WARNING';
  }

  return {
    role,
    playerHandle: player.handle,
    availableCount: remaining.length,
    sTierLeft,
    aTierLeft,
    comfortIndex,
    cliffAlert,
    remainingTopChamps: remaining
      .slice(0, 4)
      .map((e) => getChampion(e.championId)?.name ?? e.championId),
  };
}

/**
 * Computes Games 1..5 cumulative Fearless Draft Champion Pool Exhaustion curves.
 * - For games up through the current game (and any completed games), uses the EXACT
 *   cumulative Fearless lock set from prior picked champions.
 * - For unplayed future games in the Bo5, projects additional meta exhaustion by locking
 *   each team's highest-mastery remaining role staples per simulated future game, giving
 *   coaches a forward-looking Games 3-5 Comfort Cliff radar.
 */
export function computePoolExhaustion(series: SeriesState): PoolExhaustionReport {
  const teamASeries: TeamExhaustionGamePoint[] = [];
  const teamBSeries: TeamExhaustionGamePoint[] = [];
  const cliffAlerts: PoolExhaustionReport['cliffAlerts'] = [];

  // Track projected locked set for unplayed future games
  const projectedLocked = new Set<string>();

  for (let gIdx = 0; gIdx < 5; gIdx += 1) {
    const gameNum = (gIdx + 1) as 1 | 2 | 3 | 4 | 5;
    const exactLockedPrior = getFearlessLockedSet(series, gIdx);

    // Synchronize projectedLocked with any real picks already made in prior games
    for (const id of exactLockedPrior) {
      projectedLocked.add(id);
    }

    // If previous game hasn't finished picking 10 champions yet, project its expected 10 locks
    if (gIdx > 0) {
      const prevGame = series.games[gIdx - 1];
      const prevPickCount = prevGame.bluePicks.length + prevGame.redPicks.length;
      if (prevPickCount < 10) {
        for (const role of ROLES) {
          for (const team of [series.teamA, series.teamB]) {
            const candidate = team.roster[role].pool
              .filter((e) => !projectedLocked.has(e.championId))
              .sort((a, b) => b.mastery - a.mastery)[0];
            if (candidate) {
              projectedLocked.add(candidate.championId);
            }
          }
        }
      }
    }

    const activeLockSet = gIdx <= series.currentGameIndex ? exactLockedPrior : new Set(projectedLocked);

    const buildPoint = (team: TeamProfile): TeamExhaustionGamePoint => {
      const roles = {} as Record<Role, RolePoolSnapshot>;
      let sumComfort = 0;
      for (const role of ROLES) {
        const snap = evaluateRolePool(team, role, activeLockSet);
        roles[role] = snap;
        sumComfort += snap.comfortIndex;
      }
      return {
        gameNumber: gameNum,
        lockedCountPrior: activeLockSet.size,
        aggregateComfort: Math.round(sumComfort / ROLES.length),
        roles,
      };
    };

    const pointA = buildPoint(series.teamA);
    const pointB = buildPoint(series.teamB);
    teamASeries.push(pointA);
    teamBSeries.push(pointB);

    // Emit cliff alerts for the current game and upcoming games
    if (gIdx >= series.currentGameIndex) {
      for (const [team, pt] of [
        [series.teamA, pointA],
        [series.teamB, pointB],
      ] as const) {
        for (const role of ROLES) {
          const snap = pt.roles[role];
          if (snap.cliffAlert !== 'STABLE') {
            const existing = cliffAlerts.find(
              (a) => a.teamCode === team.code && a.role === role,
            );
            if (!existing) {
              cliffAlerts.push({
                teamCode: team.code,
                role,
                playerHandle: snap.playerHandle,
                gameNumber: gameNum,
                severity: snap.cliffAlert,
                message:
                  snap.cliffAlert === 'CRITICAL'
                    ? `${team.code} ${snap.playerHandle} (${role}) hits Comfort Cliff by Game ${gameNum} — 0 S-tier & ${snap.aTierLeft} A-tier left`
                    : `${team.code} ${snap.playerHandle} (${role}) pool thinning by Game ${gameNum} (${snap.availableCount} comfort picks remaining)`,
              });
            }
          }
        }
      }
    }
  }

  // Sort CRITICAL alerts first, then earliest game number
  cliffAlerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'CRITICAL' ? -1 : 1;
    return a.gameNumber - b.gameNumber;
  });

  return {
    teamAId: series.teamA.id,
    teamBId: series.teamB.id,
    teamASeries,
    teamBSeries,
    cliffAlerts,
  };
}
