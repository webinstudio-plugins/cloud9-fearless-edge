import {
  CHAMPIONS,
  DEFAULT_DDRAGON_VERSION,
  getChampion,
  getChampionPortraitUrl,
} from '../data/champions.ts';
import { resolveLiveDataDragonVersion } from '../data/ddragon.ts';
import { SERIES_PRESETS } from '../data/presets.ts';
import {
  generateCoachBriefJson,
  generateCoachBriefMarkdown,
} from '../engine/briefExporter.ts';
import {
  applyDraftAction,
  assignPickRole,
  getCurrentGameBannedSet,
  getCurrentGamePickedSet,
  getCurrentStep,
  getFearlessLockRecords,
  getFearlessLockedSet,
  getGameTeams,
  getSeriesScore,
  isGameDraftComplete,
  recordGameWinner,
  resetCurrentGame,
  swapGameSides,
  undoLastDraftAction,
} from '../engine/fearlessDraft.ts';
import {
  buildObjectiveHeatmap,
  computeDraftVsExecutionAttribution,
  HEATMAP_BUCKETS,
  HEATMAP_CATEGORIES,
  parseGridSeriesTelemetry,
} from '../engine/gridAdapter.ts';
import { evaluateDraftMonteCarlo } from '../engine/monteCarlo.ts';
import { computePoolExhaustion } from '../engine/poolExhaustion.ts';
import { getTopRecommendations } from '../engine/recommender.ts';
import {
  ROLE_LABELS,
  ROLES,
  type ChampionProfile,
  type DraftPick,
  type GridSeriesTelemetry,
  type MonteCarloResult,
  type Role,
  type SeriesState,
  type Side,
  type TeamProfile,
} from '../engine/types.ts';
import {
  renderGoldTimelineSvg,
  renderMonteCarloHistogramSvg,
  renderPoolExhaustionChartSvg,
} from './charts.ts';
import { ICONS } from './icons.ts';

type ActiveView = 'DRAFT' | 'EXHAUSTION' | 'TELEMETRY' | 'BRIEF';

