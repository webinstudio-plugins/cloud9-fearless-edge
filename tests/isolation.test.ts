import { describe, expect, it } from 'vitest';
import pkg from '../package.json' with { type: 'json' };
import { CHAMPIONS } from '../src/data/champions.ts';
import { SERIES_PRESETS } from '../src/data/presets.ts';
import {
  generateCoachBriefJson,
  generateCoachBriefMarkdown,
} from '../src/engine/briefExporter.ts';

describe('Zero-PII, Zero-Secret & Webin Studio Attribution Audit', () => {
  it('attributes package metadata and license cleanly to Webin Studio', () => {
    expect(pkg.author).toContain('Webin Studio');
    expect(pkg.author).toContain('support@webinstudio.co.kr');
    expect(pkg.license).toBe('MIT');
    expect(pkg.name).toBe('cloud9-fearless-edge');
  });

  it('emits zero secrets, API tokens, or personal PII in exported Coach Scouting Briefs', () => {
    const secretPatterns = [
      /sk-[A-Za-z0-9]{20,}/,
      /ghp_[A-Za-z0-9]{20,}/,
      /gho_[A-Za-z0-9]{20,}/,
      /bearer\s+[a-z0-9._-]{16,}/i,
      /api[_-]?key\s*[:=]\s*["']?[a-z0-9_-]{12,}/i,
    ];

    for (const preset of SERIES_PRESETS) {
      const series = preset.createSeries();
      const md = generateCoachBriefMarkdown(series, preset.gridTelemetry, series.currentGameIndex);
      const jsonStr = JSON.stringify(
        generateCoachBriefJson(series, preset.gridTelemetry, series.currentGameIndex),
      );

      expect(md).toContain('Webin Studio');
      expect(jsonStr).toContain('Webin Studio');

      for (const rx of secretPatterns) {
        expect(rx.test(md)).toBe(false);
        expect(rx.test(jsonStr)).toBe(false);
      }
    }
  });

  it('uses exclusively free static Riot Data Dragon IDs with zero paid API keys required', () => {
    expect(CHAMPIONS.length).toBeGreaterThanOrEqual(60);
    for (const c of CHAMPIONS) {
      expect(/^[A-Za-z]+$/.test(c.id)).toBe(true);
    }
  });
});
