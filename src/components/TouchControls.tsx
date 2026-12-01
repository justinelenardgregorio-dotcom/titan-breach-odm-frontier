import React, { useRef, useState } from 'react';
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
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });

  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const lastTouchActionMs = useRef(0);

  const maxRadius = 34;

  const triggerTapAction = (
    action: 'slash' | 'reload' | 'resupply' | 'shift',
    fromTouch: boolean
  ) => {
    if (fromTouch) {
      lastTouchActionMs.current = Date.now();
      onAction(action, true);
      return;
    }
    if (Date.now() - lastTouchActionMs.current < 450) return;
    onAction(action, true);
  };

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joyTouchId.current = touch.identifier;
    joyCenter.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    updateJoy(touch.clientX, touch.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoy(t.clientX, t.clientY);
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnobOffset({ x: 0, y: 0 });
        onMove(0, 0);
      }
    }
  };

  const updateJoy = (cx: number, cy: number) => {
    let dx = cx - joyCenter.current.x;
    let dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove(dx / maxRadius, -dy / maxRadius);
  };

  // Wide swipe area for Camera Look (behind action buttons)
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        onLook(dx * 0.0065, dy * 0.0055);
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Camera Look Swipe Area */}
      <div
        className="pointer-events-auto fixed top-12 bottom-0 right-0 left-1/3 touch-none"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left Virtual Analog Stick */}
      <div
        className="pointer-events-auto fixed bottom-4 left-4 flex h-24 w-24 items-center justify-center rounded-full border border-stone-400/35 bg-stone-950/40 touch-none"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div
          className="h-10 w-10 rounded-full border border-stone-200/60 bg-stone-200/25"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Thumb Combat Cluster */}
      <div className="pointer-events-auto fixed bottom-4 right-4 flex flex-col items-end gap-2 touch-none">
        <div className="flex items-center gap-1.5">
          {hud.equippedShifter && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                triggerTapAction('shift', true);
              }}
              onClick={() => triggerTapAction('shift', false)}
              className={`flex h-9 min-w-[62px] items-center justify-center rounded-lg border px-2.5 font-display text-[11px] font-extrabold shadow-md active:scale-95 ${
                hud.isShifted
                  ? 'border-red-400 bg-red-600/85 text-white'
                  : hud.shiftCharge >= 100 || hud.serumVials > 0
                  ? 'border-amber-300 bg-amber-400/90 text-stone-950'
                  : 'border-amber-500/40 bg-stone-950/60 text-amber-300/75'
              }`}
            >
              {hud.isShifted
                ? `REV ${hud.shiftTimeLeft}s`
                : hud.shiftCharge >= 100 || hud.serumVials > 0
                ? 'SHIFT'
                : `${hud.shiftCharge}%`}
            </button>
          )}
          {hud.nearResupply && !hud.isShifted && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                triggerTapAction('resupply', true);
              }}
              onClick={() => triggerTapAction('resupply', false)}
              className="flex h-9 min-w-[58px] items-center justify-center rounded-lg border border-emerald-400 bg-emerald-500/85 px-2.5 font-display text-[11px] font-extrabold text-stone-950 shadow-md active:scale-95"
            >
              SUPPLY
            </button>
          )}
          {!hud.isShifted && (
            <button
              type="button"
              onTouchStart={(e) => {
                e.stopPropagation();
                triggerTapAction('reload', true);
              }}
              onClick={() => triggerTapAction('reload', false)}
              className={`flex h-9 min-w-[58px] items-center justify-center rounded-lg border px-2.5 font-display text-[11px] font-bold shadow-md active:scale-95 ${
                hud.bladesBroken
                  ? 'border-red-400 bg-red-600/85 text-white'
                  : 'border-stone-500/60 bg-stone-950/60 text-stone-200'
              }`}
            >
              SWAP ({hud.spareBlades})
            </button>
          )}
        </div>

        <div className="flex items-end gap-2">
          {/* GAS BOOST / TITAN SPRINT */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('boost', true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              onAction('boost', false);
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              onAction('boost', false);
            }}
            className={`flex h-12 w-14 items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold shadow-md active:scale-95 ${
              hud.isBoosting
                ? 'border-sky-300 bg-sky-400/90 text-stone-950'
                : 'border-sky-500/60 bg-stone-950/60 text-sky-300'
            }`}
          >
            {hud.isShifted ? 'DASH' : 'BOOST'}
          </button>

          {/* SMART CABLE HOOK / TITAN LEAP */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              onAction('grapple', true);
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              onAction('grapple', false);
            }}
            onTouchCancel={(e) => {
              e.stopPropagation();
              onAction('grapple', false);
            }}
            className={`flex h-14 w-16 items-center justify-center rounded-2xl border-2 font-display text-xs font-extrabold shadow-md active:scale-95 ${
              hud.leftHooked || hud.rightHooked
                ? 'border-amber-300 bg-amber-400/90 text-stone-950'
                : 'border-amber-500/70 bg-stone-950/60 text-amber-300'
            }`}
          >
            {hud.isShifted ? 'LEAP' : 'HOOK'}
          </button>

          {/* BLADE SLASH / TITAN SMASH */}
          <button
            type="button"
            onTouchStart={(e) => {
              e.stopPropagation();
              triggerTapAction('slash', true);
            }}
            onClick={() => triggerTapAction('slash', false)}
            className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-red-400/85 bg-red-600/80 font-display text-xs font-extrabold text-white shadow-md active:scale-95"
          >
            {hud.isShifted ? 'SMASH' : 'SLASH'}
          </button>
        </div>
      </div>
    </div>
  );
};