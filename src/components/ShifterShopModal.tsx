import React from 'react';
import { X, Zap, Shield, Flame, Check, Lock, FlaskConical } from 'lucide-react';
import {
  SERUM_VIAL_COST,
  SHIFTER_CATALOG,
  ShifterId,
} from '../game/types';

interface ShifterShopModalProps {
  open: boolean;
  credits: number;
  ownedShifters: ShifterId[];
  equippedShifter: ShifterId | null;
  serumVials: number;
  onClose: () => void;
  onBuyShifter: (id: ShifterId) => void;
  onEquipShifter: (id: ShifterId) => void;
  onBuySerumVial: () => void;
}

export const ShifterShopModal: React.FC<ShifterShopModalProps> = ({
  open,
  credits,
  ownedShifters,
  equippedShifter,
  serumVials,
  onClose,
  onBuyShifter,
  onEquipShifter,
  onBuySerumVial,
}) => {
  if (!open) return null;

  const canBuyVial = serumVials < 3 && credits >= SERUM_VIAL_COST;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/88 p-3 sm:p-5">
      <div className="my-auto w-full max-w-4xl rounded-xl border border-amber-500/45 bg-stone-900 p-4 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <Zap className="h-4 w-4" />
              <span>UNDERGROUND ARMORY · TITAN SERUM LAB</span>
            </div>
            <h2 className="font-display mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-stone-100">
              Titan Shifter Shop
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-stone-400">
              Unlock Shifter powers with Regiment Credits earned from Titan kills and civilian rescues. Press{' '}
              <span className="font-mono-num font-bold text-amber-300">[T]</span> or tap{' '}
              <span className="font-bold text-amber-300">SHIFT</span> in battle to transform.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="rounded-lg border border-amber-500/50 bg-stone-950 px-3.5 py-2 text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Credits
              </div>
              <div className="font-mono-num text-base sm:text-lg font-extrabold text-amber-300">
                {credits.toLocaleString()} CR
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-700 bg-stone-950 text-stone-300 transition-colors hover:border-stone-500 hover:text-stone-100"
              aria-label="Close Shifter Shop"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Serum Vial Consumable Bar */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-emerald-500/35 bg-stone-950/80 p-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15">
              <FlaskConical className="h-5 w-5 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold text-stone-100">
                  Instant Shifter Serum Vial
                </span>
                <span className="font-mono-num rounded bg-stone-800 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                  Stock {serumVials}/3
                </span>
              </div>
              <p className="mt-0.5 text-xs text-stone-400">
                Allows an instant extra Titan Shift during battle even while your Shifter Gauge is recharging.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!canBuyVial}
            onClick={onBuySerumVial}
            className={`shrink-0 rounded-lg px-4 py-2 font-display text-xs font-extrabold transition-colors ${
              serumVials >= 3
                ? 'border border-stone-700 bg-stone-800 text-stone-400 cursor-not-allowed'
                : canBuyVial
                ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                : 'border border-stone-700 bg-stone-900 text-stone-500 cursor-not-allowed'
            }`}
          >
            {serumVials >= 3 ? 'MAX CARRIED' : `BUY VIAL · ${SERUM_VIAL_COST} CR`}
          </button>
        </div>

        {/* Shifter Cards Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SHIFTER_CATALOG.map((item) => {
            const owned = ownedShifters.includes(item.id);
            const equipped = equippedShifter === item.id;
            const canAfford = credits >= item.cost;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  equipped
                    ? 'border-amber-400 bg-amber-500/12'
                    : owned
                    ? 'border-stone-600 bg-stone-950/85'
                    : 'border-stone-800 bg-stone-950/75'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-stone-100">
                        {item.name}
                      </h3>
                      <div
                        className="text-[11px] font-semibold"
                        style={{ color: item.accentHex }}
                      >
                        {item.title}
                      </div>
                    </div>
                    {equipped ? (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        <Check className="h-3 w-3" />
                        EQUIPPED
                      </span>
                    ) : owned ? (
                      <span className="rounded-md border border-stone-600 bg-stone-800 px-2 py-0.5 text-[10px] font-bold text-stone-300">
                        OWNED
                      </span>
                    ) : (
                      <span className="font-mono-num inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-900 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        <Lock className="h-3 w-3 text-stone-400" />
                        {item.cost} CR
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-stone-400">
                    {item.description}
                  </p>

                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg border border-stone-800 bg-stone-900/80 p-2 text-center text-[11px]">
                    <div>
                      <div className="flex items-center justify-center gap-1 text-stone-400">
                        <Flame className="h-3 w-3 text-red-400" />
                        <span>Power</span>
                      </div>
                      <div className="font-mono-num font-bold text-stone-100">
                        {item.attackDamage}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-center gap-1 text-stone-400">
                        <Shield className="h-3 w-3 text-sky-400" />
                        <span>Armor</span>
                      </div>
                      <div className="font-mono-num font-bold text-stone-100">
                        {Math.round(item.damageReduction * 100)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-stone-400">Shift</div>
                      <div className="font-mono-num font-bold text-stone-100">
                        {item.duration}s
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5">
                  {equipped ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-lg border border-amber-400/60 bg-amber-500/20 py-2 font-display text-xs font-extrabold text-amber-200"
                    >
                      READY FOR DEPLOYMENT
                    </button>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => onEquipShifter(item.id)}
                      className="w-full rounded-lg border border-stone-500 bg-stone-800 py-2 font-display text-xs font-extrabold text-stone-100 transition-colors hover:bg-stone-700"
                    >
                      EQUIP SHIFTER
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyShifter(item.id)}
                      className={`w-full rounded-lg py-2 font-display text-xs font-extrabold transition-colors ${
                        canAfford
                          ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                          : 'border border-stone-800 bg-stone-900 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford
                        ? `UNLOCK · ${item.cost} CR`
                        : `NEED ${item.cost - credits} MORE CR`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-950 px-5 py-2 font-display text-xs font-bold text-stone-200 hover:border-stone-500"
          >
            Back to Briefing
          </button>
        </div>
      </div>
    </div>
  );
};
