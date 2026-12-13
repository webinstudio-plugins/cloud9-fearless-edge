import { getChampion } from '../data/champions.ts';
import {
  getCurrentStep,
  getFearlessLockRecords,
  getGameTeams,
  getSeriesScore,
} from './fearlessDraft.ts';
import { computeDraftVsExecutionAttribution } from './gridAdapter.ts';
import { evaluateDraftMonteCarlo } from './monteCarlo.ts';
import { computePoolExhaustion } from './poolExhaustion.ts';
import { getTopRecommendations } from './recommender.ts';
import {
  ROLE_LABELS,
  ROLES,
  type GridSeriesTelemetry,
  type SeriesState,
} from './types.ts';

function champName(id: string): string {
  return getChampion(id)?.name ?? id;
}

export interface CoachBriefPayload {
  generatedAt: string;
  generator: string;
  seriesId: string;
  title: string;
  patch: string;
  currentGame: number;
  score: {
    teamACode: string;
    teamAWins: number;
    teamBCode: string;
    teamBWins: number;
  };
  fearlessLockedCount: number;
  fearlessLockedChampions: string[];
  winProbability: {
    blueTeam: string;
    redTeam: string;
    blueWinProb: number;
    redWinProb: number;
    rollouts: number;
  };
  topRecommendations: Array<{
    action: string;
    champion: string;
    role: string;
    deltaPct: number;
    rationale: string;
  }>;
  cliffAlerts: Array<{
    teamCode: string;
    player: string;
    role: string;
    gameNumber: number;
    severity: string;
    message: string;
  }>;
  compWarnings: string[];
  gridAttributionSummary: Array<{
    gameNumber: number;
    winner: string;
    goldDiffAt15: number;
    draftEquityBlue: number;
    executionDeltaGold: number;
    verdict: string;
  }>;
}

export function generateCoachBriefJson(
  series: SeriesState,
  telemetry: GridSeriesTelemetry | null,
  gameIndex = series.currentGameIndex,
): CoachBriefPayload {
  const game = series.games[gameIndex];
  const { blue, red } = getGameTeams(series, gameIndex);
  const score = getSeriesScore(series);
  const locks = getFearlessLockRecords(series, gameIndex);
  const mc = evaluateDraftMonteCarlo(series, gameIndex);
  const recs = getTopRecommendations(series, gameIndex, 3);
  const exhaustion = computePoolExhaustion(series);
  const attribution = telemetry ? computeDraftVsExecutionAttribution(telemetry) : [];

  return {
    generatedAt: new Date().toISOString(),
    generator: 'FearlessEdge v1.0.0 (Webin Studio)',
    seriesId: series.seriesId,
    title: series.title,
    patch: series.patch,
    currentGame: game.gameNumber,
    score: {
      teamACode: series.teamA.code,
      teamAWins: score.teamAWins,
      teamBCode: series.teamB.code,
      teamBWins: score.teamBWins,
    },
    fearlessLockedCount: locks.length,
    fearlessLockedChampions: locks.map((l) => champName(l.championId)),
    winProbability: {
      blueTeam: blue.code,
      redTeam: red.code,
      blueWinProb: mc.blueWinProb,
      redWinProb: mc.redWinProb,
      rollouts: mc.rollouts,
    },
    topRecommendations: recs.map((r) => ({
      action: r.action,
      champion: r.championName,
      role: r.suggestedRole,
      deltaPct: Math.round(r.winProbDelta * 1000) / 10,
      rationale: r.rationale,
    })),
    cliffAlerts: exhaustion.cliffAlerts.slice(0, 6).map((a) => ({
      teamCode: a.teamCode,
      player: a.playerHandle,
      role: a.role,
      gameNumber: a.gameNumber,
      severity: a.severity,
      message: a.message,
    })),
    compWarnings: mc.compWarnings,
    gridAttributionSummary: attribution.map((row) => ({
      gameNumber: row.gameNumber,
      winner: row.winner === 'BLUE' ? row.blueTeamCode : row.redTeamCode,
      goldDiffAt15: row.goldDiffAt15,
      draftEquityBlue: row.draftEquityBlue,
      executionDeltaGold: row.executionDeltaGold,
      verdict: row.verdict,
    })),
  };
}

