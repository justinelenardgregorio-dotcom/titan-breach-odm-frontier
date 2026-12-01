import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Home,
  ShieldAlert,
  HelpCircle,
  Smartphone,
  Skull,
  Swords,
  Users,
  Zap,
  Eye,
  EyeOff,
} from 'lucide-react';
import { HudSnapshot, REGIMENT_PRESETS, SHIFTER_CATALOG } from '../game/types';
import { RegimentEmblem } from './RegimentEmblem';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  touchEnabled: boolean;
  showControls: boolean;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onToggleControls: () => void;
  onPauseToggle: () => void;
  onOpenShop: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  touchEnabled,
  showControls,
  onToggleMute,
  onToggleTouch,
  onToggleControls,
  onPauseToggle,
  onOpenShop,
  onRestart,
  onReturnMenu,
}) => {
  const [minimalHud, setMinimalHud] = useState(false);

  const safeMaxGas = Math.max(1, hud.maxGas || 100);
  const safeMaxHealth = Math.max(1, hud.maxHealth || 100);
  const safeCastleMaxHp = Math.max(1, hud.castleMaxHp || 1);
  const safeBossMaxHp = Math.max(1, hud.bossMaxHp || 1);

  const gasPct = Math.max(0, Math.min(100, (hud.gas / safeMaxGas) * 100));
  const bladePct = Math.max(0, Math.min(100, hud.bladeDurability));
  const hpPct = Math.max(0, Math.min(100, (hud.health / safeMaxHealth) * 100));
  const castlePct =
    hud.castleHp !== null ? Math.max(0, Math.min(100, (hud.castleHp / safeCastleMaxHp) * 100)) : 0;
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / safeBossMaxHp) * 100));

  const activeShifterId = hud.shiftForm ?? hud.equippedShifter;
  const activeShifterCfg = activeShifterId
    ? SHIFTER_CATALOG.find((s) => s.id === activeShifterId) ?? null
    : null;
  const shiftBarPct = hud.isShifted
    ? Math.max(0, Math.min(100, (hud.shiftTimeLeft / Math.max(1, hud.shiftMaxTime)) * 100))
    : Math.max(0, Math.min(100, hud.shiftCharge));

  const regimentName = REGIMENT_PRESETS[hud.regiment]?.name ?? 'Scout Regiment';
  const isLockedTarget = hud.hookTargetDistance !== null;
  const speedStreakOpacity = hud.isBoosting
    ? Math.min(0.45, Math.max(0.12, (hud.speedKmh - 65) / 190))
    : Math.max(0, (hud.speedKmh - 115) / 180);

  const grabEscapePct = Math.max(0, Math.min(100, Math.round(hud.grabEscapePct)));
  const grabProgressPct = Math.max(0, Math.min(100, Math.round(hud.grabProgress)));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-5">
      {/* Execution Golden Flash */}
      {hud.slashFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            opacity: Math.min(1, hud.slashFlash * 0.32),
            background:
              'radial-gradient(circle at center, rgba(254, 240, 138, 0.7) 0%, rgba(251, 191, 36, 0.2) 48%, transparent 80%)',
          }}
        />
      )}

      {/* Damage Vignette Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: Math.min(1, hud.damageFlash * 0.55),
            background:
              'radial-gradient(circle at center, transparent 45%, rgba(185, 28, 28, 0.85) 100%)',
          }}
        />
      )}

      {/* Radial High-Speed Anime Wind Streaks */}
      {speedStreakOpacity > 0.04 && (
        <svg
          className="pointer-events-none fixed inset-0 h-full w-full"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          style={{ opacity: speedStreakOpacity }}
        >
          <g stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round">
            <line x1="50" y1="90" x2="210" y2="230" />
            <line x1="950" y1="90" x2="790" y2="230" />
            <line x1="30" y1="320" x2="180" y2="380" />
            <line x1="970" y1="320" x2="820" y2="380" />
            <line x1="30" y1="680" x2="180" y2="620" />
            <line x1="970" y1="680" x2="820" y2="620" />
            <line x1="60" y1="910" x2="220" y2="770" />
            <line x1="940" y1="910" x2="780" y2="770" />
            <line x1="320" y1="20" x2="380" y2="150" />
            <line x1="680" y1="20" x2="620" y2="150" />
          </g>
        </svg>
      )}

      {/* 3D-PROJECTED WORLD WAYPOINT MARKERS */}
      {hud.phase === 'playing' &&
        hud.screenMarkers
          .filter((m) => !minimalHud || m.kind === 'nape')
          .map((m) => {
            const clampedX = Math.max(4, Math.min(96, m.xPct));
            const clampedY = Math.max(6, Math.min(94, m.yPct));
            return (
              <div
                key={m.id}
                className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{ left: `${clampedX}%`, top: `${clampedY}%` }}
              >
                <div
                  className={`h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 rotate-45 border-2 shadow-md ${
                    m.kind === 'nape'
                      ? 'border-amber-300 bg-red-600/90'
                      : m.kind === 'supply'
                      ? 'border-emerald-200 bg-emerald-500/85'
                      : m.kind === 'castle'
                      ? 'border-sky-200 bg-sky-600/90'
                      : m.kind === 'civilian'
                      ? 'border-cyan-100 bg-cyan-500/90'
                      : 'border-amber-100 bg-amber-500/90'
                  }`}
                />
                <div
                  className={`mt-0.5 sm:mt-1 rounded bg-stone-950/80 px-1 sm:px-1.5 py-0.5 font-mono-num text-[9px] sm:text-[10px] font-bold whitespace-nowrap border ${
                    m.kind === 'nape'
                      ? 'border-red-400/80 text-amber-200'
                      : m.kind === 'supply'
                      ? 'border-emerald-400/70 text-emerald-300'
                      : m.kind === 'castle'
                      ? 'border-sky-400/80 text-sky-200'
                      : m.kind === 'civilian'
                      ? 'border-cyan-400/80 text-cyan-200'
                      : 'border-amber-400/70 text-amber-200'
                  }`}
                >
                  {m.label} {m.kind !== 'nape' ? `· ${Math.round(m.distance)}m` : ''}
                </div>
              </div>
            );
          })}

      {/* TOP REGION */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          {/* Top-Left Tactical Mission Readout */}
          <div className="rounded-lg border border-stone-700/60 bg-stone-950/75 px-2.5 py-1.5 sm:px-4 sm:py-3 shadow-lg max-w-[56vw] sm:max-w-none">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-medium text-stone-300">
              <span className="inline-flex items-center gap-1.5 font-display font-bold text-stone-100">
                <RegimentEmblem regiment={hud.regiment} className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                <span className="hidden md:inline">{regimentName}</span>
              </span>
              <span aria-hidden="true" className="text-stone-600">·</span>
              <span className="font-display font-bold tracking-wide text-amber-400 truncate max-w-[28vw] sm:max-w-none">
                {hud.objectiveTitle}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-stone-600">·</span>
              <span className="hidden sm:inline font-mono-num text-stone-200">
                {hud.objectiveDetail}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-stone-600">·</span>
              <span className="hidden sm:inline font-mono-num text-stone-400">
                Score {hud.score.toLocaleString()}
              </span>
              {hud.combo > 1 && (
                <span className="font-display font-bold text-amber-300">
                  · {hud.combo}x
                </span>
              )}
            </div>

            {/* Mobile/Touch Ultra-Compact Status Bars */}
            <div className="mt-1.5 flex sm:hidden flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <span className="w-6 text-[9px] font-bold text-emerald-300">HP</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-stone-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hpPct > 55 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <span className="w-7 text-right font-mono-num text-[9px] font-bold text-stone-200">
                  {Math.ceil(hud.health)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex flex-1 items-center gap-1">
                  <span className="text-[9px] font-bold text-sky-300">G</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-stone-800">
                    <div
                      className={`h-full ${gasPct > 25 ? 'bg-sky-400' : 'bg-red-500'}`}
                      style={{ width: `${gasPct}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-1 items-center gap-1">
                  <span className="text-[9px] font-bold text-amber-300">B</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-stone-800">
                    <div
                      className={`h-full ${
                        hud.bladesBroken
                          ? 'bg-red-600'
                          : bladePct > 35
                          ? 'bg-amber-400'
                          : 'bg-red-500'
                      }`}
                      style={{ width: `${hud.bladesBroken ? 100 : bladePct}%` }}
                    />
                  </div>
                </div>
                {activeShifterCfg && (
                  <div className="flex flex-1 items-center gap-1">
                    <Zap className="h-2.5 w-2.5 shrink-0 text-amber-300" />
                    <div className="h-1.5 flex-1 overflow-hidden rounded-sm bg-stone-800">
                      <div
                        className={`h-full ${
                          hud.isShifted
                            ? 'bg-red-500'
                            : hud.shiftCharge >= 100
                            ? 'bg-amber-400'
                            : 'bg-amber-600'
                        }`}
                        style={{ width: `${shiftBarPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {hud.civiliansTotal > 0 && (
                <div className="flex items-center justify-between gap-2 text-[9px] font-bold text-cyan-200">
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <Users className="h-2.5 w-2.5 text-cyan-400" />
                    Saved {hud.civiliansRescued}/{hud.civiliansTotal}
                  </span>
                  <span className="font-mono-num text-stone-300 truncate">{hud.objectiveDetail}</span>
                </div>
              )}
            </div>

            {/* Desktop Vitality Row */}
            <div className="mt-2 hidden sm:flex flex-wrap items-center gap-2.5">
              <span className="w-14 text-xs font-medium text-stone-400">Vitality</span>
              <div className="h-2 w-44 overflow-hidden rounded-sm bg-stone-800">
                <div
                  className={`h-full transition-all duration-150 ${
                    hpPct > 55 ? 'bg-emerald-500' : hpPct > 25 ? 'bg-amber-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-xs font-bold text-stone-200">
                {Math.ceil(hud.health)}/{hud.maxHealth}
              </span>
              {hud.civiliansTotal > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-950/60 px-2 py-0.5 font-mono-num text-[11px] font-bold text-cyan-200">
                  <Users className="h-3 w-3 text-cyan-400" />
                  Saved {hud.civiliansRescued}/{hud.civiliansTotal}
                </span>
              )}
            </div>
          </div>

          {/* Top-Center Event Banner + Utgard Castle Integrity + Boss HP (Desktop) */}
          <div className="hidden md:flex flex-col items-center gap-2">
            {hud.castleHp !== null && (
              <div
                className={`w-80 rounded-lg border bg-stone-950/90 px-4 py-2 shadow-xl ${
                  hud.castleUnderAttack ? 'border-red-500/90' : 'border-sky-500/60'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span
                    className={`font-display ${
                      hud.castleUnderAttack ? 'text-red-300' : 'text-sky-200'
                    }`}
                  >
                    {hud.castleUnderAttack ? 'Utgard Castle Under Siege!' : 'Utgard Castle Integrity'}
                  </span>
                  <span className="font-mono-num text-stone-200">
                    {hud.castleHp}/{hud.castleMaxHp}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-stone-800">
                  <div
                    className={`h-full transition-all duration-150 ${
                      castlePct > 50
                        ? 'bg-sky-400'
                        : castlePct > 25
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${castlePct}%` }}
                  />
                </div>
              </div>
            )}

            {hud.bossName && (
              <div className="w-80 rounded-lg border border-red-500/70 bg-stone-950/90 px-4 py-2 shadow-xl">
                <div className="flex items-center justify-between text-xs font-bold text-red-300">
                  <span className="font-display">{hud.bossName}</span>
                  <span className="font-mono-num">
                    {hud.bossHp}/{hud.bossMaxHp}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-stone-800">
                  <div
                    className="h-full bg-red-500 transition-all duration-150"
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
              </div>
            )}

            {hud.bannerMessage && (
              <div
                className={`rounded-md border px-4 py-2 text-center font-display text-sm font-bold tracking-wide shadow-lg ${
                  hud.bannerTone === 'crit'
                    ? 'border-amber-500/70 bg-stone-950/90 text-amber-300'
                    : hud.bannerTone === 'warn'
                    ? 'border-red-500/70 bg-stone-950/90 text-red-300'
                    : hud.bannerTone === 'supply'
                    ? 'border-emerald-500/70 bg-stone-950/90 text-emerald-300'
                    : 'border-stone-600 bg-stone-950/85 text-stone-100'
                }`}
              >
                {hud.bannerMessage}
              </div>
            )}
          </div>

          {/* Top-Right Controls + Scout Radar */}
          <div className="flex flex-col items-end gap-1.5 sm:gap-2.5">
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={onToggleTouch}
                className={`hidden sm:flex h-10 w-auto px-3 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  touchEnabled
                    ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                    : 'border-stone-700/70 bg-stone-950/85 text-stone-300 hover:border-stone-500'
                }`}
                title="Toggle touch pad"
              >
                <Smartphone className="h-4 w-4" />
                <span className="hidden lg:inline">Touch</span>
              </button>
              <button
                type="button"
                onClick={() => setMinimalHud((v) => !v)}
                className={`flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg border transition-colors ${
                  minimalHud
                    ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                    : 'border-stone-700/70 bg-stone-950/75 text-stone-300 hover:border-stone-500'
                }`}
                title={minimalHud ? 'Show full HUD' : 'Clean HUD'}
                aria-label={minimalHud ? 'Show full HUD' : 'Clean HUD'}
              >
                {minimalHud ? (
                  <EyeOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : (
                  <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onToggleControls}
                className="hidden sm:flex h-10 items-center gap-1.5 rounded-lg border border-stone-700/70 bg-stone-950/85 px-3 text-xs font-medium text-stone-200 transition-colors hover:border-stone-500"
              >
                <HelpCircle className="h-4 w-4 text-stone-400" />
                <span>Controls</span>
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-stone-700/70 bg-stone-950/75 text-stone-200 transition-colors hover:border-stone-500"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-red-400" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex h-8 w-8 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-stone-700/70 bg-stone-950/75 sm:px-3 text-xs font-medium text-stone-200 transition-colors hover:border-stone-500"
                aria-label="Pause"
              >
                <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>

            {/* Compact Circular Scout Radar */}
            {hud.phase === 'playing' && !showControls && !minimalHud && (
              <div className="relative h-14 w-14 sm:h-24 sm:w-24 rounded-full border border-stone-700/75 bg-stone-950/65 shadow-lg overflow-hidden">
                <div className="absolute inset-2 sm:inset-3 rounded-full border border-stone-800" />
                <div className="absolute inset-y-0 left-1/2 w-px bg-stone-800/80" />
                <div className="absolute inset-x-0 top-1/2 h-px bg-stone-800/80" />
                <div
                  className="absolute left-1/2 top-1/2 h-7 w-7 sm:h-10 sm:w-10 -translate-x-1/2 -translate-y-full opacity-20"
                  style={{
                    background:
                      'conic-gradient(from -30deg at 50% 100%, #e7e5e4 60deg, transparent 60deg)',
                  }}
                />
                <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 sm:h-2 sm:w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-stone-100" />

                {hud.radarBlips.map((b, idx) => {
                  const clampedDx = Math.max(-1, Math.min(1, b.dx));
                  const clampedDz = Math.max(-1, Math.min(1, b.dz));
                  return (
                    <div
                      key={idx}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                        b.kind === 'boss'
                          ? 'h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-red-400 ring-1 ring-amber-300'
                          : b.kind === 'titan'
                          ? 'h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-red-500'
                          : b.kind === 'castle'
                          ? 'h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-sm bg-sky-400 ring-1 ring-sky-200'
                          : b.kind === 'civilian'
                          ? 'h-1.5 w-1.5 rounded-full bg-cyan-300 ring-1 ring-cyan-500/60'
                          : b.kind === 'checkpoint'
                          ? 'h-2 w-2 sm:h-2.5 sm:w-2.5 rotate-45 bg-amber-400'
                          : 'h-1.5 w-1.5 rounded-sm bg-emerald-400'
                      }`}
                      style={{
                        left: `${50 + clampedDx * 46}%`,
                        top: `${50 + clampedDz * 46}%`,
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* Desktop Kill Feed */}
            {hud.phase === 'playing' && !showControls && !minimalHud && hud.killFeed.length > 0 && (
              <div className="pointer-events-none hidden sm:flex flex-col items-end gap-1.5 max-w-xs">
                {hud.killFeed.map((entry) => {
                  const isTitanEvent = entry.regiment === 'titan';
                  const isRescue = entry.method === 'Civilian Rescue';
                  return (
                    <div
                      key={entry.id}
                      className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11px] shadow-md transition-opacity duration-300 ${
                        isTitanEvent
                          ? 'border-red-500/70 bg-stone-950/90 text-red-200'
                          : isRescue
                          ? 'border-cyan-500/70 bg-stone-950/90 text-cyan-100'
                          : 'border-amber-500/50 bg-stone-950/90 text-stone-100'
                      }`}
                      style={{
                        opacity: entry.age > 6.2 ? Math.max(0.15, 1 - (entry.age - 6.2) / 1.3) : 1,
                      }}
                    >
                      {entry.regiment === 'titan' ? (
                        <Skull className="h-3.5 w-3.5 shrink-0 text-red-400" />
                      ) : (
                        <RegimentEmblem regiment={entry.regiment} className="h-4 w-4 shrink-0" />
                      )}
                      <div className="flex flex-wrap items-center gap-1 leading-tight">
                        <span className="font-display font-bold">{entry.actor}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-semibold ${
                            isTitanEvent
                              ? 'bg-red-950/90 text-red-300'
                              : isRescue
                              ? 'bg-cyan-950/90 text-cyan-300'
                              : 'bg-amber-950/85 text-amber-300'
                          }`}
                        >
                          {!isTitanEvent && !isRescue && <Swords className="h-2.5 w-2.5" />}
                          {entry.method}
                        </span>
                        <span className="text-stone-300">{entry.target}</span>
                        {entry.scoreGain > 0 && (
                          <span className="font-mono-num font-bold text-emerald-300">
                            +{entry.scoreGain}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Boss / Castle / Banner */}
        {(hud.castleHp !== null || hud.bossName || hud.bannerMessage) && (
          <div className="pointer-events-none flex md:hidden flex-col items-center gap-1">
            {hud.castleHp !== null && (
              <div className="w-48 rounded border border-sky-500/60 bg-stone-950/80 px-2.5 py-1">
                <div className="flex justify-between text-[10px] font-bold text-sky-200">
                  <span>Utgard Castle</span>
                  <span className="font-mono-num">
                    {hud.castleHp}/{hud.castleMaxHp}
                  </span>
                </div>
                <div className="mt-0.5 h-1 w-full overflow-hidden rounded-sm bg-stone-800">
                  <div
                    className={`h-full ${hud.castleUnderAttack ? 'bg-red-500' : 'bg-sky-400'}`}
                    style={{ width: `${castlePct}%` }}
                  />
                </div>
              </div>
            )}
            {hud.bossName && (
              <div className="w-48 rounded border border-red-500/70 bg-stone-950/85 px-2.5 py-1">
                <div className="flex justify-between gap-2 text-[10px] font-bold text-red-300">
                  <span className="truncate">{hud.bossName}</span>
                  <span className="font-mono-num shrink-0">{hud.bossHp}</span>
                </div>
                <div className="mt-0.5 h-1 w-full overflow-hidden rounded-sm bg-stone-800">
                  <div className="h-full bg-red-500" style={{ width: `${bossPct}%` }} />
                </div>
              </div>
            )}
            {hud.bannerMessage && (
              <div
                className={`rounded border px-2.5 py-0.5 text-center font-display text-[11px] font-bold max-w-[80vw] ${
                  hud.bannerTone === 'crit'
                    ? 'border-amber-500/60 bg-stone-950/85 text-amber-300'
                    : hud.bannerTone === 'warn'
                    ? 'border-red-500/60 bg-stone-950/85 text-red-300'
                    : hud.bannerTone === 'supply'
                    ? 'border-emerald-500/60 bg-stone-950/85 text-emerald-300'
                    : 'border-stone-600 bg-stone-950/85 text-stone-100'
                }`}
              >
                {hud.bannerMessage}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Laptop/Desktop Controls Popover */}
      {showControls && hud.phase === 'playing' && (
        <div className="pointer-events-auto fixed right-2 top-14 sm:right-5 sm:top-18 z-20 w-72 sm:w-80 rounded-lg border border-stone-700/80 bg-stone-950/95 p-3.5 text-xs text-stone-300 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-stone-800 pb-1.5">
            <span className="font-display font-bold text-stone-100">Easy Laptop Controls</span>
            <button
              type="button"
              onClick={onToggleControls}
              className="text-stone-400 hover:text-stone-100"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
            <span className="font-mono-num font-bold text-amber-400">E / Air Space</span>
            <span>Smart Dual Grapple Cables</span>
            <span className="font-mono-num font-bold text-sky-400">Q / Right-Click</span>
            <span>Left Hook / Quick Hook</span>
            <span className="font-mono-num font-bold text-sky-300">Shift or K</span>
            <span>ODM Gas Boost</span>
            <span className="font-mono-num font-bold text-stone-100">F / J / Click</span>
            <span>Dual Blade Slash</span>
            <span className="font-mono-num font-bold text-emerald-400">R / G</span>
            <span>Swap Blades / Resupply</span>
            <span className="font-mono-num font-bold text-amber-300">T</span>
            <span>Titan Shifter Transform / Revert</span>
            <span className="font-mono-num font-bold text-stone-300">Arrows / Drag</span>
            <span>Easy Trackpad Look</span>
          </div>
        </div>
      )}

      {/* CENTER DYNAMIC ODM RETICLE & CONTEXTUAL ALERTS */}
      {hud.phase === 'playing' && (
        <>
          <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
            <div className="relative flex h-20 w-20 sm:h-28 sm:w-28 items-center justify-center">
              {hud.dangerAngleRad !== null && (
                <div
                  className="absolute inset-0 flex items-start justify-center"
                  style={{ transform: `rotate(${hud.dangerAngleRad}rad)` }}
                >
                  <div
                    className="-mt-5 flex flex-col items-center"
                    style={{ transform: `rotate(${-hud.dangerAngleRad}rad)` }}
                  >
                    <ShieldAlert className="h-4 w-4 sm:h-5 sm:w-5 text-red-400" />
                  </div>
                </div>
              )}

              <div
                className={`absolute left-1 h-6 sm:h-8 w-2 sm:w-2.5 rounded-l-sm border-y-2 border-l-2 transition-colors duration-100 ${
                  hud.leftHooked
                    ? 'border-sky-400'
                    : isLockedTarget
                    ? hud.hookTargetIsTitan
                      ? 'border-red-400'
                      : 'border-amber-400'
                    : 'border-stone-500/60'
                }`}
              />

              <div
                className={`absolute right-1 h-6 sm:h-8 w-2 sm:w-2.5 rounded-r-sm border-y-2 border-r-2 transition-colors duration-100 ${
                  hud.rightHooked
                    ? 'border-amber-400'
                    : isLockedTarget
                    ? hud.hookTargetIsTitan
                      ? 'border-red-400'
                      : 'border-amber-400'
                    : 'border-stone-500/60'
                }`}
              />

              <div
                className={`h-1.5 w-1.5 rounded-full transition-transform ${
                  hud.napeInStrikeRange
                    ? 'bg-amber-300 scale-150'
                    : hud.hookTargetIsTitan
                    ? 'bg-red-400'
                    : isLockedTarget
                    ? 'bg-amber-300'
                    : 'bg-stone-300/75'
                }`}
              />

              <div className="absolute -bottom-4 sm:-bottom-5 flex items-center gap-1.5 font-mono-num text-[10px] sm:text-[11px] font-bold">
                {hud.napeInStrikeRange ? (
                  <span className="text-amber-300">STRIKE NAPE!</span>
                ) : hud.hookTargetDistance !== null ? (
                  <span className={hud.hookTargetIsTitan ? 'text-red-300' : 'text-amber-300'}>
                    {hud.hookTargetIsTitan ? 'TITAN ' : ''}
                    {Math.round(hud.hookTargetDistance)}m
                  </span>
                ) : (
                  <span className="text-stone-500/70">NO ANCHOR</span>
                )}
              </div>
            </div>

            {!hud.pointerLocked && !touchEnabled && (
              <div className="hidden sm:block absolute top-24 rounded-md border border-stone-700 bg-stone-950/90 px-3.5 py-1.5 text-xs font-medium text-stone-200 shadow">
                Click to lock mouse · Or hold E / Air Space + Arrow keys
              </div>
            )}
          </div>

          {/* Stacked Bottom Tactical Alerts */}
          {(hud.nearResupply ||
            (hud.bladesBroken && !hud.grabbedByTitan) ||
            (hud.grabbedByTitan && !hud.isDevoured)) && (
            <div className="pointer-events-none fixed bottom-24 sm:bottom-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-15">
              {hud.grabbedByTitan && !hud.isDevoured && (
                <div className="w-64 sm:w-96 rounded-xl border-2 border-red-500 bg-stone-950/95 p-2.5 sm:p-3.5 shadow-2xl">
                  <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold">
                    <span className="font-display tracking-wide text-red-300">
                      CAUGHT IN TITAN GRIP!
                    </span>
                    <span className="font-mono-num text-amber-300">
                      ESCAPE {grabEscapePct}%
                    </span>
                  </div>
                  <div className="mt-1.5 sm:mt-2 h-2 sm:h-2.5 w-full overflow-hidden rounded-sm bg-stone-800">
                    <div
                      className="h-full bg-amber-400 transition-all duration-75"
                      style={{ width: `${grabEscapePct}%` }}
                    />
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-stone-900">
                    <div
                      className="h-full bg-red-600 transition-all duration-75"
                      style={{ width: `${grabProgressPct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-center text-[10px] sm:text-[11px] font-semibold text-stone-200">
                    {touchEnabled
                      ? 'Tap SLASH or BOOST rapidly!'
                      : 'Mash SLASH [Click / F] or BOOST [Shift / Space] to break free!'}
                  </p>
                </div>
              )}

              {hud.nearResupply && !touchEnabled && (
                <div className="rounded-md border border-emerald-500/70 bg-stone-950/90 px-4 py-1.5 text-xs font-semibold text-emerald-300 shadow whitespace-nowrap">
                  {hud.resupplyCooldown > 0
                    ? `Supply Depot Recharging (${Math.ceil(hud.resupplyCooldown)}s)`
                    : 'Supply Depot Active · Press [G] to Refill Gas & Blades'}
                </div>
              )}

              {hud.bladesBroken && !touchEnabled && !hud.grabbedByTitan && (
                <div className="rounded-md border border-red-500/80 bg-stone-950/95 px-3.5 py-1 text-xs font-bold text-red-300 whitespace-nowrap">
                  {hud.spareBlades > 0
                    ? 'Blades Shattered — Press [R] to Swap Fresh Pair'
                    : 'Out of Blades — Reach a Green Supply Depot!'}
                </div>
              )}
            </div>
          )}

          {hud.isDevoured && (
            <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-red-950/55">
              <div className="rounded-xl border-2 border-red-500 bg-stone-950/95 px-6 py-4 text-center shadow-2xl">
                <Skull className="mx-auto h-9 w-9 text-red-400" />
                <div className="mt-1 font-display text-2xl font-extrabold tracking-wide text-red-200">
                  DEVOURED BY TITAN
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* BOTTOM-CENTER ODM GEAR CONSOLE (Desktop) */}
      {!touchEnabled && (
        <div className="hidden sm:flex justify-center">
          <div className="flex items-center gap-5 rounded-xl border border-stone-700/80 bg-stone-950/90 px-5 py-3 shadow-2xl">
            <div className="flex flex-col items-start pr-2 border-r border-stone-800">
              <span className="text-[11px] font-medium text-stone-400">Velocity</span>
              <div className="flex items-baseline gap-1">
                <span className="font-mono-num text-xl font-bold text-stone-100">
                  {Math.round(hud.speedKmh)}
                </span>
                <span className="text-[11px] text-stone-400">km/h</span>
              </div>
            </div>

            <div className="flex flex-col gap-1 min-w-[155px]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-sky-300">Gas</span>
                <span className="font-mono-num font-bold text-stone-200">
                  {Math.round(gasPct)}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm bg-stone-800">
                <div
                  className={`h-full transition-all duration-100 ${
                    gasPct > 25 ? 'bg-sky-400' : 'bg-red-500'
                  }`}
                  style={{ width: `${gasPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1 min-w-[175px] pl-2 border-l border-stone-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-amber-300">Blades</span>
                <span className="font-mono-num font-bold text-stone-200">
                  {hud.bladesBroken ? 'BROKEN' : `${Math.round(bladePct)}%`}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm bg-stone-800">
                <div
                  className={`h-full transition-all duration-100 ${
                    hud.bladesBroken
                      ? 'bg-red-600'
                      : bladePct > 35
                      ? 'bg-amber-400'
                      : 'bg-red-500'
                  }`}
                  style={{ width: `${hud.bladesBroken ? 100 : bladePct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-stone-400">
                <span>Spares [R]</span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.max(0, hud.maxSpareBlades) }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`inline-block h-2.5 w-1.5 rounded-[1px] ${
                        idx < hud.spareBlades ? 'bg-stone-200' : 'bg-stone-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {activeShifterCfg && (
              <div className="flex flex-col gap-1 min-w-[155px] pl-2 border-l border-stone-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 font-bold text-amber-300">
                    <Zap className="h-3 w-3" />
                    <span>{activeShifterCfg.name}</span>
                  </span>
                  <span className="font-mono-num font-bold text-stone-100">
                    {hud.isShifted
                      ? `${Math.ceil(hud.shiftTimeLeft)}s`
                      : hud.shiftCharge >= 100
                      ? '[T] READY'
                      : `${Math.round(hud.shiftCharge)}%`}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-sm bg-stone-800">
                  <div
                    className={`h-full transition-all duration-100 ${
                      hud.isShifted
                        ? 'bg-red-500'
                        : hud.shiftCharge >= 100
                        ? 'bg-amber-400'
                        : 'bg-amber-600'
                    }`}
                    style={{ width: `${shiftBarPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-stone-400">
                  <span>{hud.isShifted ? 'Press [T] Revert' : 'Press [T] Transform'}</span>
                  {hud.serumVials > 0 && (
                    <span className="font-mono-num text-emerald-300">{hud.serumVials} Vial</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PAUSE / VICTORY / GAMEOVER OVERLAYS */}
      {(hud.phase === 'paused' || hud.phase === 'gameover' || hud.phase === 'victory') && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-stone-950/75 p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-stone-700 bg-stone-900 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <RegimentEmblem regiment={hud.regiment} className="h-10 w-10 shrink-0" />
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-stone-100">
                  {hud.phase === 'paused'
                    ? 'Operation Paused'
                    : hud.phase === 'victory'
                    ? hud.missionMode === 'expedition'
                      ? 'Exterior Expedition Complete'
                      : hud.missionMode === 'castle'
                      ? 'Utgard Castle Saved'
                      : 'District Secured'
                    : hud.isDevoured
                    ? 'Devoured by Titan'
                    : hud.castleHp === 0 && hud.missionMode !== 'district'
                    ? 'Utgard Castle Fell'
                    : 'Scout Down'}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-stone-400">
                  {regimentName} ·{' '}
                  {hud.phase === 'paused'
                    ? 'Adjust audio or resume ODM deployment.'
                    : hud.phase === 'victory'
                    ? 'Target Titans neutralized across the sector.'
                    : hud.isDevoured
                    ? 'Overpowered and consumed in the Titan jaws.'
                    : hud.castleHp === 0 && hud.missionMode !== 'district'
                    ? 'Titans breached Utgard Castle defenses.'
                    : 'Overwhelmed by Titan forces.'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-stone-800 bg-stone-950/70 p-3.5 text-xs">
              <div>
                <div className="text-stone-400">Score</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-amber-400">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-stone-400">High Score</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-stone-100">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-stone-400">Titans Slain</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-stone-200">
                  {hud.kills} ({hud.napeKills} Nape)
                </div>
              </div>
              <div>
                <div className="text-stone-400">Top Speed</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-sky-300">
                  {Math.round(hud.maxSpeedReached)} km/h
                </div>
              </div>
              <div className="col-span-2 flex items-center justify-between border-t border-stone-800 pt-2">
                <span className="text-stone-400">Credits Earned / Total</span>
                <span className="font-mono-num text-sm font-bold text-amber-300">
                  +{hud.sessionCreditsEarned.toLocaleString()} CR · {hud.credits.toLocaleString()} CR
                </span>
              </div>
              {hud.civiliansTotal > 0 && (
                <div className="col-span-2 flex items-center justify-between border-t border-stone-800 pt-2">
                  <span className="text-stone-400">Civilians Rescued</span>
                  <span className="font-mono-num text-sm font-bold text-cyan-300">
                    {hud.civiliansRescued} / {hud.civiliansTotal}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {hud.phase === 'paused' && (
                <button
                  type="button"
                  onClick={onPauseToggle}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-stone-950 transition-colors hover:bg-amber-400"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Combat</span>
                </button>
              )}
              {hud.phase === 'paused' && (
                <button
                  type="button"
                  onClick={onToggleTouch}
                  className={`flex sm:hidden w-full items-center justify-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                    touchEnabled
                      ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                      : 'border-stone-700 bg-stone-950 text-stone-300'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Touch Controls: {touchEnabled ? 'ON' : 'OFF'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenShop}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/70 bg-amber-500/15 px-4 py-2.5 text-sm font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
              >
                <Zap className="h-4 w-4 text-amber-300" />
                <span>Shifter Shop ({hud.credits.toLocaleString()} CR)</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-stone-600 bg-stone-800 px-4 py-2.5 text-sm font-semibold text-stone-100 transition-colors hover:bg-stone-700"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Redeploy Operation</span>
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-stone-800 bg-stone-950 px-4 py-2.5 text-sm font-medium text-stone-300 transition-colors hover:bg-stone-800"
              >
                <Home className="h-4 w-4" />
                <span>Main Briefing</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
