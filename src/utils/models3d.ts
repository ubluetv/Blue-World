import * as THREE from 'three';
import { Plot } from '../types/game';
import { createFacadeTexture } from './textures3d';

/**
 * High-Definition Procedural 3D Models for Blue World
 * 3-12 component composite assemblies with rich PBR materials.
 */

// 1. Detailed Realistic Player Avatar Model
export function createDetailedAvatar(playerName: string = 'VOCÊ (INVESTIDOR)', citizenId: string = 'BW-7749-936'): {
  group: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
  backpack: THREE.Mesh;
} {
  const avatarGroup = new THREE.Group();
  avatarGroup.position.set(0, 0, 12);

  // Materials
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf5d0b5,
    roughness: 0.6,
    metalness: 0.05,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    roughness: 0.8,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7, // Vibrant Blue World Cyan-Navy
    roughness: 0.45,
    metalness: 0.15,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.8,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.4,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.9,
  });
  const visorMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });

  // Torso & Jacket
  const torso = new THREE.Group();
  torso.position.y = 1.35;

  const jacketBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.05, 0.52), jacketMat);
  jacketBody.castShadow = true;
  torso.add(jacketBody);

  // Jacket collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.48), jacketMat);
  collar.position.y = 0.55;
  torso.add(collar);

  // Shirt chest inner
  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.54), shirtMat);
  innerShirt.position.set(0, 0.1, 0.01);
  torso.add(innerShirt);

  // Metallic Zipper Line
  const zipper = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.85, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.1 })
  );
  zipper.position.set(0, 0.05, 0.02);
  torso.add(zipper);

  // Tech Backpack
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.75, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.5, roughness: 0.3 })
  );
  backpack.position.set(0, 0.05, -0.36);
  backpack.castShadow = true;
  torso.add(backpack);

  // Holographic Backpack Core
  const coreLight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  coreLight.rotation.x = Math.PI / 2;
  coreLight.position.set(0, 0.05, -0.51);
  torso.add(coreLight);

  avatarGroup.add(torso);

  // Head Assembly
  const head = new THREE.Group();
  head.position.y = 2.15;

  const face = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.46), skinMat);
  face.castShadow = true;
  head.add(face);

  // Styled Hair
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.5), hairMat);
  hair.position.set(0, 0.25, -0.02);
  head.add(hair);

  const hairFringe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.12), hairMat);
  hairFringe.position.set(0, 0.2, 0.22);
  head.add(hairFringe);

  // Smart Cyber Visor / Glasses
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.15), visorMat);
  visor.position.set(0, 0.05, 0.23);
  head.add(visor);

  avatarGroup.add(head);

  // Left & Right Arms (Grouped with shoulder pivot)
  const armL = new THREE.Group();
  armL.position.set(-0.58, 1.8, 0);

  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 0.26), jacketMat);
  armMeshL.position.y = -0.42;
  armMeshL.castShadow = true;
  armL.add(armMeshL);

  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), skinMat);
  handL.position.y = -0.92;
  armL.add(handL);

  // Smart Watch Communicator on Left Wrist
  const watch = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.08, 0.28),
    new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
  );
  watch.position.y = -0.82;
  armL.add(watch);

  avatarGroup.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.58, 1.8, 0);

  const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 0.26), jacketMat);
  armMeshR.position.y = -0.42;
  armMeshR.castShadow = true;
  armR.add(armMeshR);

  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), skinMat);
  handR.position.y = -0.92;
  armR.add(handR);

  avatarGroup.add(armR);

  // Left & Right Legs (Grouped with hip pivot)
  const legL = new THREE.Group();
  legL.position.set(-0.24, 0.95, 0);

  const legMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), pantsMat);
  legMeshL.position.y = -0.47;
  legMeshL.castShadow = true;
  legL.add(legMeshL);

  // Sneaker with rubber sole
  const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.44), shoeMat);
  shoeL.position.set(0, -0.88, 0.06);
  shoeL.castShadow = true;
  legL.add(shoeL);

  const soleL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.46), soleMat);
  soleL.position.set(0, -0.98, 0.06);
  legL.add(soleL);

  avatarGroup.add(legL);

  const legR = new THREE.Group();
  legR.position.set(0.24, 0.95, 0);

  const legMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), pantsMat);
  legMeshR.position.y = -0.47;
  legMeshR.castShadow = true;
  legR.add(legMeshR);

  const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.44), shoeMat);
  shoeR.position.set(0, -0.88, 0.06);
  shoeR.castShadow = true;
  legR.add(shoeR);

  const soleR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.46), soleMat);
  soleR.position.set(0, -0.98, 0.06);
  legR.add(soleR);

  avatarGroup.add(legR);

  // Ground Holographic Decal / Aura
  const ringGeo = new THREE.RingGeometry(1.2, 1.4, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.55,
  });
  const playerRing = new THREE.Mesh(ringGeo, ringMat);
  playerRing.rotation.x = -Math.PI / 2;
  playerRing.position.y = 0.04;
  avatarGroup.add(playerRing);

  // Floating Player Overhead Nameplate
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.roundRect(4, 4, 312, 72, 16);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(playerName.toUpperCase().substring(0, 18), 160, 36);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(citizenId, 160, 62);
  }
  const tagTex = new THREE.CanvasTexture(canvas);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  const tagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.75),
    new THREE.MeshBasicMaterial({ map: tagTex, transparent: true })
  );
  tagMesh.position.y = 3.2;
  avatarGroup.add(tagMesh);

  return {
    group: avatarGroup,
    legL,
    legR,
    armL,
    armR,
    head,
    backpack,
  };
}

