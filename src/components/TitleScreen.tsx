import React from 'react';
import { Swords, Wind, Volume2, VolumeX, Compass, Shield, Smartphone, Castle, Zap } from 'lucide-react';
import {
  DIFFICULTY_PRESETS,
  DifficultyLevel,
  GraphicsQuality,
  MISSION_PRESETS,
  MissionMode,
  REGIMENT_PRESETS,
  RegimentId,
  SHIFTER_CATALOG,
  ShifterId,
} from '../game/types';
import { RegimentEmblem } from './RegimentEmblem';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  missionMode: MissionMode;
  regiment: RegimentId;
  difficulty: DifficultyLevel;
  quality: GraphicsQuality;
  touchEnabled: boolean;
  highScore: number;
  credits: number;
  equippedShifter: ShifterId | null;
  muted: boolean;
  onSelectMission: (m: MissionMode) => void;
  onSelectRegiment: (r: RegimentId) => void;
  onSelectDifficulty: (d: DifficultyLevel) => void;
  onSelectQuality: (q: GraphicsQuality) => void;
  onToggleTouch: () => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
  onDeploy: () => void;
}

const REGIMENT_ORDER: RegimentId[] = ['survey', 'garrison', 'military_police'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  missionMode,
  regiment,
  difficulty,
  quality,
  touchEnabled,
  highScore,
  credits,
  equippedShifter,
  muted,
  onSelectMission,
  onSelectRegiment,
  onSelectDifficulty,
  onSelectQuality,
  onToggleTouch,
  onToggleMute,
  onOpenShop,
  onDeploy,
}) => {
  const activeRegiment = REGIMENT_PRESETS[regiment];
  const equippedInfo = equippedShifter
    ? SHIFTER_CATALOG.find((s) => s.id === equippedShifter)
    : null;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-gradient-to-t from-stone-950/92 via-stone-950/58 to-stone-950/78 p-3 sm:p-5">
      <div className="my-auto w-full max-w-4xl rounded-xl border border-stone-700/80 bg-stone-950/94 p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-amber-400">
              <span>{MISSION_PRESETS[missionMode].badge}</span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="font-mono-num text-stone-300">
                Best {highScore.toLocaleString()}
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="font-mono-num font-bold text-amber-300">
                {credits.toLocaleString()} CR
              </span>
            </div>
            <h1 className="font-display mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-100 text-balance">
              Titan Breach: ODM Frontier
            </h1>
            <p className="mt-1 max-w-2xl text-xs sm:text-sm leading-relaxed text-stone-300">
              {MISSION_PRESETS[missionMode].description}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleTouch}
              className={`flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                touchEnabled
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                  : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500'
              }`}
              title="Toggle Android / Touch on-screen controls"
            >
              <Smartphone className="h-4 w-4" />
              <span className="hidden sm:inline">{touchEnabled ? 'Touch On' : 'Touch Off'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-stone-200 transition-colors hover:border-stone-500"
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Regiment Branch Selector (Survey Corps, Garrison, Military Police) */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-stone-400">
            <span>Select Regiment Branch</span>
            <span className="text-stone-300">{activeRegiment.motto}</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {REGIMENT_ORDER.map((rKey) => {
              const info = REGIMENT_PRESETS[rKey];
              const active = regiment === rKey;
              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => onSelectRegiment(rKey)}
                  className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-500/12 text-stone-100'
                      : 'border-stone-800 bg-stone-900/80 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  <RegimentEmblem regiment={rKey} className="h-10 w-10 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold leading-tight text-stone-100">
                      {info.name}
                    </div>
                    <div className="text-[11px] font-medium" style={{ color: info.accentHex }}>
                      {info.shortName}
                    </div>
                    <div className="mt-1 text-[11px] leading-snug text-stone-400">
                      {info.perkSummary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mission Zone Selector (Inside Wall vs Outside Adventure vs Castle Defense) */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-stone-400">Select Operation</div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(['district', 'expedition', 'castle'] as MissionMode[]).map((mKey) => {
              const active = missionMode === mKey;
              const info = MISSION_PRESETS[mKey];
              return (
                <button
                  key={mKey}
                  type="button"
                  onClick={() => onSelectMission(mKey)}
                  className={`flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                    active
                      ? 'border-amber-500 bg-amber-500/15 text-stone-100'
                      : 'border-stone-800 bg-stone-900/80 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {mKey === 'district' ? (
                      <Shield className={`h-5 w-5 ${active ? 'text-amber-400' : 'text-stone-400'}`} />
                    ) : mKey === 'expedition' ? (
                      <Compass className={`h-5 w-5 ${active ? 'text-emerald-400' : 'text-stone-400'}`} />
                    ) : (
                      <Castle className={`h-5 w-5 ${active ? 'text-sky-400' : 'text-stone-400'}`} />
                    )}
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">{info.title}</div>
                    <div className="text-[11px] text-stone-400">{info.badge}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty & Graphics Selection */}
        <div className="mt-3.5 grid gap-3.5 sm:grid-cols-[1.5fr_1fr]">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-stone-400">Combat Difficulty</div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(DIFFICULTY_PRESETS) as DifficultyLevel[]).map((key) => {
                const active = difficulty === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectDifficulty(key)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-stone-800 bg-stone-900/80 text-stone-300 hover:border-stone-600'
                    }`}
                  >
                    <div className="font-display text-xs sm:text-sm font-bold whitespace-nowrap">
                      {DIFFICULTY_PRESETS[key].label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-semibold text-stone-400">Render Quality</div>
            <div className="grid grid-cols-2 gap-2">
              {(['high', 'balanced'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSelectQuality(q)}
                  className={`rounded-lg border px-3 py-2 text-center font-display text-xs sm:text-sm font-bold capitalize transition-colors ${
                    quality === q
                      ? 'border-sky-400 bg-sky-500/15 text-sky-200'
                      : 'border-stone-800 bg-stone-900/80 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Easy Laptop & Android Controls Summary */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-lg border border-stone-800 bg-stone-900/75 p-3 text-xs sm:grid-cols-3">
          <div>
            <div className="font-mono-num font-bold text-sky-300">E / Air Space / Right-Click</div>
            <div className="mt-0.5 text-stone-400">Smart Dual Grapple</div>
          </div>
          <div>
            <div className="font-mono-num font-bold text-amber-300">Shift or K + WASD</div>
            <div className="mt-0.5 text-stone-400">Gas Boost & Steer</div>
          </div>
          <div>
            <div className="font-mono-num font-bold text-stone-100">Left-Click / F / J</div>
            <div className="mt-0.5 text-stone-400">Spin-Slash Titan Nape</div>
          </div>
          <div>
            <div className="font-mono-num font-bold text-amber-300">R / G</div>
            <div className="mt-0.5 text-stone-400">Swap Blades / Supply Depot</div>
          </div>
          <div>
            <div className="font-mono-num font-bold text-sky-300">Q / Arrow Keys</div>
            <div className="mt-0.5 text-stone-400">Left Hook / Easy Camera</div>
          </div>
          <div>
            <div className="font-mono-num font-bold text-amber-400">T / SHIFT Button</div>
            <div className="mt-0.5 text-stone-400">Titan Shifter Transform</div>
          </div>
          <div>
            <div className="font-mono-num font-bold text-emerald-300">Android Touch</div>
            <div className="mt-0.5 text-stone-400">Virtual Stick + Swipe Look</div>
          </div>
        </div>

        {/* Primary CTA + Shifter Shop */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs text-stone-400">
            <span className="flex items-center gap-1.5">
              <Wind className="h-4 w-4 text-sky-400" />
              <span>Low-Drain ODM</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-amber-400" />
              <span>{activeRegiment.name} Ready</span>
            </span>
          </div>

          <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenShop}
              className="flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg border border-amber-400/70 bg-amber-500/15 px-4 py-3 font-display text-xs sm:text-sm font-extrabold text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap"
            >
              <Zap className="h-4 w-4 text-amber-300" />
              <span>
                Shifter Shop ({credits.toLocaleString()} CR)
                {equippedInfo ? ` · ${equippedInfo.name}` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={onDeploy}
              className="flex-1 sm:flex-initial rounded-lg bg-amber-500 px-7 py-3 font-display text-sm font-extrabold tracking-wide text-stone-950 shadow-lg transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              {missionMode === 'expedition'
                ? 'Ride Beyond the Wall'
                : missionMode === 'castle'
                ? 'Defend Utgard Castle'
                : 'Deploy to District'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

