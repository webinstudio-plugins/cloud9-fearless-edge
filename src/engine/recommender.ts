import { CHAMPIONS } from '../data/champions.ts';
import { COUNTER_EDGES, SYNERGY_PAIRS } from '../data/matchups.ts';
import {
  applyDraftAction,
  getCurrentStep,
  getGameTeams,
  getOpenRoles,
  getUnavailableChampions,
  inferBestRoleForPick,
} from './fearlessDraft.ts';
import { evaluateDraftMonteCarlo } from './monteCarlo.ts';
import {
  ROLE_LABELS,
  type ChampionProfile,
  type DraftRecommendation,
  type Role,
  type SeriesState,
  type Side,
  type TeamProfile,
} from './types.ts';

function countRemainingSTier(team: TeamProfile, role: Role, unavailable: Set<string>): number {
  return team.roster[role].pool.filter(
    (entry) => entry.tier === 'S' && !unavailable.has(entry.championId),
  ).length;
}

function getPlayerEntry(team: TeamProfile, role: Role, championId: string) {
  return team.roster[role].pool.find((e) => e.championId === championId);
}

function buildPickRationale(params: {
  champ: ChampionProfile;
  role: Role;
  ownTeam: TeamProfile;
  enemyTeam: TeamProfile;
  ownPickIds: Set<string>;
  enemyPickIds: Set<string>;
  winProbDelta: number;
  preservationPenalty: number;
  enemyPinchBonus: number;
  gameNumber: number;
  damageNeedsAp: boolean;
  damageNeedsAd: boolean;
}): string {
  const parts: string[] = [];

  // Check explicit counter or synergy trigger first
  const counterHit = COUNTER_EDGES.find(
    (e) => e.winner === params.champ.id && params.enemyPickIds.has(e.loser),
  );
  if (counterHit) {
    parts.push(counterHit.reason);
  }

  const synergyHit = SYNERGY_PAIRS.find(
    (p) =>
      (p.a === params.champ.id && params.ownPickIds.has(p.b)) ||
      (p.b === params.champ.id && params.ownPickIds.has(p.a)),
  );
  if (synergyHit && parts.length < 2) {
    parts.push(synergyHit.reason);
  }

  if (params.damageNeedsAp && params.champ.damage.ap >= 70) {
    parts.push('Preserves AP damage threat against armor-stacking');
  } else if (params.damageNeedsAd && params.champ.damage.ad >= 70) {
    parts.push('Stabilizes physical DPS share for mid/late objectives');
  }

  if (params.enemyPinchBonus > 0.004) {
    parts.push(
      `Fearless-pinches ${params.enemyTeam.code} ${ROLE_LABELS[params.role]} pool before Game ${Math.min(5, params.gameNumber + 1)}`,
    );
  } else if (params.preservationPenalty < -0.005) {
    parts.push(
      `Caution: burns last Game ${params.gameNumber} S-tier comfort pocket for ${params.ownTeam.roster[params.role].handle}`,
    );
  }

  const comfort = getPlayerEntry(params.ownTeam, params.role, params.champ.id);
  if (parts.length === 0 && comfort && comfort.mastery >= 88) {
    parts.push(
      `Signature comfort pick for ${params.ownTeam.roster[params.role].handle} (${Math.round(comfort.winRate * 100)}% WR)`,
    );
  }
  if (parts.length === 0) {
    parts.push(
      `Strong ${ROLE_LABELS[params.role]} ${params.champ.tags[0]?.toLowerCase() ?? 'meta'} priority (${params.champ.roles.length > 1 ? 'multi-role flex' : 'lane anchor'})`,
    );
  }

  const deltaStr = `${params.winProbDelta >= 0 ? '+' : ''}${(params.winProbDelta * 100).toFixed(1)}% MC equity`;
  return `${parts.slice(0, 2).join('; ')} (${deltaStr}).`;
}

