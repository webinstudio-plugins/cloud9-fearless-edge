import { describe, expect, it } from 'vitest';
import { DEFAULT_DDRAGON_VERSION } from '../src/data/champions.ts';
import { SERIES_PRESETS, TEAM_C9, TEAM_T1 } from '../src/data/presets.ts';
import { applyDraftAction, createSeries } from '../src/engine/fearlessDraft.ts';
import {
  DEFAULT_ROLLOUTS,
  evaluateDraftMonteCarlo,
  MAX_WIN_PROB,
  MIN_WIN_PROB,
} from '../src/engine/monteCarlo.ts';

describe('Monte Carlo Win-Probability Engine', () => {
  it('is 100% deterministic for identical board state', () => {
    const series = SERIES_PRESETS[0].createSeries();
    const run1 = evaluateDraftMonteCarlo(series, 2);
    const run2 = evaluateDraftMonteCarlo(series, 2);

    expect(run1.seed).toBe(run2.seed);
    expect(run1.blueWinProb).toBe(run2.blueWinProb);
    expect(run1.redWinProb).toBe(run2.redWinProb);
    expect(run1.distributionBins).toEqual(run2.distributionBins);
  });

  it('strictly bounds win probabilities inside [0.05, 0.95] and sums to 1.0', () => {
    for (const preset of SERIES_PRESETS) {
      const s = preset.createSeries();
      for (let g = 0; g < 5; g += 1) {
        const res = evaluateDraftMonteCarlo(s, g);
        expect(res.blueWinProb).toBeGreaterThanOrEqual(MIN_WIN_PROB);
        expect(res.blueWinProb).toBeLessThanOrEqual(MAX_WIN_PROB);
        expect(res.redWinProb).toBeGreaterThanOrEqual(MIN_WIN_PROB);
        expect(res.redWinProb).toBeLessThanOrEqual(MAX_WIN_PROB);
        expect(res.blueWinProb + res.redWinProb).toBeCloseTo(1, 3);
      }
    }
  });

  it('completes N=2,000 Monte Carlo rollouts in under 20ms', () => {
    const series = SERIES_PRESETS[0].createSeries();
    // Warm up JIT once
    evaluateDraftMonteCarlo(series, 2, { rollouts: DEFAULT_ROLLOUTS });
    const res = evaluateDraftMonteCarlo(series, 2, { rollouts: DEFAULT_ROLLOUTS });
    expect(res.rollouts).toBe(2000);
    expect(res.computeMs).toBeLessThan(20);
  });

  it('calibrates an empty draft board near 50/50 equilibrium', () => {
    const empty = SERIES_PRESETS[2].createSeries();
    const res = evaluateDraftMonteCarlo(empty, 0);
    expect(res.blueWinProb).toBeGreaterThanOrEqual(0.45);
    expect(res.blueWinProb).toBeLessThanOrEqual(0.55);
  });

  it('penalizes mono-AD drafts and emits an explicit AP/AD warning', () => {
    let s = createSeries({
      seriesId: 'ad-skew-test',
      title: 'AD Skew',
      tournament: 'Test',
      patch: DEFAULT_DDRAGON_VERSION,
      teamA: TEAM_C9,
      teamB: TEAM_T1,
    });
    // 6 bans + Blue picks all AD (Renekton, Vi, Tristana, Jhin, Poppy) vs Red balanced AP/AD
    const seq = [
      'Aurora', 'Skarner', 'Kalista', 'Rumble', 'Yone', 'Gnar',
      'Renekton', 'Orianna', 'Sejuani', 'Vi', 'Tristana', 'Kaisa',
      'Braum', 'Thresh', 'Lulu', 'Bard',
      'Rell', 'Jhin', 'Poppy', 'KSante',
    ];
    for (const id of seq) s = applyDraftAction(s, id, 0);
    const res = evaluateDraftMonteCarlo(s, 0);

    expect(res.blueDamage.adPct).toBeGreaterThanOrEqual(82);
    expect(res.blueDamage.warning).toBeTruthy();
    expect(res.blueMetrics.damageBalance).toBeLessThan(res.redMetrics.damageBalance);
  });

  it('detects pro synergy pairs and hard-counter matchups', () => {
    let s = createSeries({
      seriesId: 'synergy-counter-test',
      title: 'Synergy Counter',
      tournament: 'Test',
      patch: DEFAULT_DDRAGON_VERSION,
      teamA: TEAM_C9,
      teamB: TEAM_T1,
    });
    // Blue locks Xayah + Rakan + Poppy (synergy + counters Vi & Rell)
    const seq = [
      'Aurora', 'Skarner', 'Kalista', 'Rumble', 'Yone', 'Gnar',
      'Xayah', 'Vi', 'Rell', 'Rakan', 'Poppy', 'Azir',
    ];
    for (const id of seq) s = applyDraftAction(s, id, 0);
    const res = evaluateDraftMonteCarlo(s, 0);

    expect(res.synergyHighlights.some((line) => line.includes('Xayah + Rakan'))).toBe(true);
    expect(res.counterHighlights.some((line) => line.includes('Poppy'))).toBe(true);
  });

  it('populates histogram bins summing strictly to total rollout count', () => {
    const series = SERIES_PRESETS[0].createSeries();
    const res = evaluateDraftMonteCarlo(series, 2, { rollouts: 2000 });
    expect(res.distributionBins).toHaveLength(10);
    const sum = res.distributionBins.reduce((a, b) => a + b, 0);
    expect(sum).toBe(2000);
  });
});
