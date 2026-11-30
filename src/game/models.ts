import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { REGIMENT_PRESETS, RegimentId, TITAN_DISPLAY_NAMES, TitanVariant } from './types';

export interface ScoutRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  cloak: THREE.Mesh;
  hoodCollar: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftBlade: THREE.Mesh;
  rightBlade: THREE.Mesh;
  leftWinch: THREE.Object3D;
  rightWinch: THREE.Object3D;
  leftThruster: THREE.Object3D;
  rightThruster: THREE.Object3D;
  slashArcMesh: THREE.Mesh;
}

export function updateScoutRegimentAppearance(
  rig: ScoutRig,
  regiment: RegimentId,
  textures: ProceduralTextureSet
): void {
  const preset = REGIMENT_PRESETS[regiment];
  const cloakMat = rig.cloak.material as THREE.MeshPhysicalMaterial;
  cloakMat.map = textures.cloakCrests[regiment];
  cloakMat.color.setHex(0xffffff);
  cloakMat.needsUpdate = true;

  const hoodMat = rig.hoodCollar.material as THREE.MeshPhysicalMaterial;
  hoodMat.color.setHex(preset.cloakColor);
  hoodMat.needsUpdate = true;
}

export function createScoutModel(
  regiment: RegimentId,
  textures: ProceduralTextureSet
): ScoutRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const preset = REGIMENT_PRESETS[regiment];

  // Grounding contact shadow directly beneath boots
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: 0x8f6e4b,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.84,
    metalness: 0.02,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xc4a47c),
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece3,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.82,
    metalness: 0.0,
  });
  const cloakMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.cloakCrests[regiment],
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.82,
    metalness: 0.02,
    sheen: 0.72,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0x475569),
    side: THREE.DoubleSide,
  });
  const hoodMat = new THREE.MeshPhysicalMaterial({
    color: preset.cloakColor,
    normalMap: textures.clothNormal,
    roughness: 0.82,
    sheen: 0.65,
    sheenColor: new THREE.Color(0x475569),
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0d4,
    normalMap: textures.clothNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.86,
    metalness: 0.0,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2316,
    roughness: 0.48,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    metalness: 0.88,
    roughness: 0.28,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    map: textures.bladeSteel,
    metalness: 0.94,
    roughness: 0.16,
    anisotropy: 0.85,
    clearcoat: 0.3,
    clearcoatRoughness: 0.18,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2a3545,
    metalness: 0.86,
    roughness: 0.26,
  });
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xedc1a0,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.6,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1513,
    roughness: 0.52,
    metalness: 0.08,
  });

  // 1. Sculpted Anatomical Torso + Cropped Survey Corps Jacket + Harness Straps
  const shirtTorso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.165, 0.44, 14),
    shirtMat
  );
  shirtTorso.scale.set(1.18, 1, 0.72);
  shirtTorso.position.set(0, 1.12, 0);
  shirtTorso.castShadow = true;
  bodyPivot.add(shirtTorso);

  // Sculpted cropped jacket profile using LatheGeometry
  const jacketPoints = [
    new THREE.Vector2(0.195, 0),
    new THREE.Vector2(0.215, 0.14),
    new THREE.Vector2(0.245, 0.34),
    new THREE.Vector2(0.225, 0.44),
    new THREE.Vector2(0.11, 0.46),
  ];
  const jacketGeo = new THREE.LatheGeometry(jacketPoints, 16);
  const jacketMesh = new THREE.Mesh(jacketGeo, jacketMat);
  jacketMesh.scale.set(1.06, 1.0, 0.68);
  jacketMesh.position.set(0, 1.05, 0);
  jacketMesh.castShadow = true;
  bodyPivot.add(jacketMesh);

  // Jacket Lapels & Front Collar
  const lapelGeo = new THREE.BoxGeometry(0.065, 0.3, 0.04);
  for (const side of [-1, 1] as const) {
    const lapel = new THREE.Mesh(lapelGeo, jacketMat);
    lapel.position.set(side * 0.095, 1.32, 0.155);
    lapel.rotation.z = side * -0.18;
    bodyPivot.add(lapel);
  }

  // Criss-Cross Leather ODM Chest & Waist Harness + Brass Buckles
  const strapGeo = new THREE.BoxGeometry(0.042, 0.58, 0.028);
  for (const side of [-1, 1] as const) {
    const chestStrap = new THREE.Mesh(strapGeo, leatherMat);
    chestStrap.position.set(0, 1.22, 0.162);
    chestStrap.rotation.z = side * 0.48;
    bodyPivot.add(chestStrap);

    const backStrap = new THREE.Mesh(strapGeo, leatherMat);
    backStrap.position.set(0, 1.22, -0.162);
    backStrap.rotation.z = side * 0.48;
    bodyPivot.add(backStrap);
  }
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.225, 0.12, 16),
    leatherMat
  );
  belt.scale.set(1.15, 1, 0.74);
  belt.position.set(0, 0.94, 0);
  belt.castShadow = true;
  bodyPivot.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.04), brassMat);
  beltBuckle.position.set(0, 0.94, 0.165);
  bodyPivot.add(beltBuckle);

  // Waist leather skirt flaps
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.62 });
  const waistSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.27, 0.22, 14, 1, true, Math.PI * 0.3, Math.PI * 1.4),
    skirtMat
  );
  waistSkirt.scale.set(1.12, 1, 0.76);
  waistSkirt.position.set(0, 0.82, 0);
  bodyPivot.add(waistSkirt);

  // 2. Neck & Sculpted Realistic-Anime Head + Eyes + Layered Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.14, 10), skinMat);
  neck.position.set(0, 1.52, 0.01);
  bodyPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0.02);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 16), skinMat);
  cranium.scale.set(0.9, 1.05, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jawChin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 12), skinMat);
  jawChin.rotation.x = Math.PI;
  jawChin.scale.set(0.95, 1, 0.85);
  jawChin.position.set(0, -0.095, 0.025);
  headGroup.add(jawChin);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 5), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.02, 0.152);
  headGroup.add(nose);

  // Detailed Eyes (Sclera + Steel-Gray Iris + Dark Pupil + Brow Line)
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const side of [-1, 1] as const) {
    const sclera = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.022), scleraMat);
    sclera.position.set(side * 0.052, 0.01, 0.143);
    sclera.rotation.y = side * 0.22;
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.01, 10), irisMat);
    iris.position.set(side * 0.052, 0.01, 0.145);
    iris.rotation.y = side * 0.22;
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.005, 8), pupilMat);
    pupil.position.set(side * 0.052, 0.01, 0.146);
    pupil.rotation.y = side * 0.22;
    headGroup.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.009, 0.012), hairMat);
    brow.position.set(side * 0.052, 0.032, 0.143);
    brow.rotation.set(0, side * 0.22, side * -0.14);
    headGroup.add(brow);
  }

  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.66),
    hairMat
  );
  hairBack.position.set(0, 0.02, -0.02);
  hairBack.rotation.x = -0.34;
  hairBack.castShadow = true;
  headGroup.add(hairBack);

  const bangGeo = new THREE.ConeGeometry(0.038, 0.135, 5);
  for (let b = -3; b <= 3; b++) {
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(b * 0.032, 0.088, 0.138 - Math.abs(b) * 0.015);
    bang.rotation.set(Math.PI + 0.18, 0, b * 0.16);
    headGroup.add(bang);
  }
  bodyPivot.add(headGroup);

  // 3. Draped Regiment Cloak with Natural Shoulder Folds & Painted Crest
  const hoodCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.225, 0.07, 10, 20, Math.PI * 1.38),
    hoodMat
  );
  hoodCollar.position.set(0, 1.48, -0.06);
  hoodCollar.rotation.set(Math.PI / 2 - 0.2, 0, Math.PI * 0.81);
  hoodCollar.castShadow = true;
  bodyPivot.add(hoodCollar);

  const cloakGeo = new THREE.PlaneGeometry(0.84, 0.94, 12, 10);
  cloakGeo.translate(0, -0.47, 0);
  const cPos = cloakGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const foldWave = Math.sin(x * 16) * 0.024 * Math.min(1, Math.abs(y) * 1.4);
    const wrap = -Math.pow(x * 1.35, 2) * 0.15 - Math.abs(y) * 0.06;
    cPos.setZ(i, wrap + foldWave);
  }
  cloakGeo.computeVertexNormals();

  const cloak = new THREE.Mesh(cloakGeo, cloakMat);
  cloak.position.set(0, 1.5, -0.155);
  cloak.rotation.x = 0.2;
  cloak.castShadow = true;
  bodyPivot.add(cloak);

  // 4. Precision ODM Hip Scabbards, Stacked Blades, Gas Cylinders & Braided Hoses
  const createHipRig = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.33, 0.91, -0.04);

    // Beveled Scabbard Main Body + Trim Rail
    const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.21, 0.8), darkMetalMat);
    scabbard.rotation.x = 0.26;
    scabbard.position.set(0, -0.06, -0.12);
    scabbard.castShadow = true;
    hip.add(scabbard);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.045, 0.82), steelMat);
    rail.rotation.x = 0.26;
    rail.position.set(0, 0.01, -0.12);
    hip.add(rail);

    // 4 Stacked Spare Snap-Blade Ends
    for (let b = 0; b < 4; b++) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.05, 0.16), steelMat);
      tip.rotation.x = 0.26;
      tip.position.set((b - 1.5) * 0.025, -0.15, 0.28);
      hip.add(tip);
    }

    // Brushed Steel Compressed Gas Cylinder + Brass Valve Cap
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.52, 14), steelMat);
    tank.rotation.x = Math.PI / 2 + 0.24;
    tank.position.set(side * 0.058, 0.065, -0.15);
    tank.castShadow = true;
    hip.add(tank);

    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.06, 10), brassMat);
    valve.rotation.x = Math.PI / 2 + 0.24;
    valve.position.set(side * 0.058, 0.0, 0.11);
    hip.add(valve);

    // Curved Pressure Hose connecting Tank to Back Turbine
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.058, 0.12, -0.38),
      new THREE.Vector3(side * 0.01, 0.15, -0.45),
      new THREE.Vector3(side * -0.22, 0.05, -0.2),
    ]);
    const hose = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 10, 0.016, 6, false),
      darkMetalMat
    );
    hip.add(hose);

    const winch = new THREE.Object3D();
    winch.position.set(side * 0.06, 0.02, 0.22);
    hip.add(winch);

    bodyPivot.add(hip);
    return winch;
  };

  const leftWinch = createHipRig(-1);
  const rightWinch = createHipRig(1);

  // Central ODM Anchor Reel & Twin Gas Turbine Nozzles
  const thrusterPack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.145, 0.2, 16),
    darkMetalMat
  );
  thrusterPack.rotation.x = Math.PI / 2;
  thrusterPack.position.set(0, 0.95, -0.2);
  thrusterPack.castShadow = true;
  bodyPivot.add(thrusterPack);

  const turbineCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.07, 0.22, 12),
    brassMat
  );
  turbineCore.rotation.x = Math.PI / 2;
  turbineCore.position.set(0, 0.95, -0.21);
  bodyPivot.add(turbineCore);

  const leftThruster = new THREE.Object3D();
  leftThruster.position.set(-0.1, 0.92, -0.32);
  bodyPivot.add(leftThruster);

  const rightThruster = new THREE.Object3D();
  rightThruster.position.set(0.1, 0.92, -0.32);
  bodyPivot.add(rightThruster);

  // 5. Sculpted Arms, Gauntlets, Trigger Handgrips & Ultrahard Snap-Blades
  const createArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.28, 1.43, 0);

    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), jacketMat);
    armGroup.add(shoulderPad);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.052, 0.24, 12),
      jacketMat
    );
    upperSleeve.position.set(0, -0.12, 0.03);
    upperSleeve.rotation.x = -0.2;
    upperSleeve.castShadow = true;
    armGroup.add(upperSleeve);

    const forearmSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.042, 0.24, 12),
      jacketMat
    );
    forearmSleeve.position.set(0, -0.31, 0.12);
    forearmSleeve.rotation.x = -0.58;
    forearmSleeve.castShadow = true;
    armGroup.add(forearmSleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
    hand.position.set(0, -0.4, 0.22);
    armGroup.add(hand);

    // Pistol-style ODM handgrip + trigger lever + handguard
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.22, 10), darkMetalMat);
    grip.position.set(0, -0.4, 0.23);
    grip.rotation.x = Math.PI / 2 - 0.15;
    armGroup.add(grip);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.09, 0.095), darkMetalMat);
    guard.position.set(0, -0.44, 0.26);
    armGroup.add(guard);

    const bladeGeo = new THREE.BoxGeometry(0.012, 0.068, 1.02);
    bladeGeo.translate(0, 0, 0.58);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    blade.position.set(0, -0.4, 0.23);
    blade.rotation.x = -0.12;
    blade.castShadow = true;
    armGroup.add(blade);

    bodyPivot.add(armGroup);
    return { armGroup, blade };
  };

  const leftArmObj = createArm(-1);
  const rightArmObj = createArm(1);

  // 6. Sculpted Legs: Riding Breeches + Knee Cuffs + Knee-High Leather Boots
  const createLeg = (side: -1 | 1) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.125, 0.86, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.065, 0.42, 12),
      pantsMat
    );
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    legGroup.add(thigh);

    const strap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.08, 0.055, 12),
      leatherMat
    );
    strap.position.set(0, -0.22, 0);
    legGroup.add(strap);

    const bootCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.066, 0.08, 12),
      leatherMat
    );
    bootCuff.position.set(0, -0.42, 0);
    legGroup.add(bootCuff);

    const boot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.052, 0.4, 12),
      leatherMat
    );
    boot.position.set(0, -0.64, 0);
    boot.castShadow = true;
    legGroup.add(boot);

    const foot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.12, 4, 8),
      leatherMat
    );
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.82, 0.05);
    legGroup.add(foot);

    bodyPivot.add(legGroup);
    return legGroup;
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  // 7. Steel Slash Crescent Arc
  const slashGeo = new THREE.RingGeometry(1.15, 2.5, 36, 1, -Math.PI * 0.45, Math.PI * 0.9);
  slashGeo.rotateX(-Math.PI / 2);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const slashArcMesh = new THREE.Mesh(slashGeo, slashMat);
  slashArcMesh.position.set(0, 1.2, 0.48);
  bodyPivot.add(slashArcMesh);

  return {
    root,
    bodyPivot,
    cloak,
    hoodCollar,
    leftArm: leftArmObj.armGroup,
    rightArm: rightArmObj.armGroup,
    leftLeg,
    rightLeg,
    leftBlade: leftArmObj.blade,
    rightBlade: rightArmObj.blade,
    leftWinch,
    rightWinch,
    leftThruster,
    rightThruster,
    slashArcMesh,
  };
}

