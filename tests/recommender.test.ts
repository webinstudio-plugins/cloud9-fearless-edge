import { describe, expect, it } from 'vitest';
import { SERIES_PRESETS } from '../src/data/presets.ts';
import {
  applyDraftAction,
  getUnavailableChampions,
  isGameDraftComplete,
  verifySeriesFearlessInvariant,
} from '../src/engine/fearlessDraft.ts';
import { getTopRecommendations } from '../src/engine/recommender.ts';

describe('AI Draft Recommendation & Lookahead Engine', () => {
  it('returns Top-3 legal BAN recommendations on Game 1 opener', () => {
    const s = SERIES_PRESETS[2].createSeries();
    const recs = getTopRecommendations(s, 0, 3);
    expect(recs).toHaveLength(3);
    for (const r of recs) {
      expect(r.action).toBe('BAN');
      expect(r.rationale.length).toBeGreaterThan(15);
      expect(r.winProbDelta).toBeGreaterThan(0);
    }
  });

  it('returns Top-3 legal PICK recommendations on Game 3 live Pick Phase', () => {
    const s = SERIES_PRESETS[0].createSeries();
    const unavailable = getUnavailableChampions(s, 2);
    const recs = getTopRecommendations(s, 2, 3);

    expect(recs).toHaveLength(3);
    for (const r of recs) {
      expect(r.action).toBe('PICK');
      expect(unavailable.has(r.championId)).toBe(false);
      expect(r.rationale.length).toBeGreaterThan(15);
    }
  });

  it('never recommends Fearless-locked champions even in Game 5 with 40 locks', () => {
    const g5 = SERIES_PRESETS[1].createSeries();
    const unavailable = getUnavailableChampions(g5, 4);
    expect(unavailable.size).toBe(40);

    const recs = getTopRecommendations(g5, 4, 3);
    expect(recs).toHaveLength(3);
    for (const r of recs) {
      expect(unavailable.has(r.championId)).toBe(false);
    }
  });

  it('auto-completes an entire Game 5 draft (20/20 steps) preserving the Bo5 Fearless invariant', () => {
    let s = SERIES_PRESETS[1].createSeries();
    for (let step = 0; step < 20; step += 1) {
      const top = getTopRecommendations(s, 4, 1);
      expect(top).toHaveLength(1);
      s = applyDraftAction(s, top[0].championId, 4);
    }

    expect(isGameDraftComplete(s.games[4])).toBe(true);
    expect(s.games[4].bluePicks).toHaveLength(5);
    expect(s.games[4].redPicks).toHaveLength(5);
    expect(verifySeriesFearlessInvariant(s).valid).toBe(true);
  });

  it('returns an empty list once a game draft is complete', () => {
    const s = SERIES_PRESETS[0].createSeries();
    // Game 1 is already complete in preset 0
    expect(isGameDraftComplete(s.games[0])).toBe(true);
    expect(getTopRecommendations(s, 0, 3)).toEqual([]);
  });

  it('ranks recommendations deterministically in descending compositeScore order', () => {
    const s = SERIES_PRESETS[0].createSeries();
    const recs = getTopRecommendations(s, 2, 3);
    expect(recs[0].compositeScore).toBeGreaterThanOrEqual(recs[1].compositeScore);
    expect(recs[1].compositeScore).toBeGreaterThanOrEqual(recs[2].compositeScore);
  });
});