// 2. High-Detail Realistic Vehicles (Sedan, Electric Cargo Van)
export function createRealisticVehicle(config: {
  color: number;
  speed: number;
  laneZ: number;
  dir: number;
  startX: number;
  isVan?: boolean;
}): {
  mesh: THREE.Group;
  wheels: THREE.Mesh[];
  headlights: THREE.SpotLight[];
  speed: number;
  laneZ: number;
  dir: number;
} {
  const car = new THREE.Group();
  car.position.set(config.startX, 0, config.laneZ);
  car.rotation.y = config.dir > 0 ? 0 : Math.PI;

  const carPaintMat = new THREE.MeshStandardMaterial({
    color: config.color,
    metalness: 0.85,
    roughness: 0.18,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.9,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.5 });

  const wheels: THREE.Mesh[] = [];
  const headlights: THREE.SpotLight[] = [];

  const length = config.isVan ? 5.2 : 4.2;
  const width = 2.1;
  const height = config.isVan ? 2.4 : 1.35;

  // Main Chassis Hull
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(length, 0.7, width), carPaintMat);
  chassis.position.y = 0.65;
  chassis.castShadow = true;
  car.add(chassis);

  // Cabin / Greenhouse
  const cabinLength = config.isVan ? 4.2 : 2.4;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(cabinLength, height - 0.7, width - 0.2),
    glassMat
  );
  cabin.position.set(config.isVan ? 0.3 : -0.2, height / 2 + 0.6, 0);
  cabin.castShadow = true;
  car.add(cabin);

  // Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cabinLength + 0.1, 0.08, width - 0.15), carPaintMat);
  roof.position.set(config.isVan ? 0.3 : -0.2, height + 0.28, 0);
  car.add(roof);

  // Front Windshield frame & angle
  const bumperFront = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, width), trimMat);
  bumperFront.position.set(length / 2, 0.45, 0);
  car.add(bumperFront);

  const bumperRear = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, width), trimMat);
  bumperRear.position.set(-length / 2, 0.45, 0);
  car.add(bumperRear);

  // Headlights & Tail lights
  [-0.7, 0.7].forEach((zOff) => {
    // LED Headlight
    const hLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.22, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    hLight.position.set(length / 2 + 0.08, 0.65, zOff);
    car.add(hLight);

    // Taillight
    const tLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.18, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    tLight.position.set(-length / 2 - 0.08, 0.65, zOff);
    car.add(tLight);

    // Actual Front SpotLight Projection on Road
    const spot = new THREE.SpotLight(0xffffff, 1.8, 28, Math.PI / 6, 0.5);
    spot.position.set(length / 2 + 0.2, 0.65, zOff);
    spot.target.position.set(length / 2 + 15, 0, zOff);
    car.add(spot);
    car.add(spot.target);
    headlights.push(spot);
  });

  // Neon Underglow Light Bar
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(length - 0.8, width - 0.4),
    new THREE.MeshBasicMaterial({ color: config.color, transparent: true, opacity: 0.6 })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.06;
  car.add(underglow);

  // 4 Wheels Assembly
  const wheelXPositions = [length / 2 - 0.8, -length / 2 + 0.8];
  const wheelZPositions = [width / 2 + 0.08, -width / 2 - 0.08];

  wheelXPositions.forEach((wx) => {
    wheelZPositions.forEach((wz) => {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.4, wz);

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.castShadow = true;
      wheelGroup.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.29, 10), rimMat);
      rim.rotation.x = Math.PI / 2;
      wheelGroup.add(rim);

      car.add(wheelGroup);
      wheels.push(tire);
    });
  });

  return {
    mesh: car,
    wheels,
    headlights,
    speed: config.speed,
    laneZ: config.laneZ,
    dir: config.dir,
  };
}

