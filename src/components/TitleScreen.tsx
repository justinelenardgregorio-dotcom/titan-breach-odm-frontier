import React from 'react';
import {
  Compass,
  Play,
  Shield,
  Smartphone,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTY_PRESETS,
  DifficultyLevel,
  GraphicsQuality,
  MissionMode,
  REGIMENT_PRESETS,
  RegimentId,
  SHIFTER_CATALOG,
  ShifterId,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import { RegimentEmblem } from './RegimentEmblem';

interface TitleScreenProps {
  regiment: RegimentId;
  missionMode: MissionMode;
  difficulty: DifficultyLevel;
  quality: GraphicsQuality;
  highScore: number;
  credits: number;
  equippedShifter: ShifterId | null;
  muted: boolean;
  touchEnabled: boolean;
  onSelectRegiment: (regiment: RegimentId) => void;
  onSelectMission: (mode: MissionMode) => void;
  onSelectDifficulty: (difficulty: DifficultyLevel) => void;
  onSelectQuality: (quality: GraphicsQuality) => void;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onOpenShop: () => void;
  onDeploy: () => void;
}

const MISSION_OPTIONS: Array<{
  id: MissionMode;
  title: string;
  tag: string;
  desc: string;
}> = [
  {
    id: 'district',
    title: 'Shiganshina District',
    tag: 'Urban ODM · Rescue',
    desc: 'Swing across tiled rooftops, rescue fleeing civilians, and sever Titan napes across multi-wave breaches.',
  },
  {
    id: 'expedition',
    title: '57th Exterior Expedition',
    tag: 'Giant Forest · 3 Stages',
    desc: 'Grapple 50m redwoods beyond Wall Maria through scout checkpoints to break the siege at Utgard Castle.',
  },
  {
    id: 'castle',
    title: 'Utgard Castle Siege',
    tag: 'Fortress Defense',
    desc: 'Hold the stone keep against relentless pure, abnormal, and Shifter Boss waves before the ramparts fall.',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  regiment,
  missionMode,
  difficulty,
  quality,
  highScore,
  credits,
  equippedShifter,
  muted,
  touchEnabled,
  onSelectRegiment,
  onSelectMission,
  onSelectDifficulty,
  onSelectQuality,
  onToggleMute,
  onToggleTouch,
  onOpenShop,
  onDeploy,
}) => {
  const activeRegiment = REGIMENT_PRESETS[regiment];
  const equippedCfg = equippedShifter
    ? SHIFTER_CATALOG.find((s) => s.id === equippedShifter) ?? null
    : null;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-stone-950/60 p-3 sm:p-6">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stone-700/80 bg-stone-950/92 shadow-2xl">
        {/* Top Briefing Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <RegimentEmblem regiment={regiment} className="h-10 w-10 sm:h-11 sm:w-11 shrink-0" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-stone-100">
                Titan Breach: ODM Frontier
              </h1>
              <p className="text-xs text-stone-400">
                3D Omni-Directional Mobility Gear &amp; Titan Shifter Combat
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-900 px-2.5 py-1.5 text-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono-num font-bold text-stone-200">
                {highScore.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={onOpenShop}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-500/15 px-3 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
            >
              <Zap className="h-4 w-4 text-amber-400" />
              <span>Shifter Shop</span>
              <span className="font-mono-num rounded bg-stone-950/80 px-1.5 py-0.5 text-[11px] text-amber-300">
                {credits.toLocaleString()} CR
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTouch}
              className={`flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                touchEnabled
                  ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500'
              }`}
              title="Toggle Mobile Touch Controls"
            >
              <Smartphone className="h-4 w-4" />
              <span className="hidden md:inline">Touch</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 transition-colors hover:border-stone-500"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <PWAInstallButton />
          </div>
        </div>

        {/* Briefing Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Regiment Selection */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">
                1. Regiment Assignment
              </span>
              <span className="text-xs font-medium text-amber-300">{activeRegiment.description}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(['survey', 'garrison', 'military_police'] as RegimentId[]).map((id) => {
                const preset = REGIMENT_PRESETS[id];
                const selected = regiment === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectRegiment(id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? 'border-amber-400 bg-amber-500/12'
                        : 'border-stone-800 bg-stone-900/80 hover:border-stone-600'
                    }`}
                  >
                    <RegimentEmblem regiment={id} className="h-9 w-9 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-stone-100 truncate">
                        {preset.name}
                      </div>
                      <div className="text-[11px] text-stone-400 truncate">
                        {preset.shortName} · ×{preset.scoreMult.toFixed(2)} Score
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operation Sector */}
          <div>
            <div className="mb-2 flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">
                2. Operation Theater
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MISSION_OPTIONS.map((m) => {
                const selected = missionMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMission(m.id)}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-sky-400 bg-sky-500/12'
                        : 'border-stone-800 bg-stone-900/80 hover:border-stone-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-stone-100">
                          {m.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-sky-300">{m.tag}</div>
                      <p className="mt-1.5 text-xs leading-relaxed text-stone-400">{m.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Threat Level & Visual Fidelity */}
          <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr] gap-4">
            <div>
              <div className="mb-2 flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-red-400" />
                <span className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">
                  3. Threat Difficulty
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['recruit', 'veteran', 'ackerman'] as DifficultyLevel[]).map((lvl) => {
                  const cfg = DIFFICULTY_PRESETS[lvl];
                  const selected = difficulty === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onSelectDifficulty(lvl)}
                      className={`rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-red-400 bg-red-500/12'
                          : 'border-stone-800 bg-stone-900/80 hover:border-stone-600'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-stone-100">
                        {cfg.name}
                      </div>
                      <div className="font-mono-num text-[11px] text-stone-400">
                        {cfg.waves} Waves · {cfg.startingSpares} Blades
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-display text-xs font-bold uppercase tracking-wider text-stone-400">
                  4. Graphics Fidelity
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['high', 'standard'] as GraphicsQuality[]).map((q) => {
                  const selected = quality === q;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSelectQuality(q)}
                      className={`rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/12'
                          : 'border-stone-800 bg-stone-900/80 hover:border-stone-600'
                      }`}
                    >
                      <div className="font-display text-sm font-bold text-stone-100">
                        {q === 'high' ? 'High (Shadows + Bloom)' : 'Standard (60fps)'}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {q === 'high' ? 'Full post-processing' : 'Battery & laptop friendly'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Controls Summary */}
          <div className="rounded-xl border border-stone-800 bg-stone-900/75 px-4 py-3 text-xs text-stone-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-display font-bold text-stone-100">Quick Controls:</span>{' '}
                <span className="text-stone-400">
                  WASD Move · E / Air Space Smart Grapple · Shift / K Gas Boost · Click / F Nape Slash · R Reload · G Resupply · T Titan Shift
                </span>
              </div>
              <div className="font-mono-num text-[11px] text-amber-300">
                Shifter: {equippedCfg ? equippedCfg.name : 'None Equipped'}
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="border-t border-stone-800 bg-stone-950 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onDeploy}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-amber-500 py-3.5 font-display text-base font-extrabold tracking-wide text-stone-950 shadow-lg transition-colors hover:bg-amber-400"
          >
            <Play className="h-5 w-5 fill-stone-950" />
            <span>DEPLOY OPERATION</span>
          </button>
        </div>
      </div>
    </div>
  );
};
