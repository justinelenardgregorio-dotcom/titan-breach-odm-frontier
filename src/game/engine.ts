import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundEngine } from './audio';
import {
  CivilianInstance,
  createCivilianModel,
  createScoutModel,
  createTitanModel,
  ScoutRig,
  TitanInstance,
  updateScoutRegimentAppearance,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BoxCollider,
  DIFFICULTY_PRESETS,
  DifficultyLevel,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  KillFeedEntry,
  KillMethod,
  MissionMode,
  REGIMENT_PRESETS,
  RegimentId,
  SERUM_VIAL_COST,
  SHIFTER_CATALOG,
  ShifterConfig,
  ShifterId,
  TitanVariant,
} from './types';
import { buildDistrictWorld, DistrictWorld } from './world';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _pVel = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface HookState {
  active: boolean;
  anchor: THREE.Vector3;
  attachedTitan: TitanInstance | null;
  attachedLocalOffset: THREE.Vector3;
  cableMesh: THREE.Mesh;
  hookTipMesh: THREE.Mesh;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  size: number;
  color: THREE.Color;
}

function disposeObjectTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          m.dispose();
        }
      }
    }
  });
}

function rayIntersectAABB(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  box: BoxCollider,
  maxDist: number
): number | null {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dir.x) < 1e-6) {
    if (origin.x < box.minX || origin.x > box.maxX) return null;
  } else {
    const inv = 1 / dir.x;
    let t1 = (box.minX - origin.x) * inv;
    let t2 = (box.maxX - origin.x) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.y) < 1e-6) {
    if (origin.y < box.minY || origin.y > box.maxY) return null;
  } else {
    const inv = 1 / dir.y;
    let t1 = (box.minY - origin.y) * inv;
    let t2 = (box.maxY - origin.y) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.z) < 1e-6) {
    if (origin.z < box.minZ || origin.z > box.maxZ) return null;
  } else {
    const inv = 1 / dir.z;
    let t1 = (box.minZ - origin.z) * inv;
    let t2 = (box.maxZ - origin.z) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin > 0.5 ? tmin : null;
}

function rayIntersectSphere(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  center: THREE.Vector3,
  radius: number,
  maxDist: number
): number | null {
  _v1.subVectors(origin, center);
  const b = _v1.dot(dir);
  const c = _v1.dot(_v1) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t > 0.8 && t <= maxDist) return t;
  return null;
}

