import type {
  GridAttributionRow,
  GridGameTelemetry,
  GridObjectiveType,
  GridSeriesTelemetry,
  GridValidationResult,
  Side,
} from './types.ts';

const VALID_OBJECTIVES = new Set<GridObjectiveType>([
  'VOIDGRUB',
  'HERALD',
  'DRAGON_INFERNAL',
  'DRAGON_MOUNTAIN',
  'DRAGON_OCEAN',
  'DRAGON_CLOUD',
  'DRAGON_HEXTECH',
  'DRAGON_CHEMTECH',
  'ATAKHAN',
  'BARON',
  'TOWER',
]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Validates and parses GRID-schema-compatible League of Legends Bo5 telemetry JSON.
 * Supports both raw JSON strings and pre-parsed objects.
 */
export function parseGridSeriesTelemetry(input: string | unknown): GridValidationResult {
  let raw: unknown;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch (err) {
      return {
        valid: false,
        errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`],
        data: null,
      };
    }
  } else {
    raw = input;
  }

  const errors: string[] = [];
  if (!isRecord(raw)) {
    return { valid: false, errors: ['Root telemetry payload must be a JSON object'], data: null };
  }

  if (raw.schemaVersion !== 'grid-lol-v1') {
    errors.push('schemaVersion must equal "grid-lol-v1"');
  }
  if (typeof raw.seriesId !== 'string' || raw.seriesId.trim().length === 0) {
    errors.push('seriesId must be a non-empty string');
  }
  if (typeof raw.tournament !== 'string' || raw.tournament.trim().length === 0) {
    errors.push('tournament must be a non-empty string');
  }
  if (typeof raw.patch !== 'string' || raw.patch.trim().length === 0) {
    errors.push('patch must be a non-empty string');
  }
  if (!Array.isArray(raw.teams) || raw.teams.length !== 2) {
    errors.push('teams must be an array of exactly 2 team descriptors');
  }
  if (!Array.isArray(raw.games) || raw.games.length === 0 || raw.games.length > 5) {
    errors.push('games must be an array containing 1 to 5 game telemetry records');
  }

  if (errors.length > 0) {
    return { valid: false, errors, data: null };
  }

  const games = raw.games as unknown[];
  const validatedGames: GridGameTelemetry[] = [];

  games.forEach((g, idx) => {
    if (!isRecord(g)) {
      errors.push(`games[${idx}] must be an object`);
      return;
    }
    const gNum = g.gameNumber;
    if (typeof gNum !== 'number' || gNum < 1 || gNum > 5 || !Number.isInteger(gNum)) {
      errors.push(`games[${idx}].gameNumber must be an integer 1..5`);
    }
    if (typeof g.durationMinutes !== 'number' || g.durationMinutes < 10 || g.durationMinutes > 90) {
      errors.push(`games[${idx}].durationMinutes must be a number in [10, 90]`);
    }
    if (g.winner !== 'BLUE' && g.winner !== 'RED') {
      errors.push(`games[${idx}].winner must be "BLUE" or "RED"`);
    }
    if (typeof g.draftEquityBlue !== 'number' || g.draftEquityBlue < 0.05 || g.draftEquityBlue > 0.95) {
      errors.push(`games[${idx}].draftEquityBlue must be within [0.05, 0.95]`);
    }
    if (typeof g.goldDiffAt15 !== 'number' || !Number.isFinite(g.goldDiffAt15)) {
      errors.push(`games[${idx}].goldDiffAt15 must be a finite number`);
    }
    if (!Array.isArray(g.goldTimeline) || g.goldTimeline.length < 2) {
      errors.push(`games[${idx}].goldTimeline must have at least 2 timestamped gold points`);
    } else {
      for (const pt of g.goldTimeline) {
        if (!isRecord(pt) || typeof pt.minute !== 'number' || typeof pt.blueGoldDiff !== 'number') {
          errors.push(`games[${idx}].goldTimeline contains malformed point`);
          break;
        }
      }
    }
    if (!Array.isArray(g.objectives)) {
      errors.push(`games[${idx}].objectives must be an array`);
    } else {
      for (const ev of g.objectives) {
        if (
          !isRecord(ev) ||
          typeof ev.minute !== 'number' ||
          (ev.side !== 'BLUE' && ev.side !== 'RED') ||
          !VALID_OBJECTIVES.has(ev.type as GridObjectiveType) ||
          typeof ev.goldSwing !== 'number'
        ) {
          errors.push(`games[${idx}].objectives contains invalid objective event`);
          break;
        }
      }
    }

    if (errors.length === 0) {
      validatedGames.push({
        gameNumber: gNum as 1 | 2 | 3 | 4 | 5,
        durationMinutes: g.durationMinutes as number,
        blueTeamCode: String(g.blueTeamCode ?? 'BLU'),
        redTeamCode: String(g.redTeamCode ?? 'RED'),
        winner: g.winner as Side,
        draftEquityBlue: g.draftEquityBlue as number,
        goldDiffAt15: g.goldDiffAt15 as number,
        goldTimeline: g.goldTimeline as GridGameTelemetry['goldTimeline'],
        objectives: g.objectives as GridGameTelemetry['objectives'],
        bluePicks: Array.isArray(g.bluePicks) ? g.bluePicks.map(String) : [],
        redPicks: Array.isArray(g.redPicks) ? g.redPicks.map(String) : [],
      });
    }
  });

  if (errors.length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: [],
    data: {
      schemaVersion: 'grid-lol-v1',
      seriesId: String(raw.seriesId),
      tournament: String(raw.tournament),
      patch: String(raw.patch),
      teams: (raw.teams as Array<Record<string, unknown>>).map((t) => ({
        id: String(t.id ?? ''),
        code: String(t.code ?? ''),
        name: String(t.name ?? ''),
      })),
      games: validatedGames,
    },
  };
}

export interface ObjectiveHeatmapCell {
  bucketLabel: string;
  minStart: number;
  minEnd: number;
  category: 'GRUB_HERALD' | 'DRAGON' | 'BARON_ATAKHAN' | 'TOWER';
  blueCount: number;
  redCount: number;
  netBlueSwing: number;
}

export const HEATMAP_BUCKETS = [
  { label: '0–10m', start: 0, end: 10 },
  { label: '10–20m', start: 10, end: 20 },
  { label: '20–30m', start: 20, end: 30 },
  { label: '30m+', start: 30, end: 99 },
] as const;

export const HEATMAP_CATEGORIES = [
  { key: 'GRUB_HERALD' as const, label: 'Voidgrubs / Herald' },
  { key: 'DRAGON' as const, label: 'Elemental Drakes' },
  { key: 'BARON_ATAKHAN' as const, label: 'Atakhan / Baron' },
  { key: 'TOWER' as const, label: 'Turret Plates & Towers' },
];

function classifyObjective(type: GridObjectiveType): ObjectiveHeatmapCell['category'] {
  if (type === 'VOIDGRUB' || type === 'HERALD') return 'GRUB_HERALD';
  if (type.startsWith('DRAGON_')) return 'DRAGON';
  if (type === 'BARON' || type === 'ATAKHAN') return 'BARON_ATAKHAN';
  return 'TOWER';
}

export function buildObjectiveHeatmap(games: readonly GridGameTelemetry[]): ObjectiveHeatmapCell[] {
  const cells: ObjectiveHeatmapCell[] = [];
  for (const cat of HEATMAP_CATEGORIES) {
    for (const bucket of HEATMAP_BUCKETS) {
      let blueCount = 0;
      let redCount = 0;
      let netBlueSwing = 0;

      for (const game of games) {
        for (const ev of game.objectives) {
          if (classifyObjective(ev.type) !== cat.key) continue;
          if (ev.minute >= bucket.start && ev.minute < bucket.end) {
            if (ev.side === 'BLUE') {
              blueCount += 1;
              netBlueSwing += ev.goldSwing;
            } else {
              redCount += 1;
              netBlueSwing -= ev.goldSwing;
            }
          }
        }
      }

      cells.push({
        bucketLabel: bucket.label,
        minStart: bucket.start,
        minEnd: bucket.end,
        category: cat.key,
        blueCount,
        redCount,
        netBlueSwing,
      });
    }
  }
  return cells;
}

/**
 * Decomposes each GRID game's outcome into:
 *  - Pre-game Draft Equity Edge (expected Gold-Diff@15 given Blue's draft win prob)
 *  - In-Game Execution Delta (actual Gold-Diff@15 minus draft-implied expectation)
 *  - Objective Control % for Blue side
 */
export function computeDraftVsExecutionAttribution(
  telemetry: GridSeriesTelemetry,
): GridAttributionRow[] {
  return telemetry.games.map((game) => {
    // Calibrated mapping: +10% pre-game draft equity ≈ +1,400 expected gold diff at 15 min
    const expectedGoldDiff15 = Math.round((game.draftEquityBlue - 0.5) * 14000);
    const executionDeltaGold = Math.round(game.goldDiffAt15 - expectedGoldDiff15);

    const blueObj = game.objectives.filter((o) => o.side === 'BLUE').length;
    const totalObj = Math.max(1, game.objectives.length);
    const objectiveControlBluePct = Math.round((blueObj / totalObj) * 100);

    const winnerCode = game.winner === 'BLUE' ? game.blueTeamCode : game.redTeamCode;
    let verdict: string;
    if (game.winner === 'BLUE' && game.draftEquityBlue >= 0.53 && executionDeltaGold >= -400) {
      verdict = `${winnerCode} converted Draft Equity (+${Math.round((game.draftEquityBlue - 0.5) * 100)}%) cleanly through early tempo`;
    } else if (game.winner === 'BLUE' && game.draftEquityBlue < 0.48) {
      verdict = `${winnerCode} outperformed a draft deficit via +${executionDeltaGold.toLocaleString()}g mid-map execution`;
    } else if (game.winner === 'RED' && game.draftEquityBlue <= 0.47 && executionDeltaGold <= 400) {
      verdict = `${winnerCode} closed out Red-side Draft Equity cleanly via objective control`;
    } else if (game.winner === 'RED' && game.draftEquityBlue > 0.52) {
      verdict = `${winnerCode} overcame Blue draft edge via ${Math.abs(executionDeltaGold).toLocaleString()}g macro execution swing`;
    } else {
      verdict = `Even draft (${Math.round(game.draftEquityBlue * 100)}/${Math.round((1 - game.draftEquityBlue) * 100)}); ${winnerCode} won mid-game objective trades`;
    }

    return {
      gameNumber: game.gameNumber,
      blueTeamCode: game.blueTeamCode,
      redTeamCode: game.redTeamCode,
      winner: game.winner,
      draftEquityBlue: game.draftEquityBlue,
      goldDiffAt15: game.goldDiffAt15,
      expectedGoldDiff15,
      executionDeltaGold,
      objectiveControlBluePct,
      verdict,
    };
  });
}