// 3. Multi-Tier Realistic Architecture for Blue World
export function createDetailedBuilding(
  plot: Plot,
  pos: { x: number; z: number; rotY: number; color: number; width: number; depth: number }
): {
  group: THREE.Group;
  animatedTickerMesh?: THREE.Mesh;
  fountainParticles?: THREE.Points;
  craneMesh?: THREE.Group;
} {
  const buildingGroup = new THREE.Group();
  buildingGroup.position.set(pos.x, 0, pos.z);
  buildingGroup.rotation.y = pos.rotY;

  const isPlayerOwned = plot.owner === 'player';
  const b = plot.building;

  let animatedTickerMesh: THREE.Mesh | undefined;
  let fountainParticles: THREE.Points | undefined;
  let craneMesh: THREE.Group | undefined;

  // Case A: PALÁCIO PRESIDENCIAL & PREFEITURA DE BLUE CITY (plot 04)
  if (plot.id === 'bc-plot-04') {
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.25,
      metalness: 0.2,
    });
    const columnMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.3,
      metalness: 0.1,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.9,
      roughness: 0.2,
    });

    // Grand Monumental Steps
    for (let step = 0; step < 6; step++) {
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(24 - step * 0.8, 0.4, 22 - step * 0.8),
        marbleMat
      );
      stepMesh.position.y = 0.2 + step * 0.35;
      stepMesh.receiveShadow = true;
      buildingGroup.add(stepMesh);
    }

    // Main Palace Body
    const palaceBody = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 16), marbleMat);
    palaceBody.position.y = 7.0;
    palaceBody.castShadow = true;
    buildingGroup.add(palaceBody);

    // Front Ionic Fluted Columns
    for (let c = -8; c <= 8; c += 3.2) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 9, 16), columnMat);
      col.position.set(c, 6.5, 8.5);
      col.castShadow = true;
      buildingGroup.add(col);

      // Column capital
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 1.2), columnMat);
      capital.position.set(c, 11.2, 8.5);
      buildingGroup.add(capital);
    }

    // Classical Pediment Triangle
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(11, 4, 4), marbleMat);
    pediment.rotation.y = Math.PI / 4;
    pediment.position.set(0, 13.5, 8.5);
    buildingGroup.add(pediment);

    // Grand Central Neoclassical Dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), goldMat);
    dome.position.set(0, 12, 0);
    dome.castShadow = true;
    buildingGroup.add(dome);

    const domeSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 4, 8), goldMat);
    domeSpire.position.set(0, 18.5, 0);
    buildingGroup.add(domeSpire);

    // Working Plaza Fountain in Front
    const fountainBasin = new THREE.Mesh(
      new THREE.CylinderGeometry(4.5, 4.5, 0.8, 24),
      marbleMat
    );
    fountainBasin.position.set(0, 0.4, 15);
    buildingGroup.add(fountainBasin);

    const fountainCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.9, 2.8, 16),
      marbleMat
    );
    fountainCenter.position.set(0, 1.8, 15);
    buildingGroup.add(fountainCenter);

    // Fountain Water Droplets
    const fCount = 180;
    const fGeo = new THREE.BufferGeometry();
    const fPos = new Float32Array(fCount * 3);
    for (let i = 0; i < fCount * 3; i += 3) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 3.5;
      fPos[i] = Math.cos(angle) * r;
      fPos[i + 1] = 2.0 + Math.random() * 2.5;
      fPos[i + 2] = 15 + Math.sin(angle) * r;
    }
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const fMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.3,
      transparent: true,
      opacity: 0.7,
    });
    fountainParticles = new THREE.Points(fGeo, fMat);
    buildingGroup.add(fountainParticles);

    // Holographic Banners
    [-9, 9].forEach((fx) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 8, 8), columnMat);
      pole.position.set(fx, 4, 12);
      buildingGroup.add(pole);

      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 1.4),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      flag.position.set(fx + 1.2, 7.2, 12);
      buildingGroup.add(flag);
    });
  } else if (plot.id === 'bc-plot-07') {
    // Case B: BLUE BANK TOWER (32m Skyscraper with Helipad & Digital Ticker)
    const facadeTex = createFacadeTexture('tower', isPlayerOwned);
    const towerMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      metalness: 0.8,
      roughness: 0.2,
    });

    // Tier 1 Base Podium
    const basePodium = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 14), towerMat);
    basePodium.position.y = 3;
    basePodium.castShadow = true;
    buildingGroup.add(basePodium);

    // Tier 2 Mid Tower
    const midTower = new THREE.Mesh(new THREE.BoxGeometry(11, 14, 11), towerMat);
    midTower.position.y = 13;
    midTower.castShadow = true;
    buildingGroup.add(midTower);

    // Tier 3 Penthouse Spire
    const topTower = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 8), towerMat);
    topTower.position.y = 25;
    topTower.castShadow = true;
    buildingGroup.add(topTower);

    // Helipad on Rooftop
    const helipad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.6, 0.3, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    );
    helipad.position.y = 30.15;
    buildingGroup.add(helipad);

    // Glowing 'H' on Helipad
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 256;
    hCanvas.height = 256;
    const hCtx = hCanvas.getContext('2d');
    if (hCtx) {
      hCtx.fillStyle = '#0f172a';
      hCtx.fillRect(0, 0, 256, 256);
      hCtx.strokeStyle = '#f59e0b';
      hCtx.lineWidth = 14;
      hCtx.strokeRect(16, 16, 224, 224);

      hCtx.fillStyle = '#f59e0b';
      hCtx.font = 'bold 120px sans-serif';
      hCtx.textAlign = 'center';
      hCtx.textBaseline = 'middle';
      hCtx.fillText('H', 128, 128);
    }
    const hTex = new THREE.CanvasTexture(hCanvas);
    const hMesh = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: hTex }));
    hMesh.rotation.x = -Math.PI / 2;
    hMesh.position.y = 30.32;
    buildingGroup.add(hMesh);

    // Antenna Spire with Aviation Warning Light
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.25, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9 })
    );
    antenna.position.set(0, 34, 0);
    buildingGroup.add(antenna);

    const warnLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    warnLight.position.set(0, 38, 0);
    buildingGroup.add(warnLight);

    // Digital Stock Ticker Canvas Mesh
    const tickCanvas = document.createElement('canvas');
    tickCanvas.width = 1024;
    tickCanvas.height = 128;
    const tickCtx = tickCanvas.getContext('2d');
    if (tickCtx) {
      tickCtx.fillStyle = '#020617';
      tickCtx.fillRect(0, 0, 1024, 128);
      tickCtx.strokeStyle = '#38bdf8';
      tickCtx.lineWidth = 4;
      tickCtx.strokeRect(4, 4, 1016, 120);

      tickCtx.fillStyle = '#10b981';
      tickCtx.font = 'bold 36px monospace';
      tickCtx.fillText('▲ BLUE COIN: 1.00 BC  •  PIB CIDADE: +6.8%  •  TESOURO: 540.000 BC', 20, 75);
    }
    const tickTex = new THREE.CanvasTexture(tickCanvas);
    animatedTickerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 1.5),
      new THREE.MeshBasicMaterial({ map: tickTex })
    );
    animatedTickerMesh.position.set(0, 5.5, 7.05);
    buildingGroup.add(animatedTickerMesh);
  } else if (plot.building) {
    // Case C: Standard Built Enterprise (Restaurant, Supermarket, Residence, Factory)
    const facadeTex = createFacadeTexture('commercial', isPlayerOwned);
    const wallMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      metalness: 0.6,
      roughness: 0.3,
    });

    const height = 8 + (b?.tier || 1) * 3;
    const body = new THREE.Mesh(new THREE.BoxGeometry(pos.width, height, pos.depth), wallMat);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    buildingGroup.add(body);

    // Rooftop HVAC Air Conditioning units & Solar Panels
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.4, 2.5),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 })
    );
    hvac.position.set(-2, height + 0.7, -2);
    buildingGroup.add(hvac);

    // Modern Entrance Awning & Glass Sliding Doors
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.4, 3.5),
      new THREE.MeshStandardMaterial({ color: isPlayerOwned ? 0x0284c7 : 0x1e293b })
    );
    canopy.position.set(0, 3.8, pos.depth / 2 + 1.6);
    canopy.castShadow = true;
    buildingGroup.add(canopy);

    // Realistic Signboard Canvas
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sCtx = signCanvas.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#020617';
      sCtx.fillRect(0, 0, 512, 128);
      sCtx.strokeStyle = isPlayerOwned ? '#38bdf8' : '#818cf8';
      sCtx.lineWidth = 6;
      sCtx.strokeRect(4, 4, 504, 120);

      const buildingName = b ? b.name : plot.name;
      const dailyRev = b ? b.dailyRevenue : 0;
      const prodName = b ? b.productName : 'Serviços Comerciais';

      sCtx.fillStyle = isPlayerOwned ? '#38bdf8' : '#ffffff';
      sCtx.font = 'bold 36px sans-serif';
      sCtx.textAlign = 'center';
      sCtx.fillText(buildingName.toUpperCase().substring(0, 22), 256, 50);

      sCtx.fillStyle = '#34d399';
      sCtx.font = 'bold 24px monospace';
      sCtx.fillText(
        isPlayerOwned
          ? `EMPRESA SUA • +${dailyRev} BC/DIA`
          : `${prodName.substring(0, 26)}`,
        256,
        92
      );
    }
    const signTex = new THREE.CanvasTexture(signCanvas);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 1.8), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(0, 5.0, pos.depth / 2 + 0.1);
    buildingGroup.add(sign);

    // If Bistro: Outdoor Terrace with Tables and Chairs
    if (plot.id === 'bc-plot-03') {
      const tableMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });
      const clothMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0 });

      [-3.5, 3.5].forEach((tx) => {
        const table = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.9, 16), tableMat);
        table.position.set(tx, 0.45, pos.depth / 2 + 3.5);
        table.castShadow = true;
        buildingGroup.add(table);

        // Parasol Umbrella
        const umbrella = new THREE.Mesh(
          new THREE.ConeGeometry(2.2, 1.2, 12),
          new THREE.MeshStandardMaterial({ color: 0x0284c7 })
        );
        umbrella.position.set(tx, 3.2, pos.depth / 2 + 3.5);
        buildingGroup.add(umbrella);

        const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), tableMat);
        uPole.position.set(tx, 1.8, pos.depth / 2 + 3.5);
        buildingGroup.add(uPole);
      });
    }
  } else {
    // Case D: VACANT PLOT (Ready for Construction or Active Crane)
    const plotBorder = new THREE.Mesh(
      new THREE.BoxGeometry(pos.width, 0.15, pos.depth),
      new THREE.MeshStandardMaterial({ color: 0x10b981, wireframe: true, transparent: true, opacity: 0.5 })
    );
    plotBorder.position.y = 0.08;
    buildingGroup.add(plotBorder);

    // Corner boundary beacons
    [
      [-pos.width / 2, -pos.depth / 2],
      [pos.width / 2, -pos.depth / 2],
      [-pos.width / 2, pos.depth / 2],
      [pos.width / 2, pos.depth / 2],
    ].forEach(([cx, cz]) => {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 3, 8),
        new THREE.MeshStandardMaterial({ color: 0x10b981 })
      );
      p.position.set(cx, 1.5, cz);
      buildingGroup.add(p);
    });

    // 3D For Sale Hologram Sign
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 384;
    signCanvas.height = 128;
    const pCtx = signCanvas.getContext('2d');
    if (pCtx) {
      pCtx.fillStyle = 'rgba(6, 78, 59, 0.9)';
      pCtx.roundRect(4, 4, 376, 120, 16);
      pCtx.fill();
      pCtx.strokeStyle = '#34d399';
      pCtx.lineWidth = 4;
      pCtx.stroke();

      pCtx.fillStyle = '#6ee7b7';
      pCtx.font = 'bold 30px sans-serif';
      pCtx.textAlign = 'center';
      pCtx.fillText('TERRENO DISPONÍVEL', 192, 50);

      pCtx.fillStyle = '#ffffff';
      pCtx.font = 'bold 26px monospace';
      pCtx.fillText(`${plot.price.toLocaleString()} BC`, 192, 92);
    }
    const pTex = new THREE.CanvasTexture(signCanvas);
    const forSaleSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 2),
      new THREE.MeshBasicMaterial({ map: pTex, transparent: true })
    );
    forSaleSign.position.set(0, 3.2, 0);
    buildingGroup.add(forSaleSign);
  }

  return {
    group: buildingGroup,
    animatedTickerMesh,
    fountainParticles,
    craneMesh,
  };
}

