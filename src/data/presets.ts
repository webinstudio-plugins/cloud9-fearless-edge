import { applyDraftAction, createSeries, recordGameWinner } from '../engine/fearlessDraft.ts';
import type {
  GridSeriesTelemetry,
  SeriesPreset,
  SeriesState,
  TeamProfile,
} from '../engine/types.ts';
import { DEFAULT_DDRAGON_VERSION } from './champions.ts';

/**
 * Realistic synthetic pro scouting rosters (modeled for Fearless Bo5 pool-depth simulation;
 * illustrative comfort masteries and GRID-schema-compatible telemetry).
 */
export const TEAM_C9: TeamProfile = {
  id: 'c9',
  code: 'C9',
  name: 'Cloud9',
  region: 'LTA North',
  primaryColor: '#00aeef',
  roster: {
    TOP: {
      handle: 'Thanatos',
      role: 'TOP',
      pool: [
        { championId: 'KSante', mastery: 94, tier: 'S', gamesPlayed: 18, winRate: 0.72 },
        { championId: 'Ambessa', mastery: 92, tier: 'S', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Gnar', mastery: 90, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Rumble', mastery: 88, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Jax', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Renekton', mastery: 85, tier: 'A', gamesPlayed: 15, winRate: 0.60 },
        { championId: 'Gwen', mastery: 83, tier: 'A', gamesPlayed: 9, winRate: 0.67 },
        { championId: 'Ornn', mastery: 79, tier: 'B', gamesPlayed: 7, winRate: 0.57 },
      ],
    },
    JUNGLE: {
      handle: 'Blaber',
      role: 'JUNGLE',
      pool: [
        { championId: 'XinZhao', mastery: 95, tier: 'S', gamesPlayed: 19, winRate: 0.74 },
        { championId: 'Vi', mastery: 92, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Skarner', mastery: 91, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Nocturne', mastery: 90, tier: 'A', gamesPlayed: 12, winRate: 0.75 },
        { championId: 'Sejuani', mastery: 87, tier: 'A', gamesPlayed: 14, winRate: 0.64 },
        { championId: 'Viego', mastery: 86, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'JarvanIV', mastery: 84, tier: 'A', gamesPlayed: 10, winRate: 0.60 },
        { championId: 'Maokai', mastery: 82, tier: 'B', gamesPlayed: 9, winRate: 0.56 },
      ],
    },
    MID: {
      handle: 'Loki',
      role: 'MID',
      pool: [
        { championId: 'Orianna', mastery: 93, tier: 'S', gamesPlayed: 17, winRate: 0.71 },
        { championId: 'Azir', mastery: 92, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Aurora', mastery: 90, tier: 'S', gamesPlayed: 12, winRate: 0.75 },
        { championId: 'Ahri', mastery: 88, tier: 'A', gamesPlayed: 14, winRate: 0.64 },
        { championId: 'Taliyah', mastery: 87, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Yone', mastery: 85, tier: 'A', gamesPlayed: 10, winRate: 0.60 },
        { championId: 'Sylas', mastery: 84, tier: 'A', gamesPlayed: 9, winRate: 0.67 },
        { championId: 'Viktor', mastery: 81, tier: 'B', gamesPlayed: 7, winRate: 0.57 },
      ],
    },
    BOT: {
      handle: 'Zven',
      role: 'BOT',
      pool: [
        { championId: 'Varus', mastery: 93, tier: 'S', gamesPlayed: 18, winRate: 0.72 },
        { championId: 'Kaisa', mastery: 91, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Ezreal', mastery: 90, tier: 'S', gamesPlayed: 15, winRate: 0.67 },
        { championId: 'Ashe', mastery: 88, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Xayah', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Jhin', mastery: 85, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Zeri', mastery: 84, tier: 'A', gamesPlayed: 9, winRate: 0.67 },
        { championId: 'Ziggs', mastery: 81, tier: 'B', gamesPlayed: 8, winRate: 0.63 },
      ],
    },
    SUPPORT: {
      handle: 'Vulcan',
      role: 'SUPPORT',
      pool: [
        { championId: 'Rell', mastery: 94, tier: 'S', gamesPlayed: 19, winRate: 0.74 },
        { championId: 'Nautilus', mastery: 93, tier: 'S', gamesPlayed: 17, winRate: 0.71 },
        { championId: 'Rakan', mastery: 91, tier: 'S', gamesPlayed: 15, winRate: 0.67 },
        { championId: 'Alistar', mastery: 89, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Leona', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Poppy', mastery: 86, tier: 'A', gamesPlayed: 10, winRate: 0.70 },
        { championId: 'Braum', mastery: 84, tier: 'A', gamesPlayed: 9, winRate: 0.67 },
        { championId: 'Thresh', mastery: 83, tier: 'B', gamesPlayed: 8, winRate: 0.63 },
      ],
    },
  },
};

export const TEAM_T1: TeamProfile = {
  id: 't1',
  code: 'T1',
  name: 'T1',
  region: 'LCK',
  primaryColor: '#e4002b',
  roster: {
    TOP: {
      handle: 'Doran',
      role: 'TOP',
      pool: [
        { championId: 'Gnar', mastery: 93, tier: 'S', gamesPlayed: 19, winRate: 0.74 },
        { championId: 'KSante', mastery: 92, tier: 'S', gamesPlayed: 17, winRate: 0.71 },
        { championId: 'Rumble', mastery: 90, tier: 'S', gamesPlayed: 15, winRate: 0.67 },
        { championId: 'Ambessa', mastery: 89, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Jax', mastery: 88, tier: 'A', gamesPlayed: 14, winRate: 0.64 },
        { championId: 'Gragas', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Aatrox', mastery: 85, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
      ],
    },
    JUNGLE: {
      handle: 'Oner',
      role: 'JUNGLE',
      pool: [
        { championId: 'Vi', mastery: 95, tier: 'S', gamesPlayed: 20, winRate: 0.75 },
        { championId: 'Skarner', mastery: 93, tier: 'S', gamesPlayed: 17, winRate: 0.71 },
        { championId: 'LeeSin', mastery: 92, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'XinZhao', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Sejuani', mastery: 88, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Viego', mastery: 87, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Poppy', mastery: 86, tier: 'A', gamesPlayed: 10, winRate: 0.70 },
      ],
    },
    MID: {
      handle: 'Faker',
      role: 'MID',
      pool: [
        { championId: 'Azir', mastery: 96, tier: 'S', gamesPlayed: 22, winRate: 0.77 },
        { championId: 'Orianna', mastery: 94, tier: 'S', gamesPlayed: 18, winRate: 0.72 },
        { championId: 'Ahri', mastery: 93, tier: 'S', gamesPlayed: 17, winRate: 0.76 },
        { championId: 'Sylas', mastery: 92, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Galio', mastery: 91, tier: 'A', gamesPlayed: 13, winRate: 0.77 },
        { championId: 'Taliyah', mastery: 89, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Leblanc', mastery: 88, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
      ],
    },
    BOT: {
      handle: 'Gumayusi',
      role: 'BOT',
      pool: [
        { championId: 'Varus', mastery: 95, tier: 'S', gamesPlayed: 20, winRate: 0.75 },
        { championId: 'Kalista', mastery: 94, tier: 'S', gamesPlayed: 17, winRate: 0.76 },
        { championId: 'Ashe', mastery: 92, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Xayah', mastery: 91, tier: 'A', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Jhin', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Caitlyn', mastery: 89, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Lucian', mastery: 87, tier: 'A', gamesPlayed: 10, winRate: 0.60 },
      ],
    },
    SUPPORT: {
      handle: 'Keria',
      role: 'SUPPORT',
      pool: [
        { championId: 'Rakan', mastery: 95, tier: 'S', gamesPlayed: 18, winRate: 0.78 },
        { championId: 'Renata', mastery: 94, tier: 'S', gamesPlayed: 16, winRate: 0.75 },
        { championId: 'Bard', mastery: 93, tier: 'S', gamesPlayed: 14, winRate: 0.79 },
        { championId: 'Rell', mastery: 91, tier: 'A', gamesPlayed: 15, winRate: 0.67 },
        { championId: 'Poppy', mastery: 90, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Nautilus', mastery: 88, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Karma', mastery: 86, tier: 'A', gamesPlayed: 10, winRate: 0.70 },
      ],
    },
  },
};

export const TEAM_GENG: TeamProfile = {
  id: 'geng',
  code: 'GEN',
  name: 'Gen.G',
  region: 'LCK',
  primaryColor: '#d4af37',
  roster: {
    TOP: {
      handle: 'Kiin',
      role: 'TOP',
      pool: [
        { championId: 'KSante', mastery: 96, tier: 'S', gamesPlayed: 21, winRate: 0.76 },
        { championId: 'Rumble', mastery: 93, tier: 'S', gamesPlayed: 16, winRate: 0.75 },
        { championId: 'Jax', mastery: 92, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Gnar', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Aurora', mastery: 89, tier: 'A', gamesPlayed: 11, winRate: 0.73 },
        { championId: 'Jayce', mastery: 87, tier: 'A', gamesPlayed: 10, winRate: 0.70 },
        { championId: 'Ornn', mastery: 85, tier: 'B', gamesPlayed: 9, winRate: 0.67 },
      ],
    },
    JUNGLE: {
      handle: 'Canyon',
      role: 'JUNGLE',
      pool: [
        { championId: 'Nidalee', mastery: 96, tier: 'S', gamesPlayed: 19, winRate: 0.79 },
        { championId: 'Skarner', mastery: 94, tier: 'S', gamesPlayed: 18, winRate: 0.72 },
        { championId: 'Zyra', mastery: 92, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Sejuani', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Lillia', mastery: 89, tier: 'A', gamesPlayed: 12, winRate: 0.75 },
        { championId: 'Maokai', mastery: 88, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Vi', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
      ],
    },
    MID: {
      handle: 'Chovy',
      role: 'MID',
      pool: [
        { championId: 'Yone', mastery: 96, tier: 'S', gamesPlayed: 20, winRate: 0.80 },
        { championId: 'Azir', mastery: 95, tier: 'S', gamesPlayed: 19, winRate: 0.74 },
        { championId: 'Corki', mastery: 94, tier: 'S', gamesPlayed: 17, winRate: 0.76 },
        { championId: 'Smolder', mastery: 93, tier: 'S', gamesPlayed: 14, winRate: 0.79 },
        { championId: 'Orianna', mastery: 92, tier: 'A', gamesPlayed: 16, winRate: 0.75 },
        { championId: 'Tristana', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Hwei', mastery: 89, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
      ],
    },
    BOT: {
      handle: 'Ruler',
      role: 'BOT',
      pool: [
        { championId: 'Kaisa', mastery: 95, tier: 'S', gamesPlayed: 19, winRate: 0.74 },
        { championId: 'Zeri', mastery: 94, tier: 'S', gamesPlayed: 17, winRate: 0.76 },
        { championId: 'Ezreal', mastery: 93, tier: 'S', gamesPlayed: 16, winRate: 0.75 },
        { championId: 'Xayah', mastery: 92, tier: 'A', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Varus', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Jinx', mastery: 89, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Ashe', mastery: 88, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
      ],
    },
    SUPPORT: {
      handle: 'Duro',
      role: 'SUPPORT',
      pool: [
        { championId: 'Rell', mastery: 93, tier: 'S', gamesPlayed: 18, winRate: 0.72 },
        { championId: 'Leona', mastery: 91, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Alistar', mastery: 90, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Nautilus', mastery: 89, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Rakan', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Braum', mastery: 85, tier: 'A', gamesPlayed: 10, winRate: 0.60 },
        { championId: 'Lulu', mastery: 83, tier: 'B', gamesPlayed: 8, winRate: 0.63 },
      ],
    },
  },
};

export const TEAM_G2: TeamProfile = {
  id: 'g2',
  code: 'G2',
  name: 'G2 Esports',
  region: 'LEC',
  primaryColor: '#f43f5e',
  roster: {
    TOP: {
      handle: 'BrokenBlade',
      role: 'TOP',
      pool: [
        { championId: 'Ambessa', mastery: 93, tier: 'S', gamesPlayed: 17, winRate: 0.71 },
        { championId: 'KSante', mastery: 91, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Jax', mastery: 90, tier: 'S', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Gnar', mastery: 88, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Camille', mastery: 87, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Gragas', mastery: 86, tier: 'A', gamesPlayed: 10, winRate: 0.70 },
        { championId: 'Gwen', mastery: 84, tier: 'A', gamesPlayed: 9, winRate: 0.67 },
      ],
    },
    JUNGLE: {
      handle: 'SkewMond',
      role: 'JUNGLE',
      pool: [
        { championId: 'Skarner', mastery: 92, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Ivern', mastery: 91, tier: 'S', gamesPlayed: 14, winRate: 0.79 },
        { championId: 'Maokai', mastery: 90, tier: 'S', gamesPlayed: 15, winRate: 0.67 },
        { championId: 'Vi', mastery: 88, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Viego', mastery: 87, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'XinZhao', mastery: 85, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Lillia', mastery: 84, tier: 'A', gamesPlayed: 9, winRate: 0.67 },
      ],
    },
    MID: {
      handle: 'Caps',
      role: 'MID',
      pool: [
        { championId: 'Orianna', mastery: 94, tier: 'S', gamesPlayed: 18, winRate: 0.72 },
        { championId: 'Sylas', mastery: 93, tier: 'S', gamesPlayed: 16, winRate: 0.75 },
        { championId: 'Leblanc', mastery: 92, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Tristana', mastery: 91, tier: 'A', gamesPlayed: 14, winRate: 0.71 },
        { championId: 'Aurora', mastery: 90, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Ahri', mastery: 89, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Syndra', mastery: 88, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
      ],
    },
    BOT: {
      handle: 'HansSama',
      role: 'BOT',
      pool: [
        { championId: 'Kalista', mastery: 94, tier: 'S', gamesPlayed: 18, winRate: 0.78 },
        { championId: 'Lucian', mastery: 92, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Varus', mastery: 91, tier: 'S', gamesPlayed: 15, winRate: 0.73 },
        { championId: 'Kaisa', mastery: 89, tier: 'A', gamesPlayed: 14, winRate: 0.64 },
        { championId: 'Jinx', mastery: 88, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Caitlyn', mastery: 87, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'MissFortune', mastery: 85, tier: 'A', gamesPlayed: 10, winRate: 0.60 },
      ],
    },
    SUPPORT: {
      handle: 'Labrov',
      role: 'SUPPORT',
      pool: [
        { championId: 'Rell', mastery: 93, tier: 'S', gamesPlayed: 17, winRate: 0.71 },
        { championId: 'Rakan', mastery: 92, tier: 'S', gamesPlayed: 16, winRate: 0.69 },
        { championId: 'Nautilus', mastery: 90, tier: 'S', gamesPlayed: 15, winRate: 0.67 },
        { championId: 'Poppy', mastery: 89, tier: 'A', gamesPlayed: 13, winRate: 0.69 },
        { championId: 'Alistar', mastery: 88, tier: 'A', gamesPlayed: 12, winRate: 0.67 },
        { championId: 'Braum', mastery: 86, tier: 'A', gamesPlayed: 11, winRate: 0.64 },
        { championId: 'Thresh', mastery: 84, tier: 'B', gamesPlayed: 9, winRate: 0.56 },
      ],
    },
  },
};

function playSequence(series: SeriesState, gameIndex: number, sequence: readonly string[]): SeriesState {
  let state = series;
  for (const champId of sequence) {
    state = applyDraftAction(state, champId, gameIndex);
  }
  return state;
}

/**
 * Preset 1: Cloud9 vs T1 — Game 3 Pivotal Draft (Series Tied 1-1, 20 Champs Fearless-Locked)
 * Judges land directly in an active Game 3 Ban Phase 2 / Pick Phase 1 decision with live Fearless locks!
 */
function buildC9vsT1Game3Series(): SeriesState {
  let s = createSeries({
    seriesId: 'grid-c9-t1-bo5-2026',
    title: 'Cloud9 vs T1 — MSI Fearless Quarterfinal',
    tournament: 'MSI 2026 Knockout Stage (GRID Sample)',
    patch: DEFAULT_DDRAGON_VERSION,
    teamA: TEAM_C9,
    teamB: TEAM_T1,
  });

  // Game 1 (C9 Blue vs T1 Red) -> C9 Wins (1-0)
  // Order: 6 bans (B,R,B,R,B,R), 6 picks (B,R,R,B,B,R), 4 bans (R,B,R,B), 4 picks (R,B,B,R)
  s = playSequence(s, 0, [
    // Ban 1: B1..R3
    'Aurora', 'Skarner', 'Kalista', 'Rumble', 'Yone', 'Vi',
    // Pick 1: B1(Orianna), R1(Azir), R2(Varus), B2(XinZhao), B3(Rell), R3(Sejuani)
    'Orianna', 'Azir', 'Varus', 'XinZhao', 'Rell', 'Sejuani',
    // Ban 2: R4(Kaisa), B4(Rakan), R5(Ezreal), B5(Gnar)
    'Kaisa', 'Rakan', 'Ezreal', 'Gnar',
    // Pick 2: R4(KSante), B4(Ambessa), B5(MissFortune), R5(Renata)
    'KSante', 'Ambessa', 'MissFortune', 'Renata',
  ]);
  s = recordGameWinner(s, 'BLUE', 0);

  // Game 2 (T1 Blue vs C9 Red) -> T1 Wins (1-1)
  // Unavailable from G1 picks: Orianna, Azir, Varus, XinZhao, Rell, Sejuani, KSante, Ambessa, MissFortune, Renata
  s = playSequence(s, 1, [
    // Ban 1: B1(Skarner), R1(Kalista), B2(Aurora), R2(Vi), B3(Rumble), R3(Ahri)
    'Skarner', 'Kalista', 'Aurora', 'Vi', 'Rumble', 'Ahri',
    // Pick 1: B1(Gnar), R1(Kaisa), R2(Nautilus), B2(LeeSin), B3(Sylas), R3(Taliyah)
    'Gnar', 'Kaisa', 'Nautilus', 'LeeSin', 'Sylas', 'Taliyah',
    // Ban 2: R4(Bard), B4(Jax), R5(Rakan), B5(Nocturne)
    'Bard', 'Jax', 'Rakan', 'Nocturne',
    // Pick 2: R4(Renekton), B4(Ashe), B5(Poppy), R5(Viego)
    'Renekton', 'Ashe', 'Poppy', 'Viego',
  ]);
  s = recordGameWinner(s, 'BLUE', 1);

  // Game 3 (C9 Blue vs T1 Red) -> Active mid-draft (Ban Phase 1 + Pick Phase 1 started!)
  // Unavailable from G1+G2 picks (20 locked!):
  // Orianna, Azir, Varus, XinZhao, Rell, Sejuani, KSante, Ambessa, MissFortune, Renata,
  // Gnar, Kaisa, Nautilus, LeeSin, Sylas, Taliyah, Renekton, Ashe, Poppy, Viego
  s = playSequence(s, 2, [
    // Ban 1 (6 bans): B1(Kalista), R1(Skarner), B2(Bard), R2(Aurora), B3(Galio), R3(Rumble)
    'Kalista', 'Skarner', 'Bard', 'Aurora', 'Galio', 'Rumble',
    // Pick 1 (first 4 picks complete; C9 Blue Pick 3 is LIVE on the clock!)
    // B1(Vi), R1(Ahri), R2(Rakan), B2(Xayah)
    'Vi', 'Ahri', 'Rakan', 'Xayah',
  ]);

  return {
    ...s,
    currentGameIndex: 2,
  };
}

const GRID_TELEMETRY_C9_T1: GridSeriesTelemetry = {
  schemaVersion: 'grid-lol-v1',
  seriesId: 'grid-c9-t1-bo5-2026',
  tournament: 'MSI 2026 Knockout Stage (GRID Sample)',
  patch: DEFAULT_DDRAGON_VERSION,
  teams: [
    { id: 'c9', code: 'C9', name: 'Cloud9' },
    { id: 't1', code: 'T1', name: 'T1' },
  ],
  games: [
    {
      gameNumber: 1,
      durationMinutes: 31,
      blueTeamCode: 'C9',
      redTeamCode: 'T1',
      winner: 'BLUE',
      draftEquityBlue: 0.562,
      goldDiffAt15: 1450,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 5, blueGoldDiff: 320 },
        { minute: 10, blueGoldDiff: 890 },
        { minute: 15, blueGoldDiff: 1450 },
        { minute: 20, blueGoldDiff: 2400 },
        { minute: 25, blueGoldDiff: 4850 },
        { minute: 31, blueGoldDiff: 8120 },
      ],
      objectives: [
        { minute: 6, side: 'BLUE', type: 'VOIDGRUB', goldSwing: 450 },
        { minute: 8, side: 'RED', type: 'DRAGON_INFERNAL', goldSwing: 400 },
        { minute: 12, side: 'BLUE', type: 'VOIDGRUB', goldSwing: 500 },
        { minute: 14, side: 'BLUE', type: 'HERALD', goldSwing: 900 },
        { minute: 15, side: 'BLUE', type: 'TOWER', goldSwing: 750 },
        { minute: 19, side: 'BLUE', type: 'DRAGON_MOUNTAIN', goldSwing: 500 },
        { minute: 22, side: 'BLUE', type: 'ATAKHAN', goldSwing: 1250 },
        { minute: 24, side: 'BLUE', type: 'DRAGON_HEXTECH', goldSwing: 600 },
        { minute: 26, side: 'BLUE', type: 'BARON', goldSwing: 2100 },
        { minute: 29, side: 'BLUE', type: 'TOWER', goldSwing: 900 },
      ],
      bluePicks: ['Ambessa', 'XinZhao', 'Orianna', 'MissFortune', 'Rell'],
      redPicks: ['KSante', 'Sejuani', 'Azir', 'Varus', 'Renata'],
    },
    {
      gameNumber: 2,
      durationMinutes: 34,
      blueTeamCode: 'T1',
      redTeamCode: 'C9',
      winner: 'BLUE',
      draftEquityBlue: 0.528,
      goldDiffAt15: 980,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 5, blueGoldDiff: -240 },
        { minute: 10, blueGoldDiff: 410 },
        { minute: 15, blueGoldDiff: 980 },
        { minute: 20, blueGoldDiff: 620 },
        { minute: 25, blueGoldDiff: 3420 },
        { minute: 30, blueGoldDiff: 6150 },
        { minute: 34, blueGoldDiff: 9240 },
      ],
      objectives: [
        { minute: 6, side: 'RED', type: 'VOIDGRUB', goldSwing: 450 },
        { minute: 7, side: 'BLUE', type: 'DRAGON_OCEAN', goldSwing: 450 },
        { minute: 13, side: 'BLUE', type: 'DRAGON_CLOUD', goldSwing: 500 },
        { minute: 15, side: 'RED', type: 'HERALD', goldSwing: 800 },
        { minute: 16, side: 'BLUE', type: 'TOWER', goldSwing: 700 },
        { minute: 21, side: 'BLUE', type: 'ATAKHAN', goldSwing: 1300 },
        { minute: 24, side: 'BLUE', type: 'DRAGON_HEXTECH', goldSwing: 650 },
        { minute: 27, side: 'BLUE', type: 'BARON', goldSwing: 2250 },
        { minute: 30, side: 'BLUE', type: 'DRAGON_HEXTECH', goldSwing: 950 },
        { minute: 32, side: 'BLUE', type: 'TOWER', goldSwing: 850 },
      ],
      bluePicks: ['Gnar', 'LeeSin', 'Sylas', 'Ashe', 'Poppy'],
      redPicks: ['Renekton', 'Viego', 'Taliyah', 'Kaisa', 'Nautilus'],
    },
  ],
};

/**
 * Preset 2: Cloud9 vs Gen.G — Silver Scrapes Game 5 (2-2 Series, 40 Champions Fearless-Locked!)
 * Extreme late-series Fearless stress test: 40 meta staples locked out!
 */
function buildC9vsGenGGame5Series(): SeriesState {
  let s = createSeries({
    seriesId: 'grid-c9-geng-game5-2026',
    title: 'Cloud9 vs Gen.G — Silver Scrapes Game 5',
    tournament: 'Worlds 2026 Fearless Semifinal (GRID Sample)',
    patch: DEFAULT_DDRAGON_VERSION,
    teamA: TEAM_C9,
    teamB: TEAM_GENG,
  });

  // Game 1 (C9 Blue vs GEN Red) -> GEN Wins (0-1)
  s = playSequence(s, 0, [
    'Nidalee', 'Rumble', 'Yone', 'Vi', 'Kalista', 'Aurora',
    'Skarner', 'KSante', 'Azir', 'Orianna', 'Varus', 'Sejuani',
    'Zeri', 'Rakan', 'Ezreal', 'Alistar',
    'Kaisa', 'Ambessa', 'Rell', 'Leona',
  ]);
  s = recordGameWinner(s, 'RED', 0);

  // Game 2 (GEN Blue vs C9 Red) -> C9 Wins (1-1)
  s = playSequence(s, 1, [
    'Aurora', 'Nidalee', 'Kalista', 'Smolder', 'Rumble', 'Zyra',
    'Yone', 'XinZhao', 'Ahri', 'Maokai', 'Gnar', 'Nautilus',
    'Zeri', 'Jax', 'Corki', 'Poppy',
    'Ashe', 'Ezreal', 'Alistar', 'Renekton',
  ]);
  s = recordGameWinner(s, 'RED', 1);

  // Game 3 (C9 Blue vs GEN Red) -> C9 Wins (2-1)
  s = playSequence(s, 2, [
    'Smolder', 'Aurora', 'Nidalee', 'Kalista', 'Zyra', 'Gwen',
    'Vi', 'Rumble', 'Corki', 'Taliyah', 'Jhin', 'Lillia',
    'Poppy', 'Zeri', 'Xayah', 'Braum',
    'Jinx', 'Jax', 'Rakan', 'Thresh',
  ]);
  s = recordGameWinner(s, 'BLUE', 2);

  // Game 4 (GEN Blue vs C9 Red) -> GEN Wins (2-2)
  s = playSequence(s, 3, [
    'Aurora', 'Kalista', 'Smolder', 'Tristana', 'Senna', 'Poppy',
    'Nidalee', 'Viego', 'Sylas', 'Jayce', 'Zeri', 'Xayah',
    'Galio', 'Lulu', 'Viktor', 'Gragas',
    'Ornn', 'Hwei', 'Renata', 'Braum',
  ]);
  s = recordGameWinner(s, 'BLUE', 3);

  // Game 5 (C9 Blue vs GEN Red) -> Fresh Game 5 Ban 1 with 40 Champions Fearless-Locked!
  return {
    ...s,
    currentGameIndex: 4,
  };
}

const GRID_TELEMETRY_C9_GENG: GridSeriesTelemetry = {
  schemaVersion: 'grid-lol-v1',
  seriesId: 'grid-c9-geng-game5-2026',
  tournament: 'Worlds 2026 Fearless Semifinal (GRID Sample)',
  patch: DEFAULT_DDRAGON_VERSION,
  teams: [
    { id: 'c9', code: 'C9', name: 'Cloud9' },
    { id: 'geng', code: 'GEN', name: 'Gen.G' },
  ],
  games: [
    {
      gameNumber: 1,
      durationMinutes: 35,
      blueTeamCode: 'C9',
      redTeamCode: 'GEN',
      winner: 'RED',
      draftEquityBlue: 0.484,
      goldDiffAt15: -720,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 10, blueGoldDiff: -310 },
        { minute: 15, blueGoldDiff: -720 },
        { minute: 25, blueGoldDiff: -3150 },
        { minute: 35, blueGoldDiff: -7800 },
      ],
      objectives: [
        { minute: 6, side: 'BLUE', type: 'VOIDGRUB', goldSwing: 450 },
        { minute: 9, side: 'RED', type: 'DRAGON_MOUNTAIN', goldSwing: 450 },
        { minute: 15, side: 'RED', type: 'HERALD', goldSwing: 850 },
        { minute: 22, side: 'RED', type: 'ATAKHAN', goldSwing: 1200 },
        { minute: 29, side: 'RED', type: 'BARON', goldSwing: 2300 },
      ],
      bluePicks: ['Ambessa', 'Skarner', 'Orianna', 'Varus', 'Rell'],
      redPicks: ['KSante', 'Sejuani', 'Azir', 'Kaisa', 'Leona'],
    },
    {
      gameNumber: 2,
      durationMinutes: 29,
      blueTeamCode: 'GEN',
      redTeamCode: 'C9',
      winner: 'RED',
      draftEquityBlue: 0.515,
      goldDiffAt15: -1820,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 10, blueGoldDiff: -940 },
        { minute: 15, blueGoldDiff: -1820 },
        { minute: 22, blueGoldDiff: -4600 },
        { minute: 29, blueGoldDiff: -8900 },
      ],
      objectives: [
        { minute: 6, side: 'RED', type: 'VOIDGRUB', goldSwing: 500 },
        { minute: 11, side: 'RED', type: 'DRAGON_INFERNAL', goldSwing: 500 },
        { minute: 14, side: 'RED', type: 'HERALD', goldSwing: 900 },
        { minute: 17, side: 'RED', type: 'TOWER', goldSwing: 750 },
        { minute: 23, side: 'RED', type: 'BARON', goldSwing: 2200 },
      ],
      bluePicks: ['Gnar', 'Maokai', 'Yone', 'Ezreal', 'Alistar'],
      redPicks: ['Renekton', 'XinZhao', 'Ahri', 'Ashe', 'Nautilus'],
    },
    {
      gameNumber: 3,
      durationMinutes: 32,
      blueTeamCode: 'C9',
      redTeamCode: 'GEN',
      winner: 'BLUE',
      draftEquityBlue: 0.578,
      goldDiffAt15: 1940,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 10, blueGoldDiff: 980 },
        { minute: 15, blueGoldDiff: 1940 },
        { minute: 24, blueGoldDiff: 4250 },
        { minute: 32, blueGoldDiff: 7600 },
      ],
      objectives: [
        { minute: 6, side: 'BLUE', type: 'VOIDGRUB', goldSwing: 500 },
        { minute: 8, side: 'BLUE', type: 'DRAGON_CHEMTECH', goldSwing: 450 },
        { minute: 14, side: 'BLUE', type: 'HERALD', goldSwing: 900 },
        { minute: 21, side: 'BLUE', type: 'ATAKHAN', goldSwing: 1250 },
        { minute: 27, side: 'BLUE', type: 'BARON', goldSwing: 2150 },
      ],
      bluePicks: ['Jax', 'Vi', 'Taliyah', 'Jhin', 'Rakan'],
      redPicks: ['Rumble', 'Lillia', 'Corki', 'Jinx', 'Thresh'],
    },
    {
      gameNumber: 4,
      durationMinutes: 36,
      blueTeamCode: 'GEN',
      redTeamCode: 'C9',
      winner: 'BLUE',
      draftEquityBlue: 0.541,
      goldDiffAt15: 1120,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 10, blueGoldDiff: 560 },
        { minute: 15, blueGoldDiff: 1120 },
        { minute: 25, blueGoldDiff: 3890 },
        { minute: 36, blueGoldDiff: 8300 },
      ],
      objectives: [
        { minute: 7, side: 'BLUE', type: 'DRAGON_OCEAN', goldSwing: 450 },
        { minute: 12, side: 'BLUE', type: 'VOIDGRUB', goldSwing: 500 },
        { minute: 16, side: 'BLUE', type: 'TOWER', goldSwing: 750 },
        { minute: 22, side: 'BLUE', type: 'ATAKHAN', goldSwing: 1300 },
        { minute: 30, side: 'BLUE', type: 'BARON', goldSwing: 2400 },
      ],
      bluePicks: ['Jayce', 'Nidalee', 'Hwei', 'Zeri', 'Renata'],
      redPicks: ['Ornn', 'Viego', 'Sylas', 'Xayah', 'Braum'],
    },
  ],
};

/**
 * Preset 3: Cloud9 vs G2 Esports — Clean Game 1 Bo5 Opener (0-0 Series)
 * Fresh slate from Blue Ban 1 with pre-series scouting telemetry from prior Bo3 scrim/stage data.
 */
function buildC9vsG2OpenerSeries(): SeriesState {
  return createSeries({
    seriesId: 'grid-c9-g2-opener-2026',
    title: 'Cloud9 vs G2 Esports — Bo5 Opener',
    tournament: 'Rift Rivals Fearless Invitational (GRID Sample)',
    patch: DEFAULT_DDRAGON_VERSION,
    teamA: TEAM_C9,
    teamB: TEAM_G2,
  });
}

const GRID_TELEMETRY_C9_G2: GridSeriesTelemetry = {
  schemaVersion: 'grid-lol-v1',
  seriesId: 'grid-c9-g2-opener-2026',
  tournament: 'Rift Rivals Fearless Invitational (Pre-Series Scout)',
  patch: DEFAULT_DDRAGON_VERSION,
  teams: [
    { id: 'c9', code: 'C9', name: 'Cloud9' },
    { id: 'g2', code: 'G2', name: 'G2 Esports' },
  ],
  games: [
    {
      gameNumber: 1,
      durationMinutes: 30,
      blueTeamCode: 'C9',
      redTeamCode: 'G2',
      winner: 'BLUE',
      draftEquityBlue: 0.548,
      goldDiffAt15: 1280,
      goldTimeline: [
        { minute: 0, blueGoldDiff: 0 },
        { minute: 5, blueGoldDiff: 220 },
        { minute: 10, blueGoldDiff: 740 },
        { minute: 15, blueGoldDiff: 1280 },
        { minute: 22, blueGoldDiff: 3400 },
        { minute: 30, blueGoldDiff: 7100 },
      ],
      objectives: [
        { minute: 6, side: 'BLUE', type: 'VOIDGRUB', goldSwing: 450 },
        { minute: 10, side: 'RED', type: 'DRAGON_CLOUD', goldSwing: 400 },
        { minute: 14, side: 'BLUE', type: 'HERALD', goldSwing: 850 },
        { minute: 20, side: 'BLUE', type: 'DRAGON_INFERNAL', goldSwing: 550 },
        { minute: 25, side: 'BLUE', type: 'BARON', goldSwing: 2150 },
      ],
      bluePicks: ['KSante', 'XinZhao', 'Orianna', 'Varus', 'Rell'],
      redPicks: ['Ambessa', 'Ivern', 'Sylas', 'Kalista', 'Rakan'],
    },
  ],
};

export const SERIES_PRESETS: readonly SeriesPreset[] = [
  {
    id: 'c9-vs-t1-g3',
    label: 'C9 vs T1 · Game 3',
    subtitle: 'Series 1–1 · 20 Fearless Locks · Live Pick Phase',
    badge: 'RECOMMENDED',
    createSeries: buildC9vsT1Game3Series,
    gridTelemetry: GRID_TELEMETRY_C9_T1,
  },
  {
    id: 'c9-vs-geng-g5',
    label: 'C9 vs Gen.G · Game 5',
    subtitle: 'Silver Scrapes 2–2 · 40 Locks · Pool Cliff',
    badge: 'STRESS TEST',
    createSeries: buildC9vsGenGGame5Series,
    gridTelemetry: GRID_TELEMETRY_C9_GENG,
  },
  {
    id: 'c9-vs-g2-g1',
    label: 'C9 vs G2 · Game 1',
    subtitle: 'Clean 0–0 Opener · Full 72-Champ Pool',
    badge: 'CLEAN BOARD',
    createSeries: buildC9vsG2OpenerSeries,
    gridTelemetry: GRID_TELEMETRY_C9_G2,
  },
] as const;
