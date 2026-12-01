import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShifterShopModal } from './components/ShifterShopModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { OdmGameEngine } from './game/engine';
import {
  DifficultyLevel,
  GraphicsQuality,
  HudSnapshot,
  MissionMode,
  RegimentId,
  ShifterId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  missionMode: 'district',
  regiment: 'survey',
  pointerLocked: false,
  health: 100,
  maxHealth: 100,
  gas: 100,
  maxGas: 100,
  bladeDurability: 100,
  spareBlades: 4,
  maxSpareBlades: 4,
  bladesBroken: false,
  speedKmh: 0,
  leftHooked: false,
  rightHooked: false,
  canHookLeft: false,
  canHookRight: false,
  hookTargetDistance: null,
  hookTargetIsTitan: false,
  nearResupply: false,
  resupplyCooldown: 0,
  wave: 1,
  maxWaves: 5,
  titansRemaining: 0,
  kills: 0,
  napeKills: 0,
  combo: 0,
  score: 0,
  highScore: 0,
  credits: 300,
  sessionCreditsEarned: 0,
  ownedShifters: [],
  equippedShifter: null,
  serumVials: 0,
  isShifted: false,
  shiftForm: null,
  shiftTimeLeft: 0,
  shiftMaxTime: 28,
  shiftCharge: 100,
  maxSpeedReached: 0,
  bannerMessage: null,
  bannerTone: 'info',
  damageFlash: 0,
  slashFlash: 0,
  dangerAngleRad: null,
  nearestTitanDist: null,
  isBoosting: false,
  napeInStrikeRange: false,
  objectiveTitle: 'Shiganshina Defense',
  objectiveDetail: 'Wave 1/5',
  checkpointDistance: null,
  bossName: null,
  bossHp: 0,
  bossMaxHp: 1,
  castleHp: null,
  castleMaxHp: 500,
  castleUnderAttack: false,
  grabbedByTitan: false,
  grabProgress: 0,
  grabEscapePct: 0,
  isDevoured: false,
  civiliansRescued: 0,
  civiliansTotal: 0,
  killFeed: [],
  radarBlips: [],
  screenMarkers: [],
};

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<OdmGameEngine | null>(null);
  const pausedByShopRef = useRef(false);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [regiment, setRegiment] = useState<RegimentId>('survey');
  const [missionMode, setMissionMode] = useState<MissionMode>('district');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('veteran');
  const [quality, setQuality] = useState<GraphicsQuality>('high');
  const [muted, setMuted] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState(() =>
    typeof window !== 'undefined'
      ? 'ontouchstart' in window || navigator.maxTouchPoints > 0
      : false
  );
  const [showControls, setShowControls] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new OdmGameEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      () => {
        setContextLost(true);
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectRegiment = useCallback((nextRegiment: RegimentId) => {
    setRegiment(nextRegiment);
    engineRef.current?.previewRegiment(nextRegiment);
  }, []);

  const handleSelectMission = useCallback((nextMode: MissionMode) => {
    setMissionMode(nextMode);
    engineRef.current?.previewMissionMode(nextMode);
  }, []);

  const handleSelectQuality = useCallback((nextQuality: GraphicsQuality) => {
    setQuality(nextQuality);
    engineRef.current?.setGraphicsQuality(nextQuality);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleDeploy = useCallback(() => {
    setShowControls(false);
    setShopOpen(false);
    pausedByShopRef.current = false;
    engineRef.current?.startNewGame(difficulty, quality, missionMode, regiment);
  }, [difficulty, quality, missionMode, regiment]);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (hud.phase === 'playing') {
      engine.setPaused(true);
    } else if (hud.phase === 'paused') {
      engine.setPaused(false);
    }
  }, [hud.phase]);

  const handleOpenShop = useCallback(() => {
    if (hud.phase === 'playing') {
      pausedByShopRef.current = true;
      engineRef.current?.setPaused(true);
    }
    setShopOpen(true);
  }, [hud.phase]);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
    if (pausedByShopRef.current) {
      pausedByShopRef.current = false;
      engineRef.current?.setPaused(false);
    }
  }, []);

  const handleReturnMenu = useCallback(() => {
    setShowControls(false);
    setShopOpen(false);
    pausedByShopRef.current = false;
    engineRef.current?.returnToMenu();
  }, []);

  const handleBuyShifter = useCallback((id: ShifterId) => {
    engineRef.current?.buyShifter(id);
  }, []);

  const handleEquipShifter = useCallback((id: ShifterId | null) => {
    engineRef.current?.equipShifter(id);
  }, []);

  const handleBuySerumVial = useCallback(() => {
    engineRef.current?.buySerumVial();
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualMove(x, y);
  }, []);

  const handleTouchLook = useCallback((dx: number, dy: number) => {
    engineRef.current?.addCameraLook(dx, dy);
  }, []);

  const handleTouchAction = useCallback(
    (
      action: 'grapple' | 'boost' | 'slash' | 'reload' | 'resupply' | 'shift',
      active: boolean
    ) => {
      engineRef.current?.setTouchAction(action, active);
    },
    []
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-stone-950 select-none">
      {/* Three.js WebGL Viewport */}
      <div ref={containerRef} className="fixed inset-0 z-0" />

      {/* Title Briefing or Active Combat HUD */}
      {hud.phase === 'menu' ? (
        <TitleScreen
          regiment={regiment}
          missionMode={missionMode}
          difficulty={difficulty}
          quality={quality}
          highScore={hud.highScore}
          credits={hud.credits}
          equippedShifter={hud.equippedShifter}
          muted={muted}
          touchEnabled={touchEnabled}
          onSelectRegiment={handleSelectRegiment}
          onSelectMission={handleSelectMission}
          onSelectDifficulty={setDifficulty}
          onSelectQuality={handleSelectQuality}
          onToggleMute={handleToggleMute}
          onToggleTouch={() => setTouchEnabled((v) => !v)}
          onOpenShop={handleOpenShop}
          onDeploy={handleDeploy}
        />
      ) : (
        <GameHud
          hud={hud}
          muted={muted}
          touchEnabled={touchEnabled}
          showControls={showControls}
          onToggleMute={handleToggleMute}
          onToggleTouch={() => setTouchEnabled((v) => !v)}
          onToggleControls={() => setShowControls((v) => !v)}
          onPauseToggle={handlePauseToggle}
          onOpenShop={handleOpenShop}
          onRestart={handleDeploy}
          onReturnMenu={handleReturnMenu}
        />
      )}

      {/* Multi-Touch Controls Overlay */}
      {hud.phase === 'playing' && touchEnabled && !shopOpen && (
        <TouchControls
          hud={hud}
          onMove={handleTouchMove}
          onLook={handleTouchLook}
          onAction={handleTouchAction}
        />
      )}

      {/* Titan Shifter Armory Modal */}
      <ShifterShopModal
        isOpen={shopOpen}
        credits={hud.credits}
        ownedShifters={hud.ownedShifters}
        equippedShifter={hud.equippedShifter}
        serumVials={hud.serumVials}
        onBuyShifter={handleBuyShifter}
        onEquipShifter={handleEquipShifter}
        onBuySerumVial={handleBuySerumVial}
        onClose={handleCloseShop}
      />

      {/* Offline Status Badge */}
      <OfflineIndicator />

      {/* WebGL Context Lost Recovery */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/90 p-4">
          <div className="w-full max-w-sm rounded-xl border border-red-500/60 bg-stone-900 p-5 text-center shadow-2xl">
            <h2 className="font-display text-lg font-bold text-red-300">
              Graphics Context Interrupted
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-stone-300">
              Your device paused WebGL rendering. Reload to restore the 3D battlefield.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-lg bg-amber-500 py-2.5 font-display text-xs font-bold text-stone-950 transition-colors hover:bg-amber-400"
            >
              Reload Battlefield
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
