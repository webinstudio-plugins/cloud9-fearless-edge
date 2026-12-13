export interface SynergyPair {
  a: string;
  b: string;
  bonus: number; // +1.0 to +4.5 tactical delta
  reason: string;
}

export interface CounterEdge {
  winner: string;
  loser: string;
  bonus: number; // +1.0 to +4.5 tactical delta
  reason: string;
}

/**
 * Curated pro-meta synergy pairs & hard-counter edges used by the Monte Carlo
 * win-probability solver and AI Draft Recommendation rationale generator.
 */
export const SYNERGY_PAIRS: readonly SynergyPair[] = [
  { a: 'Xayah', b: 'Rakan', bonus: 4.2, reason: 'Xayah + Rakan duo mobility & untargetable engage lock' },
  { a: 'Kalista', b: 'Renata', bonus: 3.8, reason: 'Kalista Fate\'s Call + Renata Bailout/Hostile Takeover lane terror' },
  { a: 'Kalista', b: 'Rell', bonus: 3.5, reason: 'Kalista ult delivers Rell instant multi-man knockup' },
  { a: 'Kalista', b: 'Alistar', bonus: 3.4, reason: 'Kalista + Alistar level-2/6 tower dive & objective lock' },
  { a: 'Orianna', b: 'Nocturne', bonus: 4.0, reason: 'Nocturne Paranoia ball delivery into guaranteed Shockwave' },
  { a: 'Orianna', b: 'Vi', bonus: 3.6, reason: 'Vi point-click Cease & Desist ball delivery' },
  { a: 'Orianna', b: 'JarvanIV', bonus: 3.7, reason: 'Cataclysm + Shockwave wombo teamfight lock' },
  { a: 'Orianna', b: 'MonkeyKing', bonus: 3.5, reason: 'Wukong Cyclone stealth Shockwave delivery' },
  { a: 'Rumble', b: 'JarvanIV', bonus: 3.9, reason: 'Equalizer inside Jarvan Cataclysm traps carries' },
  { a: 'Rumble', b: 'Rell', bonus: 3.6, reason: 'Magnet Storm groups targets onto Equalizer burn' },
  { a: 'Rumble', b: 'Skarner', bonus: 3.4, reason: 'Skarner Impale drags carries across Equalizer' },
  { a: 'MissFortune', b: 'Rell', bonus: 3.8, reason: 'Magnet Storm holds 3+ targets inside Bullet Time' },
  { a: 'MissFortune', b: 'Leona', bonus: 3.4, reason: 'Leona chain CC enables uncontested Bullet Time' },
  { a: 'MissFortune', b: 'JarvanIV', bonus: 3.6, reason: 'Cataclysm traps carries inside Bullet Time' },
  { a: 'Kaisa', b: 'Nautilus', bonus: 3.6, reason: 'Nautilus 3-CC chain instantly stacks Kai\'Sa Plasma & R access' },
  { a: 'Kaisa', b: 'Rell', bonus: 3.4, reason: 'Rell AoE engage triggers multi-target Plasma dive' },
  { a: 'Kaisa', b: 'Vi', bonus: 3.5, reason: 'Vi dive unlocks Kai\'Sa backline assassination' },
  { a: 'Vi', b: 'Ahri', bonus: 3.5, reason: 'Vi R into guaranteed Ahri Charm pick combo' },
  { a: 'Vi', b: 'Aurora', bonus: 3.3, reason: 'Vi locks priority target inside Aurora Between Worlds' },
  { a: 'Sejuani', b: 'Renekton', bonus: 3.6, reason: 'Renekton double-hit W stacks Sejuani Permafrost instantly' },
  { a: 'Sejuani', b: 'Yone', bonus: 3.5, reason: 'Melee skirmish duo stacks Permafrost & wombo CC' },
  { a: 'Sejuani', b: 'Jax', bonus: 3.4, reason: 'Jax melee resets rapidly proc Sejuani E stun' },
  { a: 'Nidalee', b: 'Renekton', bonus: 3.6, reason: 'Point-click Ruthless Predator guarantees max-range Nidalee Spear' },
  { a: 'Nidalee', b: 'Jayce', bonus: 3.3, reason: 'Double poke siege tempo dominates early grubs & mid prio' },
  { a: 'Lucian', b: 'Braum', bonus: 3.7, reason: 'Lucian passive insta-procs Braum Concussive Blows stun' },
  { a: 'Lucian', b: 'Lulu', bonus: 3.1, reason: 'Lulu shields & Pix empower Lucian burst trades' },
  { a: 'Zeri', b: 'Lulu', bonus: 4.1, reason: 'Lulu Whimsy + Wild Growth turns Zeri into unstoppable late carry' },
  { a: 'Jinx', b: 'Thresh', bonus: 3.5, reason: 'Thresh Lantern removes Jinx immobility weakness' },
  { a: 'Jinx', b: 'Lulu', bonus: 3.6, reason: 'Hypercarry peel amplifies Jinx Get Excited resets' },
  { a: 'KogMaw', b: 'Lulu', bonus: 4.2, reason: 'Classic protect-the-Kog hyper-scaling core' },
  { a: 'Caitlyn', b: 'Karma', bonus: 3.4, reason: 'Oppressive bot lane shove & first-tower plate tempo' },
  { a: 'Ashe', b: 'Braum', bonus: 3.2, reason: 'Perma-slow chains effortlessly into Braum passive stun' },
  { a: 'Ashe', b: 'Zyra', bonus: 3.1, reason: 'Double poke zone & Arrow into Stranglethorns pick' },
  { a: 'Varus', b: 'Karma', bonus: 3.2, reason: 'Dominant bot prio for early dragon stacking' },
  { a: 'Ziggs', b: 'Leona', bonus: 3.0, reason: 'Leona covers Ziggs dive vulnerability & sets up Mega Inferno' },
  { a: 'Ivern', b: 'Tristana', bonus: 3.4, reason: 'Daisy frontline + shields let Tristana free-hit turrets & carries' },
  { a: 'Ivern', b: 'Smolder', bonus: 3.2, reason: 'Shields & disengage guarantee safe 225-stack Smolder scaling' },
  { a: 'Galio', b: 'Vi', bonus: 3.7, reason: 'Vi dive + Hero\'s Entrance global follow-up crash' },
  { a: 'Galio', b: 'Nocturne', bonus: 3.6, reason: 'Nocturne Paranoia delivers instant Galio Hero\'s Entrance' },
  { a: 'Aurora', b: 'Rumble', bonus: 3.4, reason: 'Between Worlds traps enemy team inside Rumble Equalizer' },
  { a: 'Taliyah', b: 'Maokai', bonus: 3.2, reason: 'Maokai root guarantees Taliyah Seismic Shove burst' },
];

