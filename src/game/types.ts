import * as THREE from 'three';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover' | 'victory';
export type DifficultyLevel = 'scout' | 'veteran' | 'ackerman';
export type GraphicsQuality = 'high' | 'balanced';
export type MissionMode = 'district' | 'expedition' | 'castle';
export type RegimentId = 'survey' | 'garrison' | 'military_police';

export interface RegimentConfig {
  id: RegimentId;
  name: string;
  shortName: string;
  motto: string;
  cloakColor: number;
  cloakHex: string;
  accentHex: string;
  perkSummary: string;
  gasDrainMult: number;
  boostSpeedMult: number;
  bladeWearMult: number;
  bonusSpares: number;
  bonusHealth: number;
  scoreMult: number;
}

export const REGIMENT_PRESETS: Record<RegimentId, RegimentConfig> = {
  survey: {
    id: 'survey',
    name: 'Survey Corps',
    shortName: 'Scout Regiment',
    motto: 'Wings of Freedom · Exterior Recon',
    cloakColor: 0x1e462a,
    cloakHex: '#1e462a',
    accentHex: '#38bdf8',
    perkSummary: '+20% Gas Efficiency · +14% Flight Boost',
    gasDrainMult: 0.8,
    boostSpeedMult: 1.14,
    bladeWearMult: 1.0,
    bonusSpares: 0,
    bonusHealth: 0,
    scoreMult: 1.0,
  },
  garrison: {
    id: 'garrison',
    name: 'Garrison Regiment',
    shortName: 'Wall Guard',
    motto: 'Twin Roses · Fortified Defense',
    cloakColor: 0x5f1d24,
    cloakHex: '#5f1d24',
    accentHex: '#f87171',
    perkSummary: '+2 Spare Blades · +25 Max Vitality',
    gasDrainMult: 1.0,
    boostSpeedMult: 1.0,
    bladeWearMult: 0.95,
    bonusSpares: 2,
    bonusHealth: 25,
    scoreMult: 1.0,
  },
  military_police: {
    id: 'military_police',
    name: 'Military Police Brigade',
    shortName: 'Interior Guard',
    motto: 'Golden Unicorn · Precision Steel',
    cloakColor: 0x1b3a34,
    cloakHex: '#1b3a34',
    accentHex: '#fbbf24',
    perkSummary: '+25% Blade Edge · +20% Score Bonus',
    gasDrainMult: 0.95,
    boostSpeedMult: 1.04,
    bladeWearMult: 0.75,
    bonusSpares: 1,
    bonusHealth: 0,
    scoreMult: 1.2,
  },
};

export type KillMethod =
  | 'Nape Execution'
  | 'Spin-Slash'
  | 'Grapple Execution'
  | 'Limb Sever'
  | 'Civilian Rescue'
  | 'Titan Smash'
  | 'Titan Devour';

export type ShifterId = 'attack' | 'jaw' | 'female' | 'armored' | 'colossal';

export interface ShifterConfig {
  id: ShifterId;
  name: string;
  title: string;
  cost: number;
  duration: number;
  attackDamage: number;
  moveSpeed: number;
  damageReduction: number;
  accentHex: string;
  description: string;
}

export const SHIFTER_CATALOG: ShifterConfig[] = [
  {
    id: 'attack',
    name: 'Attack Titan',
    title: 'Rogue Combatant · 15m',
    cost: 250,
    duration: 28,
    attackDamage: 165,
    moveSpeed: 24,
    damageReduction: 0.45,
    accentHex: '#22c55e',
    description: 'Balanced brawler with ferocious strikes and rapid Titan-killing combos.',
  },
  {
    id: 'jaw',
    name: 'Jaw Titan',
    title: 'Swift Clawed Striker · 11m',
    cost: 550,
    duration: 26,
    attackDamage: 145,
    moveSpeed: 31,
    damageReduction: 0.35,
    accentHex: '#fbbf24',
    description: 'Fastest Shifter on foot with razor bone claws and rapid attack speed.',
  },
  {
    id: 'female',
    name: 'Female Titan',
    title: 'Crystal Martial Artist · 14m',
    cost: 850,
    duration: 30,
    attackDamage: 185,
    moveSpeed: 27,
    damageReduction: 0.52,
    accentHex: '#38bdf8',
    description: 'Crystal-hardened fists deliver devastating hits with agile mobility.',
  },
  {
    id: 'armored',
    name: 'Armored Titan',
    title: 'Unbreakable Juggernaut · 15m',
    cost: 1200,
    duration: 32,
    attackDamage: 205,
    moveSpeed: 23,
    damageReduction: 0.78,
    accentHex: '#d6d3d1',
    description: 'Full-body armor plates block 78% of damage and crush foes on impact.',
  },
  {
    id: 'colossal',
    name: 'Colossal Titan',
    title: 'God of Destruction · 60m',
    cost: 1800,
    duration: 24,
    attackDamage: 320,
    moveSpeed: 18,
    damageReduction: 0.72,
    accentHex: '#ef4444',
    description: 'Massive transformation nuke & towering steam shockwaves smash entire waves.',
  },
];

