import * as THREE from 'three';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover' | 'victory';
export type MissionMode = 'district' | 'expedition' | 'castle';
export type RegimentId = 'survey' | 'garrison' | 'military_police';
export type DifficultyLevel = 'recruit' | 'veteran' | 'ackerman';
export type GraphicsQuality = 'high' | 'standard';

export type TitanVariant =
  | 'normal'
  | 'abnormal'
  | 'jaw'
  | 'female'
  | 'armored'
  | 'colossal'
  | 'attack';

export type ShifterId = 'attack' | 'female' | 'armored' | 'jaw' | 'colossal';

export type KillMethod =
  | 'Nape Execution'
  | 'Spin-Slash'
  | 'Grapple Execution'
  | 'Titan Smash'
  | 'Civilian Rescue'
  | 'Titan Devour';

export interface KillFeedEntry {
  id: number;
  regiment: RegimentId | 'titan';
  actor: string;
  target: string;
  method: KillMethod;
  scoreGain: number;
  age: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'wall' | 'tree' | 'tower' | 'ruin';
  center: THREE.Vector3;
}

export interface ResupplyStationData {
  id: number;
  position: THREE.Vector3;
  cooldown: number;
  mesh: THREE.Group;
  beaconRing: THREE.Mesh;
}

export interface ExpeditionCheckpoint {
  id: number;
  label: string;
  position: THREE.Vector3;
  reached: boolean;
  mesh: THREE.Group;
  pillarMesh: THREE.Mesh;
}

export interface RegimentPreset {
  id: RegimentId;
  name: string;
  shortName: string;
  cloakColor: number;
  scoreMult: number;
  gasDrainMult: number;
  boostSpeedMult: number;
  bladeWearMult: number;
  bonusHealth: number;
  bonusSpares: number;
  description: string;
}

export const REGIMENT_PRESETS: Record<RegimentId, RegimentPreset> = {
  survey: {
    id: 'survey',
    name: 'Scout Regiment',
    shortName: 'Survey Corps',
    cloakColor: 0x183621,
    scoreMult: 1.15,
    gasDrainMult: 0.85,
    boostSpeedMult: 1.12,
    bladeWearMult: 0.92,
    bonusHealth: 0,
    bonusSpares: 1,
    description: '+12% ODM Boost, -15% Gas Drain, +15% Score & +1 Spare Blade',
  },
  garrison: {
    id: 'garrison',
    name: 'Garrison Regiment',
    shortName: 'Garrison',
    cloakColor: 0x4c181e,
    scoreMult: 1.0,
    gasDrainMult: 1.0,
    boostSpeedMult: 1.0,
    bladeWearMult: 0.78,
    bonusHealth: 35,
    bonusSpares: 2,
    description: '+35 Max Vitality, +2 Spare Blades & -22% Blade Wear',
  },
  military_police: {
    id: 'military_police',
    name: 'Military Police',
    shortName: 'MP Brigade',
    cloakColor: 0x152f29,
    scoreMult: 1.3,
    gasDrainMult: 0.95,
    boostSpeedMult: 1.05,
    bladeWearMult: 1.0,
    bonusHealth: 15,
    bonusSpares: 0,
    description: '+30% Score Multiplier, +15 Max Vitality & +5% Boost Speed',
  },
};

export interface DifficultyPreset {
  id: DifficultyLevel;
  name: string;
  waves: number;
  startingSpares: number;
  titanSpeedMult: number;
  bladeWearMult: number;
  gasDrainMult: number;
  titanDamage: number;
  description: string;
}

export const DIFFICULTY_PRESETS: Record<DifficultyLevel, DifficultyPreset> = {
  recruit: {
    id: 'recruit',
    name: 'Cadet',
    waves: 3,
    startingSpares: 5,
    titanSpeedMult: 0.82,
    bladeWearMult: 0.75,
    gasDrainMult: 0.8,
    titanDamage: 22,
    description: '3 Waves · Forgiving ODM gas & slower Titans',
  },
  veteran: {
    id: 'veteran',
    name: 'Veteran',
    waves: 5,
    startingSpares: 4,
    titanSpeedMult: 1.0,
    bladeWearMult: 1.0,
    gasDrainMult: 1.0,
    titanDamage: 34,
    description: '5 Waves · Balanced frontier combat & Shifter bosses',
  },
  ackerman: {
    id: 'ackerman',
    name: 'Ackerman',
    waves: 6,
    startingSpares: 3,
    titanSpeedMult: 1.18,
    bladeWearMult: 1.25,
    gasDrainMult: 1.15,
    titanDamage: 48,
    description: '6 Waves · Relentless Titans & lethal nape hunts',
  },
};

