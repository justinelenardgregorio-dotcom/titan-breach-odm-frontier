import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import {
  BoxCollider,
  ExpeditionCheckpoint,
  MissionMode,
  ResupplyStationData,
} from './types';

export interface DistrictWorld {
  mode: MissionMode;
  colliders: BoxCollider[];
  resupplyStations: ResupplyStationData[];
  checkpoints: ExpeditionCheckpoint[];
  arenaRadius: number;
  castleCenter: THREE.Vector3 | null;
  castleRadius: number;
  skyMesh: THREE.Mesh;
  ambientDust: THREE.Points;
  dispose: () => void;
}

export function buildDistrictWorld(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  mode: MissionMode
): DistrictWorld {
  const disposables: Array<{ dispose: () => void }> = [];
  const colliders: BoxCollider[] = [];
  const resupplyStations: ResupplyStationData[] = [];
  const checkpoints: ExpeditionCheckpoint[] = [];
  const isExterior = mode !== 'district';
  const arenaRadius = mode === 'expedition' ? 245 : mode === 'castle' ? 210 : 175;
  let castleCenter: THREE.Vector3 | null = null;
  const castleRadius = 21;

  // 1. Atmospheric Golden-Hour / Twilight Sky Dome Shader
  const skyGeo = new THREE.SphereGeometry(760, 40, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(isExterior ? 0x132636 : 0x162138) },
      midColor: { value: new THREE.Color(isExterior ? 0x4b5c58 : 0x6c4749) },
      horizonColor: { value: new THREE.Color(isExterior ? 0xd29c64 : 0xdf844d) },
      sunDir: { value: new THREE.Vector3(0.55, 0.28, -0.78).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldPos);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));

        float sunAmt = max(dot(d, sunDir), 0.0);

        // Layered realistic atmospheric cloud banks with sunlit forward-scattering
        if (d.y > 0.02) {
          vec2 cloudUv = d.xz / (d.y + 0.2) * 1.35;
          float n = fbm(cloudUv + vec2(0.9, -0.45));
          float nDetail = fbm(cloudUv * 2.4 - vec2(1.3, 0.6));
          float density = n * 0.72 + nDetail * 0.28;
          float cloudBand = smoothstep(0.47, 0.72, density) * smoothstep(0.02, 0.16, d.y) * smoothstep(0.92, 0.22, d.y);
          float rim = smoothstep(0.44, 0.6, density) - smoothstep(0.6, 0.82, density);
          vec3 cloudShadow = mix(midColor * 0.72, vec3(0.18, 0.15, 0.22), 0.42);
          vec3 cloudLight = mix(horizonColor * 1.2, vec3(1.0, 0.86, 0.62), 0.7 + 0.3 * pow(sunAmt, 4.0));
          col = mix(col, cloudShadow, cloudBand * 0.62);
          col += cloudLight * max(rim, 0.0) * smoothstep(0.02, 0.14, d.y) * (0.45 + 0.55 * pow(sunAmt, 3.0));
        }

        // Warm Mie atmospheric solar glow + sun disc
        col += vec3(1.0, 0.76, 0.46) * pow(sunAmt, 14.0) * 0.45;
        col += vec3(1.0, 0.88, 0.68) * pow(sunAmt, 64.0) * 0.65;
        col += vec3(1.0, 0.96, 0.85) * smoothstep(0.997, 0.9993, sunAmt) * 1.8;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  scene.fog = new THREE.FogExp2(
    isExterior ? 0x7c6f59 : 0x945f4f,
    isExterior ? 0.002 : 0.0022
  );

  // Shared PBR Materials with Normal Maps & Roughness Variance
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.wallMasonry,
    normalMap: textures.wallNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.88,
    metalness: 0.04,
  });
  const stoneBaseMat = new THREE.MeshStandardMaterial({
    color: 0x756f66,
    map: textures.wallMasonry,
    normalMap: textures.wallNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.9,
    metalness: 0.04,
  });
  const facadeMat = new THREE.MeshStandardMaterial({
    map: textures.halfTimber,
    normalMap: textures.halfTimberNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.82,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofTiles,
    normalMap: textures.roofNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.68,
    metalness: 0.06,
  });
  const trimWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.82,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    metalness: 0.85,
    roughness: 0.36,
  });
  disposables.push(wallMat, stoneBaseMat, facadeMat, roofMat, trimWoodMat, ironMat);

  const addBoxCollider = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    kind: BoxCollider['kind']
  ) => {
    colliders.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: cy - h * 0.5,
      maxY: cy + h * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      kind,
      center: new THREE.Vector3(cx, cy, cz),
    });
  };

  // Sculpted Horizon Rolling Foothills Terrain (flat y=0 in combat zone, natural hills outside!)
  const outerGeo = new THREE.PlaneGeometry(1320, 1320, 96, 96);
  outerGeo.rotateX(-Math.PI / 2);
  const posAttr = outerGeo.attributes.position;
  const vertColors = new Float32Array(posAttr.count * 3);
  const colTemp = new THREE.Color();
  const flatCutoff = arenaRadius - 8;

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const r = Math.hypot(vx, vz);

    let y = -0.05;
    if (r > flatCutoff) {
      const blend = Math.min(1, (r - flatCutoff) / 145);
      const ridge =
        Math.sin(vx * 0.016) * Math.cos(vz * 0.015) * 18 +
        Math.sin(vx * 0.038 + 1.2) * Math.sin(vz * 0.032) * 8 +
        Math.max(0, (r - arenaRadius - 70) * 0.16);
      y = -0.05 + Math.max(0, ridge + 10) * blend * blend;
    }
    posAttr.setY(i, y);

    const elevFactor = THREE.MathUtils.clamp(y / 38, 0, 1);
    colTemp.setRGB(
      THREE.MathUtils.lerp(0.86, 0.52, elevFactor),
      THREE.MathUtils.lerp(0.92, 0.56, elevFactor),
      THREE.MathUtils.lerp(0.78, 0.48, elevFactor)
    );
    vertColors[i * 3] = colTemp.r;
    vertColors[i * 3 + 1] = colTemp.g;
    vertColors[i * 3 + 2] = colTemp.b;
  }
  outerGeo.setAttribute('color', new THREE.BufferAttribute(vertColors, 3));
  outerGeo.computeVertexNormals();

  const outerMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const outerGround = new THREE.Mesh(outerGeo, outerMat);
  outerGround.receiveShadow = true;
  scene.add(outerGround);
  disposables.push(outerGeo, outerMat);

  if (mode === 'district') {
    // Cobblestone city plaza with realistic stone normal & specular roughness variation
    const plazaGeo = new THREE.PlaneGeometry(arenaRadius * 2.02, arenaRadius * 2.02);
    plazaGeo.rotateX(-Math.PI / 2);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: textures.cobble,
      normalMap: textures.cobbleNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: textures.cobbleRoughness,
      roughness: 0.9,
      metalness: 0.08,
    });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    scene.add(plaza);
    disposables.push(plazaGeo, plazaMat);

    // Monumental Perimeter Walls with Buttresses & Crenellations
    const wallSides = 12;
    const wallDist = arenaRadius + 14;
    const wallHeight = 52;
    const segLen = (2 * Math.PI * wallDist) / wallSides + 8;

    const wallSegGeo = new THREE.BoxGeometry(segLen, wallHeight, 14);
    const battlementGeo = new THREE.BoxGeometry(segLen, 3.2, 16);
    const buttressGeo = new THREE.BoxGeometry(6.5, wallHeight * 0.88, 6);
    const merlonGeo = new THREE.BoxGeometry(4.2, 2.8, 2.2);
    disposables.push(wallSegGeo, battlementGeo, buttressGeo, merlonGeo);

    for (let i = 0; i < wallSides; i++) {
      const angle = (i / wallSides) * Math.PI * 2;
      const wx = Math.cos(angle) * wallDist;
      const wz = Math.sin(angle) * wallDist;

      const wallGroup = new THREE.Group();
      wallGroup.position.set(wx, 0, wz);
      wallGroup.rotation.y = -angle + Math.PI / 2;

      const mainWall = new THREE.Mesh(wallSegGeo, wallMat);
      mainWall.position.y = wallHeight * 0.5;
      mainWall.receiveShadow = true;
      mainWall.castShadow = true;
      wallGroup.add(mainWall);

      const parapet = new THREE.Mesh(battlementGeo, stoneBaseMat);
      parapet.position.y = wallHeight + 1.4;
      wallGroup.add(parapet);

      for (let m = -3; m <= 3; m++) {
        const merlon = new THREE.Mesh(merlonGeo, stoneBaseMat);
        merlon.position.set(m * 12, wallHeight + 4.0, 6.8);
        wallGroup.add(merlon);
      }

      const buttress = new THREE.Mesh(buttressGeo, stoneBaseMat);
      buttress.position.set(0, wallHeight * 0.44, 7.2);
      wallGroup.add(buttress);

      scene.add(wallGroup);

      addBoxCollider(
        Math.cos(angle) * (wallDist - 4),
        wallHeight * 0.5,
        Math.sin(angle) * (wallDist - 4),
        36,
        wallHeight,
        36,
        'wall'
      );
    }

    // Detailed Half-Timbered European District Houses
    const createHouse = (x: number, z: number, w: number, h: number, d: number, rotY: number) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.rotation.y = rotY;

      const plinthH = 1.2;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, plinthH, d + 0.6), stoneBaseMat);
      plinth.position.y = plinthH * 0.5;
      plinth.receiveShadow = true;
      group.add(plinth);

      const baseH = Math.max(4.5, h * 0.34);
      const upperH = h - baseH;
      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, d), stoneBaseMat);
      baseMesh.position.y = baseH * 0.5;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);

      // Recessed Timber Doorway
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, 0.35), trimWoodMat);
      doorFrame.position.set(0, 1.9, d * 0.5 + 0.08);
      group.add(doorFrame);

      // Overhanging Jetty Upper Story
      const upperMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.7, upperH, d + 0.7),
        facadeMat
      );
      upperMesh.position.y = baseH + upperH * 0.5;
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      group.add(upperMesh);

      const roofH = Math.min(7.8, Math.max(4.4, w * 0.44));
      const roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.81, roofH, 4);
      roofGeo.rotateY(Math.PI / 4);
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.position.y = h + roofH * 0.5;
      roofMesh.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      group.add(roofMesh);

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.4, roofH * 0.88, 1.4), stoneBaseMat);
      chimney.position.set(w * 0.22, h + roofH * 0.52, -d * 0.18);
      chimney.castShadow = true;
      group.add(chimney);

      const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.35, 1.85), wallMat);
      chimneyCap.position.set(w * 0.22, h + roofH * 0.96, -d * 0.18);
      group.add(chimneyCap);

      const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.5, d + 1.2), trimWoodMat);
      eave.position.y = h;
      group.add(eave);

      scene.add(group);
      disposables.push(
        plinth.geometry,
        baseMesh.geometry,
        doorFrame.geometry,
        upperMesh.geometry,
        roofGeo,
        chimney.geometry,
        chimneyCap.geometry,
        eave.geometry
      );

      const rotSwap = Math.abs(Math.sin(rotY)) > 0.7;
      const cw = rotSwap ? d : w;
      const cd = rotSwap ? w : d;
      addBoxCollider(x, h * 0.55, z, cw + 0.6, h + roofH * 0.6, cd + 0.6, 'building');
    };

    const houseConfigs: Array<[number, number, number, number, number, number]> = [
      [-44, -44, 15, 22, 14, 0],
      [-46, -22, 13, 18, 13, Math.PI / 2],
      [44, -44, 16, 25, 14, 0],
      [46, -20, 14, 19, 13, Math.PI / 2],
      [-44, 44, 15, 21, 15, 0],
      [-22, 46, 13, 17, 13, 0],
      [44, 44, 16, 24, 14, 0],
      [22, 46, 14, 19, 12, 0],
      [-86, -72, 18, 28, 15, 0],
      [-86, -42, 15, 21, 14, Math.PI / 2],
      [-86, 0, 17, 26, 15, 0],
      [-86, 40, 16, 23, 15, 0],
      [-86, 80, 18, 29, 16, 0],
      [86, -74, 17, 27, 15, 0],
      [86, -40, 15, 22, 14, 0],
      [86, 4, 18, 28, 16, Math.PI / 2],
      [86, 44, 15, 20, 15, 0],
      [86, 82, 19, 30, 16, 0],
      [-46, -88, 16, 24, 14, 0],
      [0, -90, 20, 31, 16, 0],
      [46, -88, 16, 25, 14, 0],
      [-46, 90, 16, 24, 14, 0],
      [0, 92, 19, 27, 16, 0],
      [46, 90, 17, 25, 14, 0],
      [-124, -102, 18, 32, 16, 0],
      [-128, -48, 16, 26, 15, Math.PI / 2],
      [-126, 22, 18, 30, 15, 0],
      [-122, 92, 17, 28, 16, 0],
      [124, -100, 18, 31, 16, 0],
      [128, -36, 16, 27, 15, 0],
      [126, 32, 17, 29, 16, Math.PI / 2],
      [122, 96, 18, 32, 15, 0],
    ];
    for (const cfg of houseConfigs) createHouse(...cfg);

    // Central Garrison Belltower
    const towerGroup = new THREE.Group();
    towerGroup.position.set(0, 0, -28);
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(11.4, 22, 11.4), stoneBaseMat);
    towerBase.position.y = 11;
    towerBase.castShadow = true;
    towerBase.receiveShadow = true;
    towerGroup.add(towerBase);

    const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(9.4, 16, 9.4), facadeMat);
    towerUpper.position.y = 30;
    towerUpper.castShadow = true;
    towerGroup.add(towerUpper);

    const spireGeo = new THREE.ConeGeometry(7.5, 15.5, 4);
    spireGeo.rotateY(Math.PI / 4);
    const spire = new THREE.Mesh(spireGeo, roofMat);
    spire.position.y = 45.75;
    spire.castShadow = true;
    towerGroup.add(spire);

    const dialMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.3, 20), dialMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 32, 4.8);
    towerGroup.add(dial);

    scene.add(towerGroup);
    disposables.push(towerBase.geometry, towerUpper.geometry, spireGeo, dial.geometry, dialMat);
    addBoxCollider(0, 24, -28, 11.6, 48, 11.6, 'tower');

    // Lush Multi-Lobe District Trees
    const treeCoords: Array<[number, number]> = [
      [-24, -12], [24, -12], [-24, 24], [24, 24],
      [-64, -18], [64, -18], [-64, 22], [64, 22],
      [-64, -64], [64, -64], [-64, 64], [64, 64],
      [-108, -14], [108, -14], [-108, 60], [108, 60],
      [-26, -64], [26, -64], [-26, 68], [26, 68],
    ];
    addInstancedTrees(scene, treeCoords, 1.0, textures, colliders, disposables);
  } else if (mode === 'expedition') {
    // =========================================================================
    // OUTSIDE THE WALLS: UNLIT GIANT FOREST ADVENTURE -> UTGARD CASTLE FINALE
    // =========================================================================

    // Natural unpaved dirt trail winding north (NO road lamps!)
    const trailGeo = new THREE.PlaneGeometry(20, 390);
    trailGeo.rotateX(-Math.PI / 2);
    const trailMat = new THREE.MeshStandardMaterial({
      color: 0x5c4734,
      normalMap: textures.grassNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.96,
      metalness: 0.0,
    });
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.position.set(0, 0.02, -10);
    trail.receiveShadow = true;
    scene.add(trail);
    disposables.push(trailGeo, trailMat);

    // Monumental Wall Maria Exterior Gate behind South Spawn (+Z)
    const gateZ = 198;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(175, 54, 16), wallMat);
    leftWall.position.set(-105, 27, gateZ);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(175, 54, 16), wallMat);
    rightWall.position.set(105, 27, gateZ);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(40, 26, 17), stoneBaseMat);
    gateLintel.position.set(0, 41, gateZ);
    gateLintel.castShadow = true;
    scene.add(gateLintel);
    disposables.push(leftWall.geometry, rightWall.geometry, gateLintel.geometry);

    addBoxCollider(-105, 27, gateZ, 175, 54, 16, 'wall');
    addBoxCollider(105, 27, gateZ, 175, 54, 16, 'wall');
    addBoxCollider(0, 41, gateZ, 40, 26, 17, 'wall');

    // Towering 52m+ Giant Redwood Forest Trees with Root Buttresses & Lush Crowns
    const giantTreeCoords: Array<[number, number]> = [
      [-28, 125], [28, 125], [-58, 98], [58, 98],
      [-32, 60], [32, 60], [-74, 44], [74, 44], [-118, 54], [118, 54],
      [-26, 10], [26, 10], [-70, -8], [70, -8], [-122, -12], [122, -12],
      [-44, -46], [44, -46], [-92, -52], [92, -52], [-148, -36], [148, -36],
      [-62, -96], [62, -96], [-108, -108], [108, -108], [-150, -98], [150, -98],
      [-76, -152], [76, -152], [-125, -162], [125, -162],
      [-165, 25], [165, 25], [-160, 95], [160, 95],
    ];
    addGiantForestTrees(scene, giantTreeCoords, textures, colliders, disposables);

    // Ancient Frontier Stone Ruins & Broken Archways
    const ruins: Array<[number, number, number, number, number]> = [
      [-52, 18, 9, 18, 9],
      [54, -22, 10, 22, 10],
      [-28, -72, 8, 15, 8],
      [28, 82, 8, 14, 8],
      [0, -34, 7, 13, 7],
    ];
    for (const [rx, rz, rw, rh, rd] of ruins) {
      const ruinGroup = new THREE.Group();
      ruinGroup.position.set(rx, 0, rz);

      const base = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), stoneBaseMat);
      base.position.y = rh * 0.5;
      base.castShadow = true;
      base.receiveShadow = true;
      ruinGroup.add(base);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 1.1, 1.4, rd + 1.1), wallMat);
      cap.position.y = rh + 0.5;
      ruinGroup.add(cap);

      scene.add(ruinGroup);
      disposables.push(base.geometry, cap.geometry);
      addBoxCollider(rx, rh * 0.5, rz, rw, rh + 1.2, rd, 'ruin');
    }

    addFrontierAdventureProps(scene, stoneBaseMat, trimWoodMat, disposables);

    castleCenter = new THREE.Vector3(0, 0, -138);
    buildUtgardCastle(
      scene,
      castleCenter.x,
      castleCenter.z,
      wallMat,
      stoneBaseMat,
      roofMat,
      trimWoodMat,
      ironMat,
      colliders,
      disposables
    );

    const cpDefs: Array<{ label: string; pos: [number, number] }> = [
      { label: 'Alpha Scout Camp', pos: [-48, 30] },
      { label: 'Deep Forest Signal Ridge', pos: [44, -74] },
    ];
    const cpMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cpRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(cpMat, cpRingMat);

    cpDefs.forEach((def, idx) => {
      const g = new THREE.Group();
      g.position.set(def.pos[0], 0, def.pos[1]);

      const pillarGeo = new THREE.CylinderGeometry(0.35, 1.6, 52, 14, 1, true);
      const pillarMesh = new THREE.Mesh(pillarGeo, cpMat.clone());
      pillarMesh.position.y = 26;
      g.add(pillarMesh);

      const ringGeo = new THREE.RingGeometry(4.2, 5.0, 32);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, cpRingMat);
      ring.position.y = 0.08;
      g.add(ring);

      scene.add(g);
      disposables.push(pillarGeo, ringGeo);

      checkpoints.push({
        id: idx + 1,
        label: def.label,
        position: new THREE.Vector3(def.pos[0], 0, def.pos[1]),
        reached: false,
        mesh: g,
        pillarMesh,
      });
    });
  } else {
    // =========================================================================
    // UTGARD CASTLE SIEGE: DIRECT FORTRESS DEFENSE OUTSIDE THE WALLS
    // =========================================================================
    castleCenter = new THREE.Vector3(0, 0, -6);
    buildUtgardCastle(
      scene,
      castleCenter.x,
      castleCenter.z,
      wallMat,
      stoneBaseMat,
      roofMat,
      trimWoodMat,
      ironMat,
      colliders,
      disposables
    );

    const siegeTrees: Array<[number, number]> = [
      [-52, -54], [52, -54], [-58, 42], [58, 42],
      [-88, -12], [88, -12], [0, -82], [0, 74],
      [-115, -75], [115, -75], [-115, 68], [115, 68],
      [-48, -112], [48, -112], [-48, 108], [48, 108],
      [-142, 0], [142, 0],
    ];
    addGiantForestTrees(scene, siegeTrees, textures, colliders, disposables);

    const outerRuins: Array<[number, number, number, number, number]> = [
      [-46, 0, 8, 18, 8],
      [46, 0, 8, 18, 8],
      [0, 44, 9, 16, 8],
      [0, -54, 9, 17, 8],
    ];
    for (const [rx, rz, rw, rh, rd] of outerRuins) {
      const g = new THREE.Group();
      g.position.set(rx, 0, rz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), stoneBaseMat);
      base.position.y = rh * 0.5;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);
      scene.add(g);
      disposables.push(base.geometry);
      addBoxCollider(rx, rh * 0.5, rz, rw, rh, rd, 'ruin');
    }

    addFrontierAdventureProps(scene, stoneBaseMat, trimWoodMat, disposables);
  }

  // Distant Mountain Ridge Horizon Silhouettes
  const peakGeo = new THREE.ConeGeometry(72, 125, 7);
  const peakMat = new THREE.MeshStandardMaterial({
    color: isExterior ? 0x38423b : 0x3f3439,
    roughness: 0.96,
    metalness: 0,
  });
  disposables.push(peakGeo, peakMat);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.15;
    const dist = 420 + (i % 3) * 80;
    const peak = new THREE.Mesh(peakGeo, peakMat);
    peak.position.set(Math.cos(a) * dist, 46, Math.sin(a) * dist);
    peak.scale.set(1 + (i % 3) * 0.45, 0.8 + (i % 4) * 0.35, 1 + (i % 2) * 0.45);
    scene.add(peak);
  }

  // Garrison Supply Depots / Exterior Supply Caravans
  const stationPositions: Array<[number, number, number]> =
    mode === 'district'
      ? [
          [0, 0, 14],
          [-64, 0, 0],
          [64, 0, 0],
          [0, 0, -64],
        ]
      : mode === 'expedition'
      ? [
          [0, 0, 122],
          [-64, 0, 14],
          [64, 0, -18],
          [0, 0, -110],
        ]
      : [
          [0, 0, 18],
          [-62, 0, -6],
          [62, 0, -6],
          [0, 0, -72],
        ];

  const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.85, metalness: 0.05 });
  const canisterMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, metalness: 0.82, roughness: 0.18, clearcoat: 0.4 });
  const bladeRackMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16, anisotropy: 0.8 });
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(crateWoodMat, canisterMat, bladeRackMat, beaconMat, ringMat);

  stationPositions.forEach(([sx, sy, sz], idx) => {
    const group = new THREE.Group();
    group.position.set(sx, sy, sz);

    const platform = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 3.6), crateWoodMat);
    platform.position.y = 0.18;
    platform.receiveShadow = true;
    group.add(platform);

    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.3), crateWoodMat);
    crate1.position.set(-1.3, 0.9, -0.4);
    crate1.castShadow = true;
    group.add(crate1);

    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.35, 0.7), bladeRackMat);
    rack.position.set(1.25, 1.0, -0.4);
    rack.castShadow = true;
    group.add(rack);

    for (let c = 0; c < 3; c++) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.25, 12), canisterMat);
      tank.position.set(-0.35 + c * 0.5, 0.98, 0.7);
      tank.castShadow = true;
      group.add(tank);
    }

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.95, 24, 12, 1, true), beaconMat);
    pillar.position.y = 12.2;
    group.add(pillar);

    const ringGeo = new THREE.RingGeometry(3.0, 3.45, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const beaconRing = new THREE.Mesh(ringGeo, ringMat.clone());
    beaconRing.position.y = 0.06;
    group.add(beaconRing);

    scene.add(group);
    disposables.push(platform.geometry, crate1.geometry, rack.geometry, pillar.geometry, ringGeo);

    resupplyStations.push({
      id: idx + 1,
      position: new THREE.Vector3(sx, sy, sz),
      cooldown: 0,
      mesh: group,
      beaconRing,
    });
  });

  // Street Lanterns ONLY inside the Walled District
  if (mode === 'district') {
    const lanternCoords: Array<[number, number]> = [
      [-16, -24], [16, -24], [-16, 4], [16, 4],
      [-16, 32], [16, 32], [-56, -28], [56, -28],
      [-56, 28], [56, 28], [-32, -62], [32, -62],
    ];
    const postGeo = new THREE.CylinderGeometry(0.11, 0.16, 4.4, 8);
    postGeo.translate(0, 2.2, 0);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.36 });
    const globeGeo = new THREE.SphereGeometry(0.32, 10, 8);
    globeGeo.translate(0, 4.6, 0);
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const postsInst = new THREE.InstancedMesh(postGeo, postMat, lanternCoords.length);
    const globesInst = new THREE.InstancedMesh(globeGeo, globeMat, lanternCoords.length);
    postsInst.castShadow = true;
    const lDummy = new THREE.Object3D();
    lanternCoords.forEach(([lx, lz], i) => {
      lDummy.position.set(lx, 0, lz);
      lDummy.updateMatrix();
      postsInst.setMatrixAt(i, lDummy.matrix);
      globesInst.setMatrixAt(i, lDummy.matrix);
    });
    postsInst.instanceMatrix.needsUpdate = true;
    globesInst.instanceMatrix.needsUpdate = true;
    postsInst.computeBoundingSphere();
    globesInst.computeBoundingSphere();
    scene.add(postsInst, globesInst);
    disposables.push(postGeo, postMat, globeGeo, globeMat);
  }

  // Drifting Atmospheric Golden Sunset Dust Motes
  const dustCount = 280;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * arenaRadius * 1.8;
    dustPositions[i * 3 + 1] = 2 + Math.random() * 52;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * arenaRadius * 1.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.52,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const ambientDust = new THREE.Points(dustGeo, dustMat);
  scene.add(ambientDust);
  disposables.push(dustGeo, dustMat);

  return {
    mode,
    colliders,
    resupplyStations,
    checkpoints,
    arenaRadius,
    castleCenter,
    castleRadius,
    skyMesh,
    ambientDust,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function buildUtgardCastle(
  scene: THREE.Scene,
  cx: number,
  cz: number,
  wallMat: THREE.Material,
  stoneMat: THREE.Material,
  roofMat: THREE.Material,
  woodMat: THREE.Material,
  ironMat: THREE.Material,
  colliders: BoxCollider[],
  disposables: Array<{ dispose: () => void }>
): void {
  const castle = new THREE.Group();
  castle.position.set(cx, 0, cz);

  const floorGeo = new THREE.BoxGeometry(36, 0.5, 36);
  const floor = new THREE.Mesh(floorGeo, stoneMat);
  floor.position.y = 0.25;
  floor.receiveShadow = true;
  castle.add(floor);
  disposables.push(floorGeo);

  // Central Utgard Keep Tower
  const keepBaseGeo = new THREE.BoxGeometry(13, 30, 13);
  const keepBase = new THREE.Mesh(keepBaseGeo, wallMat);
  keepBase.position.set(0, 15, -3);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  castle.add(keepBase);

  const keepParapetGeo = new THREE.BoxGeometry(14.6, 2.4, 14.6);
  const keepParapet = new THREE.Mesh(keepParapetGeo, stoneMat);
  keepParapet.position.set(0, 30.8, -3);
  keepParapet.castShadow = true;
  castle.add(keepParapet);

  const keepRoofGeo = new THREE.ConeGeometry(9.8, 12, 4);
  keepRoofGeo.rotateY(Math.PI / 4);
  const keepRoof = new THREE.Mesh(keepRoofGeo, roofMat);
  keepRoof.position.set(0, 38, -3);
  keepRoof.castShadow = true;
  castle.add(keepRoof);

  // Timber Lookout Balcony & Warm Keep Windows
  const balconyGeo = new THREE.BoxGeometry(15.2, 0.8, 3.6);
  const balcony = new THREE.Mesh(balconyGeo, woodMat);
  balcony.position.set(0, 22.5, 4.4);
  castle.add(balcony);

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const keepWinGeo = new THREE.BoxGeometry(1.5, 2.8, 0.35);
  const keepWinPositions: Array<[number, number, number, number]> = [
    [-3.1, 25.6, 3.6, 0],
    [3.1, 25.6, 3.6, 0],
    [0, 15.5, 3.6, 0],
    [-3.1, 25.6, -9.6, 0],
    [3.1, 25.6, -9.6, 0],
    [-6.6, 25.6, -3, Math.PI / 2],
    [6.6, 25.6, -3, Math.PI / 2],
  ];
  for (const [wx, wy, wz, ry] of keepWinPositions) {
    const win = new THREE.Mesh(keepWinGeo, windowMat);
    win.position.set(wx, wy, wz);
    win.rotation.y = ry;
    castle.add(win);
  }
  disposables.push(windowMat, keepWinGeo);

  // Regiment Flag on Keep Spire
  const poleGeo = new THREE.CylinderGeometry(0.12, 0.14, 7.5, 8);
  const pole = new THREE.Mesh(poleGeo, woodMat);
  pole.position.set(0, 45.5, -3);
  const bannerMat = new THREE.MeshPhysicalMaterial({ color: 0x1e462a, roughness: 0.72, sheen: 0.6 });
  const bannerGeo = new THREE.BoxGeometry(0.12, 2.4, 4.2);
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 47.4, -0.9);
  castle.add(pole, banner);

  const addBoxCollider = (
    bx: number,
    by: number,
    bz: number,
    w: number,
    h: number,
    d: number,
    kind: BoxCollider['kind']
  ) => {
    colliders.push({
      minX: bx - w * 0.5,
      maxX: bx + w * 0.5,
      minY: by - h * 0.5,
      maxY: by + h * 0.5,
      minZ: bz - d * 0.5,
      maxZ: bz + d * 0.5,
      kind,
      center: new THREE.Vector3(bx, by, bz),
    });
  };

  disposables.push(keepBaseGeo, keepParapetGeo, keepRoofGeo, balconyGeo, poleGeo, bannerMat, bannerGeo);
  addBoxCollider(cx, 16, cz - 3, 14, 34, 14, 'tower');

  // 4 Corner Cylindrical Watch Turrets with Corbels & Shingle Roofs
  const turretGeo = new THREE.CylinderGeometry(4.1, 4.7, 23, 16);
  const turretCapGeo = new THREE.CylinderGeometry(4.8, 4.4, 2.0, 16);
  const turretRoofGeo = new THREE.ConeGeometry(5.2, 8.4, 16);
  disposables.push(turretGeo, turretCapGeo, turretRoofGeo);

  const corners: Array<[number, number]> = [
    [-16.5, -16.5],
    [16.5, -16.5],
    [-16.5, 16.5],
    [16.5, 16.5],
  ];
  for (const [tx, tz] of corners) {
    const turret = new THREE.Mesh(turretGeo, wallMat);
    turret.position.set(tx, 11.5, tz);
    turret.castShadow = true;
    turret.receiveShadow = true;
    castle.add(turret);

    const cap = new THREE.Mesh(turretCapGeo, stoneMat);
    cap.position.set(tx, 23.8, tz);
    castle.add(cap);

    const tRoof = new THREE.Mesh(turretRoofGeo, roofMat);
    tRoof.position.set(tx, 28.9, tz);
    tRoof.castShadow = true;
    castle.add(tRoof);

    addBoxCollider(cx + tx, 12, cz + tz, 8.6, 25, 8.6, 'tower');
  }

  // Curtain Rampart Walls + Crenellated Merlons + Iron Portcullis Gatehouse
  const sideWallGeo = new THREE.BoxGeometry(3.6, 14.5, 29);
  const northWallGeo = new THREE.BoxGeometry(29, 15.5, 3.6);
  const gatePierGeo = new THREE.BoxGeometry(9.5, 15, 3.8);
  const gateBridgeGeo = new THREE.BoxGeometry(11, 5.8, 4.2);
  const gateWoodGeo = new THREE.BoxGeometry(9.2, 8.8, 1.1);
  const merlonGeo = new THREE.BoxGeometry(2.2, 1.8, 2.2);
  const portcullisBarGeo = new THREE.CylinderGeometry(0.12, 0.12, 8.5, 6);
  disposables.push(
    sideWallGeo,
    northWallGeo,
    gatePierGeo,
    gateBridgeGeo,
    gateWoodGeo,
    merlonGeo,
    portcullisBarGeo
  );

  const westWall = new THREE.Mesh(sideWallGeo, stoneMat);
  westWall.position.set(-16.5, 7.25, 0);
  westWall.castShadow = true;
  westWall.receiveShadow = true;

  const eastWall = new THREE.Mesh(sideWallGeo, stoneMat);
  eastWall.position.set(16.5, 7.25, 0);
  eastWall.castShadow = true;
  eastWall.receiveShadow = true;

  const northWall = new THREE.Mesh(northWallGeo, stoneMat);
  northWall.position.set(0, 7.75, -16.5);
  northWall.castShadow = true;
  northWall.receiveShadow = true;

  const southLeft = new THREE.Mesh(gatePierGeo, stoneMat);
  southLeft.position.set(-10.2, 7.5, 16.5);
  southLeft.castShadow = true;

  const southRight = new THREE.Mesh(gatePierGeo, stoneMat);
  southRight.position.set(10.2, 7.5, 16.5);
  southRight.castShadow = true;

  const gateBridge = new THREE.Mesh(gateBridgeGeo, wallMat);
  gateBridge.position.set(0, 12.1, 16.5);
  gateBridge.castShadow = true;

  const gateDoor = new THREE.Mesh(gateWoodGeo, woodMat);
  gateDoor.position.set(0, 4.4, 16.5);

  castle.add(westWall, eastWall, northWall, southLeft, southRight, gateBridge, gateDoor);

  // Iron Portcullis Bars on Gatehouse
  for (let b = -3; b <= 3; b++) {
    const bar = new THREE.Mesh(portcullisBarGeo, ironMat);
    bar.position.set(b * 1.15, 4.6, 17.3);
    castle.add(bar);
  }

  // Crenellated Merlons along Ramparts
  for (let i = -2; i <= 2; i++) {
    const mWest = new THREE.Mesh(merlonGeo, wallMat);
    mWest.position.set(-16.5, 15.4, i * 4.8);
    const mEast = new THREE.Mesh(merlonGeo, wallMat);
    mEast.position.set(16.5, 15.4, i * 4.8);
    const mNorth = new THREE.Mesh(merlonGeo, wallMat);
    mNorth.position.set(i * 4.8, 16.4, -16.5);
    const mSouth = new THREE.Mesh(merlonGeo, wallMat);
    mSouth.position.set(i * 4.8, 15.9, 16.5);
    castle.add(mWest, mEast, mNorth, mSouth);
  }

  addBoxCollider(cx - 16.5, 7.5, cz, 4, 15, 28, 'building');
  addBoxCollider(cx + 16.5, 7.5, cz, 4, 15, 28, 'building');
  addBoxCollider(cx, 7.8, cz - 16.5, 28, 15.6, 4, 'building');
  addBoxCollider(cx - 10.2, 7.5, cz + 16.5, 9.5, 15, 4, 'building');
  addBoxCollider(cx + 10.2, 7.5, cz + 16.5, 9.5, 15, 4, 'building');

  scene.add(castle);
}

