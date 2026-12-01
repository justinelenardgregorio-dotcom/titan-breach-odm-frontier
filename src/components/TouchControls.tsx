import React, { useRef, useState } from 'react';
import { Anchor, Flame, PackageCheck, RefreshCw, Swords, Zap } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface TouchControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onAction: (
    action: 'grapple' | 'boost' | 'slash' | 'reload' | 'resupply' | 'shift',
    active: boolean
  ) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  hud,
  onMove,
  onLook,
  onAction,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const stickPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  const resetStick = () => {
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const hasShifterOption = Boolean(hud.equippedShifter || hud.isShifted);
  const shiftReady = hud.isShifted || hud.shiftCharge >= 100 || hud.serumVials > 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 touch-none select-none">
      {/* Right-Half Drag-Look Surface */}
      <div
        className="pointer-events-auto absolute right-0 top-14 bottom-0 left-[40%]"
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLook(dx * 0.0052, dy * 0.0052);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
      />

      {/* Left Virtual Movement Joystick */}
      <div
        ref={stickRef}
        className="pointer-events-auto absolute bottom-5 left-5 flex h-32 w-32 items-center justify-center rounded-full border-2 border-stone-600/70 bg-stone-950/60 shadow-xl"
        onPointerDown={(e) => {
          e.stopPropagation();
          stickPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (stickPointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (stickPointerId.current === e.pointerId) {
            resetStick();
          }
        }}
        onPointerCancel={(e) => {
          if (stickPointerId.current === e.pointerId) {
            resetStick();
          }
        }}
      >
        <div
          className="h-12 w-12 rounded-full border-2 border-amber-300/80 bg-stone-800/90 shadow-md"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Action Button Cluster (>= 48px touch targets) */}
      <div className="pointer-events-auto absolute bottom-5 right-5 flex flex-col items-end gap-2.5">
        {/* Contextual Resupply / Shift / Reload Row */}
        <div className="flex items-center gap-2">
          {hud.nearResupply && hud.resupplyCooldown <= 0 && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('resupply', true);
              }}
              className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-600/90 px-3.5 font-display text-xs font-bold text-stone-950 shadow-lg active:scale-95"
            >
              <PackageCheck className="h-4 w-4" />
              <span>RESUPPLY</span>
            </button>
          )}

          {hasShifterOption && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('shift', true);
              }}
              className={`flex min-h-[48px] items-center gap-1.5 rounded-xl border px-3.5 font-display text-xs font-bold shadow-lg active:scale-95 ${
                hud.isShifted
                  ? 'border-red-400 bg-red-600/90 text-white'
                  : shiftReady
                  ? 'border-amber-300 bg-amber-500/90 text-stone-950'
                  : 'border-stone-700 bg-stone-900/85 text-stone-400'
              }`}
            >
              <Zap className="h-4 w-4" />
              <span>{hud.isShifted ? 'REVERT' : 'SHIFT'}</span>
            </button>
          )}

          {!hud.isShifted && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAction('reload', true);
              }}
              className={`flex min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-xl border px-3 font-display text-xs font-bold shadow-lg active:scale-95 ${
                hud.bladesBroken
                  ? 'border-red-400 bg-red-600/90 text-white'
                  : 'border-stone-600 bg-stone-900/85 text-stone-200'
              }`}
            >
              <RefreshCw className="h-4 w-4" />
              <span>{hud.spareBlades}</span>
            </button>
          )}
        </div>

        {/* Primary Combat Row: Boost, Grapple, Slash */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              onAction('boost', true);
            }}
            onPointerUp={() => onAction('boost', false)}
            onPointerCancel={() => onAction('boost', false)}
            className="flex h-14 min-w-[60px] flex-col items-center justify-center rounded-xl border-2 border-sky-400/80 bg-sky-950/85 px-2.5 font-display text-[11px] font-bold text-sky-200 shadow-lg active:scale-95"
          >
            <Flame className="h-4 w-4 text-sky-300" />
            <span>{hud.isShifted ? 'SURGE' : 'BOOST'}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              onAction('grapple', true);
            }}
            onPointerUp={() => onAction('grapple', false)}
            onPointerCancel={() => onAction('grapple', false)}
            className={`flex h-14 min-w-[66px] flex-col items-center justify-center rounded-xl border-2 px-2.5 font-display text-[11px] font-bold shadow-lg active:scale-95 ${
              hud.leftHooked || hud.rightHooked
                ? 'border-amber-300 bg-amber-500/85 text-stone-950'
                : 'border-stone-500 bg-stone-900/85 text-stone-100'
            }`}
          >
            <Anchor className="h-4 w-4" />
            <span>{hud.isShifted ? 'LEAP' : 'GRAPPLE'}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAction('slash', true);
            }}
            className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 font-display text-xs font-extrabold shadow-xl active:scale-95 ${
              hud.napeInStrikeRange || hud.grabbedByTitan
                ? 'border-amber-200 bg-amber-500 text-stone-950'
                : 'border-red-400/85 bg-red-950/90 text-red-100'
            }`}
          >
            <Swords className="h-5 w-5" />
            <span>{hud.isShifted ? 'SMASH' : 'SLASH'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