/**
 * Generates Top-K AI Draft Recommendations (for either PICK or BAN active steps)
 * combining:
 *  1. Direct Monte Carlo win-probability marginal gain (or opponent denial delta on Bans)
 *  2. Lookahead Game 4/5 Fearless Pool Preservation Penalty (penalizes exhausting your own
 *     player's last S-tier pocket early in Games 1-3; rewards pinching an opponent role cliff!)
 *  3. Explicit natural-language tactical coaching rationales.
 */
export function getTopRecommendations(
  series: SeriesState,
  gameIndex = series.currentGameIndex,
  topK = 3,
): DraftRecommendation[] {
  const game = series.games[gameIndex];
  if (!game) return [];
  const step = getCurrentStep(game);
  if (!step) return [];

  const { blue, red } = getGameTeams(series, gameIndex);
  const actingSide: Side = step.side;
  const ownTeam = actingSide === 'BLUE' ? blue : red;
  const enemyTeam = actingSide === 'BLUE' ? red : blue;
  const ownPicks = actingSide === 'BLUE' ? game.bluePicks : game.redPicks;
  const enemyPicks = actingSide === 'BLUE' ? game.redPicks : game.bluePicks;

  const unavailable = getUnavailableChampions(series, gameIndex);
  const legalChamps = CHAMPIONS.filter((c) => !unavailable.has(c.id));
  if (legalChamps.length === 0) return [];

  const baseline = evaluateDraftMonteCarlo(series, gameIndex, { rollouts: 600 });
  const baseOwnWinProb = actingSide === 'BLUE' ? baseline.blueWinProb : baseline.redWinProb;
  const ownDamage = actingSide === 'BLUE' ? baseline.blueDamage : baseline.redDamage;
  const damageNeedsAp = ownPicks.length >= 2 && ownDamage.apPct < 24;
  const damageNeedsAd = ownPicks.length >= 2 && ownDamage.adPct < 28;

  const ownPickIds = new Set(ownPicks.map((p) => p.championId));
  const enemyPickIds = new Set(enemyPicks.map((p) => p.championId));

  if (step.type === 'PICK') {
    const openRoles = getOpenRoles(ownPicks);
    // Filter candidates that natively fit at least one open role (fallback to all legal if needed)
    let candidates = legalChamps.filter((c) => c.roles.some((r) => openRoles.includes(r)));
    if (candidates.length === 0) {
      candidates = legalChamps;
    }

    // Fast pre-scoring to pick top 14 candidates before Monte Carlo evaluation
    const preScored = candidates
      .map((champ) => {
        const suggestedRole = inferBestRoleForPick(champ.id, ownPicks);
        const comfort = getPlayerEntry(ownTeam, suggestedRole, champ.id)?.mastery ?? 65;
        const tierBoost = champ.tier === 'S' ? 8 : champ.tier === 'A' ? 4 : 0;
        const flexBoost = champ.roles.length > 1 && ownPicks.length <= 2 ? 4 : 0;
        return { champ, suggestedRole, preScore: comfort + tierBoost + flexBoost };
      })
      .sort((a, b) => b.preScore - a.preScore)
      .slice(0, 14);

    const evaluated: DraftRecommendation[] = preScored.map(({ champ, suggestedRole }) => {
      const nextSeries = applyDraftAction(series, champ.id, gameIndex);
      const nextEval = evaluateDraftMonteCarlo(nextSeries, gameIndex, { rollouts: 600 });
      const projectedWinProb = actingSide === 'BLUE' ? nextEval.blueWinProb : nextEval.redWinProb;
      const winProbDelta = Math.round((projectedWinProb - baseOwnWinProb) * 1000) / 1000;

      // Lookahead Game 4/5 Fearless Pool Preservation Penalty:
      // In Games 1-3, burning your own player's LAST remaining S-tier comfort champ incurs a small
      // lookahead penalty unless the game is already Game 4/5 (all-in!).
      const ownComfort = getPlayerEntry(ownTeam, suggestedRole, champ.id);
      const ownSTierLeft = countRemainingSTier(ownTeam, suggestedRole, unavailable);
      let preservationPenalty = 0;
      if (game.gameNumber <= 3 && ownComfort?.tier === 'S' && ownSTierLeft === 1) {
        preservationPenalty = -0.012 * (4 - game.gameNumber) * 0.5;
      }

      // Opponent Fearless Pinch Bonus: taking a champion that is ALSO an S-tier comfort pick
      // for the opposing player in an unfilled role permanently locks it for future games!
      const enemyOpenRoles = getOpenRoles(enemyPicks);
      let enemyPinchBonus = 0;
      if (enemyOpenRoles.includes(suggestedRole)) {
        const enemyComfort = getPlayerEntry(enemyTeam, suggestedRole, champ.id);
        const enemySTierLeft = countRemainingSTier(enemyTeam, suggestedRole, unavailable);
        if (enemyComfort?.tier === 'S') {
          enemyPinchBonus = enemySTierLeft <= 2 ? 0.014 : 0.006;
        }
      }

      const netLookahead = Math.round((preservationPenalty + enemyPinchBonus) * 1000) / 1000;
      const compositeScore = Math.round((winProbDelta + netLookahead) * 10000) / 10000;

      const tags: string[] = [ROLE_LABELS[suggestedRole]];
      if (champ.roles.length > 1) tags.push('Flex');
      if (enemyPinchBonus > 0.005) tags.push('Fearless Pinch');
      if (preservationPenalty < -0.004) tags.push('Pool Cost');
      if (damageNeedsAp && champ.damage.ap >= 70) tags.push('AP Balance');

      return {
        championId: champ.id,
        championName: champ.name,
        action: 'PICK',
        side: actingSide,
        suggestedRole,
        winProbDelta,
        projectedWinProb,
        preservationPenalty: netLookahead,
        compositeScore,
        rationale: buildPickRationale({
          champ,
          role: suggestedRole,
          ownTeam,
          enemyTeam,
          ownPickIds,
          enemyPickIds,
          winProbDelta,
          preservationPenalty,
          enemyPinchBonus,
          gameNumber: game.gameNumber,
          damageNeedsAp,
          damageNeedsAd,
        }),
        tags: tags.slice(0, 3),
      };
    });

    return evaluated
      .sort((a, b) => b.compositeScore - a.compositeScore || a.championId.localeCompare(b.championId))
      .slice(0, topK);
  }

  // ======================== BAN RECOMMENDATION ENGINE ========================
  // Rank legal champions by threat posed if the opponent picks them next:
  // Combines opponent comfort mastery, opponent role cliff pressure, counter threat vs own picks,
  // and meta S-tier priority.
  const enemyOpenRoles = getOpenRoles(enemyPicks);
  const banCandidates: DraftRecommendation[] = legalChamps
    .map((champ) => {
      // Find the enemy open role where this champ is deadliest
      let bestEnemyRole: Role = champ.roles.find((r) => enemyOpenRoles.includes(r)) ?? champ.roles[0];
      let bestThreat = 0;
      let isEnemyCliff = false;
      let enemyHandle = enemyTeam.roster[bestEnemyRole].handle;

      for (const role of champ.roles) {
        if (!enemyOpenRoles.includes(role)) continue;
        const entry = getPlayerEntry(enemyTeam, role, champ.id);
        const sLeft = countRemainingSTier(enemyTeam, role, unavailable);
        const mastery = entry?.mastery ?? 62;
        const cliffMult = entry?.tier === 'S' && sLeft <= 2 ? 1.25 : 1.0;
        const threat = mastery * cliffMult;
        if (threat > bestThreat) {
          bestThreat = threat;
          bestEnemyRole = role;
          enemyHandle = enemyTeam.roster[role].handle;
          isEnemyCliff = Boolean(entry?.tier === 'S' && sLeft <= 2);
        }
      }

      // Check if champion hard-counters our already-locked picks or pairs with enemy picks
      const counterThreat = COUNTER_EDGES.filter(
        (e) => e.winner === champ.id && ownPickIds.has(e.loser),
      ).reduce((s, e) => s + e.bonus, 0);

      const enemySynergyThreat = SYNERGY_PAIRS.filter(
        (p) =>
          (p.a === champ.id && enemyPickIds.has(p.b)) ||
          (p.b === champ.id && enemyPickIds.has(p.a)),
      ).reduce((s, p) => s + p.bonus, 0);

      const tierBase = champ.tier === 'S' ? 14 : champ.tier === 'A' ? 7 : 1;
      const flexDanger = champ.roles.length > 1 && game.history.length < 6 ? 7 : 0;

      // Avoid banning away our own player's ONLY remaining S-tier comfort pick if we haven't picked that role
      const ownOpenRoles = getOpenRoles(ownPicks);
      const ownEntry = ownOpenRoles.includes(bestEnemyRole)
        ? getPlayerEntry(ownTeam, bestEnemyRole, champ.id)
        : undefined;
      const ownSTierLeft = countRemainingSTier(ownTeam, bestEnemyRole, unavailable);
      const selfHarmPenalty = ownEntry?.tier === 'S' && ownSTierLeft <= 1 ? -14 : 0;

      const rawThreatScore =
        bestThreat * 0.45 +
        tierBase +
        flexDanger +
        counterThreat * 5.2 +
        enemySynergyThreat * 4.5 +
        selfHarmPenalty;

      // Express ban value as estimated opponent win-prob denial
      const denialDelta = Math.round(Math.max(0.005, (rawThreatScore - 32) / 900) * 1000) / 1000;
      const projectedWinProb = Math.min(0.95, Math.round((baseOwnWinProb + denialDelta) * 1000) / 1000);
      const cliffBonus = isEnemyCliff ? 0.012 : 0;

      const reasons: string[] = [];
      if (isEnemyCliff) {
        reasons.push(
          `Denies ${enemyTeam.code} ${enemyHandle}'s last S-tier ${ROLE_LABELS[bestEnemyRole]} comfort pick in Game ${game.gameNumber}`,
        );
      } else if (counterThreat > 0) {
        const hit = COUNTER_EDGES.find((e) => e.winner === champ.id && ownPickIds.has(e.loser));
        if (hit) reasons.push(`Blocks hard counter: ${hit.reason}`);
      } else if (enemySynergyThreat > 0) {
        const pair = SYNERGY_PAIRS.find(
          (p) =>
            (p.a === champ.id && enemyPickIds.has(p.b)) ||
            (p.b === champ.id && enemyPickIds.has(p.a)),
        );
        if (pair) reasons.push(`Breaks enemy combo: ${pair.reason}`);
      } else {
        const entry = getPlayerEntry(enemyTeam, bestEnemyRole, champ.id);
        if (entry && entry.mastery >= 88) {
          reasons.push(
            `Target-bans ${enemyTeam.code} ${enemyHandle}'s ${Math.round(entry.winRate * 100)}% WR signature ${ROLE_LABELS[bestEnemyRole]}`,
          );
        } else {
          reasons.push(
            `Removes high-priority ${champ.tier}-tier ${ROLE_LABELS[bestEnemyRole]} threat${champ.roles.length > 1 ? ' (flex denial)' : ''}`,
          );
        }
      }

      const tags: string[] = [ROLE_LABELS[bestEnemyRole]];
      if (isEnemyCliff) tags.push('Pool Cliff');
      if (counterThreat > 0) tags.push('Counter Block');
      if (enemySynergyThreat > 0) tags.push('Combo Break');
      if (tags.length === 1 && champ.roles.length > 1) tags.push('Flex Deny');

      return {
        championId: champ.id,
        championName: champ.name,
        action: 'BAN' as const,
        side: actingSide,
        suggestedRole: bestEnemyRole,
        winProbDelta: denialDelta,
        projectedWinProb,
        preservationPenalty: cliffBonus,
        compositeScore: Math.round((rawThreatScore + cliffBonus * 200) * 100) / 100,
        rationale: `${reasons[0]} (est. +${(denialDelta * 100).toFixed(1)}% draft edge).`,
        tags: tags.slice(0, 3),
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore || a.championId.localeCompare(b.championId));

  return banCandidates.slice(0, topK);
}