export function generateCoachBriefMarkdown(
  series: SeriesState,
  telemetry: GridSeriesTelemetry | null,
  gameIndex = series.currentGameIndex,
): string {
  const game = series.games[gameIndex];
  const { blue, red } = getGameTeams(series, gameIndex);
  const step = getCurrentStep(game);
  const score = getSeriesScore(series);
  const locks = getFearlessLockRecords(series, gameIndex);
  const mc = evaluateDraftMonteCarlo(series, gameIndex);
  const recs = getTopRecommendations(series, gameIndex, 3);
  const exhaustion = computePoolExhaustion(series);
  const attribution = telemetry ? computeDraftVsExecutionAttribution(telemetry) : [];

  const lines: string[] = [
    `# FearlessEdge Coach Scouting Brief — ${series.title}`,
    '',
    `- **Tournament:** ${series.tournament} | **Patch:** ${series.patch} | **Format:** Bo5 Hard Fearless Draft`,
    `- **Series Score:** ${series.teamA.code} **${score.teamAWins} – ${score.teamBWins}** ${series.teamB.code}`,
    `- **Active Board:** Game ${game.gameNumber} (${blue.code} Blue vs ${red.code} Red) — ${step ? `Next: ${step.label}` : 'Draft Complete'}`,
    `- **Monte Carlo Draft Equity (N=${mc.rollouts.toLocaleString()}):** **${blue.code} ${(mc.blueWinProb * 100).toFixed(1)}%** vs **${red.code} ${(mc.redWinProb * 100).toFixed(1)}%** (95% CI: ${(mc.confidenceInterval95[0] * 100).toFixed(1)}%–${(mc.confidenceInterval95[1] * 100).toFixed(1)}%)`,
    '',
    '## 1. Current Game Draft State',
    '',
    `| Side | Team | Bans | Picks (Assigned Roles) | Damage Split (AP/AD/True) |`,
    `| :--- | :--- | :--- | :--- | :--- |`,
    `| Blue | **${blue.code}** | ${game.blueBans.map(champName).join(', ') || '—'} | ${game.bluePicks.map((p) => `${champName(p.championId)} (${ROLE_LABELS[p.assignedRole]})`).join(', ') || '—'} | ${mc.blueDamage.apPct}% / ${mc.blueDamage.adPct}% / ${mc.blueDamage.truePct}% |`,
    `| Red | **${red.code}** | ${game.redBans.map(champName).join(', ') || '—'} | ${game.redPicks.map((p) => `${champName(p.championId)} (${ROLE_LABELS[p.assignedRole]})`).join(', ') || '—'} | ${mc.redDamage.apPct}% / ${mc.redDamage.adPct}% / ${mc.redDamage.truePct}% |`,
    '',
  ];

  if (mc.compWarnings.length > 0) {
    lines.push('### Composition Structural Alerts');
    for (const w of mc.compWarnings) {
      lines.push(`- ${w}`);
    }
    lines.push('');
  }

  lines.push(`## 2. AI Draft Recommendations (${step ? step.label : 'Game Complete'})`);
  lines.push('');
  if (recs.length === 0) {
    lines.push('_Draft complete for this game — record game outcome to unlock the next Fearless board._');
  } else {
    recs.forEach((rec, i) => {
      const sign = rec.winProbDelta >= 0 ? '+' : '';
      lines.push(
        `${i + 1}. **${rec.action} ${rec.championName}** (${ROLE_LABELS[rec.suggestedRole]}, ${sign}${(rec.winProbDelta * 100).toFixed(1)}% equity) — ${rec.rationale}`,
      );
    });
  }
  lines.push('');

  lines.push(`## 3. Fearless Lock Pool (${locks.length} Champions Permanently Locked Before Game ${game.gameNumber})`);
  lines.push('');
  if (locks.length === 0) {
    lines.push('_Game 1 opener — full champion pool open (0 Fearless locks)._');
  } else {
    for (let g = 1; g < game.gameNumber; g += 1) {
      const gLocks = locks.filter((l) => l.gameNumber === g);
      if (gLocks.length > 0) {
        lines.push(`- **Game ${g} Locks (${gLocks.length}):** ${gLocks.map((l) => champName(l.championId)).join(', ')}`);
      }
    }
  }
  lines.push('');

  lines.push('## 4. Champion Pool Exhaustion & Comfort Cliff Radar');
  lines.push('');
  const currA = exhaustion.teamASeries[gameIndex];
  const currB = exhaustion.teamBSeries[gameIndex];
  lines.push(
    `| Role | ${series.teamA.code} Comfort (Game ${game.gameNumber}) | ${series.teamB.code} Comfort (Game ${game.gameNumber}) |`,
  );
  lines.push('| :--- | :--- | :--- |');
  for (const role of ROLES) {
    const ra = currA.roles[role];
    const rb = currB.roles[role];
    lines.push(
      `| **${ROLE_LABELS[role]}** | ${ra.playerHandle}: **${ra.comfortIndex}%** (${ra.sTierLeft}S/${ra.aTierLeft}A — ${ra.cliffAlert}) | ${rb.playerHandle}: **${rb.comfortIndex}%** (${rb.sTierLeft}S/${rb.aTierLeft}A — ${rb.cliffAlert}) |`,
    );
  }
  lines.push('');

  if (exhaustion.cliffAlerts.length > 0) {
    lines.push('### Priority Cliff Exploitation Targets');
    for (const alert of exhaustion.cliffAlerts.slice(0, 5)) {
      lines.push(`- **[${alert.severity}]** ${alert.message}`);
    }
    lines.push('');
  }

  if (attribution.length > 0) {
    lines.push('## 5. GRID Telemetry — Gold-Diff@15 vs Draft-Equity Attribution');
    lines.push('');
    lines.push('| Game | Matchup | Winner | Blue Draft Equity | GD@15 | Execution Delta | Objective Ctrl (Blue) |');
    lines.push('| :---: | :--- | :---: | :---: | :---: | :---: | :---: |');
    for (const row of attribution) {
      const gd = `${row.goldDiffAt15 >= 0 ? '+' : ''}${row.goldDiffAt15.toLocaleString()}g`;
      const ex = `${row.executionDeltaGold >= 0 ? '+' : ''}${row.executionDeltaGold.toLocaleString()}g`;
      lines.push(
        `| G${row.gameNumber} | ${row.blueTeamCode} vs ${row.redTeamCode} | **${row.winner === 'BLUE' ? row.blueTeamCode : row.redTeamCode}** | ${(row.draftEquityBlue * 100).toFixed(1)}% | ${gd} | ${ex} | ${row.objectiveControlBluePct}% |`,
      );
    }
    lines.push('');
  }

  lines.push('---');
  lines.push('_Generated by FearlessEdge (Webin Studio) — Zero-Backend Bo5 Fearless Draft & Macro Scouting Engine._');
  return lines.join('\n');
}
