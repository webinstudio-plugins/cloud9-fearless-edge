import { describe, expect, it } from 'vitest';
import { CHAMPION_MAP, CHAMPIONS } from '../src/data/champions.ts';
import { SERIES_PRESETS, TEAM_C9, TEAM_G2, TEAM_GENG, TEAM_T1 } from '../src/data/presets.ts';
import { computePoolExhaustion } from '../src/engine/poolExhaustion.ts';
import { ROLES } from '../src/engine/types.ts';

describe('Champion Pool Exhaustion Engine & Pro Meta Dataset', () => {
  it('starts Game 1 with 0 prior locks and high team comfort index', () => {
    const opener = SERIES_PRESETS[2].createSeries();
    const report = computePoolExhaustion(opener);

    expect(report.teamASeries).toHaveLength(5);
    expect(report.teamBSeries).toHaveLength(5);
    expect(report.teamASeries[0].lockedCountPrior).toBe(0);
    expect(report.teamASeries[0].aggregateComfort).toBeGreaterThanOrEqual(85);
    expect(report.teamBSeries[0].aggregateComfort).toBeGreaterThanOrEqual(85);
  });

  it('models comfort decay across Games 1 to 5 under cumulative Fearless locks', () => {
    const opener = SERIES_PRESETS[2].createSeries();
    const report = computePoolExhaustion(opener);

    const g1A = report.teamASeries[0].aggregateComfort;
    const g5A = report.teamASeries[4].aggregateComfort;
    const g1B = report.teamBSeries[0].aggregateComfort;
    const g5B = report.teamBSeries[4].aggregateComfort;

    expect(g5A).toBeLessThan(g1A);
    expect(g5B).toBeLessThan(g1B);
    expect(report.teamASeries[4].lockedCountPrior).toBeGreaterThanOrEqual(30);
  });

  it('flags exact 40-champion exhaustion cliffs in Silver Scrapes Game 5 preset', () => {
    const g5 = SERIES_PRESETS[1].createSeries();
    const report = computePoolExhaustion(g5);

    expect(report.teamASeries[4].lockedCountPrior).toBe(40);
    expect(report.teamBSeries[4].lockedCountPrior).toBe(40);
    expect(report.cliffAlerts.length).toBeGreaterThan(0);
  });

  it('provides accurate per-role comfort snapshots for every role', () => {
    const series = SERIES_PRESETS[0].createSeries();
    const report = computePoolExhaustion(series);
    const g3 = report.teamASeries[2];

    for (const role of ROLES) {
      const snap = g3.roles[role];
      expect(snap.playerHandle.length).toBeGreaterThan(0);
      expect(snap.comfortIndex).toBeGreaterThanOrEqual(0);
      expect(snap.comfortIndex).toBeLessThanOrEqual(100);
      expect(snap.sTierLeft).toBeGreaterThanOrEqual(0);
      expect(snap.aTierLeft).toBeGreaterThanOrEqual(0);
    }
  });

  it('validates integrity of all 72 champions and all 4 pro team rosters', () => {
    expect(CHAMPIONS.length).toBe(72);
    for (const c of CHAMPIONS) {
      expect(c.damage.ap + c.damage.ad + c.damage.trueDmg).toBe(100);
      expect(c.roles.length).toBeGreaterThanOrEqual(1);
    }
    for (const team of [TEAM_C9, TEAM_T1, TEAM_GENG, TEAM_G2]) {
      for (const role of ROLES) {
        const player = team.roster[role];
        expect(player.pool.length).toBeGreaterThanOrEqual(7);
        for (const entry of player.pool) {
          expect(CHAMPION_MAP.has(entry.championId)).toBe(true);
        }
      }
    }
  });
});