export interface TitanInstance {
  id: number;
  variant: TitanVariant;
  displayName: string;
  isBoss: boolean;
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  napeMesh: THREE.Mesh;
  napeRing: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  rightHandPivot: THREE.Object3D;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  scale: number;
  height: number;
  hp: number;
  maxHp: number;
  speed: number;
  walkPhase: number;
  attackCooldown: number;
  attackWindup: number;
  stunTimer: number;
  dyingTimer: number;
  fallDir: number;
  fallImpactDone: boolean;
  alive: boolean;
  stepThudAccumulator: number;
  bodyRadius: number;
  napeWorldPos: THREE.Vector3;
  torsoWorldPos: THREE.Vector3;
}

export function createTitanModel(
  id: number,
  variant: TitanVariant,
  textures: ProceduralTextureSet,
  startPos: THREE.Vector3
): TitanInstance {
  const isColossal = variant === 'colossal';
  const isArmored = variant === 'armored';
  const isFemale = variant === 'female';
  const isJaw = variant === 'jaw';
  const isAttack = variant === 'attack';
  const isBoss = isColossal || isArmored || isFemale || isJaw || isAttack;
  const displayName = TITAN_DISPLAY_NAMES[variant];

  const scale = isColossal
    ? 2.15
    : isArmored
    ? 1.38
    : isAttack
    ? 1.32
    : isFemale
    ? 1.28
    : variant === 'abnormal'
    ? 1.25
    : isJaw
    ? 0.92
    : 0.96;
  const maxHp = isColossal
    ? 540
    : isArmored
    ? 460
    : isAttack
    ? 400
    : isFemale
    ? 380
    : isJaw
    ? 320
    : variant === 'abnormal'
    ? 160
    : 120;
  const baseSpeed = isJaw
    ? 16.8
    : isFemale
    ? 15.2
    : isAttack
    ? 15.4
    : variant === 'abnormal'
    ? 13.8
    : isArmored
    ? 12.6
    : isColossal
    ? 7.4
    : 9.4;

  const skinColor = isColossal
    ? 0xc04637
    : isArmored
    ? 0x9b362b
    : isAttack
    ? 0xd6a083
    : isFemale
    ? 0xe2b7a2
    : isJaw
    ? 0xc89a84
    : variant === 'abnormal'
    ? 0xdca187
    : 0xd3a288;

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinColor,
    map: isColossal || isArmored ? textures.colossalMuscle : textures.titanSkin,
    normalMap: isColossal || isArmored ? textures.colossalMuscleNormal : textures.titanSkinNormal,
    normalScale: new THREE.Vector2(isColossal || isArmored ? 1.4 : 0.9, isColossal || isArmored ? 1.4 : 0.9),
    roughness: isColossal || isArmored ? 0.36 : 0.64,
    metalness: 0.02,
    clearcoat: isColossal ? 0.28 : 0.06,
    clearcoatRoughness: isColossal ? 0.38 : 0.72,
  });

  const deepMuscleMat = new THREE.MeshPhysicalMaterial({
    color: isColossal ? 0x7c1812 : isFemale ? 0xa93c34 : 0x9b4538,
    map: textures.colossalMuscle,
    normalMap: textures.colossalMuscleNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: isColossal ? 0.32 : 0.52,
    clearcoat: 0.2,
  });

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8cbb6,
    normalMap: textures.wallNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.36,
    clearcoatRoughness: 0.28,
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
  });

  const boneMat = new THREE.MeshStandardMaterial({
    color: isJaw ? 0xf2ece1 : 0xe7dfd1,
    roughness: isJaw ? 0.38 : 0.55,
    metalness: 0.06,
  });

  const shadowHollowMat = new THREE.MeshStandardMaterial({
    color: 0x160a08,
    roughness: 0.95,
  });

  const napeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.95,
    roughness: 0.32,
  });

  const eyeIrisMat = new THREE.MeshBasicMaterial({
    color: isColossal
      ? 0xfb923c
      : isAttack
      ? 0x22c55e
      : isFemale
      ? 0x38bdf8
      : isJaw || isArmored
      ? 0xfbbf24
      : 0xfef08a,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: isFemale
      ? 0xe6c35c
      : isAttack
      ? 0x241914
      : isJaw
      ? 0x171412
      : isArmored
      ? 0xc2b59b
      : variant === 'abnormal'
      ? 0x3b1808
      : 0x1c1714,
    roughness: isFemale ? 0.52 : 0.78,
    metalness: 0.05,
  });

  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.scale.setScalar(scale);
  root.position.copy(startPos);

  // Soft Grounding Contact Shadow beneath Titan
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // 1. Sculpted Anatomical Torso (Lathe V-Taper + Pectorals + Abs + Trapezius)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 4.15, 0);
  root.add(torsoGroup);

  const torsoProfile = [
    new THREE.Vector2(0.84, -0.55),
    new THREE.Vector2(0.76, -0.05),
    new THREE.Vector2(0.7, 0.45),
    new THREE.Vector2(0.82, 1.05),
    new THREE.Vector2(1.06, 1.75),
    new THREE.Vector2(1.02, 2.2),
    new THREE.Vector2(0.42, 2.55),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 18);
  const torsoCore = new THREE.Mesh(torsoGeo, skinMat);
  torsoCore.scale.set(isFemale ? 0.95 : isArmored ? 1.15 : 1.08, 1.0, isFemale ? 0.65 : 0.74);
  torsoCore.castShadow = true;
  torsoCore.receiveShadow = true;
  torsoGroup.add(torsoCore);

  // Sculpted Pectoral Slabs & Deltoid Caps
  for (const side of [-1, 1] as const) {
    const pec = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 12),
      isArmored ? armorMat : isColossal ? deepMuscleMat : skinMat
    );
    pec.scale.set(isFemale ? 0.92 : 1.1, 0.85, isArmored ? 0.76 : 0.68);
    pec.position.set(side * (isFemale ? 0.42 : 0.48), 1.55, 0.48);
    pec.castShadow = true;
    torsoGroup.add(pec);

    const deltoid = new THREE.Mesh(
      new THREE.SphereGeometry(isArmored ? 0.62 : 0.54, 14, 12),
      isArmored ? armorMat : isColossal || isFemale ? deepMuscleMat : skinMat
    );
    deltoid.scale.set(isArmored ? 1.15 : 1.05, 1.15, 0.95);
    deltoid.position.set(side * (isFemale ? 1.05 : 1.18), 1.95, 0.02);
    deltoid.castShadow = true;
    torsoGroup.add(deltoid);
  }

  // Sculpted Abdominal Segments (Armored Plates for Armored Titan)
  for (let row = 0; row < 3; row++) {
    for (const side of [-1, 1] as const) {
      const ab = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 8),
        isArmored ? armorMat : skinMat
      );
      ab.scale.set(isArmored ? 1.28 : 1.15, 0.82, isArmored ? 0.72 : 0.65);
      ab.position.set(side * 0.27, 0.92 - row * 0.36, 0.46 - row * 0.04);
      torsoGroup.add(ab);
    }
  }

  // Armored Titan Dorsal Shoulder & Spine Plates (Nape remains exposed!)
  if (isArmored) {
    for (const side of [-1, 1] as const) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.38, 0.95), armorMat);
      pauldron.position.set(side * 1.18, 2.26, -0.04);
      pauldron.rotation.z = side * -0.28;
      pauldron.castShadow = true;
      torsoGroup.add(pauldron);
    }
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.78, 0.32), armorMat);
    chestPlate.position.set(0, 1.52, 0.62);
    chestPlate.castShadow = true;
    torsoGroup.add(chestPlate);
  }

  // Female Titan Exposed Crimson Muscle Rib Accent
  if (isFemale) {
    for (const side of [-1, 1] as const) {
      const flank = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.85, 6, 8), deepMuscleMat);
      flank.position.set(side * 0.64, 0.95, 0.14);
      flank.rotation.z = side * 0.14;
      torsoGroup.add(flank);
    }
  }

  // Colossal Titan Exposed Curved Ribcage & Tendons
  if (isColossal) {
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.76 - r * 0.04, 0.065, 8, 18, Math.PI * 1.25),
        boneMat
      );
      rib.rotation.x = Math.PI / 2 + 0.14;
      rib.rotation.z = -Math.PI * 0.125;
      rib.scale.set(1.22, 0.78, 1);
      rib.position.set(0, 1.62 - r * 0.32, 0.08);
      torsoGroup.add(rib);
    }
    const sternum = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.15, 6, 10), boneMat);
    sternum.position.set(0, 1.18, 0.65);
    torsoGroup.add(sternum);
  }

  // Thick Muscular Neck Column
  const neckCol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.48, 0.65, 14),
    isColossal ? deepMuscleMat : skinMat
  );
  neckCol.position.set(0, 2.55, 0.06);
  neckCol.castShadow = true;
  torsoGroup.add(neckCol);

  // Exposed Nape Weak-Spot + Target Halo
  const napeMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.48, 6, 10), napeMat);
  napeMesh.position.set(0, 2.52, -0.56);
  torsoGroup.add(napeMesh);

  const napeRingGeo = new THREE.RingGeometry(0.68, 0.88, 28);
  const napeRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const napeRing = new THREE.Mesh(napeRingGeo, napeRingMat);
  napeRing.position.set(0, 2.52, -0.88);
  torsoGroup.add(napeRing);

  // 2. Sculpted Realistic Titan Head (Cheekbones, Nose Bridge, Deep Orbital Sockets, Teeth)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.02, 0.16);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 16), skinMat);
  cranium.scale.set(0.9, 1.12, 1.0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Brow & Cheekbone Structure
  const brow = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, 0.66, 6, 10),
    isColossal || isJaw ? boneMat : isArmored ? armorMat : skinMat
  );
  brow.rotation.z = Math.PI / 2;
  brow.position.set(0, 0.24, 0.56);
  headGroup.add(brow);

  const noseBridge = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.3, 6),
    isArmored ? armorMat : isJaw ? boneMat : skinMat
  );
  noseBridge.rotation.x = Math.PI * 0.42;
  noseBridge.position.set(0, 0.02, 0.68);
  headGroup.add(noseBridge);

  // Sunken Eye Sockets + Detailed Sclera & Glowing/Piercing Iris
  const scleraMat = new THREE.MeshBasicMaterial({ color: isColossal ? 0x2a0808 : 0xf1f5f9 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090505 });
  for (const side of [-1, 1] as const) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), shadowHollowMat);
    socket.scale.set(1.12, 0.86, 0.52);
    socket.position.set(side * 0.25, 0.11, 0.55);
    headGroup.add(socket);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), scleraMat);
    eyeball.position.set(side * 0.25, 0.11, 0.6);
    headGroup.add(eyeball);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeIrisMat);
    iris.position.set(side * 0.25, 0.11, 0.645);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), pupilMat);
    pupil.position.set(side * 0.25, 0.11, 0.682);
    headGroup.add(pupil);

    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      isArmored ? armorMat : isFemale ? deepMuscleMat : isJaw ? boneMat : skinMat
    );
    cheek.scale.set(1.1, 0.85, 0.7);
    cheek.position.set(side * 0.36, -0.08, 0.5);
    headGroup.add(cheek);
  }

  // Sculpted Hinged Jaw + Wide Open Mouth Cavity + Individual Teeth
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.22, 0.06);
  headGroup.add(jawGroup);

  const jaw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.36, 0.54, 14),
    isArmored ? armorMat : isJaw ? boneMat : isColossal ? deepMuscleMat : skinMat
  );
  jaw.scale.set(isJaw ? 1.12 : 1.0, 1.0, isJaw ? 1.06 : 0.92);
  jaw.position.set(0, -0.22, 0.12);
  jaw.castShadow = true;
  jawGroup.add(jaw);

  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 12, 10),
    shadowHollowMat
  );
  mouthCavity.scale.set(1.15, 0.45, 0.65);
  mouthCavity.position.set(0, -0.34, 0.45);
  headGroup.add(mouthCavity);

  const toothGeo = new THREE.BoxGeometry(isJaw ? 0.085 : 0.068, isJaw ? 0.145 : 0.085, 0.07);
  for (let t = -3; t <= 3; t++) {
    const angle = t * 0.21;
    const tx = Math.sin(angle) * 0.34;
    const tz = Math.cos(angle) * 0.34 + 0.25;
    const upperTooth = new THREE.Mesh(toothGeo, boneMat);
    upperTooth.position.set(tx, -0.25, tz);
    upperTooth.rotation.y = angle;
    headGroup.add(upperTooth);

    const lowerTooth = new THREE.Mesh(toothGeo, boneMat);
    lowerTooth.position.set(tx * 0.95, -0.21, tz - 0.08);
    lowerTooth.rotation.y = angle;
    jawGroup.add(lowerTooth);
  }

  if (!isColossal) {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hair.position.set(0, 0.08, -0.06);
    hair.rotation.x = -0.32;
    hair.castShadow = true;
    headGroup.add(hair);

    const lockGeo = new THREE.ConeGeometry(isJaw ? 0.18 : 0.14, isFemale ? 0.72 : isJaw ? 0.8 : 0.54, 5);
    for (let l = -3; l <= 3; l++) {
      const lock = new THREE.Mesh(lockGeo, hairMat);
      lock.position.set(l * 0.14, 0.42, 0.5 - Math.abs(l) * 0.055);
      lock.rotation.set(Math.PI + (isJaw ? -0.15 : 0.14), 0, l * 0.2);
      headGroup.add(lock);
    }

    if (isFemale) {
      // Swept blonde back locks
      const backHair = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 10), hairMat);
      backHair.position.set(0, 0.05, -0.42);
      backHair.rotation.x = 2.65;
      headGroup.add(backHair);
    }
  }

  // 3. Muscular Articulated Arms + Splayed Gripping Hands (+ Crystal Hardening / Armor / Jaw Claws)
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * (isFemale ? 1.14 : 1.28), 1.98, 0);

    const bicep = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.26 : 0.31, 1.25, 6, 12),
      skinMat
    );
    bicep.position.set(0, -0.82, 0);
    bicep.castShadow = true;
    arm.add(bicep);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.23 : 0.25, 1.25, 6, 12),
      isArmored
        ? armorMat
        : isFemale
        ? crystalMat
        : isColossal
        ? deepMuscleMat
        : skinMat
    );
    forearm.position.set(0, -2.26, 0.24);
    forearm.rotation.x = -0.26;
    forearm.castShadow = true;
    arm.add(forearm);

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -3.05, 0.46);
    const palm = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 8),
      isFemale ? crystalMat : isArmored ? armorMat : skinMat
    );
    palm.scale.set(0.95, 1.1, 0.72);
    handGroup.add(palm);

    const fingerGeo = new THREE.CapsuleGeometry(
      isJaw ? 0.055 : 0.052,
      isJaw ? 0.56 : 0.26,
      4,
      6
    );
    for (let f = -1.5; f <= 1.5; f++) {
      const finger = new THREE.Mesh(
        fingerGeo,
        isJaw ? boneMat : isFemale ? crystalMat : skinMat
      );
      finger.position.set(f * 0.11, isJaw ? -0.38 : -0.26, 0.06);
      finger.rotation.x = -0.35;
      handGroup.add(finger);
    }
    const handPivot = new THREE.Object3D();
    handPivot.position.set(0, -0.05, 0.22);
    handGroup.add(handPivot);
    arm.add(handGroup);

    torsoGroup.add(arm);
    return { arm, handPivot };
  };
  const leftArmObj = makeArm(-1);
  const rightArmObj = makeArm(1);
  const leftArm = leftArmObj.arm;
  const rightArm = rightArmObj.arm;
  const rightHandPivot = rightArmObj.handPivot;

  // 4. Muscular Articulated Legs + Knee Caps + Arched Bare Feet
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isFemale ? 0.48 : 0.58), 3.85, 0);

    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.35 : 0.41, 1.5, 6, 12),
      isArmored ? armorMat : skinMat
    );
    thigh.position.set(0, -0.95, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 8),
      isArmored ? armorMat : isFemale ? crystalMat : skinMat
    );
    knee.position.set(0, -1.85, 0.08);
    leg.add(knee);

    const calf = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.29 : 0.32, 1.45, 6, 12),
      isArmored
        ? armorMat
        : isFemale
        ? crystalMat
        : isColossal
        ? deepMuscleMat
        : skinMat
    );
    calf.position.set(0, -2.78, -0.02);
    calf.castShadow = true;
    leg.add(calf);

    const foot = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.7, 6, 10),
      isArmored ? armorMat : skinMat
    );
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1.05, 1, 0.62);
    foot.position.set(0, -3.68, 0.26);
    foot.castShadow = true;
    leg.add(foot);

    root.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    id,
    variant,
    displayName,
    isBoss,
    root,
    torsoGroup,
    headGroup,
    jawGroup,
    napeMesh,
    napeRing,
    leftArm,
    rightArm,
    rightHandPivot,
    leftLeg,
    rightLeg,
    position: startPos.clone(),
    velocity: new THREE.Vector3(),
    yaw: Math.random() * Math.PI * 2,
    scale,
    height: 7.8 * scale,
    hp: maxHp,
    maxHp,
    speed: baseSpeed,
    walkPhase: Math.random() * Math.PI * 2,
    attackCooldown: 1.0,
    attackWindup: 0,
    stunTimer: 0,
    dyingTimer: 0,
    fallDir: 1,
    fallImpactDone: false,
    alive: true,
    stepThudAccumulator: 0,
    bodyRadius: 1.55 * scale,
    napeWorldPos: new THREE.Vector3(),
    torsoWorldPos: new THREE.Vector3(),
  };
}