export class OdmGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private worldGroup: THREE.Group;
  private world: DistrictWorld;
  private scout: ScoutRig;
  private sound = new SoundEngine();
  private sunLight: THREE.DirectionalLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLost?: () => void;

  // Loop & pacing
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;
  private hitStopTimer = 0;
  private hudEmitAccum = 0;

  // State
  private phase: GamePhase = 'menu';
  private missionMode: MissionMode = 'district';
  private regiment: RegimentId = 'survey';
  private difficulty: DifficultyLevel = 'veteran';
  private quality: GraphicsQuality = 'high';
  private pointerLocked = false;
  private dragLooking = false;
  private manualLookCooldown = 0;
  private keys: Record<string, boolean> = {};

  // Virtual touch / mobile input state
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private touchBoostActive = false;
  private touchGrappleActive = false;

  // Player physics & stats
  private playerPos = new THREE.Vector3(0, 0, 42);
  private playerVel = new THREE.Vector3();
  private playerGrounded = true;
  private cameraYaw = 0;
  private cameraPitch = 0.16;
  private cameraPos = new THREE.Vector3(0, 6, 52);
  private cameraLookTarget = new THREE.Vector3(0, 2, 42);
  private cameraRoll = 0;
  private cameraShake = 0;

  private health = 100;
  private maxHealth = 100;
  private gas = 100;
  private maxGas = 100;
  private bladeDurability = 100;
  private spareBlades = 4;
  private maxSpareBlades = 4;
  private slashCooldown = 0;
  private slashAnimTimer = 0;
  private reloadCooldown = 0;
  private invulnTimer = 0;
  private damageFlash = 0;
  private slashFlash = 0;

  // Progression & Expedition / Castle Siege
  private wave = 1;
  private maxWaves = 5;
  private expeditionStage = 1;
  private bossTitan: TitanInstance | null = null;
  private castleHp = 0;
  private castleMaxHp = 500;
  private castleUnderAttackTimer = 0;
  private kills = 0;
  private napeKills = 0;
  private combo = 0;
  private comboTimer = 0;
  private score = 0;
  private highScore = 0;
  private maxSpeedReached = 0;
  private waveTransitionTimer = 0;

  // Banner
  private bannerMessage: string | null = null;
  private bannerTone: HudSnapshot['bannerTone'] = 'info';
  private bannerTimer = 0;

  // Hooks
  private leftHook: HookState;
  private rightHook: HookState;
  private aimTargetPoint = new THREE.Vector3();
  private aimTargetDist: number | null = null;
  private aimTargetTitan: TitanInstance | null = null;

  // Titans & Particles
  private titans: TitanInstance[] = [];
  private nextTitanId = 1;
  private particlePool: Particle[] = [];
  private particleInstanced: THREE.InstancedMesh;
  private maxParticles = 480;

  // Kill Feed, Civilians & Titan Grab / Devour
  private killFeed: KillFeedEntry[] = [];
  private nextKillFeedId = 1;
  private civilians: CivilianInstance[] = [];
  private nextCivilianId = 1;
  private civiliansRescued = 0;
  private civiliansTotal = 0;
  private grabbedByTitan: TitanInstance | null = null;
  private grabTimer = 0;
  private grabStruggle = 0;
  private isDevoured = false;
  private devourHoldTimer = 0;

  // Shifter Shop & Playable Titan Transformation
  private credits = 300;
  private sessionCreditsEarned = 0;
  private ownedShifters: ShifterId[] = [];
  private equippedShifter: ShifterId | null = null;
  private serumVials = 0;
  private isShifted = false;
  private shiftForm: ShifterId | null = null;
  private shiftTimeLeft = 0;
  private shiftMaxTime = 28;
  private shiftCharge = 100;
  private playerTitanRig: TitanInstance | null = null;
  private shiftPunchParity = 1;
  private shiftLightningMesh: THREE.Mesh;
  private shiftLightningTimer = 0;
  private shiftStepAccum = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLost?: () => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLost = onContextLost;

    try {
      const saved = localStorage.getItem('titan_breach_highscore');
      if (saved) this.highScore = parseInt(saved, 10) || 0;
      const savedCredits = localStorage.getItem('titan_breach_credits');
      if (savedCredits !== null) {
        const parsed = parseInt(savedCredits, 10);
        if (!Number.isNaN(parsed)) this.credits = Math.max(0, parsed);
      }
      const savedOwned = localStorage.getItem('titan_breach_shifters');
      if (savedOwned) {
        const parsed = JSON.parse(savedOwned);
        if (Array.isArray(parsed)) {
          this.ownedShifters = parsed.filter((x): x is ShifterId =>
            SHIFTER_CATALOG.some((s) => s.id === x)
          );
        }
      }
      const savedEquip = localStorage.getItem('titan_breach_equipped_shifter');
      if (savedEquip && this.ownedShifters.includes(savedEquip as ShifterId)) {
        this.equippedShifter = savedEquip as ShifterId;
      }
      const savedVials = localStorage.getItem('titan_breach_serum_vials');
      if (savedVials !== null) {
        const parsedV = parseInt(savedVials, 10);
        if (!Number.isNaN(parsedV)) this.serumVials = Math.max(0, Math.min(3, parsedV));
      }
    } catch {
      // ignore storage access issues
    }

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x52393d);
    this.scene.fog = new THREE.FogExp2(0x8b5748, 0.0024);

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(75, aspect, 0.15, 860);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemi = new THREE.HemisphereLight(0x9ab8d9, 0x4f3a2e, 0.74);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffdfb8, 2.35);
    this.sunLight.position.set(110, 145, -135);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 360;
    const d = 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-90, 65, 100);
    this.scene.add(rimLight);

    if (!this.isSoftwareGl) {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.world = buildDistrictWorld(this.worldGroup as unknown as THREE.Scene, this.textures, 'district');

    this.scout = createScoutModel(this.regiment, this.textures);
    this.scout.root.position.copy(this.playerPos);
    this.scene.add(this.scout.root);

    const makeHook = (colorHex: number): HookState => {
      const cableGeo = new THREE.CylinderGeometry(0.034, 0.034, 1, 6);
      cableGeo.translate(0, 0.5, 0);
      cableGeo.rotateX(Math.PI / 2);
      const cableMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        metalness: 0.9,
        roughness: 0.2,
      });
      const cableMesh = new THREE.Mesh(cableGeo, cableMat);
      cableMesh.visible = false;
      this.scene.add(cableMesh);

      const tipGeo = new THREE.OctahedronGeometry(0.28, 0);
      const tipMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.9,
        metalness: 0.6,
        roughness: 0.25,
      });
      const hookTipMesh = new THREE.Mesh(tipGeo, tipMat);
      hookTipMesh.visible = false;
      this.scene.add(hookTipMesh);

      return {
        active: false,
        anchor: new THREE.Vector3(),
        attachedTitan: null,
        attachedLocalOffset: new THREE.Vector3(),
        cableMesh,
        hookTipMesh,
      };
    };
    this.leftHook = makeHook(0x38bdf8);
    this.rightHook = makeHook(0xf59e0b);

    const partGeo = new THREE.IcosahedronGeometry(0.45, 1);
    const partMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, this.maxParticles);
    this.particleInstanced.frustumCulled = false;
    this.scene.add(this.particleInstanced);

    const boltGeo = new THREE.CylinderGeometry(1.1, 2.4, 95, 10, 1, true);
    boltGeo.translate(0, 47.5, 0);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.shiftLightningMesh = new THREE.Mesh(boltGeo, boltMat);
    this.shiftLightningMesh.visible = false;
    this.scene.add(this.shiftLightningMesh);

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particlePool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      this.particleInstanced.setMatrixAt(i, zeroMat);
      this.particleInstanced.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;

    this.spawnWaveTitans(1, 2);
    if (this.missionMode === 'district') {
      this.spawnDistrictCivilians(3);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private safeRequestPointerLock(): void {
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown;
      if (
        maybePromise &&
        typeof (maybePromise as Promise<void>).catch === 'function'
      ) {
        (maybePromise as Promise<void>).catch(() => {});
      }
    } catch {
      // pointer lock is optional in iframes
    }
  }

  private safeExitPointerLock(): void {
    try {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
  }

  private rebuildWorld(mode: MissionMode): void {
    if (this.world.mode === mode) return;
    this.world.dispose();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.world = buildDistrictWorld(this.worldGroup as unknown as THREE.Scene, this.textures, mode);
    const isExterior = mode !== 'district';
    this.scene.fog = new THREE.FogExp2(
      isExterior ? 0x6c624d : 0x8b5748,
      isExterior ? 0.0022 : 0.0024
    );
  }

  public previewMissionMode(mode: MissionMode): void {
    if (this.phase !== 'menu') return;
    this.missionMode = mode;
    this.rebuildWorld(mode);
    this.clearTitans();
    this.clearCivilians();
    this.spawnWaveTitans(1, 2);
    if (mode === 'district') {
      this.spawnDistrictCivilians(3);
    }
  }

  public previewRegiment(regiment: RegimentId): void {
    this.regiment = regiment;
    updateScoutRegimentAppearance(this.scout, regiment, this.textures);
    this.emitHud();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleWindowBlur = (): void => {
    this.keys = {};
    this.dragLooking = false;
    this.touchBoostActive = false;
    this.touchGrappleActive = false;
    this.releaseHook('left');
    this.releaseHook('right');
    this.sound.updateGasBoost(false, 0);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost?.();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.quality === 'high' ? Math.min(window.devicePixelRatio, 2) : 1);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();

    if (!this.pointerLocked && !('ontouchstart' in window)) {
      this.safeRequestPointerLock();
      this.dragLooking = true;
    }

    if (e.button === 0) {
      this.triggerSlash();
    } else if (e.button === 2) {
      this.fireSmartHooks(true);
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    this.dragLooking = false;
    if (e.button === 2) {
      this.releaseHook('left');
      this.releaseHook('right');
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (!this.pointerLocked && !this.dragLooking) return;
    this.addCameraLook(e.movementX * 0.0023, e.movementY * 0.0023);
  };

  // Public Touch / Mobile API
  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addCameraLook(dx: number, dy: number): void {
    this.cameraYaw -= dx;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy, -0.85, 1.12);
    this.manualLookCooldown = 1.25;
  }

  public setTouchAction(
    action: 'grapple' | 'boost' | 'slash' | 'reload' | 'resupply' | 'shift',
    active: boolean
  ): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (action === 'shift' && active) {
      this.triggerTitanShift();
      return;
    }
    if (action === 'grapple') {
      if (this.grabbedByTitan && !this.isDevoured) {
        if (active) this.addGrabStruggle(26);
        return;
      }
      if (this.isShifted) {
        if (active && this.playerGrounded) {
          this.playerVel.y = 18;
          this.playerGrounded = false;
        }
        return;
      }
      this.touchGrappleActive = active;
      if (active) {
        if (this.playerGrounded) {
          this.playerVel.y = 13.5;
          this.playerGrounded = false;
        }
        this.fireSmartHooks(true);
      } else {
        this.releaseHook('left');
        this.releaseHook('right');
      }
    } else if (action === 'boost') {
      if (this.grabbedByTitan && !this.isDevoured) {
        if (active) this.addGrabStruggle(28);
        return;
      }
      this.touchBoostActive = active;
    } else if (action === 'slash' && active) {
      this.triggerSlash();
    } else if (action === 'reload' && active) {
      this.reloadBlades();
    } else if (action === 'resupply' && active) {
      this.tryResupply(true);
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;

    if (e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.setPaused(true);
      } else if (this.phase === 'paused') {
        this.setPaused(false);
      }
      return;
    }

    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (e.repeat) return;

    if (e.code === 'KeyT') {
      this.triggerTitanShift();
      return;
    }

    if (this.grabbedByTitan && !this.isDevoured) {
      if (
        e.code === 'Space' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyK' ||
        e.code === 'KeyE'
      ) {
        this.addGrabStruggle(26);
        return;
      }
      if (e.code === 'KeyF' || e.code === 'KeyJ') {
        this.triggerSlash();
        return;
      }
    }

    if (e.code === 'KeyQ') {
      if (!this.isShifted) this.fireHook('left');
    } else if (e.code === 'KeyE') {
      if (!this.isShifted) this.fireSmartHooks(true);
    } else if (e.code === 'Space') {
      if (this.playerGrounded) {
        this.playerVel.y = this.isShifted ? 18 : 14.5;
        this.playerGrounded = false;
      } else if (!this.isShifted) {
        this.fireSmartHooks(true);
      }
    } else if (e.code === 'KeyF' || e.code === 'KeyJ') {
      this.triggerSlash();
    } else if (e.code === 'KeyR') {
      if (!this.isShifted) this.reloadBlades();
    } else if (e.code === 'KeyG') {
      this.tryResupply(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'KeyQ') {
      this.releaseHook('left');
    } else if (e.code === 'KeyE') {
      this.releaseHook('left');
      this.releaseHook('right');
    } else if (e.code === 'Space' && !this.keys['KeyE']) {
      this.releaseHook('left');
      this.releaseHook('right');
    }
  };

  public startNewGame(
    difficulty: DifficultyLevel,
    quality: GraphicsQuality,
    missionMode: MissionMode,
    regiment: RegimentId = 'survey'
  ): void {
    this.sound.unlock();
    this.difficulty = difficulty;
    this.missionMode = missionMode;
    this.regiment = regiment;
    updateScoutRegimentAppearance(this.scout, regiment, this.textures);
    this.setGraphicsQuality(quality);
    this.rebuildWorld(missionMode);

    const cfg = DIFFICULTY_PRESETS[difficulty];
    const reg = REGIMENT_PRESETS[regiment];
    this.maxWaves = missionMode === 'expedition' ? 3 : cfg.waves;
    this.wave = 1;
    this.expeditionStage = 1;
    this.bossTitan = null;
    this.kills = 0;
    this.napeKills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.score = 0;
    this.sessionCreditsEarned = 0;
    this.maxSpeedReached = 0;

    this.maxHealth = 100 + reg.bonusHealth;
    this.health = this.maxHealth;
    this.gas = 100;
    this.maxGas = 100;
    this.bladeDurability = 100;
    this.spareBlades = cfg.startingSpares + reg.bonusSpares;
    this.maxSpareBlades = this.spareBlades + 1;
    this.scout.root.visible = true;
    this.scout.leftBlade.visible = true;
    this.scout.rightBlade.visible = true;
    if (this.playerTitanRig) {
      this.scene.remove(this.playerTitanRig.root);
      disposeObjectTree(this.playerTitanRig.root);
      this.playerTitanRig = null;
    }
    this.isShifted = false;
    this.shiftForm = null;
    this.shiftTimeLeft = 0;
    this.shiftCharge = 100;
    this.shiftLightningMesh.visible = false;
    this.shiftLightningTimer = 0;
    this.killFeed = [];
    this.grabbedByTitan = null;
    this.grabTimer = 0;
    this.grabStruggle = 0;
    this.isDevoured = false;
    this.devourHoldTimer = 0;
    this.civiliansRescued = 0;
    this.civiliansTotal = 0;
    this.clearCivilians();

    this.castleMaxHp = 500;
    this.castleHp = missionMode === 'district' ? 0 : this.castleMaxHp;
    this.castleUnderAttackTimer = 0;

    if (missionMode === 'expedition') {
      this.playerPos.set(0, 0, 165);
    } else if (missionMode === 'castle') {
      this.playerPos.set(0, 0, 32);
    } else {
      this.playerPos.set(0, 0, 38);
    }
    this.playerVel.set(0, 0, 0);
    this.playerGrounded = true;
    this.cameraYaw = 0;
    this.cameraPitch = 0.14;
    this.invulnTimer = 1.5;
    this.damageFlash = 0;
    this.keys = {};
    this.dragLooking = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.touchBoostActive = false;
    this.touchGrappleActive = false;
    this.releaseHook('left');
    this.releaseHook('right');

    this.world.resupplyStations.forEach((s) => {
      s.cooldown = 0;
    });
    this.world.checkpoints.forEach((cp) => {
      cp.reached = false;
      (cp.pillarMesh.material as THREE.MeshBasicMaterial).color.setHex(0xfbbf24);
    });

    this.clearTitans();
    if (missionMode === 'expedition') {
      this.spawnExpeditionStage(1);
      this.showBanner('57TH EXPEDITION: EXPLORE THE WILDERNESS TO ALPHA CAMP', 'info', 3.4);
    } else if (missionMode === 'castle') {
      this.spawnWaveTitans(1);
      this.showBanner('WAVE 1 — PROTECT UTGARD CASTLE FROM THE TITAN SIEGE!', 'warn', 3.4);
    } else {
      this.spawnWaveTitans(1);
      this.spawnDistrictCivilians(8);
      this.showBanner('WAVE 1 — DEFEND THE DISTRICT & RESCUE CIVILIANS!', 'info', 3.2);
    }

    this.phase = 'playing';

    if (!('ontouchstart' in window)) {
      this.safeRequestPointerLock();
    }
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    if (paused) {
      this.keys = {};
      this.dragLooking = false;
      this.releaseHook('left');
      this.releaseHook('right');
      this.touchBoostActive = false;
      this.touchGrappleActive = false;
      this.sound.updateGasBoost(false, 0);
      this.safeExitPointerLock();
    } else if (!('ontouchstart' in window)) {
      this.safeRequestPointerLock();
    }
    this.emitHud();
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.keys = {};
    this.dragLooking = false;
    this.scout.root.visible = true;
    if (this.playerTitanRig) {
      this.scene.remove(this.playerTitanRig.root);
      disposeObjectTree(this.playerTitanRig.root);
      this.playerTitanRig = null;
    }
    this.isShifted = false;
    this.shiftForm = null;
    this.shiftTimeLeft = 0;
    this.shiftLightningMesh.visible = false;
    this.shiftLightningTimer = 0;
    this.grabbedByTitan = null;
    this.grabTimer = 0;
    this.grabStruggle = 0;
    this.isDevoured = false;
    this.devourHoldTimer = 0;
    this.killFeed = [];
    this.releaseHook('left');
    this.releaseHook('right');
    this.touchBoostActive = false;
    this.touchGrappleActive = false;
    this.sound.updateGasBoost(false, 0);
    this.safeExitPointerLock();
    this.clearTitans();
    this.clearCivilians();
    this.spawnWaveTitans(1, 2);
    if (this.missionMode === 'district') {
      this.spawnDistrictCivilians(3);
    }
    this.emitHud();
  }

  private saveShopState(): void {
    try {
      localStorage.setItem('titan_breach_credits', String(this.credits));
      localStorage.setItem('titan_breach_shifters', JSON.stringify(this.ownedShifters));
      localStorage.setItem(
        'titan_breach_equipped_shifter',
        this.equippedShifter ?? ''
      );
      localStorage.setItem('titan_breach_serum_vials', String(this.serumVials));
    } catch {
      // ignore
    }
  }

  private awardCredits(amount: number): void {
    if (amount <= 0) return;
    this.credits += amount;
    this.sessionCreditsEarned += amount;
    this.saveShopState();
  }

  public buyShifter(id: ShifterId): boolean {
    const item = SHIFTER_CATALOG.find((s) => s.id === id);
    if (!item) return false;
    if (this.ownedShifters.includes(id)) {
      this.equippedShifter = id;
      this.saveShopState();
      this.emitHud();
      return true;
    }
    if (this.credits < item.cost) return false;
    this.credits -= item.cost;
    this.ownedShifters.push(id);
    this.equippedShifter = id;
    this.sound.playResupply();
    this.saveShopState();
    this.emitHud();
    return true;
  }

  public equipShifter(id: ShifterId | null): void {
    if (id !== null && !this.ownedShifters.includes(id)) return;
    this.equippedShifter = id;
    this.saveShopState();
    this.emitHud();
  }

  public buySerumVial(): boolean {
    if (this.serumVials >= 3 || this.credits < SERUM_VIAL_COST) return false;
    this.credits -= SERUM_VIAL_COST;
    this.serumVials++;
    this.sound.playResupply();
    this.saveShopState();
    this.emitHud();
    return true;
  }

  private getActiveShifterConfig(): ShifterConfig | null {
    const id = this.shiftForm ?? this.equippedShifter;
    if (!id) return null;
    return SHIFTER_CATALOG.find((s) => s.id === id) ?? null;
  }

  public triggerTitanShift(): void {
    if (this.phase !== 'playing' || this.isDevoured) return;
    if (this.isShifted) {
      this.endTitanShift(true);
      return;
    }
    if (!this.equippedShifter) {
      this.showBanner('NO SHIFTER EQUIPPED — BUY ONE IN THE SHIFTER SHOP!', 'warn', 2.4);
      return;
    }
    const cfg = SHIFTER_CATALOG.find((s) => s.id === this.equippedShifter);
    if (!cfg) return;

    if (this.shiftCharge >= 100) {
      this.shiftCharge = 0;
    } else if (this.serumVials > 0) {
      this.serumVials--;
      this.saveShopState();
    } else {
      this.showBanner(
        `SHIFTER RECHARGING (${Math.round(this.shiftCharge)}%) — SLAY TITANS OR USE SERUM VIAL`,
        'warn',
        2.2
      );
      return;
    }

    this.releaseHook('left');
    this.releaseHook('right');
    this.touchBoostActive = false;
    this.touchGrappleActive = false;
    this.sound.updateGasBoost(false, 0);

    if (this.grabbedByTitan) {
      this.grabbedByTitan.stunTimer = 3.2;
      this.grabbedByTitan = null;
      this.grabTimer = 0;
      this.grabStruggle = 0;
    }

    this.playerPos.y = Math.max(0, this.playerPos.y);
    if (this.playerPos.y > 0.2) this.playerPos.y = 0;
    this.playerGrounded = true;
    this.playerVel.set(0, 0, 0);

    if (this.playerTitanRig) {
      this.scene.remove(this.playerTitanRig.root);
      disposeObjectTree(this.playerTitanRig.root);
    }
    const rig = createTitanModel(9999, cfg.id, this.textures, this.playerPos);
    rig.napeRing.visible = false;
    rig.napeMesh.visible = false;
    rig.yaw = this.cameraYaw + Math.PI;
    rig.root.rotation.y = rig.yaw;
    this.scene.add(rig.root);

    this.playerTitanRig = rig;
    this.scout.root.visible = false;
    this.isShifted = true;
    this.shiftForm = cfg.id;
    this.shiftMaxTime = cfg.duration;
    this.shiftTimeLeft = cfg.duration;
    this.health = Math.min(this.maxHealth, this.health + 30);
    this.invulnTimer = 1.6;
    this.hitStopTimer = 0.08;
    this.cameraShake = 1.15;
    this.slashFlash = 0.9;
    this.shiftLightningMesh.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.shiftLightningMesh.visible = true;
    this.shiftLightningTimer = 0.55;

    this.sound.playTitanTransform();
    this.showBanner(`${cfg.name.toUpperCase()} TRANSFORMATION!`, 'crit', 2.8);

    const blastRadius = cfg.id === 'colossal' ? 42 : 20;
    const blastDmg = cfg.id === 'colossal' ? 240 : 85;
    for (let p = 0; p < 44; p++) {
      const ang = (p / 44) * Math.PI * 2;
      const spd = 8 + Math.random() * 18;
      _v3.set(Math.cos(ang) * spd, 4 + Math.random() * 14, Math.sin(ang) * spd);
      this.spawnParticle(
        _v2.set(this.playerPos.x, 2.5, this.playerPos.z),
        _v3,
        1.1 + Math.random() * 0.9,
        1.05,
        p % 3 === 0 ? 0xfef08a : 0xf1f5f9
      );
    }

    for (const enemy of this.titans) {
      if (!enemy.alive) continue;
      const d = this.playerPos.distanceTo(enemy.position);
      if (d <= blastRadius) {
        enemy.stunTimer = Math.max(enemy.stunTimer, 2.8);
        enemy.hp -= blastDmg;
        if (enemy.hp <= 0) {
          this.executeTitanNape(enemy, 'Titan Smash', cfg.name);
        }
      }
    }
    this.emitHud();
  }

  private endTitanShift(early: boolean): void {
    if (!this.isShifted) return;
    if (this.playerTitanRig) {
      this.scene.remove(this.playerTitanRig.root);
      disposeObjectTree(this.playerTitanRig.root);
      this.playerTitanRig = null;
    }
    this.isShifted = false;
    this.shiftForm = null;
    this.shiftTimeLeft = 0;
    this.scout.root.visible = true;
    this.playerPos.y = Math.max(this.playerPos.y, 6.5);
    this.playerVel.y = 14;
    this.playerGrounded = false;
    this.gas = Math.min(this.maxGas, this.gas + 35);
    this.invulnTimer = 1.2;

    for (let p = 0; p < 24; p++) {
      _v3.set((Math.random() - 0.5) * 14, 3 + Math.random() * 10, (Math.random() - 0.5) * 14);
      this.spawnParticle(this.playerPos, _v3, 1.0, 1.0, 0xf1f5f9);
    }
    this.sound.playResupply();
    this.showBanner(
      early ? 'EXITED TITAN FORM — ODM GEAR READY!' : 'TITAN SHIFT ENDED — BACK TO ODM GEAR!',
      'info',
      2.2
    );
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    if (!this.isSoftwareGl) {
      const pr = quality === 'high' ? Math.min(window.devicePixelRatio, 2) : 1;
      this.renderer.setPixelRatio(pr);
      this.renderer.shadowMap.enabled = quality === 'high';
      this.sunLight.castShadow = quality === 'high';
      if (this.composer) {
        this.composer.setPixelRatio(pr);
      }
      if (this.bloomPass) {
        this.bloomPass.enabled = quality === 'high';
      }
    }
  }

  private clearTitans(): void {
    for (const t of this.titans) {
      this.scene.remove(t.root);
      disposeObjectTree(t.root);
    }
    this.titans = [];
    this.bossTitan = null;
  }

  private clearCivilians(): void {
    for (const c of this.civilians) {
      this.scene.remove(c.root);
      disposeObjectTree(c.root);
    }
    this.civilians = [];
  }

  private spawnDistrictCivilians(count: number): void {
    const spots: Array<[number, number]> = [
      [-18, 22],
      [20, 26],
      [-34, -14],
      [34, -16],
      [-16, -42],
      [18, -44],
      [-52, 20],
      [52, 24],
      [-48, -48],
      [48, -50],
    ];
    for (let i = 0; i < count; i++) {
      const base = spots[i % spots.length];
      let sx = base[0] + ((i * 7) % 9) - 4;
      let sz = base[1] + ((i * 11) % 9) - 4;
      for (const b of this.world.colliders) {
        if (b.kind !== 'building' && b.kind !== 'tower') continue;
        if (sx > b.minX - 1.5 && sx < b.maxX + 1.5 && sz > b.minZ - 1.5 && sz < b.maxZ + 1.5) {
          sx = b.maxX + 2.6;
        }
      }
      const civ = createCivilianModel(this.nextCivilianId++, this.textures, new THREE.Vector3(sx, 0, sz));
      this.scene.add(civ.root);
      this.civilians.push(civ);
    }
    if (this.phase === 'playing' || count >= 5) {
      this.civiliansTotal += count;
    }
  }

  private pushKillFeed(
    regiment: RegimentId | 'titan',
    actor: string,
    target: string,
    method: KillMethod,
    scoreGain: number
  ): void {
    this.killFeed.unshift({
      id: this.nextKillFeedId++,
      regiment,
      actor,
      target,
      method,
      scoreGain,
      age: 0,
    });
    if (this.killFeed.length > 5) {
      this.killFeed.length = 5;
    }
  }

  private addGrabStruggle(amount: number): void {
    if (!this.grabbedByTitan || this.isDevoured) return;
    this.grabStruggle = Math.min(100, this.grabStruggle + amount);
    this.cameraShake = Math.max(this.cameraShake, 0.35);
    if (this.grabStruggle >= 100) {
      this.escapeTitanGrab();
    }
  }

  private escapeTitanGrab(): void {
    const titan = this.grabbedByTitan;
    this.grabbedByTitan = null;
    this.grabTimer = 0;
    this.grabStruggle = 0;
    this.invulnTimer = 1.6;
    if (titan) {
      titan.stunTimer = 2.6;
      titan.attackCooldown = 2.5;
      titan.jawGroup.rotation.x = 0.04;
      _v2.subVectors(this.playerPos, titan.position).setY(0).normalize();
      if (_v2.lengthSq() < 0.01) _v2.set(0, 0, 1);
      this.playerVel.set(_v2.x * 20, 17, _v2.z * 20);
      this.playerPos.addScaledVector(_v2, 2.2);
    } else {
      this.playerVel.set(0, 16, 16);
    }
    this.playerGrounded = false;
    this.sound.playSlash(false);
    this.showBanner('BROKE FREE FROM TITAN GRIP!', 'supply', 2.0);
  }

  private spawnExpeditionStage(stage: number): void {
    const mult = DIFFICULTY_PRESETS[this.difficulty].titanSpeedMult;
    if (stage === 1) {
      const spots: Array<[number, number, TitanVariant]> = [
        [-22, 85, 'normal'],
        [24, 65, 'normal'],
        [-52, 30, 'jaw'],
      ];
      for (const [x, z, variant] of spots) {
        const t = createTitanModel(this.nextTitanId++, variant, this.textures, new THREE.Vector3(x, 0, z));
        t.speed *= mult;
        this.scene.add(t.root);
        this.titans.push(t);
        if (t.isBoss) this.bossTitan = t;
      }
    } else if (stage === 2) {
      const spots: Array<[number, number, TitanVariant]> = [
        [0, -48, 'female'],
        [-32, -24, 'abnormal'],
        [38, -42, 'abnormal'],
        [52, -88, 'normal'],
      ];
      for (const [x, z, variant] of spots) {
        const t = createTitanModel(this.nextTitanId++, variant, this.textures, new THREE.Vector3(x, 0, z));
        t.speed *= mult;
        this.scene.add(t.root);
        this.titans.push(t);
        if (t.isBoss) this.bossTitan = t;
      }
    } else if (stage === 3) {
      const colossal = createTitanModel(
        this.nextTitanId++,
        'colossal',
        this.textures,
        new THREE.Vector3(0, 0, -195)
      );
      colossal.speed *= mult;
      this.scene.add(colossal.root);
      this.titans.push(colossal);
      this.bossTitan = colossal;

      const armored = createTitanModel(
        this.nextTitanId++,
        'armored',
        this.textures,
        new THREE.Vector3(-48, 0, -168)
      );
      armored.speed *= mult;
      this.scene.add(armored.root);
      this.titans.push(armored);

      const escort = createTitanModel(
        this.nextTitanId++,
        'abnormal',
        this.textures,
        new THREE.Vector3(52, 0, -165)
      );
      escort.speed *= mult;
      this.scene.add(escort.root);
      this.titans.push(escort);
    }
  }

  private spawnWaveTitans(waveNum: number, overrideCount?: number): void {
    const count = overrideCount ?? Math.min(9, 3 + waveNum * 2);
    const spawnSpots: Array<[number, number]> = [
      [-55, -110],
      [55, -110],
      [-112, -20],
      [112, -20],
      [0, -124],
      [-72, 110],
      [72, 110],
      [-115, 62],
      [115, 62],
    ];

    for (let i = 0; i < count; i++) {
      let variant: TitanVariant = 'normal';
      if (overrideCount === undefined) {
        if (waveNum >= 2 && i % 3 === 1) variant = 'abnormal';
        if (i === count - 1) {
          if (waveNum === 2) variant = 'jaw';
          else if (waveNum === 3) variant = 'female';
          else if (waveNum === 4) variant = this.maxWaves <= 4 ? 'colossal' : 'armored';
          else if (waveNum >= 5) variant = 'colossal';
        }
        if (waveNum === 4 && this.maxWaves <= 4 && i === count - 2) {
          variant = 'armored';
        } else if (waveNum >= 6 && i === count - 2) {
          variant = 'armored';
        }
      } else if (i === 1) {
        variant = 'armored';
      }

      const spot = spawnSpots[(i + waveNum * 2) % spawnSpots.length];
      const jitterX = ((i * 19) % 14) - 7;
      const jitterZ = ((i * 23) % 14) - 7;
      const pos = new THREE.Vector3(spot[0] + jitterX, 0, spot[1] + jitterZ);

      const titan = createTitanModel(
        this.nextTitanId++,
        variant,
        this.textures,
        pos
      );
      titan.speed *= DIFFICULTY_PRESETS[this.difficulty].titanSpeedMult;
      this.scene.add(titan.root);
      this.titans.push(titan);
      if (titan.isBoss) {
        this.bossTitan = titan;
      }
    }
  }

  private showBanner(msg: string, tone: HudSnapshot['bannerTone'], duration = 2.4): void {
    this.bannerMessage = msg;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private spawnParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    size: number,
    maxAge: number,
    colorHex: number
  ): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particlePool[i];
      if (!p.active) {
        p.active = true;
        p.pos.copy(pos);
        p.vel.copy(vel);
        p.age = 0;
        p.maxAge = maxAge;
        p.size = size;
        p.color.setHex(colorHex);
        return;
      }
    }
  }

  private computeAimRayAndTarget(): void {
    const maxRange = 132;
    _rayOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);

    let bestDist = maxRange + 1;
    let hitTitan: TitanInstance | null = null;

    for (const t of this.titans) {
      if (!t.alive) continue;
      const dTorso = rayIntersectSphere(_rayOrigin, _rayDir, t.torsoWorldPos, t.bodyRadius * 1.65, maxRange);
      if (dTorso !== null && dTorso < bestDist) {
        bestDist = dTorso;
        hitTitan = t;
      }
    }

    for (const box of this.world.colliders) {
      const dBox = rayIntersectAABB(_rayOrigin, _rayDir, box, maxRange);
      if (dBox !== null && dBox < bestDist) {
        bestDist = dBox;
        hitTitan = null;
      }
    }

    if (bestDist > maxRange) {
      let bestScore = Infinity;
      for (const t of this.titans) {
        if (!t.alive) continue;
        _v2.subVectors(t.napeWorldPos, _rayOrigin);
        const dist = _v2.length();
        if (dist > maxRange || dist < 3) continue;
        _v2.divideScalar(dist);
        const dot = _v2.dot(_rayDir);
        if (dot > 0.91) {
          const score = (1 - dot) * 320 + dist * 0.2;
          if (score < bestScore) {
            bestScore = score;
            bestDist = dist;
            hitTitan = t;
            this.aimTargetPoint.copy(t.napeWorldPos);
            this.aimTargetPoint.y += 1.8;
          }
        }
      }
      if (!hitTitan) {
        for (const box of this.world.colliders) {
          const anchorY = Math.min(box.maxY - 2.0, Math.max(box.minY + 6, box.maxY * 0.72));
          _v2.set(box.center.x, anchorY, box.center.z).sub(_rayOrigin);
          const dist = _v2.length();
          if (dist > maxRange || dist < 4) continue;
          _v2.divideScalar(dist);
          const dot = _v2.dot(_rayDir);
          if (dot > 0.92) {
            const score = (1 - dot) * 320 + dist * 0.14;
            if (score < bestScore) {
              bestScore = score;
              bestDist = dist;
              this.aimTargetPoint.set(box.center.x, anchorY, box.center.z);
            }
          }
        }
      }
    } else {
      if (hitTitan) {
        this.aimTargetPoint.copy(hitTitan.napeWorldPos).setY(hitTitan.napeWorldPos.y + 1.5);
      } else {
        this.aimTargetPoint.copy(_rayOrigin).addScaledVector(_rayDir, bestDist);
      }
    }

    if (bestDist <= maxRange) {
      this.aimTargetDist = bestDist;
      this.aimTargetTitan = hitTitan;
    } else {
      this.aimTargetDist = null;
      this.aimTargetTitan = null;
    }
  }

  private fireSmartHooks(dual: boolean): void {
    this.computeAimRayAndTarget();
    if (this.aimTargetDist === null) return;

    const assign = (hook: HookState, lateralOffset: number) => {
      hook.active = true;
      hook.anchor.copy(this.aimTargetPoint);
      if (!this.aimTargetTitan && lateralOffset !== 0) {
        this.camera.getWorldDirection(_camForward);
        _camRight.set(-_camForward.z, 0, _camForward.x).normalize();
        hook.anchor.addScaledVector(_camRight, lateralOffset);
      }
      hook.attachedTitan = this.aimTargetTitan;
      if (this.aimTargetTitan) {
        hook.attachedLocalOffset.subVectors(hook.anchor, this.aimTargetTitan.position);
      }
      hook.cableMesh.visible = true;
      hook.hookTipMesh.visible = true;
      for (let s = 0; s < 6; s++) {
        _v3.set((Math.random() - 0.5) * 9, (Math.random() - 0.2) * 8, (Math.random() - 0.5) * 9);
        this.spawnParticle(hook.anchor, _v3, 0.34, 0.32, s % 2 === 0 ? 0xfbbf24 : 0x38bdf8);
      }
    };

    if (dual) {
      assign(this.leftHook, -1.4);
      assign(this.rightHook, 1.4);
    } else {
      assign(this.rightHook, 0);
    }
    this.sound.playGrappleFire();
  }

  private fireHook(side: 'left' | 'right'): void {
    this.computeAimRayAndTarget();
    if (this.aimTargetDist === null) return;

    const hook = side === 'left' ? this.leftHook : this.rightHook;
    hook.active = true;
    hook.anchor.copy(this.aimTargetPoint);
    hook.attachedTitan = this.aimTargetTitan;
    if (this.aimTargetTitan) {
      hook.attachedLocalOffset.subVectors(this.aimTargetPoint, this.aimTargetTitan.position);
    }
    hook.cableMesh.visible = true;
    hook.hookTipMesh.visible = true;
    for (let s = 0; s < 6; s++) {
      _v3.set((Math.random() - 0.5) * 9, (Math.random() - 0.2) * 8, (Math.random() - 0.5) * 9);
      this.spawnParticle(hook.anchor, _v3, 0.34, 0.32, s % 2 === 0 ? 0xfbbf24 : 0x38bdf8);
    }
    this.sound.playGrappleFire();
  }

  private releaseHook(side: 'left' | 'right'): void {
    const hook = side === 'left' ? this.leftHook : this.rightHook;
    hook.active = false;
    hook.attachedTitan = null;
    hook.cableMesh.visible = false;
    hook.hookTipMesh.visible = false;
  }

  private reloadBlades(): void {
    if (this.reloadCooldown > 0) return;
    if (this.bladeDurability >= 99) return;
    if (this.spareBlades <= 0) {
      this.showBanner('NO SPARE BLADES — VISIT GREEN SUPPLY DEPOT', 'warn', 2.2);
      return;
    }
    this.spareBlades--;
    this.bladeDurability = 100;
    this.reloadCooldown = 0.5;
    this.scout.leftBlade.visible = true;
    this.scout.rightBlade.visible = true;
    this.sound.playBladeReload();
    this.showBanner('FRESH ULTRAHARD BLADES EQUIPPED', 'info', 1.4);
  }

  private triggerSlash(): void {
    if (this.isShifted) {
      this.triggerTitanStrike();
      return;
    }
    if (this.grabbedByTitan && !this.isDevoured) {
      if (this.slashCooldown > 0) return;
      this.slashCooldown = 0.2;
      this.slashAnimTimer = 0.2;
      this.sound.playSlash(this.bladeDurability <= 0);
      this.addGrabStruggle(34);
      return;
    }
    if (this.slashCooldown > 0 || this.reloadCooldown > 0) return;
    const isBroken = this.bladeDurability <= 0;
    this.slashCooldown = 0.32;
    this.slashAnimTimer = 0.24;
    this.sound.playSlash(isBroken);

    if (!this.playerGrounded) {
      this.camera.getWorldDirection(_camForward);
      this.playerVel.addScaledVector(_camForward, 7.2);
    }

    const wearMult =
      DIFFICULTY_PRESETS[this.difficulty].bladeWearMult *
      REGIMENT_PRESETS[this.regiment].bladeWearMult;
    let hitAny = false;
    const scoutChest = _v1.copy(this.playerPos).setY(this.playerPos.y + 1.25);

    for (const titan of this.titans) {
      if (!titan.alive) continue;

      const distToNape = scoutChest.distanceTo(titan.napeWorldPos);
      const distToTorso = scoutChest.distanceTo(titan.torsoWorldPos);

      _v2.subVectors(scoutChest, titan.napeWorldPos);
      const titanForwardX = Math.sin(titan.yaw);
      const titanForwardZ = Math.cos(titan.yaw);
      const behindDot = _v2.x * titanForwardX + _v2.z * titanForwardZ;

      const napeRadius = 3.6 + titan.scale * 0.78;
      const isBehindOrAboveNape =
        behindDot < 0.72 || scoutChest.y >= titan.napeWorldPos.y - 0.3;
      const isNapeHit =
        !isBroken && distToNape <= napeRadius && isBehindOrAboveNape;

      if (isNapeHit) {
        hitAny = true;
        if (titan.isBoss && titan.hp > 165) {
          titan.hp -= 160;
          titan.stunTimer = 2.1;
          this.hitStopTimer = 0.06;
          this.cameraShake = 0.55;
          this.sound.playNapeKill();
          this.showBanner(
            `${titan.displayName.toUpperCase()} NAPE CRIT! (${Math.max(0, Math.round(titan.hp))} HP LEFT)`,
            'crit',
            1.8
          );
          for (let p = 0; p < 18; p++) {
            _v3.set((Math.random() - 0.5) * 16, Math.random() * 12 + 2, (Math.random() - 0.5) * 16);
            this.spawnParticle(titan.napeWorldPos, _v3, 0.7, 0.75, 0xfbbf24);
          }
        } else {
          const speed = this.playerVel.length();
          const hookedThis =
            this.leftHook.attachedTitan === titan || this.rightHook.attachedTitan === titan;
          const method: KillMethod =
            speed >= 34
              ? 'Spin-Slash'
              : hookedThis
              ? 'Grapple Execution'
              : 'Nape Execution';
          this.executeTitanNape(titan, method);
        }
        this.bladeDurability = Math.max(0, this.bladeDurability - 15 * wearMult);
        break;
      } else if (distToTorso <= titan.bodyRadius + 3.8) {
        hitAny = true;
        const isArmoredHit = titan.variant === 'armored';
        const dmg = isBroken ? 10 : isArmoredHit ? 15 : 50;
        titan.hp = Math.max(35, titan.hp - dmg);
        titan.stunTimer = Math.max(
          titan.stunTimer,
          isBroken ? 0.9 : isArmoredHit ? 1.35 : 2.8
        );
        this.bladeDurability = Math.max(
          0,
          this.bladeDurability - (isArmoredHit ? 28 : 22) * wearMult
        );

        for (let p = 0; p < 14; p++) {
          _v3.set((Math.random() - 0.5) * 12, Math.random() * 8 + 2, (Math.random() - 0.5) * 12);
          const col =
            isArmoredHit || isBroken
              ? 0xfef08a
              : p % 3 === 0
              ? 0xf1f5f9
              : 0xef4444;
          this.spawnParticle(titan.torsoWorldPos, _v3, isBroken ? 0.3 : 0.55, 0.65, col);
        }

        this.showBanner(
          isBroken
            ? 'BROKEN BLADES — RELOAD [R] & STRIKE THE NAPE!'
            : isArmoredHit
            ? 'ARMOR DEFLECTED! STRIKE THE EXPOSED NAPE!'
            : 'BODY HIT — TITAN STAGGERED! STRIKE THE NAPE TO KILL!',
          isArmoredHit ? 'warn' : 'info',
          1.8
        );
      }
    }

    if (hitAny && this.bladeDurability <= 0 && !isBroken) {
      this.scout.leftBlade.visible = false;
      this.scout.rightBlade.visible = false;
      this.sound.playBladeBreak();
      this.showBanner('BLADES SHATTERED — PRESS [R] OR SWAP!', 'warn', 2.6);
    }
  }

  private triggerTitanStrike(): void {
    if (!this.isShifted || !this.playerTitanRig || this.slashCooldown > 0) return;
    const cfg = this.getActiveShifterConfig();
    if (!cfg) return;

    this.shiftPunchParity *= -1;
    this.slashCooldown = cfg.id === 'jaw' ? 0.28 : cfg.id === 'colossal' ? 0.54 : 0.38;
    this.slashAnimTimer = 0.26;
    this.cameraShake = Math.max(this.cameraShake, cfg.id === 'colossal' ? 0.65 : 0.36);
    this.sound.playTitanPunch();

    const yaw = this.playerTitanRig.yaw;
    this.playerVel.x += Math.sin(yaw) * 10;
    this.playerVel.z += Math.cos(yaw) * 10;

    const strikeCenter = _v1.set(
      this.playerPos.x + Math.sin(yaw) * (4.2 * this.playerTitanRig.scale),
      this.playerPos.y + 4.5 * this.playerTitanRig.scale,
      this.playerPos.z + Math.cos(yaw) * (4.2 * this.playerTitanRig.scale)
    );
    const reach = cfg.id === 'colossal' ? 18.5 : 8.5 * this.playerTitanRig.scale;

    for (let p = 0; p < 16; p++) {
      _v3.set((Math.random() - 0.5) * 14, Math.random() * 8 + 1, (Math.random() - 0.5) * 14);
      this.spawnParticle(
        strikeCenter,
        _v3,
        cfg.id === 'colossal' ? 1.2 : 0.7,
        0.65,
        cfg.id === 'female' ? 0xbae6fd : 0xfbbf24
      );
    }

    let hitEnemy = false;
    for (const enemy of this.titans) {
      if (!enemy.alive) continue;
      const dist = Math.hypot(
        enemy.position.x - strikeCenter.x,
        enemy.position.z - strikeCenter.z
      );
      if (dist <= reach + enemy.bodyRadius) {
        hitEnemy = true;
        enemy.hp -= cfg.attackDamage;
        enemy.stunTimer = Math.max(enemy.stunTimer, 1.45);
        _v2.subVectors(enemy.position, this.playerPos).setY(0).normalize();
        enemy.position.addScaledVector(_v2, cfg.id === 'colossal' ? 6.5 : 3.2);

        for (let p = 0; p < 18; p++) {
          _v3.set((Math.random() - 0.5) * 14, Math.random() * 10 + 2, (Math.random() - 0.5) * 14);
          this.spawnParticle(enemy.torsoWorldPos, _v3, 0.75, 0.75, p % 2 === 0 ? 0xfbbf24 : 0xef4444);
        }

        if (enemy.hp <= 0) {
          this.executeTitanNape(enemy, 'Titan Smash', cfg.name);
        } else {
          this.hitStopTimer = 0.04;
          this.showBanner(
            `${cfg.name.toUpperCase()} SMASH! (${Math.round(enemy.hp)} HP LEFT)`,
            'crit',
            1.4
          );
        }
        if (cfg.id !== 'colossal') break;
      }
    }

    if (hitEnemy) {
      this.slashFlash = 0.45;
    }
  }

  private executeTitanNape(
    titan: TitanInstance,
    method: KillMethod = 'Nape Execution',
    actorOverride?: string
  ): void {
    titan.alive = false;
    titan.dyingTimer = 4.2;
    titan.fallDir = 1;
    titan.fallImpactDone = false;
    titan.napeRing.visible = false;
    this.hitStopTimer = 0.085;
    this.cameraShake = 0.7;
    this.slashFlash = 1.0;
    this.sound.playNapeKill();

    if (this.grabbedByTitan === titan) {
      this.grabbedByTitan = null;
      this.grabTimer = 0;
      this.grabStruggle = 0;
    }

    if (this.leftHook.attachedTitan === titan) this.releaseHook('left');
    if (this.rightHook.attachedTitan === titan) this.releaseHook('right');

    this.kills++;
    this.napeKills++;
    this.combo++;
    this.comboTimer = 8.5;
    const basePts =
      titan.variant === 'colossal'
        ? 800
        : titan.variant === 'armored'
        ? 600
        : titan.variant === 'female'
        ? 520
        : titan.variant === 'jaw'
        ? 450
        : titan.variant === 'abnormal'
        ? 250
        : 150;
    const creditReward =
      titan.variant === 'colossal'
        ? 400
        : titan.variant === 'armored'
        ? 300
        : titan.variant === 'female'
        ? 260
        : titan.variant === 'jaw'
        ? 220
        : titan.variant === 'abnormal'
        ? 100
        : 60;
    const regScoreMult = REGIMENT_PRESETS[this.regiment].scoreMult;
    const gained = Math.round(basePts * Math.min(5, this.combo) * regScoreMult);
    this.score += gained;
    this.awardCredits(creditReward);
    if (!this.isShifted) {
      this.shiftCharge = Math.min(100, this.shiftCharge + (titan.isBoss ? 32 : 18));
    }

    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem('titan_breach_highscore', String(this.highScore));
      } catch {
        // ignore
      }
    }

    this.pushKillFeed(
      this.regiment,
      actorOverride ?? REGIMENT_PRESETS[this.regiment].shortName,
      titan.displayName,
      method,
      gained
    );

    this.gas = Math.min(this.maxGas, this.gas + 18);

    for (let i = 0; i < 34; i++) {
      _v3.set((Math.random() - 0.5) * 19, Math.random() * 15 + 3, (Math.random() - 0.5) * 19);
      const col = i % 4 === 0 ? 0xfbbf24 : i % 3 === 0 ? 0xef4444 : 0xe2e8f0;
      this.spawnParticle(titan.napeWorldPos, _v3, 0.8 + Math.random() * 0.95, 1.0, col);
    }

    const label =
      this.combo > 1
        ? `${method === 'Titan Smash' ? 'TITAN CRUSHED' : 'NAPE SEVERED'}! ×${this.combo} (+${gained} · +${creditReward} CR)`
        : `${method === 'Titan Smash' ? 'TITAN CRUSHED' : 'NAPE SEVERED'}! (+${gained} · +${creditReward} CR)`;
    this.showBanner(label, 'crit', 2.0);

    const remaining = this.titans.filter((t) => t.alive).length;
    if (this.missionMode === 'district') {
      if (remaining === 0) {
        if (this.wave >= this.maxWaves) {
          this.waveTransitionTimer = 1.6;
        } else {
          this.waveTransitionTimer = 2.8;
          this.awardCredits(150);
          this.showBanner(`SECTOR WAVE ${this.wave} CLEARED! (+150 CR)`, 'supply', 2.6);
        }
      }
    } else if (this.expeditionStage === 3 && remaining === 0) {
      this.waveTransitionTimer = 1.8;
      this.awardCredits(350);
      this.showBanner('APEX TITAN SLAIN — EXPEDITION SUCCESSFUL!', 'supply', 2.8);
    } else if (this.missionMode === 'castle' && remaining === 0) {
      if (this.wave >= this.maxWaves) {
        this.waveTransitionTimer = 1.8;
        this.awardCredits(350);
        this.showBanner('UTGARD CASTLE DEFENDED — SIEGE BROKEN!', 'supply', 2.8);
      } else {
        this.waveTransitionTimer = 2.8;
        this.awardCredits(180);
        this.showBanner(`SIEGE WAVE ${this.wave} REPELLED! (+180 CR)`, 'supply', 2.6);
      }
    }
  }

  private tryResupply(manual: boolean): void {
    for (const st of this.world.resupplyStations) {
      if (st.cooldown > 0) continue;
      const dist = this.playerPos.distanceTo(st.position);
      if (dist <= 5.2) {
        st.cooldown = 8.0;
        this.gas = this.maxGas;
        this.spareBlades = this.maxSpareBlades;
        this.bladeDurability = 100;
        this.scout.leftBlade.visible = true;
        this.scout.rightBlade.visible = true;
        this.health = Math.min(this.maxHealth, this.health + 35);
        this.sound.playResupply();
        this.showBanner('RESUPPLIED: GAS 100% · BLADES REPLENISHED · +35 HP', 'supply', 2.5);
        for (let i = 0; i < 16; i++) {
          _v3.set((Math.random() - 0.5) * 6, Math.random() * 7 + 2, (Math.random() - 0.5) * 6);
          this.spawnParticle(st.position, _v3, 0.5, 0.7, 0x34d399);
        }
        return;
      }
    }
    if (manual) {
      this.showBanner('MOVE NEAR A GREEN SUPPLY DEPOT TO RESUPPLY', 'info', 1.6);
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.update(rawDt);
      if (!this.isSoftwareGl && this.composer && this.quality === 'high') {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(rawDt: number): void {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      this.updateParticles(rawDt * 0.25);
      return;
    }

    const dt = rawDt;

    if (this.phase === 'menu') {
      this.updateMenuOrbit();
      this.updateTitans(dt, false);
      this.updateCivilians(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.phase !== 'playing') {
      this.sound.updateGasBoost(false, 0);
      return;
    }

    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].age += dt;
      if (this.killFeed[i].age >= 7.5) {
        this.killFeed.splice(i, 1);
      }
    }

    if (this.isDevoured) {
      this.devourHoldTimer -= dt;
      if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
      if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.1);
      this.updateTitans(dt, false);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.042) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      if (this.devourHoldTimer <= 0) {
        this.phase = 'gameover';
        this.sound.updateGasBoost(false, 0);
        this.safeExitPointerLock();
        this.emitHud();
      }
      return;
    }

    const turnSpeed = 2.1;
    if (this.keys['ArrowLeft']) this.addCameraLook(-turnSpeed * dt, 0);
    if (this.keys['ArrowRight']) this.addCameraLook(turnSpeed * dt, 0);
    if (this.keys['ArrowUp']) this.addCameraLook(0, -turnSpeed * 0.7 * dt);
    if (this.keys['ArrowDown']) this.addCameraLook(0, turnSpeed * 0.7 * dt);

    if (this.manualLookCooldown > 0) this.manualLookCooldown -= dt;
    if (this.slashCooldown > 0) this.slashCooldown = Math.max(0, this.slashCooldown - dt);
    if (this.slashAnimTimer > 0) this.slashAnimTimer = Math.max(0, this.slashAnimTimer - dt);
    if (this.reloadCooldown > 0) this.reloadCooldown = Math.max(0, this.reloadCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    if (this.slashFlash > 0) this.slashFlash = Math.max(0, this.slashFlash - dt * 4.5);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.6);
    if (this.castleUnderAttackTimer > 0) {
      this.castleUnderAttackTimer = Math.max(0, this.castleUnderAttackTimer - dt);
    }
    this.world.ambientDust.rotation.y += dt * 0.015;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.missionMode === 'expedition') {
      this.updateExpeditionObjectives(dt);
    }

    if (this.waveTransitionTimer > 0) {
      this.waveTransitionTimer -= dt;
      if (this.waveTransitionTimer <= 0) {
        if (this.missionMode === 'expedition' || this.wave >= this.maxWaves) {
          this.awardCredits(350);
          this.phase = 'victory';
          this.sound.updateGasBoost(false, 0);
          this.safeExitPointerLock();
          this.emitHud();
          return;
        } else {
          this.wave++;
          this.spawnWaveTitans(this.wave);
          if (this.missionMode === 'district') {
            this.spawnDistrictCivilians(4);
          }
          const bossNotice =
            this.bossTitan && this.bossTitan.alive
              ? `WAVE ${this.wave} — ${this.bossTitan.displayName.toUpperCase()} INCOMING!`
              : `WAVE ${this.wave} INCOMING — TITANS BREACHED THE SECTOR!`;
          this.showBanner(bossNotice, 'warn', 3.4);
        }
      }
    }

    if (this.shiftLightningTimer > 0) {
      this.shiftLightningTimer = Math.max(0, this.shiftLightningTimer - dt);
      const boltMat = this.shiftLightningMesh.material as THREE.MeshBasicMaterial;
      boltMat.opacity = (this.shiftLightningTimer / 0.55) * 0.9;
      this.shiftLightningMesh.rotation.y += dt * 14;
      if (this.shiftLightningTimer <= 0) {
        this.shiftLightningMesh.visible = false;
      }
    }

    if (this.isShifted) {
      this.shiftTimeLeft -= dt;
      if (this.shiftTimeLeft <= 0) {
        this.endTitanShift(false);
      }
    } else if (this.equippedShifter && this.shiftCharge < 100) {
      this.shiftCharge = Math.min(100, this.shiftCharge + 2.2 * dt);
    }

    for (const st of this.world.resupplyStations) {
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
      st.beaconRing.rotation.z += dt * 1.4;
      const mat = st.beaconRing.material as THREE.MeshBasicMaterial;
      mat.color.setHex(st.cooldown > 0 ? 0x64748b : 0x10b981);
    }
    this.tryResupply(false);

    if (this.isShifted) {
      this.updateShifterPhysics(dt);
    } else {
      this.updatePlayerPhysics(dt);
      this.updateHookVisuals();
    }
    this.updateTitans(dt, true);
    this.updateCivilians(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);
    if (!this.isShifted) {
      this.computeAimRayAndTarget();
    } else {
      this.aimTargetDist = null;
      this.aimTargetTitan = null;
    }

    const sx = Math.round(this.playerPos.x * 0.5) * 2;
    const sz = Math.round(this.playerPos.z * 0.5) * 2;
    this.sunLight.target.position.set(sx, 0, sz);
    this.sunLight.position.set(sx + 85, 115, sz - 105);
    this.sunLight.target.updateMatrixWorld();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.042) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateExpeditionObjectives(dt: number): void {
    const cp1 = this.world.checkpoints[0];
    const cp2 = this.world.checkpoints[1];

    if (this.expeditionStage === 1 && cp1) {
      cp1.pillarMesh.rotation.y += dt * 0.8;
      if (Math.hypot(this.playerPos.x - cp1.position.x, this.playerPos.z - cp1.position.z) <= 8.5) {
        cp1.reached = true;
        (cp1.pillarMesh.material as THREE.MeshBasicMaterial).color.setHex(0x10b981);
        this.expeditionStage = 2;
        this.wave = 2;
        this.score += 300;
        this.awardCredits(120);
        this.sound.playResupply();
        this.spawnExpeditionStage(2);
        this.showBanner(
          'DEEP FOREST RIDGE — FEMALE TITAN SPOTTED! (+300 · +120 CR)',
          'warn',
          3.6
        );
      }
    } else if (this.expeditionStage === 2 && cp2) {
      cp2.pillarMesh.rotation.y += dt * 0.8;
      if (Math.hypot(this.playerPos.x - cp2.position.x, this.playerPos.z - cp2.position.z) <= 8.5) {
        cp2.reached = true;
        (cp2.pillarMesh.material as THREE.MeshBasicMaterial).color.setHex(0x10b981);
        this.expeditionStage = 3;
        this.wave = 3;
        this.score += 400;
        this.awardCredits(150);
        this.sound.playTitanThud(0.32);
        this.spawnExpeditionStage(3);
        this.showBanner(
          'COLOSSAL & ARMORED TITANS BESIEGING UTGARD CASTLE! (+150 CR)',
          'warn',
          4.0
        );
      }
    }
  }

  private updateMenuOrbit(): void {
    const t = performance.now() * 0.00018;
    const radius = this.missionMode === 'expedition' ? 115 : 92;
    this.camera.position.set(
      Math.cos(t) * radius,
      40 + Math.sin(t * 1.7) * 6,
      Math.sin(t) * radius
    );
    this.camera.lookAt(0, 14, -18);
  }

  private updatePlayerPhysics(dt: number): void {
    if (this.grabbedByTitan || this.isDevoured) return;
    const cfg = DIFFICULTY_PRESETS[this.difficulty];
    const reg = REGIMENT_PRESETS[this.regiment];
    const hasHook = this.leftHook.active || this.rightHook.active;
    const boostKey =
      this.keys['ShiftLeft'] ||
      this.keys['ShiftRight'] ||
      this.keys['KeyK'] ||
      this.touchBoostActive;
    const wantBoost = boostKey && this.gas > 0.5;
    const isBoosting = wantBoost && (hasHook || !this.playerGrounded || this.keys['KeyW'] || this.virtualMoveY > 0.2);

    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    _camForward.set(-sinY, 0, -cosY);
    _camRight.set(cosY, 0, -sinY);

    let moveX = this.virtualMoveX;
    let moveZ = this.virtualMoveY;
    if (this.keys['KeyW']) moveZ += 1;
    if (this.keys['KeyS']) moveZ -= 1;
    if (this.keys['KeyD']) moveX += 1;
    if (this.keys['KeyA']) moveX -= 1;

    _v1.set(0, 0, 0);
    _v1.addScaledVector(_camForward, moveZ);
    _v1.addScaledVector(_camRight, moveX);
    if (_v1.lengthSq() > 1) _v1.normalize();

    if (hasHook) {
      this.playerGrounded = false;

      for (const hook of [this.leftHook, this.rightHook]) {
        if (hook.active && hook.attachedTitan) {
          if (!hook.attachedTitan.alive) {
            hook.attachedTitan = null;
          } else {
            hook.anchor.copy(hook.attachedTitan.position).add(hook.attachedLocalOffset);
          }
        }
      }

      _v2.set(0, 0, 0);
      let hookCount = 0;
      if (this.leftHook.active) {
        _v2.add(this.leftHook.anchor);
        hookCount++;
      }
      if (this.rightHook.active) {
        _v2.add(this.rightHook.anchor);
        hookCount++;
      }
      _v2.divideScalar(hookCount);

      const scoutAnchor = _v3.copy(this.playerPos).setY(this.playerPos.y + 1.1);
      const toAnchor = _v2.sub(scoutAnchor);
      const dist = toAnchor.length();
      if (dist > 0.1) toAnchor.divideScalar(dist);

      const hasGas = this.gas > 0.5;
      const reelStrength = hasGas ? (wantBoost ? 74 : 48) : 24;
      this.playerVel.addScaledVector(toAnchor, reelStrength * dt);

      if (dist > 5.5) {
        this.playerVel.y += 13.5 * dt;
      }

      this.playerVel.addScaledVector(_v1, 24 * dt);

      if (hasGas) {
        this.gas = Math.max(0, this.gas - 1.35 * cfg.gasDrainMult * reg.gasDrainMult * dt);
      }
    } else if (this.playerGrounded) {
      const targetSpeed = wantBoost ? 25 * reg.boostSpeedMult : 14.5;
      const targetVx = _v1.x * targetSpeed;
      const targetVz = _v1.z * targetSpeed;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetVx, 11, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetVz, 11, dt);
    } else {
      this.playerVel.addScaledVector(_v1, 18 * dt);
    }

    if (isBoosting) {
      this.camera.getWorldDirection(_rayDir);
      this.playerVel.addScaledVector(_rayDir, 39 * reg.boostSpeedMult * dt);
      this.gas = Math.max(0, this.gas - 4.5 * cfg.gasDrainMult * reg.gasDrainMult * dt);

      this.scout.leftThruster.getWorldPosition(_v2);
      this.scout.rightThruster.getWorldPosition(_v3);
      for (const pos of [_v2, _v3]) {
        _pVel.set(
          -this.playerVel.x * 0.18 + (Math.random() - 0.5) * 3.5,
          (Math.random() - 0.5) * 2.5,
          -this.playerVel.z * 0.18 + (Math.random() - 0.5) * 3.5
        );
        this.spawnParticle(pos, _pVel, 0.38 + Math.random() * 0.25, 0.42, 0xe0f2fe);
      }
    }

    if (!isBoosting && !hasHook && this.gas < 35) {
      this.gas = Math.min(35, this.gas + (this.playerGrounded ? 4.8 : 1.8) * dt);
    }

    if (!this.playerGrounded) {
      this.playerVel.y -= 24.0 * dt;
    }
    const drag = this.playerGrounded ? 0 : 0.34;
    this.playerVel.multiplyScalar(Math.max(0, 1 - drag * dt));

    const maxSpeed = 74;
    const speed = this.playerVel.length();
    if (speed > maxSpeed) {
      this.playerVel.multiplyScalar(maxSpeed / speed);
    }
    const kmh = Math.round(this.playerVel.length() * 3.6);
    if (kmh > this.maxSpeedReached) this.maxSpeedReached = kmh;

    this.sound.updateGasBoost(isBoosting, Math.min(1, speed / 55));

    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if ((hasHook || isBoosting) && hSpeed > 8 && this.manualLookCooldown <= 0 && !this.dragLooking) {
      const velYaw = Math.atan2(-this.playerVel.x, -this.playerVel.z);
      let diffYaw = velYaw - this.cameraYaw;
      while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
      while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
      this.cameraYaw += diffYaw * Math.min(1, dt * 1.45);
    }

    this.playerPos.addScaledVector(this.playerVel, dt);
    this.resolvePlayerCollisions();

    this.scout.root.position.copy(this.playerPos);
    if (hSpeed > 1.2) {
      const targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
      let diff = targetYaw - this.scout.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.scout.root.rotation.y += diff * Math.min(1, dt * 12);
    } else {
      let diff = this.cameraYaw + Math.PI - this.scout.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.scout.root.rotation.y += diff * Math.min(1, dt * 8);
    }

    const pitchTilt = this.playerGrounded ? hSpeed * 0.015 : THREE.MathUtils.clamp(speed * 0.016, 0, 0.72);
    this.scout.bodyPivot.rotation.x = THREE.MathUtils.damp(this.scout.bodyPivot.rotation.x, pitchTilt, 10, dt);

    this.scout.cloak.rotation.x =
      0.2 + Math.min(0.85, speed * 0.025) + Math.sin(performance.now() * 0.016) * (0.04 + speed * 0.004);

    if (this.playerGrounded && hSpeed > 1.5) {
      const stride = Math.sin(performance.now() * 0.015) * 0.7;
      this.scout.leftLeg.rotation.x = stride;
      this.scout.rightLeg.rotation.x = -stride;
    } else if (!this.playerGrounded) {
      this.scout.leftLeg.rotation.x = THREE.MathUtils.damp(this.scout.leftLeg.rotation.x, 0.48, 10, dt);
      this.scout.rightLeg.rotation.x = THREE.MathUtils.damp(this.scout.rightLeg.rotation.x, 0.25, 10, dt);
    } else {
      this.scout.leftLeg.rotation.x = THREE.MathUtils.damp(this.scout.leftLeg.rotation.x, 0, 10, dt);
      this.scout.rightLeg.rotation.x = THREE.MathUtils.damp(this.scout.rightLeg.rotation.x, 0, 10, dt);
    }

    const slashMat = this.scout.slashArcMesh.material as THREE.MeshBasicMaterial;
    if (this.slashAnimTimer > 0) {
      const t = 1 - this.slashAnimTimer / 0.24;
      this.scout.bodyPivot.rotation.y = t * Math.PI * 2;
      this.scout.leftArm.rotation.x = -1.2;
      this.scout.rightArm.rotation.x = -1.2;
      slashMat.opacity = Math.sin(t * Math.PI) * 0.85;
      slashMat.color.setHex(this.bladeDurability <= 0 ? 0xfbbf24 : 0xe0f2fe);
      this.scout.slashArcMesh.rotation.y = t * Math.PI * 1.4;
    } else {
      this.scout.bodyPivot.rotation.y = 0;
      this.scout.leftArm.rotation.x = THREE.MathUtils.damp(this.scout.leftArm.rotation.x, -0.3, 10, dt);
      this.scout.rightArm.rotation.x = THREE.MathUtils.damp(this.scout.rightArm.rotation.x, -0.3, 10, dt);
      slashMat.opacity = 0;
    }
  }

  private updateShifterPhysics(dt: number): void {
    const rig = this.playerTitanRig;
    const cfg = this.getActiveShifterConfig();
    if (!rig || !cfg) return;

    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    _camForward.set(-sinY, 0, -cosY);
    _camRight.set(cosY, 0, -sinY);

    let moveX = this.virtualMoveX;
    let moveZ = this.virtualMoveY;
    if (this.keys['KeyW']) moveZ += 1;
    if (this.keys['KeyS']) moveZ -= 1;
    if (this.keys['KeyD']) moveX += 1;
    if (this.keys['KeyA']) moveX -= 1;

    _v1.set(0, 0, 0);
    _v1.addScaledVector(_camForward, moveZ);
    _v1.addScaledVector(_camRight, moveX);
    if (_v1.lengthSq() > 1) _v1.normalize();

    const surgeActive =
      this.keys['ShiftLeft'] ||
      this.keys['ShiftRight'] ||
      this.keys['KeyK'] ||
      this.touchBoostActive;
    const topSpeed = cfg.moveSpeed * (surgeActive ? 1.45 : 1.0);

    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _v1.x * topSpeed, 7, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _v1.z * topSpeed, 7, dt);
    if (!this.playerGrounded) {
      this.playerVel.y -= 28 * dt;
    }

    const hSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (hSpeed > 4 && this.manualLookCooldown <= 0 && !this.dragLooking) {
      const velYaw = Math.atan2(-this.playerVel.x, -this.playerVel.z);
      let diffYaw = velYaw - this.cameraYaw;
      while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
      while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
      this.cameraYaw += diffYaw * Math.min(1, dt * 1.15);
    }

    this.playerPos.addScaledVector(this.playerVel, dt);
    this.resolvePlayerCollisions();

    rig.position.copy(this.playerPos);
    rig.root.position.copy(this.playerPos);
    if (hSpeed > 1.2) {
      const targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
      let diff = targetYaw - rig.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.yaw += diff * Math.min(1, dt * 9);
    } else {
      let diff = this.cameraYaw + Math.PI - rig.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.yaw += diff * Math.min(1, dt * 6);
    }
    rig.root.rotation.y = rig.yaw;

    if (hSpeed > 1.5 && this.playerGrounded) {
      const strideFreq = cfg.id === 'jaw' ? 7.6 : cfg.id === 'colossal' ? 4.4 : 6.2;
      rig.walkPhase += dt * strideFreq;
      const swing = Math.sin(rig.walkPhase) * 0.56;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      this.shiftStepAccum += dt * strideFreq;
      if (this.shiftStepAccum >= Math.PI) {
        this.shiftStepAccum -= Math.PI;
        this.sound.playTitanThud(cfg.id === 'colossal' ? 0.34 : 0.22);
      }
    } else {
      rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 8, dt);
      rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 8, dt);
    }

    if (this.slashAnimTimer > 0) {
      const punchArm = this.shiftPunchParity > 0 ? rig.rightArm : rig.leftArm;
      const offArm = this.shiftPunchParity > 0 ? rig.leftArm : rig.rightArm;
      punchArm.rotation.x = -1.95;
      offArm.rotation.x = -0.35;
      rig.jawGroup.rotation.x = 0.42;
      rig.torsoGroup.rotation.y = this.shiftPunchParity * -0.28;
    } else {
      const swing = hSpeed > 1.5 ? Math.sin(rig.walkPhase) * 0.42 : 0;
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, -0.35 - swing, 9, dt);
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -0.35 + swing, 9, dt);
      rig.jawGroup.rotation.x = THREE.MathUtils.damp(rig.jawGroup.rotation.x, 0.08, 8, dt);
      rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rig.torsoGroup.rotation.y, 0, 10, dt);
    }

    if (Math.random() < (cfg.id === 'colossal' ? 0.42 : 0.16)) {
      _v3.set((Math.random() - 0.5) * 2.5, 3 + Math.random() * 3, (Math.random() - 0.5) * 2.5);
      this.spawnParticle(
        _v2.set(this.playerPos.x, this.playerPos.y + 4.8 * rig.scale, this.playerPos.z),
        _v3,
        0.75 * rig.scale,
        0.85,
        0xf1f5f9
      );
    }
    this.sound.updateGasBoost(false, 0);
  }

  private resolvePlayerCollisions(): void {
    if (this.playerPos.y <= 0) {
      this.playerPos.y = 0;
      if (this.playerVel.y < 0) this.playerVel.y = 0;
      this.playerGrounded = true;
    } else {
      this.playerGrounded = false;
    }

    const maxR = this.world.arenaRadius - 3;
    const rSq = this.playerPos.x * this.playerPos.x + this.playerPos.z * this.playerPos.z;
    if (rSq > maxR * maxR) {
      const r = Math.sqrt(rSq);
      this.playerPos.x = (this.playerPos.x / r) * maxR;
      this.playerPos.z = (this.playerPos.z / r) * maxR;
    }

    const pr = this.isShifted && this.playerTitanRig ? Math.min(1.8, 0.85 * this.playerTitanRig.scale) : 0.6;
    const ph = this.isShifted && this.playerTitanRig ? 4.8 * this.playerTitanRig.scale : 1.8;
    for (const b of this.world.colliders) {
      if (b.kind === 'wall' || b.kind === 'tree') continue;
      if (
        this.playerPos.x + pr > b.minX &&
        this.playerPos.x - pr < b.maxX &&
        this.playerPos.z + pr > b.minZ &&
        this.playerPos.z - pr < b.maxZ &&
        this.playerPos.y + ph > b.minY &&
        this.playerPos.y < b.maxY
      ) {
        const penLeft = this.playerPos.x + pr - b.minX;
        const penRight = b.maxX - (this.playerPos.x - pr);
        const penFront = this.playerPos.z + pr - b.minZ;
        const penBack = b.maxZ - (this.playerPos.z - pr);
        const penTop = b.maxY - this.playerPos.y;

        const minPen = Math.min(penLeft, penRight, penFront, penBack, penTop);
        if (minPen === penTop && this.playerVel.y <= 2) {
          this.playerPos.y = b.maxY;
          this.playerVel.y = 0;
          this.playerGrounded = true;
        } else if (minPen === penLeft) {
          this.playerPos.x = b.minX - pr;
          if (this.playerVel.x > 0) this.playerVel.x *= -0.15;
        } else if (minPen === penRight) {
          this.playerPos.x = b.maxX + pr;
          if (this.playerVel.x < 0) this.playerVel.x *= -0.15;
        } else if (minPen === penFront) {
          this.playerPos.z = b.minZ - pr;
          if (this.playerVel.z > 0) this.playerVel.z *= -0.15;
        } else if (minPen === penBack) {
          this.playerPos.z = b.maxZ + pr;
          if (this.playerVel.z < 0) this.playerVel.z *= -0.15;
        }
      }
    }
  }

  private updateHookVisuals(): void {
    const updateSingle = (hook: HookState, winch: THREE.Object3D) => {
      if (!hook.active) return;
      winch.getWorldPosition(_v1);
      _v2.subVectors(hook.anchor, _v1);
      const len = _v2.length();

      hook.cableMesh.position.copy(_v1);
      hook.cableMesh.lookAt(hook.anchor);
      hook.cableMesh.scale.set(1, 1, Math.max(0.1, len));

      hook.hookTipMesh.position.copy(hook.anchor);
      hook.hookTipMesh.rotation.y += 0.1;
    };

    updateSingle(this.leftHook, this.scout.leftWinch);
    updateSingle(this.rightHook, this.scout.rightWinch);
  }

  private updateTitans(dt: number, chasePlayer: boolean): void {
    for (let i = this.titans.length - 1; i >= 0; i--) {
      const t = this.titans[i];

      if (!t.alive) {
        t.dyingTimer -= dt;
        const totalDeathTime = 4.2;
        const elapsed = totalDeathTime - t.dyingTimer;
        const fallDuration = 0.85;
        const fallT = THREE.MathUtils.clamp(elapsed / fallDuration, 0, 1);
        const easeFall = fallT * fallT;

        t.root.rotation.x = t.fallDir * easeFall * (Math.PI * 0.48);
        t.root.rotation.z = t.fallDir * easeFall * 0.14;
        t.root.position.y = easeFall * (0.95 * t.scale);

        t.leftArm.rotation.x = THREE.MathUtils.damp(t.leftArm.rotation.x, -1.35, 6, dt);
        t.rightArm.rotation.x = THREE.MathUtils.damp(t.rightArm.rotation.x, -1.15, 6, dt);
        t.leftLeg.rotation.x = THREE.MathUtils.damp(t.leftLeg.rotation.x, 0.2, 6, dt);
        t.rightLeg.rotation.x = THREE.MathUtils.damp(t.rightLeg.rotation.x, -0.15, 6, dt);
        t.jawGroup.rotation.x = THREE.MathUtils.damp(t.jawGroup.rotation.x, 0.25, 6, dt);

        t.torsoGroup.getWorldPosition(t.torsoWorldPos);
        t.napeMesh.getWorldPosition(t.napeWorldPos);
        t.headGroup.getWorldPosition(_v2);

        if (fallT >= 1 && !t.fallImpactDone) {
          t.fallImpactDone = true;
          const dPlayer = t.position.distanceTo(this.playerPos);
          if (dPlayer < 65) {
            this.sound.playTitanThud(Math.max(0.18, (1 - dPlayer / 65) * 0.45));
            this.cameraShake = Math.max(this.cameraShake, (1 - dPlayer / 65) * 0.42);
          }
          for (let p = 0; p < 22; p++) {
            const ang = (p / 22) * Math.PI * 2;
            _v3.set(
              Math.cos(ang) * (4 + Math.random() * 4),
              2.5 + Math.random() * 4,
              Math.sin(ang) * (4 + Math.random() * 4)
            );
            this.spawnParticle(
              t.torsoWorldPos,
              _v3,
              1.3 * t.scale,
              1.35,
              p % 3 === 0 ? 0xd6d3d1 : 0xf1f5f9
            );
          }
        }

        const steamCount = t.dyingTimer > 1.2 ? 3 : 2;
        for (let sIdx = 0; sIdx < steamCount; sIdx++) {
          if (Math.random() < 0.78) {
            const origin = sIdx === 0 ? t.napeWorldPos : sIdx === 1 ? t.torsoWorldPos : _v2;
            _v3.set(
              (Math.random() - 0.5) * 3.2,
              6.0 + Math.random() * 6.5,
              (Math.random() - 0.5) * 3.2
            );
            const col = Math.random() < 0.75 ? 0xf1f5f9 : 0xcbd5e1;
            this.spawnParticle(
              origin,
              _v3,
              (1.15 + Math.random() * 1.1) * t.scale,
              1.2 + Math.random() * 0.8,
              col
            );
          }
        }

        if (t.dyingTimer < 1.4) {
          const evapScale = Math.max(0.02, t.scale * (t.dyingTimer / 1.4));
          t.root.scale.setScalar(evapScale);
        }

        if (t.dyingTimer <= 0) {
          this.scene.remove(t.root);
          disposeObjectTree(t.root);
          this.titans.splice(i, 1);
        }
        continue;
      }

      t.torsoGroup.getWorldPosition(t.torsoWorldPos);
      t.napeMesh.getWorldPosition(t.napeWorldPos);

      const distNape = this.playerPos.distanceTo(t.napeWorldPos);
      const ringMat = t.napeRing.material as THREE.MeshBasicMaterial;
      const inCloseRange = distNape < 16;
      ringMat.opacity = inCloseRange ? 0.78 : 0.22;
      ringMat.color.setHex(distNape < 6.2 ? 0xfef08a : 0xf87171);
      t.napeRing.rotation.z += dt * (inCloseRange ? 3.2 : 1.0);

      if (Math.random() < (t.variant === 'colossal' ? 0.3 : t.isBoss ? 0.14 : 0.055)) {
        _v3.set((Math.random() - 0.5) * 1.4, 2.8 + Math.random() * 2.2, (Math.random() - 0.5) * 1.4);
        this.spawnParticle(t.napeWorldPos, _v3, 0.55 * t.scale, 0.85, 0xe2e8f0);
      }

      if (t === this.grabbedByTitan) {
        if (this.isDevoured) {
          t.jawGroup.rotation.x = THREE.MathUtils.damp(t.jawGroup.rotation.x, 0.02, 18, dt);
          this.scout.root.visible = false;
          continue;
        }
        this.grabTimer += dt;
        const liftT = THREE.MathUtils.clamp(this.grabTimer / 1.9, 0, 1);
        t.rightArm.rotation.x = THREE.MathUtils.lerp(-0.85, -2.32, liftT);
        t.rightArm.rotation.z = THREE.MathUtils.lerp(0.12, 0.36, liftT);
        t.leftArm.rotation.x = THREE.MathUtils.damp(t.leftArm.rotation.x, -0.45, 8, dt);
        t.leftLeg.rotation.x = THREE.MathUtils.damp(t.leftLeg.rotation.x, 0, 8, dt);
        t.rightLeg.rotation.x = THREE.MathUtils.damp(t.rightLeg.rotation.x, 0, 8, dt);
        t.jawGroup.rotation.x = THREE.MathUtils.lerp(0.28, 0.62, liftT);

        t.rightHandPivot.getWorldPosition(_v1);
        this.playerPos.copy(_v1);
        this.playerPos.y -= 0.65;
        this.playerVel.set(0, 0, 0);
        this.scout.root.position.copy(this.playerPos);
        this.scout.root.rotation.y = t.yaw + Math.PI;
        this.scout.leftLeg.rotation.x = Math.sin(this.grabTimer * 18) * 0.45;
        this.scout.rightLeg.rotation.x = -Math.sin(this.grabTimer * 18) * 0.45;

        if (this.grabTimer >= 2.25) {
          this.isDevoured = true;
          this.devourHoldTimer = 0.95;
          this.health = 0;
          this.damageFlash = 1.0;
          this.cameraShake = 1.1;
          t.jawGroup.rotation.x = 0.02;
          this.scout.root.visible = false;
          this.sound.playTitanChomp();
          this.sound.updateGasBoost(false, 0);
          for (let p = 0; p < 28; p++) {
            _v3.set((Math.random() - 0.5) * 14, Math.random() * 10 + 1, (Math.random() - 0.5) * 14);
            this.spawnParticle(_v1, _v3, 0.55, 0.85, 0xdc2626);
          }
          this.pushKillFeed(
            'titan',
            t.displayName,
            REGIMENT_PRESETS[this.regiment].shortName,
            'Titan Devour',
            0
          );
          this.showBanner(`DEVOURED BY ${t.displayName.toUpperCase()}!`, 'warn', 2.4);
          this.emitHud();
        }
        continue;
      }

      t.jawGroup.rotation.x = THREE.MathUtils.damp(
        t.jawGroup.rotation.x,
        t.attackWindup > 0 ? 0.34 : 0.04,
        8,
        dt
      );
      t.rightArm.rotation.z = THREE.MathUtils.damp(t.rightArm.rotation.z, 0, 8, dt);

      if (t.stunTimer > 0) {
        t.stunTimer -= dt;
        t.root.position.y = THREE.MathUtils.damp(t.root.position.y, -1.75 * t.scale, 8, dt);
        t.torsoGroup.rotation.x = THREE.MathUtils.damp(t.torsoGroup.rotation.x, 0.58, 8, dt);
        t.leftArm.rotation.x = -0.6;
        t.rightArm.rotation.x = -0.6;
        if (Math.random() < 0.25) {
          _v3.set((Math.random() - 0.5) * 2, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 2);
          this.spawnParticle(t.torsoWorldPos, _v3, 0.7 * t.scale, 0.9, 0xf1f5f9);
        }
        continue;
      } else {
        t.root.position.y = THREE.MathUtils.damp(t.root.position.y, 0, 8, dt);
        t.torsoGroup.rotation.x = THREE.MathUtils.damp(t.torsoGroup.rotation.x, 0.08, 8, dt);
      }

      if (chasePlayer) {
        const castleTarget =
          this.world.castleCenter !== null &&
          this.castleHp > 0 &&
          (this.missionMode === 'castle' ||
            (this.missionMode === 'expedition' && this.expeditionStage === 3))
            ? this.world.castleCenter
            : null;

        const playerDistXZ = Math.hypot(
          this.playerPos.x - t.position.x,
          this.playerPos.z - t.position.z
        );
        const targetCastle = castleTarget !== null && playerDistXZ > 16;

        let targetCivilian: CivilianInstance | null = null;
        if (!targetCastle && this.civilians.length > 0 && playerDistXZ > 20) {
          let bestCivDist = 56;
          for (const c of this.civilians) {
            if (c.state !== 'fleeing') continue;
            const dCiv = Math.hypot(c.position.x - t.position.x, c.position.z - t.position.z);
            if (dCiv < bestCivDist && dCiv < playerDistXZ) {
              bestCivDist = dCiv;
              targetCivilian = c;
            }
          }
        }

        const moveTarget = targetCastle
          ? castleTarget!
          : targetCivilian
          ? targetCivilian.position
          : this.playerPos;

        _v1.subVectors(moveTarget, t.position);
        _v1.y = 0;
        const distXZ = _v1.length();

        const desiredYaw = Math.atan2(_v1.x, _v1.z);
        let diff = desiredYaw - t.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate =
          t.variant === 'jaw'
            ? 5.0
            : t.variant === 'female'
            ? 4.2
            : t.variant === 'abnormal'
            ? 3.4
            : 2.1;
        t.yaw += diff * Math.min(1, dt * turnRate);
        t.root.rotation.y = t.yaw;

        if (t.attackCooldown > 0) t.attackCooldown -= dt;

        const castleStrikeDist = this.world.castleRadius + t.bodyRadius + 2.4;

        if (t.attackWindup > 0) {
          t.attackWindup -= dt;
          t.rightArm.rotation.x = -2.35;
          t.leftArm.rotation.x = -1.6;
          if (t.attackWindup <= 0) {
            t.attackCooldown =
              t.variant === 'jaw' ? 1.35 : t.variant === 'female' ? 1.55 : 2.0;
            const hitDist = this.playerPos.distanceTo(t.torsoWorldPos);
            if (hitDist <= 5.4 * t.scale && this.invulnTimer <= 0 && !this.grabbedByTitan) {
              const rawDmg = DIFFICULTY_PRESETS[this.difficulty].titanDamage;
              const shifterCfg = this.isShifted ? this.getActiveShifterConfig() : null;
              const dmg = shifterCfg
                ? Math.max(4, Math.round(rawDmg * (1 - shifterCfg.damageReduction)))
                : rawDmg;
              const shouldGrab =
                !this.isShifted &&
                !this.isDevoured &&
                (Math.random() < (t.variant === 'jaw' ? 0.68 : 0.55) ||
                  this.playerGrounded ||
                  this.health <= dmg);
              if (shouldGrab) {
                this.grabbedByTitan = t;
                this.grabTimer = 0;
                this.grabStruggle = 0;
                this.slashAnimTimer = 0;
                this.scout.bodyPivot.rotation.y = 0;
                (this.scout.slashArcMesh.material as THREE.MeshBasicMaterial).opacity = 0;
                this.releaseHook('left');
                this.releaseHook('right');
                this.damageFlash = 0.72;
                this.cameraShake = 0.8;
                this.sound.playTitanGrab();
                this.sound.updateGasBoost(false, 0);
                this.showBanner(
                  `GRABBED BY ${t.displayName.toUpperCase()}! MASH SLASH OR BOOST!`,
                  'warn',
                  2.4
                );
              } else {
                this.health = Math.max(0, this.health - dmg);
                this.invulnTimer = 1.25;
                this.damageFlash = this.isShifted ? 0.45 : 1.0;
                this.cameraShake = 0.9;
                this.sound.playPlayerHit();
                this.releaseHook('left');
                this.releaseHook('right');
                _v2.subVectors(this.playerPos, t.position).setY(0).normalize();
                this.playerVel.set(_v2.x * (this.isShifted ? 14 : 24), this.isShifted ? 8 : 16, _v2.z * (this.isShifted ? 14 : 24));
                this.playerGrounded = false;
                this.showBanner(`${t.displayName.toUpperCase()} STRIKE! -${dmg} HP`, 'warn', 1.8);

                if (this.health <= 0) {
                  this.phase = 'gameover';
                  this.sound.updateGasBoost(false, 0);
                  this.safeExitPointerLock();
                  this.emitHud();
                  return;
                }
              }
            } else if (targetCastle && distXZ <= castleStrikeDist + 2.0 && this.castleHp > 0) {
              const siegeDmg =
                t.variant === 'colossal'
                  ? 40
                  : t.variant === 'armored'
                  ? 30
                  : t.variant === 'female' || t.variant === 'abnormal'
                  ? 22
                  : 16;
              this.castleHp = Math.max(0, this.castleHp - siegeDmg);
              this.castleUnderAttackTimer = 1.4;
              this.cameraShake = Math.max(this.cameraShake, 0.35);
              this.sound.playTitanThud(0.32);

              for (let p = 0; p < 10; p++) {
                _v3.set(
                  (Math.random() - 0.5) * 10,
                  Math.random() * 8 + 2,
                  (Math.random() - 0.5) * 10
                );
                this.spawnParticle(
                  _v2.set(
                    t.position.x + Math.sin(t.yaw) * 3,
                    6,
                    t.position.z + Math.cos(t.yaw) * 3
                  ),
                  _v3,
                  0.65,
                  0.7,
                  0xa8a29e
                );
              }
              this.showBanner(
                `UTGARD CASTLE HIT! (${this.castleHp}/${this.castleMaxHp})`,
                'warn',
                1.6
              );

              if (this.castleHp <= 0) {
                this.phase = 'gameover';
                this.sound.updateGasBoost(false, 0);
                this.safeExitPointerLock();
                this.emitHud();
                return;
              }
            }
          }
        } else if (targetCivilian && distXZ <= 3.8 * t.scale && t.attackCooldown <= 0) {
          targetCivilian.state = 'eaten';
          targetCivilian.fadeTimer = 0.42;
          t.attackCooldown = 2.4;
          t.jawGroup.rotation.x = 0.58;
          this.sound.playTitanChomp();
          for (let p = 0; p < 14; p++) {
            _v3.set((Math.random() - 0.5) * 8, Math.random() * 6 + 1, (Math.random() - 0.5) * 8);
            this.spawnParticle(targetCivilian.position, _v3, 0.42, 0.6, 0xdc2626);
          }
          this.pushKillFeed('titan', t.displayName, 'Town Civilian', 'Titan Devour', 0);
        } else if (
          !targetCastle &&
          !targetCivilian &&
          distXZ <= 5.2 * t.scale &&
          this.playerPos.y < t.height + 2.5 &&
          t.attackCooldown <= 0
        ) {
          t.attackWindup =
            t.variant === 'jaw'
              ? 0.42
              : t.variant === 'female'
              ? 0.5
              : t.variant === 'abnormal'
              ? 0.58
              : 0.78;
        } else if (targetCastle && distXZ <= castleStrikeDist && t.attackCooldown <= 0) {
          t.attackWindup = t.variant === 'colossal' ? 0.9 : 0.72;
        } else if (distXZ > (targetCastle ? castleStrikeDist - 1.0 : 3.2)) {
          const moveStep = t.speed * dt;
          t.position.x += Math.sin(t.yaw) * moveStep;
          t.position.z += Math.cos(t.yaw) * moveStep;

          const r = Math.hypot(t.position.x, t.position.z);
          if (r > this.world.arenaRadius - 8) {
            t.position.x *= (this.world.arenaRadius - 8) / r;
            t.position.z *= (this.world.arenaRadius - 8) / r;
          }

          const strideFreq =
            t.variant === 'jaw'
              ? 7.4
              : t.variant === 'female'
              ? 6.6
              : t.variant === 'abnormal'
              ? 6.4
              : t.variant === 'armored'
              ? 5.6
              : 4.2;
          t.walkPhase += dt * strideFreq;
          const legSwing = Math.sin(t.walkPhase) * 0.58;
          t.leftLeg.rotation.x = legSwing;
          t.rightLeg.rotation.x = -legSwing;
          const armLean =
            t.variant === 'abnormal' || t.variant === 'jaw' ? 0.85 : 0.35;
          t.leftArm.rotation.x = -legSwing * 0.65 - armLean;
          t.rightArm.rotation.x = legSwing * 0.65 - armLean;

          t.stepThudAccumulator += dt * strideFreq;
          if (t.stepThudAccumulator >= Math.PI) {
            t.stepThudAccumulator -= Math.PI;
            const dToPlayer = t.position.distanceTo(this.playerPos);
            if (dToPlayer < 45) {
              this.sound.playTitanThud((1 - dToPlayer / 45) * 0.24);
            }
          }
        }
      } else {
        t.yaw += dt * 0.14;
        t.position.x += Math.sin(t.yaw) * 3.2 * dt;
        t.position.z += Math.cos(t.yaw) * 3.2 * dt;
        t.root.rotation.y = t.yaw;
        t.walkPhase += dt * 2.6;
        t.leftLeg.rotation.x = Math.sin(t.walkPhase) * 0.4;
        t.rightLeg.rotation.x = -Math.sin(t.walkPhase) * 0.4;
      }

      for (let j = i - 1; j >= 0; j--) {
        const other = this.titans[j];
        if (!other.alive) continue;
        const dx = t.position.x - other.position.x;
        const dz = t.position.z - other.position.z;
        const minSep = t.bodyRadius + other.bodyRadius + 1.5;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.001 && dSq < minSep * minSep) {
          const d = Math.sqrt(dSq);
          const push = (minSep - d) * 0.5;
          t.position.x += (dx / d) * push;
          t.position.z += (dz / d) * push;
          other.position.x -= (dx / d) * push;
          other.position.z -= (dz / d) * push;
        }
      }

      t.root.position.x = t.position.x;
      t.root.position.z = t.position.z;
    }
  }

  private updateCivilians(dt: number): void {
    for (let i = this.civilians.length - 1; i >= 0; i--) {
      const c = this.civilians[i];
      if (c.state !== 'fleeing') {
        c.fadeTimer -= dt;
        const s = Math.max(0.01, c.fadeTimer / (c.state === 'rescued' ? 0.85 : 0.42));
        c.root.scale.setScalar(s);
        if (c.state === 'rescued') {
          c.root.position.y += dt * 2.2;
        }
        if (c.fadeTimer <= 0) {
          this.scene.remove(c.root);
          disposeObjectTree(c.root);
          this.civilians.splice(i, 1);
        }
        continue;
      }

      c.beaconRing.rotation.z += dt * 2.4;

      let nearestTitan: TitanInstance | null = null;
      let nearestTitanDist = 68;
      for (const t of this.titans) {
        if (!t.alive) continue;
        const d = Math.hypot(t.position.x - c.position.x, t.position.z - c.position.z);
        if (d < nearestTitanDist) {
          nearestTitanDist = d;
          nearestTitan = t;
        }
      }

      if (nearestTitan) {
        _v1.set(c.position.x - nearestTitan.position.x, 0, c.position.z - nearestTitan.position.z);
      } else {
        _v1.set(-c.position.x, 0, -c.position.z);
      }
      if (_v1.lengthSq() > 0.01) {
        _v1.normalize();
        const desiredYaw = Math.atan2(_v1.x, _v1.z);
        let diff = desiredYaw - c.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        c.yaw += diff * Math.min(1, dt * 4.5);
      } else {
        c.yaw += dt * 0.9;
      }

      c.position.x += Math.sin(c.yaw) * c.speed * dt;
      c.position.z += Math.cos(c.yaw) * c.speed * dt;

      const maxR = Math.min(82, this.world.arenaRadius - 10);
      const rSq = c.position.x * c.position.x + c.position.z * c.position.z;
      if (rSq > maxR * maxR) {
        const r = Math.sqrt(rSq);
        c.position.x = (c.position.x / r) * maxR;
        c.position.z = (c.position.z / r) * maxR;
        c.yaw += Math.PI * 0.65;
      }

      for (const b of this.world.colliders) {
        if (b.kind !== 'building' && b.kind !== 'tower') continue;
        if (
          c.position.x > b.minX - 0.8 &&
          c.position.x < b.maxX + 0.8 &&
          c.position.z > b.minZ - 0.8 &&
          c.position.z < b.maxZ + 0.8
        ) {
          const pL = c.position.x - (b.minX - 0.8);
          const pR = b.maxX + 0.8 - c.position.x;
          const pF = c.position.z - (b.minZ - 0.8);
          const pB = b.maxZ + 0.8 - c.position.z;
          const m = Math.min(pL, pR, pF, pB);
          if (m === pL) c.position.x = b.minX - 0.8;
          else if (m === pR) c.position.x = b.maxX + 0.8;
          else if (m === pF) c.position.z = b.minZ - 0.8;
          else c.position.z = b.maxZ + 0.8;
          c.yaw += 1.2;
        }
      }

      c.root.position.set(c.position.x, 0, c.position.z);
      c.root.rotation.y = c.yaw;
      c.walkPhase += dt * 13;
      const swing = Math.sin(c.walkPhase) * 0.72;
      c.leftLeg.rotation.x = swing;
      c.rightLeg.rotation.x = -swing;
      c.leftArm.rotation.x = -2.2 + swing * 0.45;
      c.rightArm.rotation.x = -2.2 - swing * 0.45;

      if (this.phase === 'playing' && !this.grabbedByTitan && !this.isDevoured) {
        const dScout = Math.hypot(
          this.playerPos.x - c.position.x,
          this.playerPos.z - c.position.z
        );
        if (dScout <= 4.8 && this.playerPos.y <= 5.8) {
          c.state = 'rescued';
          c.fadeTimer = 0.85;
          this.civiliansRescued++;
          const bonus = Math.round(250 * REGIMENT_PRESETS[this.regiment].scoreMult);
          this.score += bonus;
          if (this.score > this.highScore) {
            this.highScore = this.score;
            try {
              localStorage.setItem('titan_breach_highscore', String(this.highScore));
            } catch {
              // ignore
            }
          }
          this.gas = Math.min(this.maxGas, this.gas + 15);
          this.awardCredits(80);
          if (!this.isShifted) {
            this.shiftCharge = Math.min(100, this.shiftCharge + 12);
          }
          this.sound.playCivilianRescued();
          this.pushKillFeed(
            this.regiment,
            REGIMENT_PRESETS[this.regiment].shortName,
            'Town Civilian',
            'Civilian Rescue',
            bonus
          );
          this.showBanner(`CIVILIAN RESCUED! +${bonus} · +80 CR · +15% GAS`, 'supply', 1.9);
          for (let p = 0; p < 14; p++) {
            _v3.set((Math.random() - 0.5) * 6, Math.random() * 6 + 2, (Math.random() - 0.5) * 6);
            this.spawnParticle(c.position, _v3, 0.42, 0.65, 0x38bdf8);
          }
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      anyActive = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleInstanced.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.max(0, 1 - 2.2 * dt));
      const life = 1 - p.age / p.maxAge;
      _dummy.position.copy(p.pos);
      _dummy.scale.setScalar(p.size * (0.4 + life * 0.8));
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      this.particleInstanced.setColorAt(i, p.color);
    }
    if (anyActive) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) {
        this.particleInstanced.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.grabbedByTitan) {
      const t = this.grabbedByTitan;
      t.headGroup.getWorldPosition(_v2);
      const sideAngle = t.yaw + 0.52;
      _v1.set(
        _v2.x + Math.sin(sideAngle) * (6.2 * t.scale),
        _v2.y + 0.35 * t.scale,
        _v2.z + Math.cos(sideAngle) * (6.2 * t.scale)
      );
      this.cameraPos.lerp(_v1, 1 - Math.exp(-10 * dt));
      this.camera.position.copy(this.cameraPos);
      if (this.cameraShake > 0) {
        this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.7;
        this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
      }
      this.cameraLookTarget.lerp(_v2, 1 - Math.exp(-12 * dt));
      this.camera.lookAt(this.cameraLookTarget);
      return;
    }

    const speed = this.playerVel.length();
    const targetFov = THREE.MathUtils.clamp(74 + speed * 0.42, 74, 98);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    const rigScale = this.isShifted && this.playerTitanRig ? this.playerTitanRig.scale : 1;
    const dist =
      this.isShifted && this.playerTitanRig
        ? 10.6 * rigScale
        : 6.2 + Math.min(2.6, speed * 0.045);
    const cosP = Math.cos(this.cameraPitch);
    const sinP = Math.sin(this.cameraPitch);
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);

    _v1.set(
      this.playerPos.x + sinY * cosP * dist,
      this.playerPos.y + (this.isShifted ? 5.2 * rigScale : 2.35) + sinP * dist,
      this.playerPos.z + cosY * cosP * dist
    );
    if (_v1.y < 0.75) _v1.y = 0.75;

    this.cameraPos.lerp(_v1, 1 - Math.exp(-16 * dt));
    this.camera.position.copy(this.cameraPos);

    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.65;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.65;
    }

    _v2.set(
      this.playerPos.x,
      this.playerPos.y + (this.isShifted ? 4.4 * rigScale : 1.85),
      this.playerPos.z
    );
    this.cameraLookTarget.lerp(_v2, 1 - Math.exp(-20 * dt));
    this.camera.lookAt(this.cameraLookTarget);

    _camRight.set(cosY, 0, -sinY);
    const sideSpeed = this.playerVel.dot(_camRight);
    const targetRoll = THREE.MathUtils.clamp(-sideSpeed * 0.0045, -0.14, 0.14);
    this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 8, dt);
    if (Math.abs(this.cameraRoll) > 0.001) {
      this.camera.rotateZ(this.cameraRoll);
    }
  }

  private emitHud(): void {
    let nearResupply = false;
    let resupplyCooldown = 0;
    for (const st of this.world.resupplyStations) {
      if (this.playerPos.distanceTo(st.position) <= 6.2) {
        nearResupply = true;
        resupplyCooldown = Math.ceil(st.cooldown);
        break;
      }
    }

    let nearestTitanDist: number | null = null;
    let dangerAngleRad: number | null = null;
    let napeInStrikeRange = false;
    let bestThreat = Infinity;
    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    if (_camForward.lengthSq() > 0) _camForward.normalize();

    const radarRange = 165;
    const cosY = Math.cos(this.cameraYaw);
    const sinY = Math.sin(this.cameraYaw);
    const radarBlips: HudSnapshot['radarBlips'] = [];
    const screenMarkers: HudSnapshot['screenMarkers'] = [];

    const projectWorldToScreen = (
      worldPos: THREE.Vector3,
      id: string,
      label: string,
      kind: 'checkpoint' | 'supply' | 'nape' | 'castle' | 'civilian',
      distance: number
    ) => {
      _v2.copy(worldPos);
      _v2.project(this.camera);
      if (_v2.z > 1) return;
      const xPct = THREE.MathUtils.clamp(((_v2.x + 1) * 0.5) * 100, 6, 94);
      const yPct = THREE.MathUtils.clamp(((-_v2.y + 1) * 0.5) * 100, 10, 86);
      screenMarkers.push({
        id,
        xPct,
        yPct,
        distance: Math.round(distance),
        label,
        kind,
      });
    };

    const pushRadarBlip = (
      pos: THREE.Vector3,
      kind: 'titan' | 'boss' | 'supply' | 'checkpoint' | 'castle' | 'civilian'
    ) => {
      const rx = pos.x - this.playerPos.x;
      const rz = pos.z - this.playerPos.z;
      const localX = (rx * cosY - rz * sinY) / radarRange;
      const localZ = (rx * sinY + rz * cosY) / radarRange;
      const mag = Math.hypot(localX, localZ);
      const clampedX = mag > 0.92 ? (localX / mag) * 0.92 : localX;
      const clampedZ = mag > 0.92 ? (localZ / mag) * 0.92 : localZ;
      radarBlips.push({ dx: clampedX, dz: clampedZ, kind });
    };

    for (const st of this.world.resupplyStations) {
      if (st.cooldown <= 0) {
        pushRadarBlip(st.position, 'supply');
      }
    }

    let civMarkersShown = 0;
    for (const c of this.civilians) {
      if (c.state !== 'fleeing') continue;
      pushRadarBlip(c.position, 'civilian');
      if (civMarkersShown < 3) {
        const dCiv = Math.hypot(c.position.x - this.playerPos.x, c.position.z - this.playerPos.z);
        if (dCiv > 5 && dCiv < 92) {
          _v3.set(c.position.x, 2.3, c.position.z);
          projectWorldToScreen(_v3, `civ-${c.id}`, 'RESCUE', 'civilian', dCiv);
          civMarkersShown++;
        }
      }
    }

    if (this.gas < 45 || this.spareBlades <= 1 || this.bladeDurability <= 0) {
      let bestDepotDist = Infinity;
      let bestDepotPos: THREE.Vector3 | null = null;
      for (const st of this.world.resupplyStations) {
        if (st.cooldown > 0) continue;
        const d = this.playerPos.distanceTo(st.position);
        if (d < bestDepotDist) {
          bestDepotDist = d;
          bestDepotPos = st.position;
        }
      }
      if (bestDepotPos && bestDepotDist > 8) {
        _v3.copy(bestDepotPos).setY(4.5);
        projectWorldToScreen(_v3, 'supply-nearest', 'SUPPLY', 'supply', bestDepotDist);
      }
    }

    for (const t of this.titans) {
      if (!t.alive) continue;
      pushRadarBlip(t.position, t.isBoss ? 'boss' : 'titan');
      const d = this.playerPos.distanceTo(t.position);
      if (nearestTitanDist === null || d < nearestTitanDist) nearestTitanDist = d;
      const dNape = this.playerPos.distanceTo(t.napeWorldPos);
      _v2.subVectors(this.playerPos, t.napeWorldPos);
      const tFwdX = Math.sin(t.yaw);
      const tFwdZ = Math.cos(t.yaw);
      const behindDot = _v2.x * tFwdX + _v2.z * tFwdZ;
      if (
        dNape <= 5.2 + t.scale * 0.85 &&
        (behindDot < 0.75 || this.playerPos.y + 1.25 >= t.napeWorldPos.y - 0.3)
      ) {
        napeInStrikeRange = true;
        projectWorldToScreen(t.napeWorldPos, `nape-${t.id}`, 'SLASH NAPE', 'nape', dNape);
      }
      if (d < 34 && d < bestThreat) {
        bestThreat = d;
        _v1.subVectors(t.position, this.playerPos).setY(0).normalize();
        const cross = _camForward.x * _v1.z - _camForward.z * _v1.x;
        const dot = _camForward.dot(_v1);
        dangerAngleRad = Math.atan2(cross, dot);
      }
    }

    const aliveCount = this.titans.filter((t) => t.alive).length;
    const isBoosting =
      this.phase === 'playing' &&
      !this.grabbedByTitan &&
      (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.keys['KeyK'] || this.touchBoostActive) &&
      this.gas > 0.5;

    let objectiveTitle = `Defend Sector — Wave ${this.wave}/${this.maxWaves}`;
    let objectiveDetail =
      this.missionMode === 'district' && this.civiliansTotal > 0
        ? `${aliveCount} ${aliveCount === 1 ? 'Titan' : 'Titans'} · ${this.civiliansRescued}/${this.civiliansTotal} Saved`
        : `${aliveCount} ${aliveCount === 1 ? 'Titan' : 'Titans'} remaining`;
    let checkpointDistance: number | null = null;
    const castleActive =
      this.world.castleCenter !== null &&
      (this.missionMode === 'castle' ||
        (this.missionMode === 'expedition' && this.expeditionStage === 3));

    if (this.world.castleCenter) {
      pushRadarBlip(this.world.castleCenter, 'castle');
      if (castleActive) {
        const dCastle = Math.hypot(
          this.playerPos.x - this.world.castleCenter.x,
          this.playerPos.z - this.world.castleCenter.z
        );
        if (dCastle > 26) {
          _v3.copy(this.world.castleCenter).setY(36);
          projectWorldToScreen(_v3, 'utgard-castle', 'UTGARD CASTLE', 'castle', dCastle);
        }
      }
    }

    if (this.missionMode === 'castle') {
      objectiveTitle = `Protect Utgard Castle — Wave ${this.wave}/${this.maxWaves}`;
      objectiveDetail = `${aliveCount} ${aliveCount === 1 ? 'Titan' : 'Titans'} besieging`;
    } else if (this.missionMode === 'expedition') {
      if (this.expeditionStage === 1 && this.world.checkpoints[0]) {
        const cp = this.world.checkpoints[0];
        checkpointDistance = Math.round(
          Math.hypot(this.playerPos.x - cp.position.x, this.playerPos.z - cp.position.z)
        );
        objectiveTitle = 'Stage 1/3 · Reach Alpha Scout Camp';
        objectiveDetail = `Follow Gold Flare (${checkpointDistance}m)`;
        pushRadarBlip(cp.position, 'checkpoint');
        _v3.copy(cp.position).setY(14);
        projectWorldToScreen(_v3, 'cp-1', 'ALPHA CAMP', 'checkpoint', checkpointDistance);
      } else if (this.expeditionStage === 2 && this.world.checkpoints[1]) {
        const cp = this.world.checkpoints[1];
        checkpointDistance = Math.round(
          Math.hypot(this.playerPos.x - cp.position.x, this.playerPos.z - cp.position.z)
        );
        objectiveTitle = 'Stage 2/3 · Deep Forest Ridge';
        objectiveDetail = `Swing through Giant Trees (${checkpointDistance}m)`;
        pushRadarBlip(cp.position, 'checkpoint');
        _v3.copy(cp.position).setY(14);
        projectWorldToScreen(_v3, 'cp-2', 'SIGNAL RIDGE', 'checkpoint', checkpointDistance);
      } else {
        objectiveTitle = 'Stage 3/3 · Protect Utgard Castle';
        objectiveDetail = `${aliveCount} hostiles besieging fort`;
      }
    }

    if (!this.bossTitan || !this.bossTitan.alive) {
      this.bossTitan = this.titans.find((t) => t.alive && t.isBoss) ?? null;
    }
    const bossAlive = this.bossTitan && this.bossTitan.alive;

    this.onHudUpdate({
      phase: this.phase,
      missionMode: this.missionMode,
      regiment: this.regiment,
      pointerLocked: this.pointerLocked,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      gas: Math.round(this.gas),
      maxGas: this.maxGas,
      bladeDurability: Math.round(this.bladeDurability),
      spareBlades: this.spareBlades,
      maxSpareBlades: this.maxSpareBlades,
      bladesBroken: this.bladeDurability <= 0,
      speedKmh: Math.round(this.playerVel.length() * 3.6),
      leftHooked: this.leftHook.active,
      rightHooked: this.rightHook.active,
      canHookLeft: this.aimTargetDist !== null,
      canHookRight: this.aimTargetDist !== null,
      hookTargetDistance: this.aimTargetDist !== null ? Math.round(this.aimTargetDist) : null,
      hookTargetIsTitan: this.aimTargetTitan !== null,
      nearResupply,
      resupplyCooldown,
      wave: this.wave,
      maxWaves: this.maxWaves,
      titansRemaining: aliveCount,
      kills: this.kills,
      napeKills: this.napeKills,
      combo: this.combo,
      score: this.score,
      highScore: this.highScore,
      credits: this.credits,
      sessionCreditsEarned: this.sessionCreditsEarned,
      ownedShifters: [...this.ownedShifters],
      equippedShifter: this.equippedShifter,
      serumVials: this.serumVials,
      isShifted: this.isShifted,
      shiftForm: this.shiftForm,
      shiftTimeLeft: Math.max(0, Math.round(this.shiftTimeLeft)),
      shiftMaxTime: this.shiftMaxTime,
      shiftCharge: Math.round(this.shiftCharge),
      maxSpeedReached: this.maxSpeedReached,
      bannerMessage: this.bannerMessage,
      bannerTone: this.bannerTone,
      damageFlash: this.damageFlash,
      slashFlash: this.slashFlash,
      dangerAngleRad,
      nearestTitanDist: nearestTitanDist !== null ? Math.round(nearestTitanDist) : null,
      isBoosting,
      napeInStrikeRange: !this.isShifted && napeInStrikeRange,
      objectiveTitle,
      objectiveDetail,
      checkpointDistance,
      bossName: bossAlive ? `${this.bossTitan!.displayName} (Boss)` : null,
      bossHp: bossAlive ? Math.max(0, Math.round(this.bossTitan!.hp)) : 0,
      bossMaxHp: bossAlive ? this.bossTitan!.maxHp : 1,
      castleHp: castleActive ? Math.round(this.castleHp) : null,
      castleMaxHp: this.castleMaxHp,
      castleUnderAttack: this.castleUnderAttackTimer > 0,
      grabbedByTitan: this.grabbedByTitan !== null,
      grabProgress: this.grabbedByTitan
        ? Math.min(100, Math.round((this.grabTimer / 2.25) * 100))
        : 0,
      grabEscapePct: Math.round(this.grabStruggle),
      isDevoured: this.isDevoured,
      civiliansRescued: this.civiliansRescued,
      civiliansTotal: this.civiliansTotal,
      killFeed: [...this.killFeed],
      radarBlips,
      screenMarkers,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.safeExitPointerLock();

    this.sound.dispose();
    this.world.dispose();
    this.textures.dispose();

    this.clearTitans();
    this.clearCivilians();
    disposeObjectTree(this.scout.root);
    if (this.playerTitanRig) {
      disposeObjectTree(this.playerTitanRig.root);
      this.playerTitanRig = null;
    }

    for (const hook of [this.leftHook, this.rightHook]) {
      hook.cableMesh.geometry.dispose();
      (hook.cableMesh.material as THREE.Material).dispose();
      hook.hookTipMesh.geometry.dispose();
      (hook.hookTipMesh.material as THREE.Material).dispose();
    }

    this.shiftLightningMesh.geometry.dispose();
    (this.shiftLightningMesh.material as THREE.Material).dispose();
    this.particleInstanced.geometry.dispose();
    (this.particleInstanced.material as THREE.Material).dispose();

    this.envTexture?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
