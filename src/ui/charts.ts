import type {
  GridGameTelemetry,
  MonteCarloResult,
  PoolExhaustionReport,
  TeamProfile,
} from '../engine/types.ts';

/**
 * Renders the 10-bin Monte Carlo win-margin distribution histogram SVG.
 * Bins 0..4 favor Red side (left of zero), bins 5..9 favor Blue side (right of zero).
 */
export function renderMonteCarloHistogramSvg(mc: MonteCarloResult): string {
  const width = 280;
  const height = 74;
  const maxBin = Math.max(1, ...mc.distributionBins);
  const barGap = 4;
  const padX = 6;
  const usableW = width - padX * 2;
  const barW = (usableW - barGap * 9) / 10;

  const bars = mc.distributionBins
    .map((count, idx) => {
      const barH = Math.max(3, Math.round((count / maxBin) * 48));
      const x = padX + idx * (barW + barGap);
      const y = 56 - barH;
      const fill = idx >= 5 ? '#00aeef' : '#f43f5e';
      const opacity = idx >= 5 ? '0.88' : '0.85';
      return `<rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${barH}" rx="2" fill="${fill}" opacity="${opacity}">
        <title>Bin ${idx + 1}: ${count} rollouts (${((count / mc.rollouts) * 100).toFixed(1)}%)</title>
      </rect>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" class="mc-hist-svg" role="img" aria-label="Monte Carlo simulated margin distribution across ${mc.rollouts} rollouts">
    <line x1="${width / 2}" y1="4" x2="${width / 2}" y2="58" stroke="#334155" stroke-width="1" stroke-dasharray="3 2"/>
    ${bars}
    <line x1="${padX}" y1="56" x2="${width - padX}" y2="56" stroke="#1e2b42" stroke-width="1"/>
    <text x="${padX}" y="69" fill="#94a3b8" font-size="9" font-family="JetBrains Mono, monospace">RED EDGE</text>
    <text x="${width / 2}" y="69" fill="#64748b" font-size="9" text-anchor="middle" font-family="JetBrains Mono, monospace">EVEN</text>
    <text x="${width - padX}" y="69" fill="#94a3b8" font-size="9" text-anchor="end" font-family="JetBrains Mono, monospace">BLUE EDGE</text>
  </svg>`;
}

/**
 * Renders the Games 1..5 Champion Pool Exhaustion Curve SVG comparing Team A vs Team B.
 */
export function renderPoolExhaustionChartSvg(
  report: PoolExhaustionReport,
  teamA: TeamProfile,
  teamB: TeamProfile,
  currentGameIndex: number,
): string {
  const width = 680;
  const height = 240;
  const padL = 48;
  const padR = 26;
  const padT = 20;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xFor = (idx: number) => padL + (idx / 4) * plotW;
  const yFor = (val: number) => padT + ((100 - Math.max(0, Math.min(100, val))) / 100) * plotH;

  const gridLines = [100, 75, 50, 25, 0]
    .map((v) => {
      const y = yFor(v);
      const isCliff = v === 50;
      return `<g>
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${isCliff ? '#f59e0b' : '#1e2b42'}" stroke-width="${isCliff ? 1.25 : 1}" ${isCliff ? 'stroke-dasharray="5 4" opacity="0.7"' : ''}/>
        <text x="${padL - 8}" y="${y + 3}" fill="${isCliff ? '#f59e0b' : '#64748b'}" font-size="10" text-anchor="end" font-family="JetBrains Mono, monospace">${v}%</text>
      </g>`;
    })
    .join('');

  const buildPath = (points: number[]) =>
    points
      .map((val, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(val).toFixed(1)}`)
      .join(' ');

  const valsA = report.teamASeries.map((p) => p.aggregateComfort);
  const valsB = report.teamBSeries.map((p) => p.aggregateComfort);

  const curX = xFor(currentGameIndex);
  const dotsA = valsA
    .map(
      (v, i) =>
        `<circle cx="${xFor(i).toFixed(1)}" cy="${yFor(v).toFixed(1)}" r="${i === currentGameIndex ? 5.5 : 4}" fill="#00aeef" stroke="#090d16" stroke-width="2"><title>${teamA.code} Game ${i + 1}: ${v}% comfort (${report.teamASeries[i].lockedCountPrior} locked)</title></circle>
        <text x="${xFor(i).toFixed(1)}" y="${(yFor(v) - 10).toFixed(1)}" fill="#7dd3fc" font-size="10" font-weight="600" text-anchor="middle" font-family="JetBrains Mono, monospace">${v}%</text>`,
    )
    .join('');

  const dotsB = valsB
    .map(
      (v, i) =>
        `<circle cx="${xFor(i).toFixed(1)}" cy="${yFor(v).toFixed(1)}" r="${i === currentGameIndex ? 5.5 : 4}" fill="#f43f5e" stroke="#090d16" stroke-width="2"><title>${teamB.code} Game ${i + 1}: ${v}% comfort (${report.teamBSeries[i].lockedCountPrior} locked)</title></circle>
        <text x="${xFor(i).toFixed(1)}" y="${(yFor(v) + 17).toFixed(1)}" fill="#fda4af" font-size="10" font-weight="600" text-anchor="middle" font-family="JetBrains Mono, monospace">${v}%</text>`,
    )
    .join('');

  const xLabels = [0, 1, 2, 3, 4]
    .map((i) => {
      const locks = report.teamASeries[i].lockedCountPrior;
      const isCur = i === currentGameIndex;
      return `<text x="${xFor(i).toFixed(1)}" y="${height - 16}" fill="${isCur ? '#f8fafc' : '#94a3b8'}" font-size="11" font-weight="${isCur ? '700' : '500'}" text-anchor="middle">Game ${i + 1}</text>
      <text x="${xFor(i).toFixed(1)}" y="${height - 3}" fill="#64748b" font-size="9" text-anchor="middle" font-family="JetBrains Mono, monospace">${locks} locked</text>`;
    })
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" class="exhaustion-svg" role="img" aria-label="Champion Pool Exhaustion curve across Games 1 to 5">
    ${gridLines}
    <line x1="${curX.toFixed(1)}" y1="${padT}" x2="${curX.toFixed(1)}" y2="${height - padB}" stroke="#8b5cf6" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.85"/>
    <text x="${(curX + 5).toFixed(1)}" y="${padT + 10}" fill="#c4b5fd" font-size="9" font-family="JetBrains Mono, monospace">ACTIVE G${currentGameIndex + 1}</text>
    <text x="${width - padR}" y="${yFor(50) - 5}" fill="#f59e0b" font-size="9" text-anchor="end" font-family="JetBrains Mono, monospace">COMFORT CLIFF THRESHOLD</text>
    <path d="${buildPath(valsA)}" fill="none" stroke="#00aeef" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${buildPath(valsB)}" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${dotsA}
    ${dotsB}
    ${xLabels}
  </svg>`;
}

/**
 * Renders the GRID Post-Game Gold-Diff Timeline SVG with 15m benchmark & Objective markers.
 */
export function renderGoldTimelineSvg(game: GridGameTelemetry): string {
  const width = 680;
  const height = 228;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxMin = Math.max(30, game.durationMinutes, ...game.goldTimeline.map((p) => p.minute));
  const maxAbsGold = Math.max(
    4000,
    ...game.goldTimeline.map((p) => Math.abs(p.blueGoldDiff)),
  );
  const roundedCap = Math.ceil(maxAbsGold / 2000) * 2000;

  const xFor = (min: number) => padL + (min / maxMin) * plotW;
  const yFor = (g: number) => padT + ((roundedCap - g) / (2 * roundedCap)) * plotH;
  const zeroY = yFor(0);

  const yTicks = [roundedCap, roundedCap / 2, 0, -roundedCap / 2, -roundedCap]
    .map((val) => {
      const y = yFor(val);
      const label = val === 0 ? '0g' : `${val > 0 ? '+' : ''}${(val / 1000).toFixed(0)}k`;
      return `<g>
        <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="${val === 0 ? '#334155' : '#1a2538'}" stroke-width="${val === 0 ? 1.5 : 1}"/>
        <text x="${padL - 8}" y="${y + 3}" fill="#64748b" font-size="10" text-anchor="end" font-family="JetBrains Mono, monospace">${label}</text>
      </g>`;
    })
    .join('');

  const pts = game.goldTimeline
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xFor(p.minute).toFixed(1)} ${yFor(p.blueGoldDiff).toFixed(1)}`)
    .join(' ');

  const areaPts = `${pts} L ${xFor(game.goldTimeline[game.goldTimeline.length - 1].minute).toFixed(1)} ${zeroY.toFixed(1)} L ${xFor(game.goldTimeline[0].minute).toFixed(1)} ${zeroY.toFixed(1)} Z`;
  const finalDiff = game.goldTimeline[game.goldTimeline.length - 1]?.blueGoldDiff ?? 0;
  const strokeColor = finalDiff >= 0 ? '#00aeef' : '#f43f5e';

  const objMarkers = game.objectives
    .map((ev) => {
      const x = xFor(ev.minute);
      const y = ev.side === 'BLUE' ? padT + 10 : height - padB - 10;
      const color = ev.side === 'BLUE' ? '#00aeef' : '#f43f5e';
      const isMajor = ev.type === 'BARON' || ev.type === 'ATAKHAN';
      const r = isMajor ? 5 : 3.5;
      return `<polygon points="${x.toFixed(1)},${(y - r).toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${(y + r).toFixed(1)} ${(x - r).toFixed(1)},${y.toFixed(1)}" fill="${color}" stroke="#090d16" stroke-width="1">
        <title>${ev.minute}m · ${ev.side === 'BLUE' ? game.blueTeamCode : game.redTeamCode} ${ev.type} (+${ev.goldSwing}g)</title>
      </polygon>`;
    })
    .join('');

  const x15 = xFor(15);
  const minuteTicks = [0, 10, 15, 20, 25, 30, 35]
    .filter((m) => m <= maxMin)
    .map(
      (m) =>
        `<text x="${xFor(m).toFixed(1)}" y="${height - 10}" fill="${m === 15 ? '#f59e0b' : '#64748b'}" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">${m}m</text>`,
    )
    .join('');

  return `<svg viewBox="0 0 ${width} ${height}" class="gold-timeline-svg" role="img" aria-label="Game ${game.gameNumber} Gold Differential timeline">
    ${yTicks}
    <line x1="${x15.toFixed(1)}" y1="${padT}" x2="${x15.toFixed(1)}" y2="${height - padB}" stroke="#f59e0b" stroke-width="1.25" stroke-dasharray="4 3" opacity="0.8"/>
    <text x="${(x15 + 5).toFixed(1)}" y="${padT + 22}" fill="#f59e0b" font-size="9" font-family="JetBrains Mono, monospace">GD@15: ${game.goldDiffAt15 >= 0 ? '+' : ''}${game.goldDiffAt15}g</text>
    <path d="${areaPts}" fill="${strokeColor}" opacity="0.12"/>
    <path d="${pts}" fill="none" stroke="${strokeColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${objMarkers}
    ${minuteTicks}
    <text x="${width - padR}" y="${padT + 11}" fill="#7dd3fc" font-size="9" text-anchor="end" font-family="JetBrains Mono, monospace">${game.blueTeamCode} BLUE OBJECTIVES ▲</text>
    <text x="${width - padR}" y="${height - padB - 6}" fill="#fda4af" font-size="9" text-anchor="end" font-family="JetBrains Mono, monospace">${game.redTeamCode} RED OBJECTIVES ▼</text>
  </svg>`;
}
