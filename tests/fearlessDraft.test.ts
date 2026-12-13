import { describe, expect, it } from 'vitest';
import { SERIES_PRESETS, TEAM_C9, TEAM_T1 } from '../src/data/presets.ts';
import {
  applyDraftAction,
  assignPickRole,
  createSeries,
  DRAFT_SEQUENCE,
  getCurrentPhase,
  getCurrentStep,
  getFearlessLockedSet,
  getSeriesScore,
  isGameDraftComplete,
  recordGameWinner,
  resolveOptimalRoles,
  swapGameSides,
  undoLastDraftAction,
  validateDraftAction,
  verifySeriesFearlessInvariant,
} from '../src/engine/fearlessDraft.ts';
import { DEFAULT_DDRAGON_VERSION } from '../src/data/champions.ts';

function freshSeries() {
  return createSeries({
    seriesId: 'test-bo5',
    title: 'Test Bo5',
    tournament: 'Test Cup',
    patch: DEFAULT_DDRAGON_VERSION,
    teamA: TEAM_C9,
    teamB: TEAM_T1,
  });
}

describe('Bo5 Hard Fearless Draft State Machine', () => {
  it('enforces exact 20-step tournament Ban/Pick sequence', () => {
    expect(DRAFT_SEQUENCE).toHaveLength(20);
    const ban1 = DRAFT_SEQUENCE.slice(0, 6);
    const pick1 = DRAFT_SEQUENCE.slice(6, 12);
    const ban2 = DRAFT_SEQUENCE.slice(12, 16);
    const pick2 = DRAFT_SEQUENCE.slice(16, 20);

    expect(ban1.every((s) => s.type === 'BAN' && s.phase === 'BAN_PHASE_1')).toBe(true);
    expect(pick1.map((s) => s.side)).toEqual(['BLUE', 'RED', 'RED', 'BLUE', 'BLUE', 'RED']);
    expect(ban2.map((s) => s.side)).toEqual(['RED', 'BLUE', 'RED', 'BLUE']);
    expect(pick2.map((s) => s.side)).toEqual(['RED', 'BLUE', 'BLUE', 'RED']);
  });

  it('tracks cumulative Fearless locks across Games 1 to 5 and blocks duplicate picks', () => {
    const g5Preset = SERIES_PRESETS.find((p) => p.id === 'c9-vs-geng-g5')!;
    const series = g5Preset.createSeries();

    expect(getFearlessLockedSet(series, 0).size).toBe(0);
    expect(getFearlessLockedSet(series, 1).size).toBe(10);
    expect(getFearlessLockedSet(series, 2).size).toBe(20);
    expect(getFearlessLockedSet(series, 3).size).toBe(30);
    expect(getFearlessLockedSet(series, 4).size).toBe(40);

    // Picked in Game 1 (Skarner) must be strictly illegal in Game 5
    const check = validateDraftAction(series, 4, 'Skarner');
    expect(check.ok).toBe(false);
    expect(() => applyDraftAction(series, 'Skarner', 4)).toThrow(/Fearless-locked/);
  });

  it('allows champions that were only BANNED in Game 1 to be picked in Game 2', () => {
    let s = freshSeries();
    // Ban Aurora in Game 1 Ban 1, then complete Game 1 without picking Aurora
    const g1 = [
      'Aurora', 'Skarner', 'Kalista', 'Rumble', 'Yone', 'Vi',
      'Orianna', 'Azir', 'Varus', 'XinZhao', 'Rell', 'Sejuani',
      'Kaisa', 'Rakan', 'Ezreal', 'Gnar',
      'KSante', 'Ambessa', 'MissFortune', 'Renata',
    ];
    for (const c of g1) s = applyDraftAction(s, c, 0);

    expect(isGameDraftComplete(s.games[0])).toBe(true);
    expect(getCurrentPhase(s.games[0])).toBe('COMPLETE');
    expect(getFearlessLockedSet(s, 1).has('Aurora')).toBe(false);
    expect(getFearlessLockedSet(s, 1).has('Orianna')).toBe(true);
    expect(validateDraftAction(s, 1, 'Aurora').ok).toBe(true);
  });

  it('rejects banning or picking the same champion twice within a single game', () => {
    let s = freshSeries();
    s = applyDraftAction(s, 'Azir', 0); // Blue Ban 1
    expect(validateDraftAction(s, 0, 'Azir').ok).toBe(false);
    expect(() => applyDraftAction(s, 'Azir', 0)).toThrow(/already banned/);
  });

  it('rejects unknown champion identifiers', () => {
    const s = freshSeries();
    const res = validateDraftAction(s, 0, 'NonExistentChamp');
    expect(res.ok).toBe(false);
  });

  it('resolves multi-role flex picks cleanly into 5 distinct roles', () => {
    const resolved = resolveOptimalRoles([
      { championId: 'Aurora', assignedRole: 'TOP', stepIndex: 6 },
      { championId: 'Maokai', assignedRole: 'JUNGLE', stepIndex: 9 },
      { championId: 'Poppy', assignedRole: 'SUPPORT', stepIndex: 10 },
      { championId: 'Corki', assignedRole: 'MID', stepIndex: 17 },
      { championId: 'Ezreal', assignedRole: 'BOT', stepIndex: 18 },
    ]);
    const uniqueRoles = new Set(resolved.map((p) => p.assignedRole));
    expect(uniqueRoles.size).toBe(5);
  });

  it('swaps conflicting roles cleanly during manual role assignment', () => {
    const preset = SERIES_PRESETS[0].createSeries();
    // Game 3 Blue has Vi (JUNGLE) and Xayah (BOT)
    const swapped = assignPickRole(preset, 'BLUE', 'Vi', 'BOT', 2);
    const vi = swapped.games[2].bluePicks.find((p) => p.championId === 'Vi');
    const xayah = swapped.games[2].bluePicks.find((p) => p.championId === 'Xayah');
    expect(vi?.assignedRole).toBe('BOT');
    expect(xayah?.assignedRole).toBe('JUNGLE');
  });

  it('undoes the last action cleanly and restores active turn step', () => {
    let s = freshSeries();
    s = applyDraftAction(s, 'Aurora', 0);
    expect(s.games[0].blueBans).toEqual(['Aurora']);
    expect(getCurrentStep(s.games[0])?.stepIndex).toBe(1);

    s = undoLastDraftAction(s, 0);
    expect(s.games[0].blueBans).toEqual([]);
    expect(getCurrentStep(s.games[0])?.stepIndex).toBe(0);
  });

  it('swaps Blue and Red team assignments cleanly per game', () => {
    const s = freshSeries();
    const origBlue = s.games[0].blueTeamId;
    const origRed = s.games[0].redTeamId;
    const swapped = swapGameSides(s, 0);
    expect(swapped.games[0].blueTeamId).toBe(origRed);
    expect(swapped.games[0].redTeamId).toBe(origBlue);
  });

  it('tracks Bo5 series clinch at 3 wins and verifies Fearless invariant on all presets', () => {
    let s = freshSeries();
    s = recordGameWinner(s, 'BLUE', 0); // teamA wins G1
    s = recordGameWinner(s, 'RED', 1); // teamA wins G2 (red side)
    s = recordGameWinner(s, 'BLUE', 2); // teamA wins G3
    const score = getSeriesScore(s);
    expect(score.teamAWins).toBe(3);
    expect(score.teamBWins).toBe(0);
    expect(score.seriesWinnerId).toBe(TEAM_C9.id);

    for (const preset of SERIES_PRESETS) {
      const check = verifySeriesFearlessInvariant(preset.createSeries());
      expect(check.valid).toBe(true);
      expect(check.duplicates).toEqual([]);
    }
  });
});
