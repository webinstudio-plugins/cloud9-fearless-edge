import { describe, expect, it } from 'vitest';
import { SERIES_PRESETS } from '../src/data/presets.ts';
import {
  generateCoachBriefJson,
  generateCoachBriefMarkdown,
} from '../src/engine/briefExporter.ts';
import {
  buildObjectiveHeatmap,
  computeDraftVsExecutionAttribution,
  parseGridSeriesTelemetry,
} from '../src/engine/gridAdapter.ts';

describe('GRID Esports Telemetry Adapter & Coach Brief Exporter', () => {
  it('validates all 3 built-in GRID preset payloads cleanly', () => {
    for (const preset of SERIES_PRESETS) {
      const serialized = JSON.stringify(preset.gridTelemetry);
      const parsed = parseGridSeriesTelemetry(serialized);
      expect(parsed.valid).toBe(true);
      expect(parsed.errors).toEqual([]);
      expect(parsed.data?.seriesId).toBe(preset.gridTelemetry.seriesId);
    }
  });

  it('rejects malformed JSON strings with a clear syntax error', () => {
    const res = parseGridSeriesTelemetry('{ invalid json ');
    expect(res.valid).toBe(false);
    expect(res.data).toBeNull();
    expect(res.errors[0]).toMatch(/Invalid JSON syntax/);
  });

  it('rejects invalid schemaVersion, gameNumber, draftEquityBlue, and objective types', () => {
    const badPayload = {
      schemaVersion: 'wrong-v9',
      seriesId: '',
      tournament: 'Test',
      patch: '16.24.1',
      teams: [{ id: 'a', code: 'A', name: 'A' }],
      games: [],
    };
    const res1 = parseGridSeriesTelemetry(badPayload);
    expect(res1.valid).toBe(false);
    expect(res1.errors.length).toBeGreaterThanOrEqual(3);

    const badGame = {
      ...SERIES_PRESETS[0].gridTelemetry,
      games: [
        {
          ...SERIES_PRESETS[0].gridTelemetry.games[0],
          draftEquityBlue: 1.5,
          objectives: [{ minute: 10, side: 'BLUE', type: 'INVALID_BOSS', goldSwing: 500 }],
        },
      ],
    };
    const res2 = parseGridSeriesTelemetry(badGame);
    expect(res2.valid).toBe(false);
    expect(res2.errors.some((e) => e.includes('draftEquityBlue'))).toBe(true);
    expect(res2.errors.some((e) => e.includes('invalid objective'))).toBe(true);
  });

  it('aggregates 16 Objective Control Heatmap cells across 4 categories x 4 time buckets', () => {
    const cells = buildObjectiveHeatmap(SERIES_PRESETS[0].gridTelemetry.games);
    expect(cells).toHaveLength(16);
    const totalEvents = cells.reduce((acc, c) => acc + c.blueCount + c.redCount, 0);
    const expectedTotal = SERIES_PRESETS[0].gridTelemetry.games.reduce(
      (acc, g) => acc + g.objectives.length,
      0,
    );
    expect(totalEvents).toBe(expectedTotal);
  });

  it('computes Gold-Diff@15 vs Draft-Equity Attribution accurately', () => {
    const rows = computeDraftVsExecutionAttribution(SERIES_PRESETS[0].gridTelemetry);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.executionDeltaGold).toBe(row.goldDiffAt15 - row.expectedGoldDiff15);
      expect(row.objectiveControlBluePct).toBeGreaterThanOrEqual(0);
      expect(row.objectiveControlBluePct).toBeLessThanOrEqual(100);
      expect(row.verdict.length).toBeGreaterThan(10);
    }
  });

  it('generates complete Markdown and JSON Coach Scouting Briefs', () => {
    const preset = SERIES_PRESETS[0];
    const series = preset.createSeries();
    const md = generateCoachBriefMarkdown(series, preset.gridTelemetry, 2);
    const json = generateCoachBriefJson(series, preset.gridTelemetry, 2);

    expect(md).toContain('# FearlessEdge Coach Scouting Brief');
    expect(md).toContain('Fearless Lock Pool (20 Champions');
    expect(md).toContain('Monte Carlo Draft Equity');
    expect(md).toContain('Gold-Diff@15 vs Draft-Equity Attribution');
    expect(md).toContain('Webin Studio');

    expect(json.fearlessLockedCount).toBe(20);
    expect(json.topRecommendations).toHaveLength(3);
    expect(json.gridAttributionSummary).toHaveLength(2);
  });
});