function addFrontierAdventureProps(
  scene: THREE.Scene,
  stoneMat: THREE.Material,
  woodMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): void {
  const rockGeo = new THREE.DodecahedronGeometry(2.6, 1);
  const rockInst = new THREE.InstancedMesh(rockGeo, stoneMat, 18);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const rockSpots: Array<[number, number, number]> = [
    [-18, 140, 1.1], [22, 112, 1.3], [-42, 74, 1.6], [40, 62, 1.2],
    [-19, 28, 0.9], [31, 18, 1.4], [-58, -28, 1.8], [66, -42, 1.5],
    [-38, -88, 1.3], [46, -104, 1.7], [-88, 22, 1.4], [92, 34, 1.6],
    [-74, -68, 1.2], [78, -68, 1.3], [-24, 158, 1.0], [26, 155, 1.2],
    [-95, -135, 1.7], [95, -135, 1.5],
  ];
  rockSpots.forEach(([rx, rz, rs], idx) => {
    dummy.position.set(rx, rs * 0.65, rz);
    dummy.rotation.set(idx * 0.4, idx * 1.1, idx * 0.25);
    dummy.scale.set(rs * 1.2, rs * 0.85, rs);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  scene.add(rockInst);
  disposables.push(rockGeo);

  const tentMat = new THREE.MeshStandardMaterial({ color: 0xc2b296, roughness: 0.92 });
  const tentGeo = new THREE.ConeGeometry(3.4, 3.2, 4);
  tentGeo.rotateY(Math.PI / 4);
  const cartGeo = new THREE.BoxGeometry(3.4, 1.2, 2.0);
  disposables.push(tentMat, tentGeo, cartGeo);

  const campSpots: Array<[number, number, number]> = [
    [-46, 36, 0.3],
    [42, -70, -0.4],
  ];
  for (const [cx, cz, rot] of campSpots) {
    const camp = new THREE.Group();
    camp.position.set(cx, 0, cz);
    camp.rotation.y = rot;

    const tent = new THREE.Mesh(tentGeo, tentMat);
    tent.position.set(-2.5, 1.6, 0);
    tent.castShadow = true;
    camp.add(tent);

    const cart = new THREE.Mesh(cartGeo, woodMat);
    cart.position.set(2.8, 0.85, 1.2);
    cart.castShadow = true;
    camp.add(cart);

    scene.add(camp);
  }
}

function addInstancedTrees(
  scene: THREE.Scene,
  coords: Array<[number, number]>,
  scaleMult: number,
  textures: ProceduralTextureSet,
  colliders: BoxCollider[],
  disposables: Array<{ dispose: () => void }>
): void {
  const trunkGeo = new THREE.CylinderGeometry(0.4, 0.72, 9.6, 10);
  trunkGeo.translate(0, 4.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    normalMap: textures.treeBarkNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.92,
  });
  const canopyMainGeo = new THREE.IcosahedronGeometry(3.9, 2);
  canopyMainGeo.translate(0, 10.8, 0);
  const canopySideGeo = new THREE.IcosahedronGeometry(3.0, 2);
  canopySideGeo.translate(1.8, 12.2, 0.9);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.foliageCanopy,
    roughness: 0.86,
    metalness: 0.02,
  });
  disposables.push(trunkGeo, trunkMat, canopyMainGeo, canopySideGeo, canopyMat);

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, coords.length);
  const canopiesInst = new THREE.InstancedMesh(canopyMainGeo, canopyMat, coords.length);
  const sideInst = new THREE.InstancedMesh(canopySideGeo, canopyMat, coords.length);
  trunksInst.castShadow = true;
  canopiesInst.castShadow = true;
  canopiesInst.receiveShadow = true;
  sideInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const colorTemp = new THREE.Color();
  coords.forEach(([tx, tz], i) => {
    const s = (0.88 + ((i * 37) % 30) / 100) * scaleMult;
    dummy.position.set(tx, 0, tz);
    dummy.rotation.y = (i * 1.1) % (Math.PI * 2);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);
    canopiesInst.setMatrixAt(i, dummy.matrix);
    sideInst.setMatrixAt(i, dummy.matrix);

    colorTemp.setHSL(0.28 + ((i % 5) - 2) * 0.015, 0.36, 0.42 + (i % 3) * 0.06);
    canopiesInst.setColorAt(i, colorTemp);
    colorTemp.offsetHSL(0, 0, 0.05);
    sideInst.setColorAt(i, colorTemp);

    colliders.push({
      minX: tx - 2.2 * s,
      maxX: tx + 2.2 * s,
      minY: 0,
      maxY: 14.5 * s,
      minZ: tz - 2.2 * s,
      maxZ: tz + 2.2 * s,
      kind: 'tree',
      center: new THREE.Vector3(tx, 7.5 * s, tz),
    });
  });
  trunksInst.instanceMatrix.needsUpdate = true;
  canopiesInst.instanceMatrix.needsUpdate = true;
  sideInst.instanceMatrix.needsUpdate = true;
  if (canopiesInst.instanceColor) canopiesInst.instanceColor.needsUpdate = true;
  if (sideInst.instanceColor) sideInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  canopiesInst.computeBoundingSphere();
  sideInst.computeBoundingSphere();
  scene.add(trunksInst, canopiesInst, sideInst);
}