export interface CivilianInstance {
  id: number;
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  beaconRing: THREE.Mesh;
  position: THREE.Vector3;
  yaw: number;
  walkPhase: number;
  speed: number;
  state: 'fleeing' | 'rescued' | 'eaten';
  fadeTimer: number;
}

const CIVILIAN_TUNIC_COLORS = [0x3b607a, 0x8c5a32, 0x6b2f38, 0x4b5e3c, 0x7c6f5b];

export function createCivilianModel(
  id: number,
  textures: ProceduralTextureSet,
  startPos: THREE.Vector3
): CivilianInstance {
  const root = new THREE.Group();
  root.position.copy(startPos);

  const tunicColor = CIVILIAN_TUNIC_COLORS[id % CIVILIAN_TUNIC_COLORS.length];
  const tunicMat = new THREE.MeshStandardMaterial({
    color: tunicColor,
    normalMap: textures.clothNormal,
    roughness: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x3b322b,
    roughness: 0.9,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xeac09e,
    roughness: 0.62,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: id % 2 === 0 ? 0x2b1d14 : 0x543927,
    roughness: 0.78,
  });

  // Grounding contact shadow + cyan rescue ring on cobblestone
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const ringGeo = new THREE.RingGeometry(0.9, 1.15, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconRing = new THREE.Mesh(ringGeo, ringMat);
  beaconRing.position.y = 0.04;
  root.add(beaconRing);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.58, 12), tunicMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = 1.1;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  head.position.set(0, 1.54, 0.01);
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hair.position.set(0, 1.56, -0.01);
  hair.rotation.x = -0.25;
  root.add(hair);

  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.24, 1.34, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.34, 4, 8), tunicMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    g.add(sleeve);
    root.add(g);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.1, 0.82, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.56, 4, 8), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    g.add(leg);
    root.add(g);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    id,
    root,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    beaconRing,
    position: startPos.clone(),
    yaw: Math.random() * Math.PI * 2,
    walkPhase: Math.random() * Math.PI * 2,
    speed: 6.4 + (id % 3) * 0.7,
    state: 'fleeing',
    fadeTimer: 0,
  };
}