export const COUNTER_EDGES: readonly CounterEdge[] = [
  { winner: 'Poppy', loser: 'Rell', bonus: 3.8, reason: 'Poppy Steadfast Presence cancels Rell Ferromancy engage mid-air' },
  { winner: 'Poppy', loser: 'Rakan', bonus: 3.7, reason: 'Poppy W hard-stops Rakan Grand Entrance & W dive' },
  { winner: 'Poppy', loser: 'Vi', bonus: 3.5, reason: 'Poppy denies Vi Q engage and knocks back dive follow-up' },
  { winner: 'Poppy', loser: 'LeeSin', bonus: 3.4, reason: 'Steadfast Presence shuts down Lee Sin Resonating Strike & safeguard' },
  { winner: 'Poppy', loser: 'Ambessa', bonus: 3.5, reason: 'Poppy grounds Ambessa dash chains in skirmishes' },
  { winner: 'Poppy', loser: 'Jax', bonus: 3.2, reason: 'Poppy cancels Leap Strike & wins top/skirmish trades' },
  { winner: 'Taliyah', loser: 'Vi', bonus: 3.2, reason: 'Unraveled Earth punishes linear dive paths' },
  { winner: 'Taliyah', loser: 'Rakan', bonus: 3.3, reason: 'Unraveled Earth stuns Rakan engage dashes on sight' },
  { winner: 'Taliyah', loser: 'Sylas', bonus: 3.1, reason: 'Taliyah E shuts down Sylas Kingslayer & Abscond dashes' },
  { winner: 'Braum', loser: 'Ornn', bonus: 3.7, reason: 'Braum Unbreakable deletes Ornn Call of the Forge God ram' },
  { winner: 'Braum', loser: 'MissFortune', bonus: 3.6, reason: 'Braum shield absorbs entire Bullet Time wave' },
  { winner: 'Braum', loser: 'Nautilus', bonus: 3.2, reason: 'Braum counter-engages Nautilus hook onto carries' },
  { winner: 'Renata', loser: 'Vi', bonus: 3.3, reason: 'Renata Bailout & R punish hard dive commitments' },
  { winner: 'Renata', loser: 'Rell', bonus: 3.2, reason: 'Hostile Takeover turns hard-engage clumps against themselves' },
  { winner: 'Gwen', loser: 'KSante', bonus: 3.8, reason: 'Gwen true damage shreds K\'Sante armor stacking in side lanes' },
  { winner: 'Gwen', loser: 'Ornn', bonus: 3.6, reason: 'Gwen free-scales and melts Ornn frontline' },
  { winner: 'Gwen', loser: 'Sion', bonus: 3.7, reason: 'Gwen % max-HP + true damage trivializes Sion' },
  { winner: 'Gwen', loser: 'Skarner', bonus: 3.3, reason: 'Hallowed Mist dodges Skarner poke and shreds tank HP' },
  { winner: 'Jax', loser: 'Camille', bonus: 3.5, reason: 'Counter Strike dodges Precision Protocol and dominates split push' },
  { winner: 'Jax', loser: 'Renekton', bonus: 2.8, reason: 'Jax outscales Renekton hard post-2 items in side lane' },
  { winner: 'Gragas', loser: 'Jax', bonus: 3.4, reason: 'Body Slam interrupts Leap Strike and sustains through lane' },
  { winner: 'Gragas', loser: 'Renekton', bonus: 3.1, reason: 'Gragas neutralizes Renekton dive & disengages teamfights' },
  { winner: 'Rumble', loser: 'KSante', bonus: 3.1, reason: 'Rumble early magic DPS bullies K\'Sante pre-6 and forces MR' },
  { winner: 'Galio', loser: 'Rumble', bonus: 3.4, reason: 'Galio magic shield neutralizes Rumble AP burst' },
  { winner: 'Galio', loser: 'Aurora', bonus: 3.2, reason: 'Galio shrugs off AP skirmish burst and matches roam tempo' },
  { winner: 'Galio', loser: 'Akali', bonus: 3.5, reason: 'Taunt hits Akali inside Twilight Shroud' },
  { winner: 'Sylas', loser: 'Ornn', bonus: 3.4, reason: 'Sylas steals Ornn Forge God for game-winning AP engage' },
  { winner: 'Sylas', loser: 'Maokai', bonus: 3.2, reason: 'Sylas steals Nature\'s Grasp for massive teamfight swing' },
  { winner: 'Sylas', loser: 'Gnar', bonus: 3.3, reason: 'Sylas steals GNAR! for instant AP mega-stun without rage bar' },
  { winner: 'Sylas', loser: 'Alistar', bonus: 3.1, reason: 'Sylas becomes unkillable stealing Alistar Unbreakable Will' },
  { winner: 'Xayah', loser: 'Vi', bonus: 3.4, reason: 'Featherstorm completely nullifies Vi Cease & Desist lock' },
  { winner: 'Xayah', loser: 'Nautilus', bonus: 3.2, reason: 'Featherstorm dodges Depth Charge and roots diving frontline' },
  { winner: 'Xayah', loser: 'Nocturne', bonus: 3.3, reason: 'Untargetability & Bladecaller punish Nocturne dive' },
  { winner: 'Alistar', loser: 'Leona', bonus: 3.0, reason: 'Alistar Headbutt peels Leona Zenith Blade off carry' },
  { winner: 'Ziggs', loser: 'Kalista', bonus: 3.0, reason: 'Long-range waveclear denies Kalista early snowballs' },
  { winner: 'Viktor', loser: 'Azir', bonus: 2.9, reason: 'Viktor matches Azir shove and out-trades mid skirmishes' },
  { winner: 'Syndra', loser: 'Orianna', bonus: 2.8, reason: 'Syndra stun out-ranges Orianna ball pressure in lane' },
];