export const SERUM_VIAL_COST = 120;

export interface KillFeedEntry {
  id: number;
  regiment: RegimentId | 'titan';
  actor: string;
  target: string;
  method: KillMethod;
  scoreGain: number;
  age: number;
}

export interface RadarBlip {
  dx: number;
  dz: number;
  kind: 'titan' | 'boss' | 'supply' | 'checkpoint' | 'castle' | 'civilian';
}

export interface ScreenMarker {
  id: string;
  xPct: number;
  yPct: number;
  distance: number;
  label: string;
  kind: 'checkpoint' | 'supply' | 'nape' | 'castle' | 'civilian';
}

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
  bannerTone: 'info' | 'crit' | 'warn' | 'supply';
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
  radarBlips: RadarBlip[];
  screenMarkers: ScreenMarker[];
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'wall' | 'tower' | 'tree' | 'ruin' | 'ground';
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

export type TitanVariant =
  | 'normal'
  | 'abnormal'
  | 'attack'
  | 'jaw'
  | 'female'
  | 'armored'
  | 'colossal';

export const TITAN_DISPLAY_NAMES: Record<TitanVariant, string> = {
  normal: 'Pure Titan',
  abnormal: 'Abnormal Titan',
  attack: 'Attack Titan',
  jaw: 'Jaw Titan',
  female: 'Female Titan',
  armored: 'Armored Titan',
  colossal: 'Colossal Titan',
};

export interface DifficultyConfig {
  label: string;
  subtitle: string;
  titanSpeedMult: number;
  titanDamage: number;
  gasDrainMult: number;
  bladeWearMult: number;
  startingSpares: number;
  waves: number;
}

export const DIFFICULTY_PRESETS: Record<DifficultyLevel, DifficultyConfig> = {
  scout: {
    label: 'Cadet',
    subtitle: 'Generous gas reserves and forgiving Titan swipes',
    titanSpeedMult: 0.82,
    titanDamage: 20,
    gasDrainMult: 0.52,
    bladeWearMult: 0.72,
    startingSpares: 5,
    waves: 4,
  },
  veteran: {
    label: 'Veteran',
    subtitle: 'Balanced ODM resource control and agile Titans',
    titanSpeedMult: 1.0,
    titanDamage: 32,
    gasDrainMult: 0.72,
    bladeWearMult: 0.95,
    startingSpares: 4,
    waves: 5,
  },
  ackerman: {
    label: 'Ackerman',
    subtitle: 'Relentless Abnormal runners and lethal Titan grabs',
    titanSpeedMult: 1.24,
    titanDamage: 45,
    gasDrainMult: 0.92,
    bladeWearMult: 1.15,
    startingSpares: 3,
    waves: 6,
  },
};

export interface MissionConfig {
  title: string;
  badge: string;
  description: string;
}

export const MISSION_PRESETS: Record<MissionMode, MissionConfig> = {
  district: {
    title: 'District Defense',
    badge: 'Inside Wall Rose',
    description: 'Protect the half-timbered town and belltower across escalating Titan breach waves.',
  },
  expedition: {
    title: 'Outside the Walls',
    badge: '57th Exterior Adventure',
    description: 'Venture beyond the gate through the unlit Giant Tree Forest, reach frontier camps, and protect Utgard Castle.',
  },
  castle: {
    title: 'Utgard Castle Siege',
    badge: 'Exterior Fortress Defense',
    description: 'Defend the ruined Utgard Castle outside the walls against relentless Titans storming the fortress.',
  },
};
