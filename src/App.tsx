import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { ShifterShopModal } from './components/ShifterShopModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { OdmGameEngine } from './game/engine';
import {
  DifficultyLevel,
  GraphicsQuality,
  HudSnapshot,
  MissionMode,
  RegimentId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'menu',
  missionMode: 'expedition',
  regiment: 'survey',
  pointerLocked: false,
  health: 100,
  maxHealth: 100,
  gas: 100,
  maxGas: 100,
  bladeDurability: 100,
  spareBlades: 4,
  maxSpareBlades: 5,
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
  objectiveTitle: 'Wave 1/5',
  objectiveDetail: 'Defend Sector',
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
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OdmGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [missionMode, setMissionMode] = useState<MissionMode>('expedition');
  const [regiment, setRegiment] = useState<RegimentId>('survey');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('veteran');
  const [quality, setQuality] = useState<GraphicsQuality>('high');
  const [touchEnabled, setTouchEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });
  const [muted, setMuted] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new OdmGameEngine(
      container,
      (snapshot) => setHud(snapshot),
      () => setContextLost(true)
    );
    engine.previewMissionMode(missionMode);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMission = (mode: MissionMode) => {
    setMissionMode(mode);
    engineRef.current?.previewMissionMode(mode);
  };

  const handleSelectRegiment = (nextRegiment: RegimentId) => {
    setRegiment(nextRegiment);
    engineRef.current?.previewRegiment(nextRegiment);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  const handleSelectQuality = (q: GraphicsQuality) => {
    setQuality(q);
    engineRef.current?.setGraphicsQuality(q);
  };

  const handleDeploy = () => {
    setShowControls(false);
    engineRef.current?.startNewGame(difficulty, quality, missionMode, regiment);
  };

  const handlePauseToggle = () => {
    const isPaused = hud.phase === 'paused';
    engineRef.current?.setPaused(!isPaused);
  };

  const handleReturnMenu = () => {
    setShowControls(false);
    engineRef.current?.returnToMenu();
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-stone-950">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-stone-700 bg-stone-900 p-6">
            <h2 className="font-display text-xl font-bold text-stone-100">
              Graphics Context Interrupted
            </h2>
            <p className="mt-2 text-sm text-stone-400">
              Reload the page to reinitialize the 3D WebGL arena.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-amber-500 px-5 py-2 text-sm font-bold text-stone-950 hover:bg-amber-400"
            >
              Reload Arena
            </button>
          </div>
        </div>
      )}

      {hud.phase === 'menu' ? (
        <TitleScreen
          missionMode={missionMode}
          regiment={regiment}
          difficulty={difficulty}
          quality={quality}
          touchEnabled={touchEnabled}
          highScore={hud.highScore}
          credits={hud.credits}
          equippedShifter={hud.equippedShifter}
          muted={muted}
          onSelectMission={handleSelectMission}
          onSelectRegiment={handleSelectRegiment}
          onSelectDifficulty={setDifficulty}
          onSelectQuality={handleSelectQuality}
          onToggleTouch={() => setTouchEnabled((v) => !v)}
          onToggleMute={handleToggleMute}
          onOpenShop={() => setShopOpen(true)}
          onDeploy={handleDeploy}
        />
      ) : (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            touchEnabled={touchEnabled}
            showControls={showControls}
            onToggleMute={handleToggleMute}
            onToggleTouch={() => setTouchEnabled((v) => !v)}
            onToggleControls={() => setShowControls((v) => !v)}
            onPauseToggle={handlePauseToggle}
            onOpenShop={() => setShopOpen(true)}
            onRestart={handleDeploy}
            onReturnMenu={handleReturnMenu}
          />
          {touchEnabled && hud.phase === 'playing' && (
            <TouchControls
              hud={hud}
              onMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
              onLook={(dx, dy) => engineRef.current?.addCameraLook(dx, dy)}
              onAction={(action, active) =>
                engineRef.current?.setTouchAction(action, active)
              }
            />
          )}
        </>
      )}
      <ShifterShopModal
        open={shopOpen}
        credits={hud.credits}
        ownedShifters={hud.ownedShifters}
        equippedShifter={hud.equippedShifter}
        serumVials={hud.serumVials}
        onClose={() => setShopOpen(false)}
        onBuyShifter={(id) => engineRef.current?.buyShifter(id)}
        onEquipShifter={(id) => engineRef.current?.equipShifter(id)}
        onBuySerumVial={() => engineRef.current?.buySerumVial()}
      />
      <OfflineIndicator />
    </main>
  );
}