// 4. Street Infrastructure (Traffic Lights, Bus Stops, Modern Benches)
export function createStreetProps(): THREE.Group {
  const propsGroup = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.2 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    roughness: 0.1,
  });

  // Traffic Lights at Intersection (x=0, z=8.5)
  [-6, 6].forEach((tx) => {
    const tLightGroup = new THREE.Group();
    tLightGroup.position.set(tx, 0, 8.5);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 6.5, 8), steelMat);
    pole.position.y = 3.25;
    tLightGroup.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.12), steelMat);
    arm.position.set(1.2, 6.2, 0);
    tLightGroup.add(arm);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.5), steelMat);
    box.position.set(2.4, 5.8, 0);
    tLightGroup.add(box);

    // Green / Yellow / Red LED bulbs
    ['#ef4444', '#f59e0b', '#10b981'].forEach((color, idx) => {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshBasicMaterial({ color })
      );
      bulb.position.set(2.4, 6.3 - idx * 0.5, 0.26);
      tLightGroup.add(bulb);
    });

    propsGroup.add(tLightGroup);
  });

  // Modern Park Benches along Sidewalks
  [-22, 22].forEach((bx) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.2, 10.5);

    // Wood Slats
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.6), woodMat);
    seat.position.y = 0.5;
    bench.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.08), woodMat);
    back.position.set(0, 0.8, -0.28);
    bench.add(back);

    // Steel Legs
    [-1, 1].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.6), steelMat);
      leg.position.set(lx, 0.25, 0);
      bench.add(leg);
    });

    propsGroup.add(bench);
  });

  // Smart Bus Stop Shelter
  const busStop = new THREE.Group();
  busStop.position.set(-8, 0.2, 10.8);

  const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.15, 2.4), steelMat);
  shelterRoof.position.y = 3.1;
  busStop.add(shelterRoof);

  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.8, 0.08), glassMat);
  backGlass.position.set(0, 1.5, -1.1);
  busStop.add(backGlass);

  [-2.3, 2.3].forEach((sx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), steelMat);
    post.position.set(sx, 1.5, 1.0);
    busStop.add(post);
  });

  propsGroup.add(busStop);

  return propsGroup;
}
