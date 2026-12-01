import React, { useEffect } from 'react';
import { Check, FlaskConical, Shield, Swords, Timer, Wind, X, Zap } from 'lucide-react';
import { SERUM_VIAL_COST, SHIFTER_CATALOG, ShifterId } from '../game/types';

interface ShifterShopModalProps {
  isOpen: boolean;
  credits: number;
  ownedShifters: ShifterId[];
  equippedShifter: ShifterId | null;
  serumVials: number;
  onBuyShifter: (id: ShifterId) => void;
  onEquipShifter: (id: ShifterId | null) => void;
  onBuySerumVial: () => void;
  onClose: () => void;
}

export const ShifterShopModal: React.FC<ShifterShopModalProps> = ({
  isOpen,
  credits,
  ownedShifters,
  equippedShifter,
  serumVials,
  onBuyShifter,
  onEquipShifter,
  onBuySerumVial,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const canBuyVial = serumVials < 3 && credits >= SERUM_VIAL_COST;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-stone-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/50 bg-amber-500/15">
              <Zap className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-stone-100">
                Titan Shifter Armory
              </h2>
              <p className="text-xs text-stone-400">
                Unlock Shifter forms with combat credits and press [T] in battle to transform.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-amber-500/45 bg-stone-950 px-3 py-1.5 text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Credits
              </div>
              <div className="font-mono-num text-sm font-bold text-amber-300">
                {credits.toLocaleString()} CR
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-950 text-stone-300 transition-colors hover:border-stone-500 hover:text-stone-100"
              aria-label="Close Shifter Shop"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Emergency Titan Serum Vial */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-stone-950/80 p-3.5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/50 bg-emerald-500/15">
                <FlaskConical className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-stone-100">
                    Titan Serum Vial
                  </span>
                  <span className="rounded bg-emerald-950 px-2 py-0.5 font-mono-num text-[11px] font-bold text-emerald-300">
                    Held: {serumVials}/3
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-stone-400">
                  Instantly triggers Titan Transformation even while your Shifter cooldown is recharging.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={!canBuyVial}
              onClick={onBuySerumVial}
              className={`shrink-0 rounded-lg px-4 py-2 font-display text-xs font-bold transition-colors ${
                canBuyVial
                  ? 'bg-emerald-500 text-stone-950 hover:bg-emerald-400'
                  : 'cursor-not-allowed border border-stone-800 bg-stone-900 text-stone-500'
              }`}
            >
              {serumVials >= 3 ? 'MAX HELD' : `BUY VIAL · ${SERUM_VIAL_COST} CR`}
            </button>
          </div>

          {/* 5 Unlockable Titan Shifters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SHIFTER_CATALOG.map((shifter) => {
              const owned = ownedShifters.includes(shifter.id);
              const equipped = equippedShifter === shifter.id;
              const canAfford = credits >= shifter.cost;

              return (
                <div
                  key={shifter.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                    equipped
                      ? 'border-amber-400 bg-amber-500/10'
                      : owned
                      ? 'border-stone-700 bg-stone-950/85'
                      : 'border-stone-800 bg-stone-950/60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-stone-100">
                          {shifter.name}
                        </h3>
                        <p className="text-[11px] font-medium text-amber-300/90">
                          {shifter.subtitle}
                        </p>
                      </div>
                      <span className="font-mono-num rounded border border-stone-700 bg-stone-900 px-2 py-0.5 text-[11px] font-bold text-stone-200 shrink-0">
                        {owned ? (equipped ? 'EQUIPPED' : 'OWNED') : `${shifter.cost} CR`}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-stone-300">
                      {shifter.description}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] text-stone-300">
                      <div className="flex items-center gap-1.5">
                        <Swords className="h-3.5 w-3.5 text-red-400 shrink-0" />
                        <span className="font-mono-num">{shifter.attackDamage} Smash DMG</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Shield className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                        <span className="font-mono-num">
                          {Math.round(shifter.damageReduction * 100)}% Armor
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Wind className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span className="font-mono-num">{shifter.moveSpeed} m/s Pace</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Timer className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span className="font-mono-num">{shifter.duration}s Form</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    {equipped ? (
                      <button
                        type="button"
                        onClick={() => onEquipShifter(null)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/70 bg-amber-500/20 py-2 font-display text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/30"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Equipped (Click to Unequip)</span>
                      </button>
                    ) : owned ? (
                      <button
                        type="button"
                        onClick={() => onEquipShifter(shifter.id)}
                        className="w-full rounded-lg border border-stone-600 bg-stone-800 py-2 font-display text-xs font-bold text-stone-100 transition-colors hover:bg-stone-700"
                      >
                        Equip {shifter.name}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyShifter(shifter.id)}
                        className={`w-full rounded-lg py-2 font-display text-xs font-bold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                            : 'cursor-not-allowed border border-stone-800 bg-stone-900 text-stone-500'
                        }`}
                      >
                        {canAfford
                          ? `Unlock & Equip · ${shifter.cost} CR`
                          : `Need ${shifter.cost - credits} More CR`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