function addGiantForestTrees(
  scene: THREE.Scene,
  coords: Array<[number, number]>,
  textures: ProceduralTextureSet,
  colliders: BoxCollider[],
  disposables: Array<{ dispose: () => void }>
): void {
  const rootGeo = new THREE.CylinderGeometry(2.4, 4.4, 7.5, 10);
  rootGeo.translate(0, 3.75, 0);

  const trunkGeo = new THREE.CylinderGeometry(1.72, 2.75, 45, 12);
  trunkGeo.translate(0, 22.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBark,
    normalMap: textures.treeBarkNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.94,
    metalness: 0.02,
  });

  const canopyLowGeo = new THREE.IcosahedronGeometry(11.8, 2);
  canopyLowGeo.translate(0, 42, 0);
  const canopySideGeo = new THREE.IcosahedronGeometry(8.8, 2);
  canopySideGeo.translate(5.6, 46, 3.4);
  const canopyTopGeo = new THREE.IcosahedronGeometry(9.6, 2);
  canopyTopGeo.translate(-2.2, 51, -2.0);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.foliageCanopy,
    roughness: 0.86,
    metalness: 0.02,
  });

  disposables.push(rootGeo, trunkGeo, trunkMat, canopyLowGeo, canopySideGeo, canopyTopGeo, canopyMat);

  const roots = new THREE.InstancedMesh(rootGeo, trunkMat, coords.length);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, coords.length);
  const cLow = new THREE.InstancedMesh(canopyLowGeo, canopyMat, coords.length);
  const cSide = new THREE.InstancedMesh(canopySideGeo, canopyMat, coords.length);
  const cTop = new THREE.InstancedMesh(canopyTopGeo, canopyMat, coords.length);
  roots.castShadow = true;
  roots.receiveShadow = true;
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  cLow.castShadow = true;
  cSide.castShadow = true;
  cTop.castShadow = true;

  const dummy = new THREE.Object3D();
  const colorTemp = new THREE.Color();

  coords.forEach(([tx, tz], i) => {
    const s = 0.88 + ((i * 29) % 32) / 100;
    dummy.position.set(tx, 0, tz);
    dummy.rotation.y = (i * 1.4) % (Math.PI * 2);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();

    roots.setMatrixAt(i, dummy.matrix);
    trunks.setMatrixAt(i, dummy.matrix);
    cLow.setMatrixAt(i, dummy.matrix);
    cSide.setMatrixAt(i, dummy.matrix);
    cTop.setMatrixAt(i, dummy.matrix);

    colorTemp.setHSL(0.27 + ((i % 4) - 1.5) * 0.015, 0.42, 0.36 + (i % 3) * 0.05);
    cLow.setColorAt(i, colorTemp);
    colorTemp.offsetHSL(0.01, 0, 0.05);
    cSide.setColorAt(i, colorTemp);
    colorTemp.offsetHSL(0, 0, 0.04);
    cTop.setColorAt(i, colorTemp);

    colliders.push({
      minX: tx - 2.6 * s,
      maxX: tx + 2.6 * s,
      minY: 0,
      maxY: 46 * s,
      minZ: tz - 2.6 * s,
      maxZ: tz + 2.6 * s,
      kind: 'tree',
      center: new THREE.Vector3(tx, 23 * s, tz),
    });
  });

  roots.instanceMatrix.needsUpdate = true;
  trunks.instanceMatrix.needsUpdate = true;
  cLow.instanceMatrix.needsUpdate = true;
  cSide.instanceMatrix.needsUpdate = true;
  cTop.instanceMatrix.needsUpdate = true;
  if (cLow.instanceColor) cLow.instanceColor.needsUpdate = true;
  if (cSide.instanceColor) cSide.instanceColor.needsUpdate = true;
  if (cTop.instanceColor) cTop.instanceColor.needsUpdate = true;
  roots.computeBoundingSphere();
  trunks.computeBoundingSphere();
  cLow.computeBoundingSphere();
  cSide.computeBoundingSphere();
  cTop.computeBoundingSphere();
  scene.add(roots, trunks, cLow, cSide, cTop);
}