interface AppState {
  activePresetId: string;
  series: SeriesState;
  telemetry: GridSeriesTelemetry;
  selectedTelemetryGameIdx: number;
  activeView: ActiveView;
  roleFilter: Role | 'ALL';
  searchQuery: string;
  showUnavailable: boolean;
  ddragonVersion: string;
  ddragonLive: boolean;
  briefFormat: 'MARKDOWN' | 'JSON';
  gridEditorOpen: boolean;
  gridEditorRaw: string;
  gridErrors: string[];
  toastMessage: string | null;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function monogram(name: string): string {
  return name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || '??';
}

function renderPortraitImg(champId: string, name: string, version: string): string {
  const url = getChampionPortraitUrl(champId, version);
  const safeName = escapeHtml(name);
  const mono = escapeHtml(monogram(name));
  // Clean offline fallback: replace broken img with crisp monogram text node (zero console errors)
  return `<img src="${url}" alt="${safeName}" loading="lazy" onerror="this.replaceWith(document.createTextNode('${mono}'))" />`;
}

export function mountFearlessEdgeApp(root: HTMLElement): void {
  const initialPreset = SERIES_PRESETS[0];
  const state: AppState = {
    activePresetId: initialPreset.id,
    series: initialPreset.createSeries(),
    telemetry: initialPreset.gridTelemetry,
    selectedTelemetryGameIdx: 0,
    activeView: 'DRAFT',
    roleFilter: 'ALL',
    searchQuery: '',
    showUnavailable: true,
    ddragonVersion: DEFAULT_DDRAGON_VERSION,
    ddragonLive: false,
    briefFormat: 'MARKDOWN',
    gridEditorOpen: false,
    gridEditorRaw: JSON.stringify(initialPreset.gridTelemetry, null, 2),
    gridErrors: [],
    toastMessage: null,
  };

  let toastTimer: number | null = null;
  function showToast(msg: string): void {
    state.toastMessage = msg;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    renderToast();
    toastTimer = window.setTimeout(() => {
      state.toastMessage = null;
      renderToast();
    }, 2600);
  }

  function renderToast(): void {
    const existing = root.querySelector('.toast');
    if (existing) existing.remove();
    if (!state.toastMessage) return;
    const div = document.createElement('div');
    div.className = 'toast';
    div.setAttribute('role', 'status');
    div.textContent = state.toastMessage;
    root.appendChild(div);
  }

  function loadPreset(presetId: string): void {
    const preset = SERIES_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    state.activePresetId = preset.id;
    state.series = preset.createSeries();
    state.telemetry = preset.gridTelemetry;
    state.selectedTelemetryGameIdx = 0;
    state.gridEditorRaw = JSON.stringify(preset.gridTelemetry, null, 2);
    state.gridErrors = [];
    state.searchQuery = '';
    state.roleFilter = 'ALL';
    render();
    showToast(`Loaded ${preset.label}`);
  }

  function renderSideColumn(
    side: Side,
    team: TeamProfile,
    bans: string[],
    picks: DraftPick[],
    mc: MonteCarloResult,
  ): string {
    const game = state.series.games[state.series.currentGameIndex];
    const step = getCurrentStep(game);
    const sideLower = side.toLowerCase();
    const metrics = side === 'BLUE' ? mc.blueMetrics : mc.redMetrics;
    const damage = side === 'BLUE' ? mc.blueDamage : mc.redDamage;

    const banSlots = [0, 1, 2, 3, 4]
      .map((idx) => {
        const champId = bans[idx];
        const isCurrent = Boolean(step && step.type === 'BAN' && step.side === side && step.slotIndex === idx);
        if (!champId) {
          return `<div class="ban-slot ${isCurrent ? 'active-slot' : ''}">B${idx + 1}</div>`;
        }
        const c = getChampion(champId);
        const cName = c?.name ?? champId;
        return `<div class="ban-slot" title="Banned: ${escapeHtml(cName)}">
          ${renderPortraitImg(champId, cName, state.ddragonVersion)}
          <div class="ban-slash"></div>
          <span class="ban-label">${escapeHtml(cName)}</span>
        </div>`;
      })
      .join('');

    const pickSlots = [0, 1, 2, 3, 4]
      .map((idx) => {
        const pick = picks[idx];
        const isCurrent = Boolean(step && step.type === 'PICK' && step.side === side && step.slotIndex === idx);
        if (!pick) {
          return `<div class="pick-slot ${isCurrent ? `active-slot ${sideLower}` : ''}">
            <div class="champ-avatar">P${idx + 1}</div>
            <div class="pick-info">
              <div class="empty-slot-text">${isCurrent ? `${team.code} Locking Pick ${idx + 1}…` : `Open Pick ${idx + 1}`}</div>
            </div>
            <div></div>
          </div>`;
        }
        const c = getChampion(pick.championId);
        const cName = c?.name ?? pick.championId;
        const player = team.roster[pick.assignedRole];
        const comfort = player?.pool.find((p) => p.championId === pick.championId);
        const masteryLabel = comfort
          ? `${player.handle} · ${comfort.mastery} Mst`
          : `${player?.handle ?? 'Flex'} · Pocket`;

        const roleOptions = ROLES.map(
          (r) => `<option value="${r}" ${r === pick.assignedRole ? 'selected' : ''}>${ROLE_LABELS[r]}</option>`,
        ).join('');

        return `<div class="pick-slot">
          <div class="champ-avatar">${renderPortraitImg(pick.championId, cName, state.ddragonVersion)}</div>
          <div class="pick-info">
            <div class="pick-name">${escapeHtml(cName)}</div>
            <div class="pick-meta"><span>${escapeHtml(masteryLabel)}</span></div>
          </div>
          <select class="role-select" data-role-swap="${side}:${pick.championId}" aria-label="Assign role for ${escapeHtml(cName)}">
            ${roleOptions}
          </select>
        </div>`;
      })
      .join('');

    const fillClass = side === 'BLUE' ? 'metric-fill-blue' : 'metric-fill-red';
    const metricItems: Array<[string, number]> = [
      ['Early 0–15m', metrics.earlyTempo],
      ['Mid 15–28m', metrics.midTeamfight],
      ['Late 28m+', metrics.lateScaling],
      ['Dmg Balance', metrics.damageBalance],
      ['Engage / Peel', metrics.engagePeel],
      ['Synergy / Ctr', metrics.synergyCounter],
      ['Player Comfort', metrics.playerComfort],
    ];

    const metricRowsHtml = metricItems
      .map(
        ([label, val]) => `<div class="metric-row">
          <span class="metric-label">${label}</span>
          <div class="metric-track"><div class="${fillClass}" style="width:${Math.min(100, Math.round(val))}%"></div></div>
          <span class="metric-val">${Math.round(val)}</span>
        </div>`,
      )
      .join('');

    const extraRightTelemetry =
      side === 'RED'
        ? `<div class="section-divider">
            <h3 class="sub-heading">
              <span>Monte Carlo Margin (N=${mc.rollouts.toLocaleString()})</span>
              <span class="mono">${mc.computeMs.toFixed(1)}ms</span>
            </h3>
            ${renderMonteCarloHistogramSvg(mc)}
          </div>
          <div class="section-divider">
            <h3 class="sub-heading"><span>Tactical Signals &amp; Alerts</span></h3>
            <ul class="insight-list">
              ${mc.compWarnings.map((w) => `<li class="insight-item warning">${escapeHtml(w)}</li>`).join('')}
              ${mc.counterHighlights.slice(0, 3).map((c) => `<li class="insight-item counter">${escapeHtml(c)}</li>`).join('')}
              ${mc.synergyHighlights.slice(0, 3).map((s) => `<li class="insight-item synergy">${escapeHtml(s)}</li>`).join('')}
              ${
                mc.compWarnings.length === 0 &&
                mc.counterHighlights.length === 0 &&
                mc.synergyHighlights.length === 0
                  ? `<li class="insight-item">Lock picks to activate synergy, hard-counter, and AP/AD balance telemetry.</li>`
                  : ''
              }
            </ul>
          </div>`
        : '';

    return `<section class="panel" aria-label="${side} Side Draft Panel">
      <div class="panel-header">
        <h2 class="panel-title">${escapeHtml(team.name)} <span class="mono" style="color:var(--text-secondary);font-size:0.74rem">(${escapeHtml(team.region)})</span></h2>
        <span class="side-pill ${sideLower}">${side} SIDE</span>
      </div>
      <div class="ban-row">${banSlots}</div>
      <div class="pick-list">${pickSlots}</div>

      <div class="section-divider">
        <h3 class="sub-heading">
          <span>Damage Profile</span>
          <span class="mono">AP ${damage.apPct}% · AD ${damage.adPct}%${damage.truePct > 0 ? ` · T ${damage.truePct}%` : ''}</span>
        </h3>
        <div class="damage-bar">
          <div class="dmg-ap" style="width:${damage.apPct}%"></div>
          <div class="dmg-ad" style="width:${damage.adPct}%"></div>
          <div class="dmg-true" style="width:${damage.truePct}%"></div>
        </div>
        <div class="damage-legend">
          <span style="color:#c4b5fd">AP ${damage.apPct}%</span>
          <span style="color:#fcd34d">AD ${damage.adPct}%</span>
          <span>True ${damage.truePct}%</span>
        </div>
      </div>

      <div class="section-divider">
        <h3 class="sub-heading"><span>Draft Equity Breakdown</span></h3>
        <div class="metric-rows">${metricRowsHtml}</div>
      </div>
      ${extraRightTelemetry}
    </section>`;
  }

  function renderChampionGridHtml(): string {
    const gameIndex = state.series.currentGameIndex;
    const game = state.series.games[gameIndex];
    const step = getCurrentStep(game);
    const fearlessLocked = getFearlessLockedSet(state.series, gameIndex);
    const lockRecords = getFearlessLockRecords(state.series, gameIndex);
    const lockGameByChamp = new Map(lockRecords.map((r) => [r.championId, r.gameNumber]));
    const banned = getCurrentGameBannedSet(game);
    const picked = getCurrentGamePickedSet(game);
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = CHAMPIONS.filter((c: ChampionProfile) => {
      if (state.roleFilter !== 'ALL' && !c.roles.includes(state.roleFilter)) {
        return false;
      }
      if (q && !c.name.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) {
        return false;
      }
      const isUnavailable = fearlessLocked.has(c.id) || banned.has(c.id) || picked.has(c.id);
      if (!state.showUnavailable && isUnavailable) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      return `<div style="grid-column:1/-1;padding:24px;text-align:center;color:var(--text-muted);font-size:0.82rem;">No champions match your current search or role filter.</div>`;
    }

    return filtered
      .map((c) => {
        const isLocked = fearlessLocked.has(c.id);
        const isBanned = banned.has(c.id);
        const isPicked = picked.has(c.id);
        const disabled = !step || isLocked || isBanned || isPicked;

        let badge = '';
        if (isLocked) {
          badge = `<span class="champ-status-badge">G${lockGameByChamp.get(c.id) ?? '?'}</span>`;
        } else if (isBanned) {
          badge = `<span class="champ-status-badge banned">BAN</span>`;
        } else if (isPicked) {
          badge = `<span class="champ-status-badge picked">IN</span>`;
        }

        const roleHint = c.roles.map((r) => ROLE_LABELS[r]).join('/');
        return `<button
          type="button"
          class="champ-tile ${isLocked ? 'locked-fearless' : ''}"
          data-champ-action="${c.id}"
          ${disabled ? 'disabled' : ''}
          title="${escapeHtml(c.name)} (${roleHint}) · Tier ${c.tier} · AP ${c.damage.ap}% / AD ${c.damage.ad}%${isLocked ? ' — FEARLESS LOCKED' : ''}"
        >
          <span class="champ-tier-dot">${c.tier}</span>
          ${badge}
          <div class="champ-tile-img">${renderPortraitImg(c.id, c.name, state.ddragonVersion)}</div>
          <span class="champ-tile-name">${escapeHtml(c.name)}</span>
        </button>`;
      })
      .join('');
  }

  function renderDraftView(): string {
    const gameIndex = state.series.currentGameIndex;
    const game = state.series.games[gameIndex];
    const { blue, red } = getGameTeams(state.series, gameIndex);
    const step = getCurrentStep(game);
    const mc = evaluateDraftMonteCarlo(state.series, gameIndex);
    const recs = getTopRecommendations(state.series, gameIndex, 3);
    const lockRecords = getFearlessLockRecords(state.series, gameIndex);
    const complete = isGameDraftComplete(game);

    const turnBadgeHtml = step
      ? `<span class="turn-badge ${step.side.toLowerCase()}">
          ${ICONS.spark}
          <span>GAME ${game.gameNumber} · ${step.label.toUpperCase()} (${step.side === 'BLUE' ? blue.code : red.code})</span>
        </span>`
      : `<span class="turn-badge complete">${ICONS.check} <span>GAME ${game.gameNumber} DRAFT COMPLETE</span></span>`;

    const aiRecsHtml =
      recs.length > 0
        ? `<div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">${ICONS.spark} AI Draft Coach — Top 3 ${step?.type === 'BAN' ? 'Priority Bans' : 'Optimal Picks'}</h2>
              <span class="mono" style="font-size:0.72rem;color:var(--jb-violet-text)">MC + Game 4–5 Pool Lookahead</span>
            </div>
            <div class="rec-grid">
              ${recs
                .map((rec, i) => {
                  const sign = rec.winProbDelta >= 0 ? '+' : '';
                  const tagHtml = rec.tags
                    .map((t) => {
                      const cls =
                        t.includes('Pinch') || t.includes('Cliff') || t.includes('Pool')
                          ? 'pinch'
                          : t === 'Flex' || t.includes('Counter')
                            ? 'violet'
                            : '';
                      return `<span class="tag-chip ${cls}">${escapeHtml(t)}</span>`;
                    })
                    .join('');
                  return `<div class="rec-card">
                    <div>
                      <div class="rec-top">
                        <div class="champ-avatar champ-avatar-sm">${renderPortraitImg(rec.championId, rec.championName, state.ddragonVersion)}</div>
                        <div class="rec-head-text">
                          <div class="rec-champ-name">
                            <span>#${i + 1} ${escapeHtml(rec.championName)}</span>
                            <span class="rec-delta">${sign}${(rec.winProbDelta * 100).toFixed(1)}%</span>
                          </div>
                          <div class="rec-tags">${tagHtml}</div>
                        </div>
                      </div>
                      <p class="rec-rationale" style="margin-top:7px">${escapeHtml(rec.rationale)}</p>
                    </div>
                    <button type="button" class="btn ${rec.action === 'BAN' ? 'btn-danger' : 'btn-primary'} rec-action-btn" data-champ-action="${rec.championId}">
                      ${rec.action === 'BAN' ? 'Ban' : 'Lock'} ${escapeHtml(rec.championName)}
                    </button>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`
        : `<div class="complete-banner">
            <div class="complete-banner-text">
              <strong>Game ${game.gameNumber} Complete!</strong>
              ${
                game.winner
                  ? ` Recorded winner: <strong>${game.winner === 'BLUE' ? blue.name : red.name}</strong>.`
                  : ' Record the game outcome to advance to the next Fearless board (all 10 picks become permanently locked).'
              }
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" data-record-win="BLUE">${escapeHtml(blue.code)} Won (Blue)</button>
              <button type="button" class="btn btn-danger" data-record-win="RED">${escapeHtml(red.code)} Won (Red)</button>
              ${
                gameIndex < 4
                  ? `<button type="button" class="btn btn-violet" data-jump-game="${gameIndex + 1}">Advance to Game ${game.gameNumber + 1} →</button>`
                  : ''
              }
            </div>
          </div>`;

    const fearlessRibbonHtml = `<div class="fearless-ribbon">
      <div class="fearless-ribbon-head">
        <span style="display:inline-flex;align-items:center;gap:6px">${ICONS.lock} Hard Fearless Lock Pool — Game ${game.gameNumber} (${lockRecords.length} Champions Permanently Unavailable)</span>
        <span class="mono" style="font-size:0.7rem;color:var(--text-secondary)">${72 - lockRecords.length} / 72 meta pool open</span>
      </div>
      ${
        lockRecords.length === 0
          ? `<div style="font-size:0.74rem;color:var(--text-secondary)">Game 1 opener — 0 champions Fearless-locked. Every champion picked in Game 1 will lock permanently across Games 2–5.</div>`
          : `<div class="lock-chips">${lockRecords
              .map(
                (r) =>
                  `<span class="lock-chip">${escapeHtml(getChampion(r.championId)?.name ?? r.championId)} <span>G${r.gameNumber}·${escapeHtml(r.teamCode)}</span></span>`,
              )
              .join('')}</div>`
      }
    </div>`;

    const rolePills = (['ALL', ...ROLES] as const)
      .map(
        (r) =>
          `<button type="button" class="filter-pill ${state.roleFilter === r ? 'active' : ''}" data-role-filter="${r}">${r === 'ALL' ? 'All Roles' : ROLE_LABELS[r]}</button>`,
      )
      .join('');

    return `<div class="winprob-banner">
      <div class="winprob-left">
        <div class="winprob-header-row">
          ${turnBadgeHtml}
          <span class="mc-meta">Monte Carlo N=${mc.rollouts.toLocaleString()} · 95% CI [${(mc.confidenceInterval95[0] * 100).toFixed(1)}%, ${(mc.confidenceInterval95[1] * 100).toFixed(1)}%] · ${mc.computeMs.toFixed(1)}ms</span>
        </div>
        <div class="equity-bar-wrap">
          <div class="equity-side-stat">
            <span class="equity-code blue">${escapeHtml(blue.code)}</span>
            <span class="equity-pct">${(mc.blueWinProb * 100).toFixed(1)}%</span>
          </div>
          <div class="equity-track" role="meter" aria-label="Blue win probability" aria-valuemin="5" aria-valuemax="95" aria-valuenow="${Math.round(mc.blueWinProb * 100)}">
            <div class="equity-fill-blue" style="width:${(mc.blueWinProb * 100).toFixed(1)}%"></div>
            <div class="equity-midline"></div>
          </div>
          <div class="equity-side-stat right">
            <span class="equity-pct">${(mc.redWinProb * 100).toFixed(1)}%</span>
            <span class="equity-code red">${escapeHtml(red.code)}</span>
          </div>
        </div>
      </div>

      <div class="draft-controls">
        <button type="button" class="btn btn-violet" data-action="ai-step" ${complete ? 'disabled' : ''} title="Execute #1 AI recommendation">${ICONS.spark} AI Step</button>
        <button type="button" class="btn btn-primary" data-action="auto-finish" ${complete ? 'disabled' : ''} title="Simulate remaining draft picks using AI Coach">Auto-Finish</button>
        <button type="button" class="btn" data-action="swap-sides" title="Swap Blue and Red side assignment for this game">${ICONS.swap} Swap Sides</button>
        <button type="button" class="btn" data-action="undo" ${game.history.length === 0 ? 'disabled' : ''}>${ICONS.undo} Undo</button>
        <button type="button" class="btn" data-action="reset-game" ${game.history.length === 0 ? 'disabled' : ''}>${ICONS.reset} Reset</button>
      </div>
    </div>

    <div class="warroom-grid">
      ${renderSideColumn('BLUE', blue, game.blueBans, game.bluePicks, mc)}
      <div class="center-stack">
        ${aiRecsHtml}
        ${fearlessRibbonHtml}
        <section class="panel" aria-label="Champion Pool Selection">
          <div class="picker-toolbar">
            <div class="search-wrap">
              <span class="search-icon">${ICONS.search}</span>
              <input
                type="search"
                id="champ-search"
                class="search-input"
                placeholder="Search 72 pro-meta champions…"
                value="${escapeHtml(state.searchQuery)}"
                aria-label="Search champions"
              />
            </div>
            <div class="role-filters">${rolePills}</div>
            <button type="button" class="filter-pill ${!state.showUnavailable ? 'active' : ''}" data-action="toggle-unavailable">
              ${state.showUnavailable ? 'Hide Locked' : 'Available Only'}
            </button>
          </div>
          <div id="champion-grid" class="champ-grid">${renderChampionGridHtml()}</div>
        </section>
      </div>
      ${renderSideColumn('RED', red, game.redBans, game.redPicks, mc)}
    </div>`;
  }

  function renderExhaustionView(): string {
    const report = computePoolExhaustion(state.series);
    const { teamA, teamB, currentGameIndex } = state.series;
    const ptA = report.teamASeries[currentGameIndex];
    const ptB = report.teamBSeries[currentGameIndex];

    const roleRows = ROLES.map((role) => {
      const ra = ptA.roles[role];
      const rb = ptB.roles[role];
      return `<tr>
        <td><strong>${ROLE_LABELS[role]}</strong></td>
        <td>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <strong>${escapeHtml(ra.playerHandle)}</strong>
            <span class="cliff-badge ${ra.cliffAlert}">${ra.cliffAlert}</span>
          </div>
          <div class="comfort-bar"><div class="metric-fill-blue" style="width:${ra.comfortIndex}%"></div></div>
          <div class="mono" style="font-size:0.7rem;color:var(--text-secondary)">
            ${ra.comfortIndex}% Comfort · ${ra.sTierLeft}S / ${ra.aTierLeft}A left · Top: ${escapeHtml(ra.remainingTopChamps.join(', ') || 'Exhausted')}
          </div>
        </td>
        <td>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <strong>${escapeHtml(rb.playerHandle)}</strong>
            <span class="cliff-badge ${rb.cliffAlert}">${rb.cliffAlert}</span>
          </div>
          <div class="comfort-bar"><div class="metric-fill-red" style="width:${rb.comfortIndex}%"></div></div>
          <div class="mono" style="font-size:0.7rem;color:var(--text-secondary)">
            ${rb.comfortIndex}% Comfort · ${rb.sTierLeft}S / ${rb.aTierLeft}A left · Top: ${escapeHtml(rb.remainingTopChamps.join(', ') || 'Exhausted')}
          </div>
        </td>
      </tr>`;
    }).join('');

    return `<div class="two-col-view">
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${ICONS.exhaustion} Bo5 Fearless Champion Pool Exhaustion Curve (Games 1–5)</h2>
          <div class="legend-row">
            <span class="legend-swatch"><span class="swatch-line" style="background:var(--c9-cyan)"></span> ${escapeHtml(teamA.code)}</span>
            <span class="legend-swatch"><span class="swatch-line" style="background:var(--red-crimson)"></span> ${escapeHtml(teamB.code)}</span>
          </div>
        </div>
        ${renderPoolExhaustionChartSvg(report, teamA, teamB, currentGameIndex)}
        <p style="margin:8px 0 0;font-size:0.75rem;color:var(--text-secondary)">
          Tracks actual cumulative Fearless locks through Game ${currentGameIndex + 1} and forward-projects meta comfort drain across Games ${Math.min(5, currentGameIndex + 2)}–5. Teams crossing below 50% enter forced off-comfort pocket territory.
        </p>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${ICONS.alert} Fearless Comfort Cliff Radar</h2>
          <span class="mono" style="font-size:0.72rem;color:var(--warn-text)">${report.cliffAlerts.length} active alerts</span>
        </div>
        <ul class="insight-list">
          ${
            report.cliffAlerts.length === 0
              ? `<li class="insight-item">Both rosters retain deep S/A-tier comfort coverage across all 5 roles at Game ${currentGameIndex + 1}.</li>`
              : report.cliffAlerts
                  .slice(0, 8)
                  .map(
                    (a) =>
                      `<li class="insight-item ${a.severity === 'CRITICAL' ? 'warning' : ''}">
                        <span class="cliff-badge ${a.severity}" style="margin-right:6px">${a.severity}</span>
                        ${escapeHtml(a.message)}
                      </li>`,
                  )
                  .join('')
          }
        </ul>
      </section>
    </div>

    <section class="panel" style="margin-top:14px">
      <div class="panel-header">
        <h2 class="panel-title">Game ${currentGameIndex + 1} Role-by-Role Comfort Pool Comparison (${ptA.lockedCountPrior} Champions Fearless-Locked)</h2>
      </div>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:90px">Role</th>
            <th>${escapeHtml(teamA.name)} (${escapeHtml(teamA.code)}) — Aggregate ${ptA.aggregateComfort}%</th>
            <th>${escapeHtml(teamB.name)} (${escapeHtml(teamB.code)}) — Aggregate ${ptB.aggregateComfort}%</th>
          </tr>
        </thead>
        <tbody>${roleRows}</tbody>
      </table>
    </section>`;
  }

  function renderTelemetryView(): string {
    const t = state.telemetry;
    const selectedIdx = Math.min(state.selectedTelemetryGameIdx, t.games.length - 1);
    const activeGame = t.games[selectedIdx];
    const attribution = computeDraftVsExecutionAttribution(t);
    const heatmap = buildObjectiveHeatmap(t.games);

    const gameButtons = t.games
      .map(
        (g, idx) =>
          `<button type="button" class="filter-pill ${idx === selectedIdx ? 'active' : ''}" data-telemetry-game="${idx}">Game ${g.gameNumber} (${escapeHtml(g.blueTeamCode)} vs ${escapeHtml(g.redTeamCode)})</button>`,
      )
      .join('');

    const heatmapRows = HEATMAP_CATEGORIES.map((cat) => {
      const cells = HEATMAP_BUCKETS.map((bucket) => {
        const cell = heatmap.find((c) => c.category === cat.key && c.bucketLabel === bucket.label)!;
        const diff = cell.blueCount - cell.redCount;
        let bg = 'var(--bg-well)';
        if (diff > 0) {
          bg = `rgba(0, 174, 239, ${Math.min(0.36, 0.1 + diff * 0.08)})`;
        } else if (diff < 0) {
          bg = `rgba(244, 63, 94, ${Math.min(0.36, 0.1 + Math.abs(diff) * 0.08)})`;
        }
        const swingStr =
          cell.netBlueSwing === 0
            ? '0g'
            : `${cell.netBlueSwing > 0 ? '+' : ''}${(cell.netBlueSwing / 1000).toFixed(1)}k`;
        return `<td class="heatmap-cell" style="background:${bg}">
          <div class="heatmap-counts">
            <span style="color:var(--c9-cyan-text)">${cell.blueCount}</span>
            <span style="color:var(--text-muted)">–</span>
            <span style="color:var(--red-text)">${cell.redCount}</span>
          </div>
          <div class="heatmap-swing">${swingStr}</div>
        </td>`;
      }).join('');
      return `<tr><th scope="row">${cat.label}</th>${cells}</tr>`;
    }).join('');

    const attributionRows = attribution
      .map((row) => {
        const gd = `${row.goldDiffAt15 >= 0 ? '+' : ''}${row.goldDiffAt15.toLocaleString()}g`;
        const exp = `${row.expectedGoldDiff15 >= 0 ? '+' : ''}${row.expectedGoldDiff15.toLocaleString()}g`;
        const exec = `${row.executionDeltaGold >= 0 ? '+' : ''}${row.executionDeltaGold.toLocaleString()}g`;
        return `<tr>
          <td class="mono"><strong>G${row.gameNumber}</strong></td>
          <td>${escapeHtml(row.blueTeamCode)} vs ${escapeHtml(row.redTeamCode)}</td>
          <td><span class="side-pill ${row.winner.toLowerCase()}">${escapeHtml(row.winner === 'BLUE' ? row.blueTeamCode : row.redTeamCode)}</span></td>
          <td class="mono">${(row.draftEquityBlue * 100).toFixed(1)}%</td>
          <td class="mono" style="color:${row.goldDiffAt15 >= 0 ? 'var(--c9-cyan-text)' : 'var(--red-text)'}">${gd}</td>
          <td class="mono" style="color:var(--text-secondary)">${exp}</td>
          <td class="mono" style="color:${row.executionDeltaGold >= 0 ? 'var(--ok-text)' : 'var(--warn-text)'}">${exec}</td>
          <td class="mono">${row.objectiveControlBluePct}%</td>
          <td style="color:var(--text-secondary)">${escapeHtml(row.verdict)}</td>
        </tr>`;
      })
      .join('');

    return `<div class="panel" style="margin-bottom:14px">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">${ICONS.telemetry} GRID Esports Telemetry Adapter — ${escapeHtml(t.tournament)}</h2>
          <div class="mono" style="font-size:0.72rem;color:var(--text-secondary);margin-top:2px">
            Schema: ${escapeHtml(t.schemaVersion)} · Series ID: ${escapeHtml(t.seriesId)} · Patch ${escapeHtml(t.patch)}
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          ${gameButtons}
          <button type="button" class="btn btn-violet" data-action="toggle-grid-editor">${ICONS.upload} ${state.gridEditorOpen ? 'Close JSON Loader' : 'Load Custom GRID JSON'}</button>
        </div>
      </div>

      ${
        state.gridEditorOpen
          ? `<div class="section-divider">
              <p style="margin:0 0 8px;font-size:0.76rem;color:var(--text-secondary)">Paste any GRID-compatible <code>grid-lol-v1</code> JSON telemetry payload below to validate and update the timeline, objective heatmap, and Gold-Diff@15 attribution:</p>
              <textarea id="grid-json-input" class="grid-json-area">${escapeHtml(state.gridEditorRaw)}</textarea>
              ${
                state.gridErrors.length > 0
                  ? `<div class="error-box"><strong>Validation Failed:</strong><br/>${state.gridErrors.map(escapeHtml).join('<br/>')}</div>`
                  : ''
              }
              <div style="display:flex;gap:8px;margin-top:8px">
                <button type="button" class="btn btn-primary" data-action="apply-grid-json">Validate &amp; Apply GRID JSON</button>
                <button type="button" class="btn" data-action="reset-grid-json">Reset to Preset Telemetry</button>
              </div>
            </div>`
          : ''
      }
    </div>

    <div class="two-col-view">
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Game ${activeGame.gameNumber} Gold-Diff &amp; Objective Timeline (${escapeHtml(activeGame.blueTeamCode)} Blue vs ${escapeHtml(activeGame.redTeamCode)} Red)</h2>
          <span class="mono" style="font-size:0.74rem;color:var(--text-secondary)">${activeGame.durationMinutes}m · Winner: ${escapeHtml(activeGame.winner === 'BLUE' ? activeGame.blueTeamCode : activeGame.redTeamCode)}</span>
        </div>
        ${renderGoldTimelineSvg(activeGame)}
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Series Objective Control Heatmap (Blue – Red)</h2>
          <span class="mono" style="font-size:0.72rem;color:var(--text-secondary)">${t.games.length} game(s) aggregated</span>
        </div>
        <table class="heatmap-table">
          <thead>
            <tr>
              <th>Objective</th>
              ${HEATMAP_BUCKETS.map((b) => `<th>${b.label}</th>`).join('')}
            </tr>
          </thead>
          <tbody>${heatmapRows}</tbody>
        </table>
      </section>
    </div>

    <section class="panel" style="margin-top:14px">
      <div class="panel-header">
        <h2 class="panel-title">Gold-Diff@15 vs Draft-Equity Attribution</h2>
      </div>
      <div style="overflow-x:auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Game</th>
              <th>Matchup</th>
              <th>Winner</th>
              <th>Blue Draft Eq.</th>
              <th>Actual GD@15</th>
              <th>Expected GD@15</th>
              <th>Execution Delta</th>
              <th>Blue Obj %</th>
              <th>Coaching Attribution Verdict</th>
            </tr>
          </thead>
          <tbody>${attributionRows}</tbody>
        </table>
      </div>
    </section>`;
  }

  function renderBriefView(): string {
    const md = generateCoachBriefMarkdown(
      state.series,
      state.telemetry,
      state.series.currentGameIndex,
    );
    const jsonObj = generateCoachBriefJson(
      state.series,
      state.telemetry,
      state.series.currentGameIndex,
    );
    const content =
      state.briefFormat === 'MARKDOWN' ? md : JSON.stringify(jsonObj, null, 2);

    return `<section class="panel">
      <div class="panel-header" style="flex-wrap:wrap">
        <div>
          <h2 class="panel-title">${ICONS.brief} Exportable Coach Scouting Brief — ${escapeHtml(state.series.title)}</h2>
          <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:2px">
            Auto-synced to Game ${state.series.currentGameIndex + 1} live draft board, Fearless lock ledger, Monte Carlo equity, Comfort Cliff radar, and GRID attribution.
          </div>
        </div>
        <div class="draft-controls no-print">
          <button type="button" class="filter-pill ${state.briefFormat === 'MARKDOWN' ? 'active' : ''}" data-brief-fmt="MARKDOWN">Markdown</button>
          <button type="button" class="filter-pill ${state.briefFormat === 'JSON' ? 'active' : ''}" data-brief-fmt="JSON">JSON</button>
          <button type="button" class="btn btn-primary" data-action="copy-brief">${ICONS.copy} Copy ${state.briefFormat === 'MARKDOWN' ? 'Markdown' : 'JSON'}</button>
          <button type="button" class="btn" data-action="download-md">${ICONS.download} Download .md</button>
          <button type="button" class="btn" data-action="download-json">${ICONS.download} Download .json</button>
          <button type="button" class="btn" data-action="print-brief">Print Brief</button>
        </div>
      </div>
      <pre class="brief-preview">${escapeHtml(content)}</pre>
    </section>`;
  }

  function render(): void {
    const score = getSeriesScore(state.series);

    const presetButtons = SERIES_PRESETS.map(
      (p) =>
        `<button type="button" class="preset-btn ${p.id === state.activePresetId ? 'active' : ''}" data-preset="${p.id}" title="${escapeHtml(p.subtitle)}">${escapeHtml(p.label)}</button>`,
    ).join('');

    const gameTabs = state.series.games
      .map((g, idx) => {
        const lockCount = getFearlessLockedSet(state.series, idx).size;
        const winDot = g.winner
          ? `<span class="winner-dot ${g.winner.toLowerCase()}" title="Won by ${g.winner}"></span>`
          : '';
        return `<button type="button" class="game-tab ${idx === state.series.currentGameIndex ? 'active' : ''}" data-jump-game="${idx}">
          ${winDot}
          <span>G${g.gameNumber}</span>
          <span class="game-lock-count">${lockCount > 0 ? `${lockCount}L` : '0L'}</span>
        </button>`;
      })
      .join('');

    let activeViewHtml = '';
    if (state.activeView === 'DRAFT') activeViewHtml = renderDraftView();
    else if (state.activeView === 'EXHAUSTION') activeViewHtml = renderExhaustionView();
    else if (state.activeView === 'TELEMETRY') activeViewHtml = renderTelemetryView();
    else activeViewHtml = renderBriefView();

    root.innerHTML = `<div class="app-shell">
      <header class="top-bar">
        <div class="brand-group">
          ${ICONS.logo}
          <div class="brand-title">
            <h1>FearlessEdge</h1>
            <span class="brand-sub">LoL Bo5 Fearless Draft &amp; Macro Scouting · Webin Studio</span>
          </div>
        </div>
        <div class="preset-strip" role="group" aria-label="One-Click Pro Bo5 Series Presets">
          ${presetButtons}
        </div>
        <div class="patch-pill" title="Riot Data Dragon patch version">
          <span class="patch-dot"></span>
          <span>Patch ${escapeHtml(state.ddragonVersion)} ${state.ddragonLive ? 'Live' : 'Bundled'}</span>
        </div>
      </header>

      <div class="series-bar">
        <div class="series-score-block">
          <div class="scoreboard-pill">
            <span class="team-tag-a">${escapeHtml(state.series.teamA.code)}</span>
            <span class="score-num">${score.teamAWins} – ${score.teamBWins}</span>
            <span class="team-tag-b">${escapeHtml(state.series.teamB.code)}</span>
          </div>
          <div class="game-tabs" role="tablist" aria-label="Bo5 Series Games">
            ${gameTabs}
          </div>
        </div>

        <nav class="view-tabs" aria-label="Workspace Views">
          <button type="button" class="view-tab ${state.activeView === 'DRAFT' ? 'active' : ''}" data-view="DRAFT">${ICONS.draft} Draft War Room</button>
          <button type="button" class="view-tab ${state.activeView === 'EXHAUSTION' ? 'active' : ''}" data-view="EXHAUSTION">${ICONS.exhaustion} Pool Exhaustion</button>
          <button type="button" class="view-tab ${state.activeView === 'TELEMETRY' ? 'active' : ''}" data-view="TELEMETRY">${ICONS.telemetry} GRID Telemetry</button>
          <button type="button" class="view-tab ${state.activeView === 'BRIEF' ? 'active' : ''}" data-view="BRIEF">${ICONS.brief} Coach Brief</button>
        </nav>
      </div>

      <main class="main-content">${activeViewHtml}</main>

      <footer class="app-footer">
        <span>Built by <strong>Webin Studio</strong> for Cloud9 x JetBrains: Sky's The Limit Hackathon 2026 · 100% Static Zero-Key Client</span>
        <span>Data: Bundled 72-Champ Pro Meta + Riot Data Dragon CDN + GRID <code>grid-lol-v1</code> Adapter · MIT License</span>
      </footer>
    </div>`;

    bindEvents();
    renderToast();
  }

  function downloadFile(filename: string, content: string, mime: string): void {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleChampClick(champId: string): void {
    try {
      state.series = applyDraftAction(state.series, champId, state.series.currentGameIndex);
      render();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Illegal draft action');
    }
  }

  function bindChampionGridClicks(): void {
    const grid = root.querySelector('#champion-grid');
    if (!grid) return;
    grid.querySelectorAll<HTMLButtonElement>('[data-champ-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.champAction;
        if (id) handleChampClick(id);
      });
    });
  }

  function bindEvents(): void {
    root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.preset) loadPreset(btn.dataset.preset);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const v = btn.dataset.view as ActiveView | undefined;
        if (v) {
          state.activeView = v;
          render();
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-jump-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.jumpGame);
        if (!Number.isNaN(idx) && idx >= 0 && idx < 5) {
          state.series = { ...state.series, currentGameIndex: idx };
          render();
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-role-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rf = btn.dataset.roleFilter as Role | 'ALL' | undefined;
        if (rf) {
          state.roleFilter = rf;
          render();
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-telemetry-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedTelemetryGameIdx = Number(btn.dataset.telemetryGame ?? 0);
        render();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('[data-brief-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.briefFormat = (btn.dataset.briefFmt as 'MARKDOWN' | 'JSON') ?? 'MARKDOWN';
        render();
      });
    });

    // Recommendation cards & champion tiles
    root.querySelectorAll<HTMLButtonElement>('[data-champ-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.champAction;
        if (id) handleChampClick(id);
      });
    });

    // Role swap selects on pick slots
    root.querySelectorAll<HTMLSelectElement>('[data-role-swap]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const [side, champId] = (sel.dataset.roleSwap ?? '').split(':');
        if ((side === 'BLUE' || side === 'RED') && champId) {
          state.series = assignPickRole(
            state.series,
            side,
            champId,
            sel.value as Role,
            state.series.currentGameIndex,
          );
          render();
        }
      });
    });

    // Record game winner
    root.querySelectorAll<HTMLButtonElement>('[data-record-win]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.recordWin as Side | undefined;
        if (w === 'BLUE' || w === 'RED') {
          state.series = recordGameWinner(state.series, w, state.series.currentGameIndex);
          render();
          showToast(`Recorded Game ${state.series.currentGameIndex + 1} win for ${w} side`);
        }
      });
    });

    // Live search without losing input focus
    const searchInput = root.querySelector<HTMLInputElement>('#champ-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.searchQuery = searchInput.value;
        const grid = root.querySelector('#champion-grid');
        if (grid) {
          grid.innerHTML = renderChampionGridHtml();
          bindChampionGridClicks();
        }
      });
    }

    // Command actions
    root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.action;
        if (act === 'undo') {
          state.series = undoLastDraftAction(state.series, state.series.currentGameIndex);
          render();
        } else if (act === 'reset-game') {
          state.series = resetCurrentGame(state.series, state.series.currentGameIndex);
          render();
          showToast(`Reset Game ${state.series.currentGameIndex + 1} draft`);
        } else if (act === 'swap-sides') {
          state.series = swapGameSides(state.series, state.series.currentGameIndex);
          render();
          showToast(`Swapped Blue/Red sides for Game ${state.series.currentGameIndex + 1}`);
        } else if (act === 'ai-step') {
          const recs = getTopRecommendations(state.series, state.series.currentGameIndex, 1);
          if (recs[0]) {
            state.series = applyDraftAction(
              state.series,
              recs[0].championId,
              state.series.currentGameIndex,
            );
            render();
            showToast(`AI ${recs[0].action}: ${recs[0].championName}`);
          }
        } else if (act === 'auto-finish') {
          let guard = 0;
          while (
            !isGameDraftComplete(state.series.games[state.series.currentGameIndex]) &&
            guard < 25
          ) {
            const recs = getTopRecommendations(state.series, state.series.currentGameIndex, 1);
            if (!recs[0]) break;
            state.series = applyDraftAction(
              state.series,
              recs[0].championId,
              state.series.currentGameIndex,
            );
            guard += 1;
          }
          render();
          showToast(`Auto-completed Game ${state.series.currentGameIndex + 1} via AI Coach`);
        } else if (act === 'toggle-unavailable') {
          state.showUnavailable = !state.showUnavailable;
          render();
        } else if (act === 'toggle-grid-editor') {
          state.gridEditorOpen = !state.gridEditorOpen;
          render();
        } else if (act === 'apply-grid-json') {
          const area = root.querySelector<HTMLTextAreaElement>('#grid-json-input');
          const raw = area?.value ?? state.gridEditorRaw;
          state.gridEditorRaw = raw;
          const result = parseGridSeriesTelemetry(raw);
          if (!result.valid || !result.data) {
            state.gridErrors = result.errors;
            render();
          } else {
            state.telemetry = result.data;
            state.selectedTelemetryGameIdx = 0;
            state.gridErrors = [];
            state.gridEditorOpen = false;
            render();
            showToast(`Validated & loaded GRID telemetry (${result.data.games.length} games)`);
          }
        } else if (act === 'reset-grid-json') {
          const preset = SERIES_PRESETS.find((p) => p.id === state.activePresetId) ?? SERIES_PRESETS[0];
          state.telemetry = preset.gridTelemetry;
          state.gridEditorRaw = JSON.stringify(preset.gridTelemetry, null, 2);
          state.gridErrors = [];
          state.selectedTelemetryGameIdx = 0;
          render();
          showToast('Restored preset GRID telemetry');
        } else if (act === 'copy-brief') {
          const text =
            state.briefFormat === 'MARKDOWN'
              ? generateCoachBriefMarkdown(
                  state.series,
                  state.telemetry,
                  state.series.currentGameIndex,
                )
              : JSON.stringify(
                  generateCoachBriefJson(
                    state.series,
                    state.telemetry,
                    state.series.currentGameIndex,
                  ),
                  null,
                  2,
                );
          if (navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(text).then(() => {
              showToast(`Copied Coach Brief (${state.briefFormat}) to clipboard`);
            });
          } else {
            showToast('Clipboard unavailable in this browser context');
          }
        } else if (act === 'download-md') {
          const md = generateCoachBriefMarkdown(
            state.series,
            state.telemetry,
            state.series.currentGameIndex,
          );
          downloadFile(
            `fearlessedge-${state.series.seriesId}-g${state.series.currentGameIndex + 1}.md`,
            md,
            'text/markdown;charset=utf-8',
          );
          showToast('Downloaded Coach Brief (.md)');
        } else if (act === 'download-json') {
          const json = JSON.stringify(
            generateCoachBriefJson(state.series, state.telemetry, state.series.currentGameIndex),
            null,
            2,
          );
          downloadFile(
            `fearlessedge-${state.series.seriesId}-g${state.series.currentGameIndex + 1}.json`,
            json,
            'application/json;charset=utf-8',
          );
          showToast('Downloaded Coach Brief (.json)');
        } else if (act === 'print-brief') {
          window.print();
        }
      });
    });
  }

  // Initial synchronous render (instant zero-spinner startup!)
  render();

  // Optional non-blocking Riot Data Dragon latest version sync
  void resolveLiveDataDragonVersion().then(({ version, live }) => {
    if (live && (version !== state.ddragonVersion || !state.ddragonLive)) {
      state.ddragonVersion = version;
      state.ddragonLive = true;
      render();
    }
  });
}