export const TITAN_DISPLAY_NAMES: Record<TitanVariant, string> = {
  normal: 'Pure Titan',
  abnormal: 'Abnormal Titan',
  jaw: 'Jaw Titan',
  female: 'Female Titan',
  armored: 'Armored Titan',
  colossal: 'Colossal Titan',
  attack: 'Attack Titan',
};

export interface ShifterConfig {
  id: ShifterId;
  name: string;
  subtitle: string;
  cost: number;
  duration: number;
  moveSpeed: number;
  attackDamage: number;
  damageReduction: number;
  description: string;
}

export const SERUM_VIAL_COST = 120;

export const SHIFTER_CATALOG: ShifterConfig[] = [
  {
    id: 'attack',
    name: 'Attack Titan',
    subtitle: '15m Berserker Vanguard',
    cost: 250,
    duration: 28,
    moveSpeed: 24,
    attackDamage: 210,
    damageReduction: 0.48,
    description: 'Balanced 15m brawler with ferocious forward punch combos.',
  },
  {
    id: 'jaw',
    name: 'Jaw Titan',
    subtitle: '5m Apex Rusher',
    cost: 340,
    duration: 24,
    moveSpeed: 31,
    attackDamage: 185,
    damageReduction: 0.36,
    description: 'Blistering sprint speed and rapid claw strikes.',
  },
  {
    id: 'female',
    name: 'Female Titan',
    subtitle: '14m Crystal Martial Striker',
    cost: 420,
    duration: 28,
    moveSpeed: 26,
    attackDamage: 245,
    damageReduction: 0.52,
    description: 'Hardened crystal fists delivering devastating precision blows.',
  },
  {
    id: 'armored',
    name: 'Armored Titan',
    subtitle: '15m Living Siege Ram',
    cost: 560,
    duration: 30,
    moveSpeed: 21,
    attackDamage: 260,
    damageReduction: 0.72,
    description: 'Plated carapace shrugs off 72% incoming Titan damage.',
  },
  {
    id: 'colossal',
    name: 'Colossal Titan',
    subtitle: '60m God of Destruction',
    cost: 880,
    duration: 22,
    moveSpeed: 15,
    attackDamage: 460,
    damageReduction: 0.78,
    description: 'Massive transformation nuke and wide area shockwave slams.',
  },
];

export interface HudSnapshot {
  phase: GamePhase;
  missionMode: MissionMode;
  regiment: RegimentId;
  pointerLocked: boolean;
  health: number;
  maxHealth: number;
  gas: number;
  maxGas: number;
  bladeDurability: number;
  spareBlades: number;
  maxSpareBlades: number;
  bladesBroken: boolean;
  speedKmh: number;
  leftHooked: boolean;
  rightHooked: boolean;
  canHookLeft: boolean;
  canHookRight: boolean;
  hookTargetDistance: number | null;
  hookTargetIsTitan: boolean;
  nearResupply: boolean;
  resupplyCooldown: number;
  wave: number;
  maxWaves: number;
  titansRemaining: number;
  kills: number;
  napeKills: number;
  combo: number;
  score: number;
  highScore: number;
  credits: number;
  sessionCreditsEarned: number;
  ownedShifters: ShifterId[];
  equippedShifter: ShifterId | null;
  serumVials: number;
  isShifted: boolean;
  shiftForm: ShifterId | null;
  shiftTimeLeft: number;
  shiftMaxTime: number;
  shiftCharge: number;
  maxSpeedReached: number;
  bannerMessage: string | null;
  bannerTone: 'info' | 'warn' | 'crit' | 'supply';
  damageFlash: number;
  slashFlash: number;
  dangerAngleRad: number | null;
  nearestTitanDist: number | null;
  isBoosting: boolean;
  napeInStrikeRange: boolean;
  objectiveTitle: string;
  objectiveDetail: string;
  checkpointDistance: number | null;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  castleHp: number | null;
  castleMaxHp: number;
  castleUnderAttack: boolean;
  grabbedByTitan: boolean;
  grabProgress: number;
  grabEscapePct: number;
  isDevoured: boolean;
  civiliansRescued: number;
  civiliansTotal: number;
  killFeed: KillFeedEntry[];
  radarBlips: Array<{
    dx: number;
    dz: number;
    kind: 'titan' | 'boss' | 'supply' | 'checkpoint' | 'castle' | 'civilian';
  }>;
  screenMarkers: Array<{
    id: string;
    xPct: number;
    yPct: number;
    distance: number;
    label: string;
    kind: 'checkpoint' | 'supply' | 'nape' | 'castle' | 'civilian';
  }>;
}
