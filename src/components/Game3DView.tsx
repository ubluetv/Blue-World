import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useGame } from '../context/GameContext';
import { Plot, NPC, BuildingType } from '../types/game';
import { sound } from '../utils/audio';
import {
  createAsphaltTexture,
  createSidewalkTexture,
  createLawnTexture,
  createWaterTexture,
} from '../utils/textures3d';
import {
  createDetailedAvatar,
  createRealisticVehicle,
  createDetailedBuilding,
  createStreetProps,
} from '../utils/models3d';
import { initMultiplayer, sendMove, sendChat } from '../net/initMultiplayer';
import { remotePlayersStore } from '../net/remotePlayers';
import { blueWorldSocket } from '../net/socket';
import { apiUrl } from '../config/server';
import { pluginManager } from '../plugins/PluginManager';
import { FloatingOrbsPlugin } from '../plugins/FloatingOrbsPlugin';
import { WeatherPlugin } from '../plugins/WeatherPlugin';
import { AirTrafficPlugin } from '../plugins/AirTrafficPlugin';
import { WorldExpansionPlugin } from '../plugins/WorldExpansionPlugin';
import { PedestrianTrafficPlugin } from '../plugins/PedestrianTrafficPlugin';
import { InfiniteWorldPlugin } from '../plugins/InfiniteWorldPlugin';
import { WorkersPlugin } from '../plugins/WorkersPlugin';
import { ExchangeModal } from './ExchangeModal';
import { MarketplaceModal } from './MarketplaceModal';
import { UserRegistrationModal } from './UserRegistrationModal';
import { LandMarketModal } from './LandMarketModal';
import { UserProfileModal } from './UserProfileModal';
import { Quest } from '../quests/questTypes';
import {
  Zap,
  Crosshair,
  X,
  RotateCcw,
  MessageSquare,
  Briefcase,
  DollarSign,
  UserCheck,
  Building2,
  Sparkles,
  ArrowUpRight,
  TrendingUp,
  Store,
  Compass,
} from 'lucide-react';

interface KeyState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
  interact: boolean;
}

interface BuildingBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Helper: ray-AABB intersection (slab method). Returns distance t or null.
function rayBoxIntersect(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  box: { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number }
): number | null {
  const min = { x: box.minX, y: box.minY ?? -10, z: box.minZ };
  const max = { x: box.maxX, y: box.maxY ?? 20, z: box.maxZ };
  let tmin = (min.x - ox) / dx;
  let tmax = (max.x - ox) / dx;
  if (tmin > tmax) { const t = tmin; tmin = tmax; tmax = t; }
  let tymin = (min.y - oy) / dy;
  let tymax = (max.y - oy) / dy;
  if (tymin > tymax) { const t = tymin; tymin = tymax; tymax = t; }
  if (tmin > tymax || tymin > tmax) return null;
  if (tymin > tmin) tmin = tymin;
  if (tymax < tmax) tmax = tymax;
  let tzmin = (min.z - oz) / dz;
  let tzmax = (max.z - oz) / dz;
  if (tzmin > tzmax) { const t = tzmin; tzmin = tzmax; tzmax = t; }
  if (tmin > tzmax || tzmin > tmax) return null;
  if (tzmin > tmin) tmin = tzmin;
  if (tzmax < tmax) tmax = tzmax;
  if (tmin < 0) return null;
  return tmin;
}

export const Game3DView: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    cities,
    selectedCityId,
    selectPlot,
    setCameraLevel,
    player,
    npcs,
    candidates,
    inGameHour,
    citizenId,
    buyPlot,
    collectDirectProfits,
    upgradeBuilding,
    constructBuilding,
    hireNpc,
    setActiveModal,
    isAdminFounder,
    grantFounderTreasury,
    unlockAllPlotsForBluewhite,
    grantReward,
    setSimulationHour,
    resetPositionTrigger,
    triggerPositionReset,
    isUserRegistered,
  } = useGame();

  const currentCity = cities.find((c) => c.id === selectedCityId) || cities[0];

  // Initialize multiplayer connection
  useEffect(() => {
    initMultiplayer(
      () => citizenId || 'anon',
      () => player.name || 'Cidadão',
      () => selectedCityId
    );
  }, [citizenId, player.name, selectedCityId]);

  // Quest progress auto-update
  useEffect(() => {
    const playerProperties = cities.flatMap((c) => c.plots).filter((p) => p.owner === 'player').length;
    const playerHasBuilding = cities.flatMap((c) => c.plots).some((p) => p.owner === 'player' && p.building);
    const hasCandidate = candidates.some((c) => c.isPlayer);
    const hiredCount = npcs.filter((n) => n.workplacePlotId).length;

    setQuests((prev) => {
      const next = prev.map((q) => {
        if (q.completed) return q;
        let progress = q.progress;
        switch (q.type) {
          case 'distance': progress = Math.min(q.target, distanceTraveledRef.current); break;
          case 'buyPlot': progress = Math.min(q.target, playerProperties); break;
          case 'build': progress = Math.min(q.target, playerHasBuilding ? 1 : 0); break;
          case 'hire': progress = Math.min(q.target, hiredCount); break;
          case 'properties': progress = Math.min(q.target, playerProperties); break;
          case 'candidate': progress = Math.min(q.target, hasCandidate ? 1 : 0); break;
          case 'wealth': progress = Math.min(q.target, player.blueCoins); break;
        }
        const completed = progress >= q.target;
        return { ...q, progress, completed };
      });
      try { localStorage.setItem('bw-quests', JSON.stringify(next)); } catch {}
      return next;
    });
  }, [player.blueCoins, cities, npcs, candidates]);

  // Subscribe to remote players count
  useEffect(() => {
    const unsub = remotePlayersStore.subscribe(() => {
      setRemoteCount(remotePlayersStore.getAll().filter((p) => p.id !== (citizenId || 'anon')).length);
    });
    // socket chat listener
    blueWorldSocket.onChat = (m: any) => {
      setChatMessages((prev) => [...prev.slice(-49), m]);
    };
    return () => unsub();
  }, [citizenId]);

  // Camera perspective mode
  const [cameraMode, setCameraMode] = useState<'third' | 'first' | 'iso'>('third');

  // Tap-to-Move Target Reference
  const targetWalkPosRef = useRef<{ x: number; z: number } | null>(null);

  // In-Game 3D Overlay Modals (Keeps player inside 3D world!)
  const [selectedPlotForManagement, setSelectedPlotForManagement] = useState<Plot | null>(null);
  const [talkingNpc, setTalkingNpc] = useState<NPC | null>(null);
  const [buildFormType, setBuildFormType] = useState<BuildingType>('restaurant');
  const [buildFormName, setBuildFormName] = useState<string>('');

  // Active in-game objective / quest tracker
  const [currentQuest, setCurrentQuest] = useState<{
    title: string;
    description: string;
    reward: string;
    completed: boolean;
  }>({
    title: 'Exploração de Blue City',
    description: 'Aproxime-se de Carlos Blue no canteiro ou visite o Blue Gourmet Bistro',
    reward: '+500 BC & +10 Reputação',
    completed: false,
  });

  // Floating notifications
  const [notifText, setNotifText] = useState<string | null>(null);

  // Multiplayer chat
  const [chatMessages, setChatMessages] = useState<{ playerId: string; name: string; text: string; ts: number }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [showChat, setShowChat] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [autoFollowCamera, setAutoFollowCamera] = useState(true);
  const [showWelcome, setShowWelcome] = useState(() => {
    try { return !localStorage.getItem('bw-welcomed'); } catch { return true; }
  });
  const [showQuests, setShowQuests] = useState(false);
  const [showServers, setShowServers] = useState(false);
  const [servers, setServers] = useState<any[]>([]);
  const [showExchange, setShowExchange] = useState(false);
  const [showMarketplace, setShowMarketplace] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [showLandMarket, setShowLandMarket] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  // Fetch server list when modal opens
  useEffect(() => {
    if (!showServers) return;
    fetch(apiUrl('/api/servers')).then((r) => r.json()).then((d) => setServers(d.servers || [])).catch(() => {});
  }, [showServers]);

  const claimQuest = (id: string) => {
    setQuests((prev) => {
      const q = prev.find((x) => x.id === id);
      if (!q || !q.completed || q.claimed) return prev;
      grantReward(q.reward, q.rewardRep);
      triggerNotification(`Missão concluída: ${q.title}! +${q.reward} BC`);
      const next = prev.map((x) => (x.id === id ? { ...x, claimed: true } : x));
      try { localStorage.setItem('bw-quests', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const [quests, setQuests] = useState<Quest[]>(() => {
    try {
      const saved = localStorage.getItem('bw-quests');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: 'q1', title: 'Primeiros Passos', description: 'Ande 100 metros pelo mundo.', reward: 500, rewardRep: 5, completed: false, claimed: false, type: 'distance', target: 100, progress: 0 },
      { id: 'q2', title: 'Empreendedor', description: 'Compre seu primeiro terreno.', reward: 1000, rewardRep: 10, completed: false, claimed: false, type: 'buyPlot', target: 1, progress: 0 },
      { id: 'q3', title: 'Construtor', description: 'Construa seu primeiro negócio.', reward: 2000, rewardRep: 15, completed: false, claimed: false, type: 'build', target: 1, progress: 0 },
      { id: 'q4', title: 'Chefe', description: 'Contrate um NPC para sua empresa.', reward: 1500, rewardRep: 10, completed: false, claimed: false, type: 'hire', target: 1, progress: 0 },
      { id: 'q5', title: 'Magnata', description: 'Tenha 5 negócios próprios.', reward: 5000, rewardRep: 25, completed: false, claimed: false, type: 'properties', target: 5, progress: 0 },
      { id: 'q6', title: 'Político', description: 'Registre-se como candidato a prefeito.', reward: 3000, rewardRep: 20, completed: false, claimed: false, type: 'candidate', target: 1, progress: 0 },
      { id: 'q7', title: 'Milionário', description: 'Acumule 100.000 Blue Coins.', reward: 10000, rewardRep: 50, completed: false, claimed: false, type: 'wealth', target: 100000, progress: 0 },
    ];
  });
  const distanceTraveledRef = useRef(0);
  const lastPosRef = useRef<{ x: number; z: number } | null>(null);
  const [remoteCount, setRemoteCount] = useState(0);

  // Key states for both keyboard and on-screen touch/mouse buttons
  const [keys, setKeys] = useState<KeyState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    sprint: false,
    interact: false,
  });

  const keysRef = useRef<KeyState>(keys);
  keysRef.current = keys;

  // FPS ao vivo + qualidade adaptativa + controle de ociosidade da câmera
  const [fpsDisplay, setFpsDisplay] = useState(0);
  const fpsFramesRef = useRef(0);
  const fpsAccRef = useRef(0);
  const lastUserInputRef = useRef(0);
  const qualityStepRef = useRef(0);

  // Camera Orbit State (Camera-relative controls)
  const cameraAngleRef = useRef<{
    yaw: number;
    pitch: number;
    distance: number;
    isDragging: boolean;
    lastMouseX: number;
    lastMouseY: number;
  }>({
    yaw: 0,
    pitch: 0.36,
    distance: 13,
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
  });

  // Player position state for Minimap radar and HUD
  const [playerCoord, setPlayerCoord] = useState<{
    x: number;
    z: number;
    rot: number;
    speedKmh: number;
  }>({
    x: 0,
    z: 12,
    rot: 0,
    speedKmh: 0,
  });

  // Interactive target in range
  const [activeInteractive, setActiveInteractive] = useState<{
    type: 'plot' | 'npc';
    id: string;
    name: string;
    actionText: string;
    subText?: string;
  } | null>(null);

  // Helper to show brief in-game banner
  const triggerNotification = useCallback((text: string) => {
    setNotifText(text);
    setTimeout(() => setNotifText(null), 3200);
  }, []);

  // Update on-screen key helper
  const setKeyActive = useCallback((key: keyof KeyState, active: boolean) => {
    setKeys((prev) => ({ ...prev, [key]: active }));
    if (active && key === 'interact') {
      sound.playClick();
    }
  }, []);

  // Rotate camera manually via buttons (↺ and ↻)
  const rotateCameraManual = useCallback((direction: 'left' | 'right') => {
    const delta = direction === 'left' ? 0.45 : -0.45;
    cameraAngleRef.current.yaw += delta;
  }, []);

  // Reference for animation, meshes, and cleanup
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    playerMesh: THREE.Group;
    playerLegL: THREE.Group;
    playerLegR: THREE.Group;
    playerArmL: THREE.Group;
    playerArmR: THREE.Group;
    beaconMesh: THREE.Mesh;
    clickMarkerMesh: THREE.Mesh;
    waterMesh: THREE.Mesh;
    fountainParticles?: THREE.Points;
    animatedTickerMesh?: THREE.Mesh;
    workingNpcMeshes: {
      mesh: THREE.Group;
      npc: NPC;
      toolMesh?: THREE.Mesh;
      baseX: number;
      baseZ: number;
      actionType: string;
      crateMesh?: THREE.Mesh;
    }[];
    remotePlayerMeshes: Map<string, THREE.Group>;
    carMeshes: {
      mesh: THREE.Group;
      wheels: THREE.Mesh[];
      speed: number;
      laneZ: number;
      dir: number;
    }[];
    buildingBanners: { group: THREE.Group; plot: Plot }[];
    buildingBoxes: BuildingBox[];
    dirLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    streetLamps: THREE.PointLight[];
    particles: THREE.Points;
  } | null>(null);

  // Handle interaction execution without kicking player out of 3D
  const executeInteraction = useCallback(() => {
    if (!activeInteractive) return;

    sound.playInteract();

    if (activeInteractive.type === 'plot') {
      const plot = currentCity.plots.find((p) => p.id === activeInteractive.id);
      if (plot) {
        selectPlot(plot.id);
        setSelectedPlotForManagement(plot);
        setBuildFormName(
          plot.name.includes('Lote') || plot.name.includes('Terreno')
            ? `Blue ${plot.district}`
            : plot.name
        );
      }
    } else if (activeInteractive.type === 'npc') {
      const npc = npcs.find((n) => n.id === activeInteractive.id);
      if (npc) {
        setTalkingNpc(npc);
        if (!currentQuest.completed) {
          setCurrentQuest((prev) => ({
            ...prev,
            completed: true,
            title: 'Missão Concluída: Cidadão Atendido!',
            description: `Você interagiu com ${npc.name}. O Blue World agradece a sua participação social.`,
          }));
          triggerNotification(`Objetivo concluído! +500 BC concedidos.`);
        }
      }
    }
  }, [activeInteractive, currentCity.plots, npcs, selectPlot, currentQuest.completed, triggerNotification]);

  // Listen to emergency position reset
  useEffect(() => {
    if (resetPositionTrigger > 0 && sceneRef.current) {
      sceneRef.current.playerMesh.position.set(0, 0, 12);
      targetWalkPosRef.current = null;
      if (sceneRef.current.clickMarkerMesh) {
        sceneRef.current.clickMarkerMesh.visible = false;
      }
      triggerNotification('Posição do jogador reiniciada no Boulevard Central!');
    }
  }, [resetPositionTrigger, triggerNotification]);

  // Release all keys on global pointerup to prevent sticking
  useEffect(() => {
    const handleGlobalPointerUp = () => {
      setKeys((prev) => ({
        ...prev,
        forward: false,
        backward: false,
        left: false,
        right: false,
        jump: false,
      }));
    };

    window.addEventListener('pointerup', handleGlobalPointerUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
    };
  }, []);

  // Physical Keyboard Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          targetWalkPosRef.current = null;
          setKeys((k) => ({ ...k, forward: true }));
          break;
        case 'KeyS':
        case 'ArrowDown':
          targetWalkPosRef.current = null;
          setKeys((k) => ({ ...k, backward: true }));
          break;
        case 'KeyA':
        case 'ArrowLeft':
          targetWalkPosRef.current = null;
          setKeys((k) => ({ ...k, left: true }));
          break;
        case 'KeyD':
        case 'ArrowRight':
          targetWalkPosRef.current = null;
          setKeys((k) => ({ ...k, right: true }));
          break;
        case 'KeyZ':
          triggerPositionReset();
          break;
        case 'KeyQ':
          cameraAngleRef.current.yaw += 0.08;
          break;
        case 'KeyR':
          cameraAngleRef.current.yaw -= 0.08;
          break;
        case 'Space':
          e.preventDefault();
          setKeys((k) => ({ ...k, jump: true }));
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          setKeys((k) => ({ ...k, sprint: true }));
          break;
        case 'KeyE':
        case 'Enter':
          setKeys((k) => ({ ...k, interact: true }));
          executeInteraction();
          break;
        case 'KeyC':
          setCameraMode((m) => (m === 'third' ? 'first' : m === 'first' ? 'iso' : 'third'));
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          setKeys((k) => ({ ...k, forward: false }));
          break;
        case 'KeyS':
        case 'ArrowDown':
          setKeys((k) => ({ ...k, backward: false }));
          break;
        case 'KeyA':
        case 'ArrowLeft':
          setKeys((k) => ({ ...k, left: false }));
          break;
        case 'KeyD':
        case 'ArrowRight':
          setKeys((k) => ({ ...k, right: false }));
          break;
        case 'Space':
          setKeys((k) => ({ ...k, jump: false }));
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          setKeys((k) => ({ ...k, sprint: false }));
          break;
        case 'KeyE':
          setKeys((k) => ({ ...k, interact: false }));
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [executeInteraction]);

  // Janela perde foco → solta todas as teclas (evita avatar "preso andando")
  useEffect(() => {
    const clearKeys = () => {
      setKeys({ forward: false, backward: false, left: false, right: false, jump: false, sprint: false, interact: false });
    };
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearKeys();
    });
    return () => window.removeEventListener('blur', clearKeys);
  }, []);

  // Main Three.js Scene Setup & Loop
  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // 1. Scene with Fog & Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020617);
    scene.fog = new THREE.FogExp2(0x020617, 0.008);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 500);
    camera.position.set(0, 10, 24);

    // 3. Renderer with High-Fidelity PBR Settings
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    containerRef.current.appendChild(renderer.domElement);

    // 4. Studio Environment Reflection Map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 5. Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.6);
    dirLight.position.set(50, 75, 40);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 180;
    const d = 60;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0004;
    scene.add(dirLight);

    // 6. Island Ocean Water (Surrounding 360m Water Plane)
    const waterTex = createWaterTexture();
    waterTex.repeat.set(16, 16);
    const waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.15,
      metalness: 0.8,
      transparent: true,
      opacity: 0.88,
    });
    const waterGeo = new THREE.PlaneGeometry(360, 360);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -0.4;
    scene.add(waterMesh);

    // Beach Sand Shoreline Perimeter
    const sandGeo = new THREE.RingGeometry(68, 86, 48);
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.95,
      metalness: 0.05,
    });
    const sandMesh = new THREE.Mesh(sandGeo, sandMat);
    sandMesh.rotation.x = -Math.PI / 2;
    sandMesh.position.y = -0.15;
    sandMesh.receiveShadow = true;
    scene.add(sandMesh);

    // Island Landmass Lawn / Park Grid
    const lawnTex = createLawnTexture();
    lawnTex.repeat.set(12, 12);
    const lawnMat = new THREE.MeshStandardMaterial({
      map: lawnTex,
      roughness: 0.8,
      metalness: 0.05,
    });
    const islandGeo = new THREE.PlaneGeometry(136, 136);
    const islandGround = new THREE.Mesh(islandGeo, lawnMat);
    islandGround.rotation.x = -Math.PI / 2;
    islandGround.receiveShadow = true;
    scene.add(islandGround);

    // Main Avenue Asphalt Road (Z = 0) with Procedural PBR Texture
    const asphaltTex = createAsphaltTexture();
    asphaltTex.repeat.set(6, 1);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.85,
      metalness: 0.1,
    });
    const mainAvenue = new THREE.Mesh(new THREE.PlaneGeometry(136, 14), roadMat);
    mainAvenue.rotation.x = -Math.PI / 2;
    mainAvenue.position.set(0, 0.04, 0);
    mainAvenue.receiveShadow = true;
    scene.add(mainAvenue);

    // Sidewalks with Paver Tiles & Curbs
    const sidewalkTex = createSidewalkTexture();
    sidewalkTex.repeat.set(12, 1);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.65,
      metalness: 0.1,
    });

    const sidewalkNorth = new THREE.Mesh(new THREE.BoxGeometry(136, 0.3, 4.5), sidewalkMat);
    sidewalkNorth.position.set(0, 0.15, 9.25);
    sidewalkNorth.receiveShadow = true;
    scene.add(sidewalkNorth);

    const sidewalkSouth = new THREE.Mesh(new THREE.BoxGeometry(136, 0.3, 4.5), sidewalkMat);
    sidewalkSouth.position.set(0, 0.15, -9.25);
    sidewalkSouth.receiveShadow = true;
    scene.add(sidewalkSouth);

    // Modern Street Lamps with Glowing Point Lights
    const streetLamps: THREE.PointLight[] = [];
    const lampPositions = [
      [-45, 11.5],
      [-25, 11.5],
      [0, 11.5],
      [25, 11.5],
      [45, 11.5],
      [-45, -11.5],
      [-25, -11.5],
      [0, -11.5],
      [25, -11.5],
      [45, -11.5],
    ];

    lampPositions.forEach(([lx, lz]) => {
      const lampGroup = new THREE.Group();
      lampGroup.position.set(lx, 0, lz);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 6.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.2 })
      );
      pole.position.y = 3.1;
      pole.castShadow = true;
      lampGroup.add(pole);

      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.16, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.8 })
      );
      arm.position.set(0, 6.2, lz > 0 ? -0.4 : 0.4);
      lampGroup.add(arm);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      bulb.position.set(0, 6.05, lz > 0 ? -0.4 : 0.4);
      lampGroup.add(bulb);

      const light = new THREE.PointLight(0x38bdf8, 2.5, 24);
      light.position.set(lx, 6.0, lz > 0 ? lz - 0.4 : lz + 0.4);
      scene.add(light);
      streetLamps.push(light);

      scene.add(lampGroup);
    });

    // Street Furniture & Props (Traffic Lights, Bus Stop, Benches)
    const streetProps = createStreetProps();
    scene.add(streetProps);

    // Natural Cyber Foliage & Trees
    const treePositions = [
      [-52, 14],
      [-36, 14],
      [14, 14],
      [36, 14],
      [52, 14],
      [-52, -14],
      [-36, -14],
      [14, -14],
      [36, -14],
      [52, -14],
    ];

    treePositions.forEach(([tx, tz]) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.4, 3.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
      );
      trunk.position.y = 1.9;
      trunk.castShadow = true;
      tree.add(trunk);

      [3.0, 4.2, 5.4].forEach((fy, idx) => {
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.6 - idx * 0.6, 2.4, 8),
          new THREE.MeshStandardMaterial({
            color: idx === 1 ? 0x0284c7 : 0x0ea5e9,
            roughness: 0.45,
            flatShading: true,
          })
        );
        foliage.position.y = fy;
        foliage.castShadow = true;
        tree.add(foliage);
      });

      scene.add(tree);
    });

    // 7. Architectural Plots & Detailed Buildings
    const buildingBanners: { group: THREE.Group; plot: Plot }[] = [];
    const buildingBoxes: BuildingBox[] = [];

    const plotPositions: Record<
      string,
      { x: number; z: number; rotY: number; color: number; width: number; depth: number }
    > = {
      'bc-plot-03': { x: 20, z: 20, rotY: Math.PI, color: 0x0284c7, width: 16, depth: 16 }, // Blue Gourmet Bistro
      'bc-plot-05': { x: -20, z: 20, rotY: Math.PI, color: 0x0ea5e9, width: 16, depth: 16 }, // Blue Supermarket
      'bc-plot-04': { x: 0, z: -28, rotY: 0, color: 0x6366f1, width: 24, depth: 18 }, // Palácio & Prefeitura
      'bc-plot-07': { x: 44, z: 20, rotY: Math.PI, color: 0x3b82f6, width: 14, depth: 14 }, // Blue Bank Tower
      'bc-plot-01': { x: -44, z: 20, rotY: Math.PI, color: 0x0369a1, width: 16, depth: 16 }, // Horizon Towers
      'bc-plot-02': { x: 20, z: -22, rotY: 0, color: 0x10b981, width: 16, depth: 16 }, // Terreno Comercial
      'bc-plot-06': { x: -20, z: -22, rotY: 0, color: 0x10b981, width: 16, depth: 16 }, // Lote Expansão Sul
      'bc-plot-08': { x: 44, z: -22, rotY: 0, color: 0x10b981, width: 16, depth: 16 }, // Lote Orla
    };

    let fountainParticles: THREE.Points | undefined;
    let animatedTickerMesh: THREE.Mesh | undefined;

    currentCity.plots.forEach((plot) => {
      const pos = plotPositions[plot.id] || {
        x: 0,
        z: 0,
        rotY: 0,
        color: 0x334155,
        width: 14,
        depth: 14,
      };

      const bResult = createDetailedBuilding(plot, pos);
      scene.add(bResult.group);
      buildingBanners.push({ group: bResult.group, plot });

      if (bResult.fountainParticles) fountainParticles = bResult.fountainParticles;
      if (bResult.animatedTickerMesh) animatedTickerMesh = bResult.animatedTickerMesh;

      // Solid Collision Box against Buildings
      if (plot.building || plot.id === 'bc-plot-04') {
        buildingBoxes.push({
          id: plot.id,
          minX: pos.x - pos.width / 2 - 0.6,
          maxX: pos.x + pos.width / 2 + 0.6,
          minZ: pos.z - pos.depth / 2 - 0.6,
          maxZ: pos.z + pos.depth / 2 + 0.6,
        });
      }
    });

    // 8. Active Working NPCs on Streets & Sites
    const workingNpcMeshes: {
      mesh: THREE.Group;
      npc: NPC;
      toolMesh?: THREE.Mesh;
      baseX: number;
      baseZ: number;
      actionType: string;
      crateMesh?: THREE.Mesh;
    }[] = [];

    const npcConfigs: Record<
      string,
      { x: number; z: number; color: number; action: string; hatType?: string }
    > = {
      'npc-carlos': { x: 22, z: 12, color: 0xf59e0b, action: 'hammer', hatType: 'hardhat' },
      'npc-maria': { x: -16, z: 12, color: 0xec4899, action: 'carry_crate' },
      'npc-lucas': { x: 16, z: 12, color: 0x10b981, action: 'cook', hatType: 'chef' },
      'npc-thiago': { x: -4, z: 12, color: 0x06b6d4, action: 'patrol' },
      'npc-sofia': { x: -34, z: 12, color: 0x8b5cf6, action: 'patrol' },
      'npc-helena': { x: 0, z: -16, color: 0x6366f1, action: 'speech' },
    };

    npcs.forEach((npc) => {
      const config = npcConfigs[npc.id] || {
        x: (Math.random() - 0.5) * 40,
        z: 11,
        color: 0x38bdf8,
        action: 'walk',
      };

      const npcGroup = new THREE.Group();
      npcGroup.position.set(config.x, 0, config.z);

      const bodyGeo = new THREE.BoxGeometry(0.82, 1.25, 0.46);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: config.color,
        roughness: 0.55,
        metalness: 0.15,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 1.35;
      body.castShadow = true;
      npcGroup.add(body);

      const headGeo = new THREE.SphereGeometry(0.36, 16, 16);
      const headMat = new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.6 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 2.22;
      head.castShadow = true;
      npcGroup.add(head);

      if (config.hatType === 'hardhat') {
        const hardhat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.44, 0.48, 0.28, 14),
          new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.35, roughness: 0.3 })
        );
        hardhat.position.y = 2.52;
        npcGroup.add(hardhat);
      } else if (config.hatType === 'chef') {
        const chefHat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 0.34, 0.7, 14),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
        );
        chefHat.position.y = 2.72;
        npcGroup.add(chefHat);
      }

      const legGeo = new THREE.BoxGeometry(0.3, 0.95, 0.3);
      const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const legL = new THREE.Mesh(legGeo, legMat);
      legL.position.set(-0.22, 0.48, 0);
      legL.castShadow = true;
      npcGroup.add(legL);

      const legR = new THREE.Mesh(legGeo, legMat);
      legR.position.set(0.22, 0.48, 0);
      legR.castShadow = true;
      npcGroup.add(legR);

      const armGeo = new THREE.BoxGeometry(0.26, 0.85, 0.26);
      const armMat = new THREE.MeshStandardMaterial({ color: config.color });
      const armL = new THREE.Mesh(armGeo, armMat);
      armL.position.set(-0.55, 1.35, 0);
      armL.castShadow = true;
      npcGroup.add(armL);

      const armR = new THREE.Mesh(armGeo, armMat);
      armR.position.set(0.55, 1.35, 0);
      armR.castShadow = true;
      npcGroup.add(armR);

      let toolMesh: THREE.Mesh | undefined;
      let crateMesh: THREE.Mesh | undefined;

      if (config.action === 'hammer') {
        const toolGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.75, 8);
        const toolMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85 });
        toolMesh = new THREE.Mesh(toolGeo, toolMat);
        toolMesh.position.set(0.4, 0.9, 0.3);
        toolMesh.rotation.x = Math.PI / 4;
        npcGroup.add(toolMesh);
      } else if (config.action === 'carry_crate') {
        const cGeo = new THREE.BoxGeometry(0.75, 0.55, 0.55);
        const cMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
        crateMesh = new THREE.Mesh(cGeo, cMat);
        crateMesh.position.set(0, 1.15, 0.42);
        npcGroup.add(crateMesh);
      }

      // Overhead Identity Canvas Badge
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.roundRect(4, 4, 248, 88, 14);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(npc.name, 128, 36);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(npc.profession.substring(0, 22), 128, 68);
      }

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const tagMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
      const tagMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), tagMat);
      tagMesh.position.y = 3.3;
      npcGroup.add(tagMesh);

      scene.add(npcGroup);
      workingNpcMeshes.push({
        mesh: npcGroup,
        npc,
        toolMesh,
        crateMesh,
        baseX: config.x,
        baseZ: config.z,
        actionType: config.action,
      });
    });

    // 9. High-Detail Driving Vehicles with Real Wheels & Headlights
    const carConfigs = [
      { color: 0x0284c7, speed: 0.28, laneZ: 3.5, dir: 1, startX: -45 },
      { color: 0xec4899, speed: 0.24, laneZ: 3.5, dir: 1, startX: 10 },
      { color: 0x10b981, speed: 0.26, laneZ: -3.5, dir: -1, startX: 45, isVan: true },
      { color: 0x6366f1, speed: 0.22, laneZ: -3.5, dir: -1, startX: -15 },
    ];

    const carMeshes: {
      mesh: THREE.Group;
      wheels: THREE.Mesh[];
      speed: number;
      laneZ: number;
      dir: number;
    }[] = [];

    carConfigs.forEach((cc) => {
      const v = createRealisticVehicle(cc);
      scene.add(v.mesh);
      carMeshes.push({
        mesh: v.mesh,
        wheels: v.wheels,
        speed: v.speed,
        laneZ: v.laneZ,
        dir: v.dir,
      });
    });

    // 10. Detailed Player 3D Avatar
    const avatarData = createDetailedAvatar(player.name, citizenId);
    scene.add(avatarData.group);

    // Glowing 3D Beacon for currently targeted object/NPC
    const beaconGeo = new THREE.ConeGeometry(0.7, 2.0, 16);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    beaconMesh.rotation.x = Math.PI;
    beaconMesh.visible = false;
    scene.add(beaconMesh);

    // Glowing Tap-to-Move Target Indicator Ring
    const clickMarkerGeo = new THREE.RingGeometry(0.35, 0.8, 32);
    const clickMarkerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const clickMarkerMesh = new THREE.Mesh(clickMarkerGeo, clickMarkerMat);
    clickMarkerMesh.rotation.x = -Math.PI / 2;
    clickMarkerMesh.position.y = 0.08;
    clickMarkerMesh.visible = false;
    scene.add(clickMarkerMesh);

    // Ambient floating cyber particles
    const pCount = 200;
    const pGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount * 3; i += 3) {
      pPositions[i] = (Math.random() - 0.5) * 120;
      pPositions[i + 1] = Math.random() * 22;
      pPositions[i + 2] = (Math.random() - 0.5) * 120;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.35,
      transparent: true,
      opacity: 0.6,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    const remotePlayerMeshes = new Map<string, THREE.Group>();

    sceneRef.current = {
      scene,
      camera,
      renderer,
      playerMesh: avatarData.group,
      playerLegL: avatarData.legL,
      playerLegR: avatarData.legR,
      playerArmL: avatarData.armL,
      playerArmR: avatarData.armR,
      beaconMesh,
      clickMarkerMesh,
      waterMesh,
      fountainParticles,
      animatedTickerMesh,
      workingNpcMeshes,
      carMeshes,
      buildingBanners,
      buildingBoxes,
      dirLight,
      hemiLight,
      streetLamps,
      particles,
      remotePlayerMeshes,
    };

    // Register 3D plugins
    pluginManager.setContext({
      scene,
      camera,
      renderer,
      getPlayerPosition: () => ({
        x: avatarData.group.position.x,
        y: avatarData.group.position.y,
        z: avatarData.group.position.z,
      }),
      getCityId: () => selectedCityId,
      emit: (e, p) => pluginManager.emit(e, p),
      on: (e, cb) => pluginManager.on(e, cb),
      off: (e, cb) => pluginManager.off(e, cb),
    });
    if (!pluginManager.get('floating-orbs')) {
      pluginManager.register(FloatingOrbsPlugin);
    }
    if (!pluginManager.get('weather')) {
      pluginManager.register(WeatherPlugin);
    }
    if (!pluginManager.get('air-traffic')) {
      pluginManager.register(AirTrafficPlugin);
    }
    if (!pluginManager.get('world-expansion')) {
      pluginManager.register(WorldExpansionPlugin);
    }
    if (!pluginManager.get('pedestrian-traffic')) {
      pluginManager.register(PedestrianTrafficPlugin);
    }
    if (!pluginManager.get('infinite-world')) {
      pluginManager.register(InfiniteWorldPlugin);
    }
    if (!pluginManager.get('workers')) {
      pluginManager.register(WorkersPlugin);
    }

    // Resize Handler
    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // Mouse / Touch Camera Orbit Listeners
    const domCanvas = renderer.domElement;
    let pointerDragDistance = 0;

    const handlePointerDown = (e: PointerEvent) => {
      // Clicar no mundo devolve o controle do teclado (sai de campos de texto)
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && active instanceof HTMLElement) {
        active.blur();
      }
      lastUserInputRef.current = performance.now();
      if ((e.target as HTMLElement).closest('button, input, textarea, a')) return;
      cameraAngleRef.current.isDragging = true;
      cameraAngleRef.current.lastMouseX = e.clientX;
      cameraAngleRef.current.lastMouseY = e.clientY;
      pointerDragDistance = 0;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!cameraAngleRef.current.isDragging) return;
      const deltaX = e.clientX - cameraAngleRef.current.lastMouseX;
      const deltaY = e.clientY - cameraAngleRef.current.lastMouseY;
      pointerDragDistance += Math.hypot(deltaX, deltaY);
      cameraAngleRef.current.lastMouseX = e.clientX;
      cameraAngleRef.current.lastMouseY = e.clientY;

      cameraAngleRef.current.yaw -= deltaX * 0.007;
      cameraAngleRef.current.pitch = Math.max(
        0.08,
        Math.min(1.25, cameraAngleRef.current.pitch + deltaY * 0.005)
      );
    };

    const handleSceneClick = (e: PointerEvent) => {
      if (!containerRef.current) return;
      const rect = domCanvas.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, camera);

      // 1. Raycast against NPCs
      const npcGroups = workingNpcMeshes.map((w) => w.mesh);
      const npcHits = raycaster.intersectObjects(npcGroups, true);
      if (npcHits.length > 0) {
        const topHit = npcHits[0].object;
        const matched = workingNpcMeshes.find(
          (w) => w.mesh === topHit || w.mesh.getObjectById(topHit.id)
        );
        if (matched) {
          sound.playChime();
          setTalkingNpc(matched.npc);
          triggerNotification(`Conversando com ${matched.npc.name} (${matched.npc.profession})`);
          return;
        }
      }

      // 2. Raycast against Buildings / Plots
      const buildingGroups = buildingBanners.map((b) => b.group);
      const buildingHits = raycaster.intersectObjects(buildingGroups, true);
      if (buildingHits.length > 0) {
        const topHit = buildingHits[0].object;
        const matched = buildingBanners.find(
          (b) => b.group === topHit || b.group.getObjectById(topHit.id)
        );
        if (matched) {
          sound.playChime();
          if (matched.plot.id === 'bc-plot-04') {
            setActiveModal('elections');
            triggerNotification('🏛️ Palácio Municipal: Acessando Decretos e Eleições');
          } else {
            selectPlot(matched.plot.id);
            setSelectedPlotForManagement(matched.plot);
            setBuildFormName(
              matched.plot.name.includes('Lote') || matched.plot.name.includes('Terreno')
                ? `Blue ${matched.plot.district}`
                : matched.plot.name
            );
            triggerNotification(`🏢 Lote Selecionado: ${matched.plot.name}`);
          }
          return;
        }
      }

      // 3. Raycast against Vehicles
      const carGroupList = carMeshes.map((c) => c.mesh);
      const carHits = raycaster.intersectObjects(carGroupList, true);
      if (carHits.length > 0) {
        sound.playChime();
        triggerNotification('🚗 Veículo Autônomo da Bluewhite Corp: Logística Urbana Ativa!');
        return;
      }

      // 4. Raycast against Ground (Tap-to-Walk)
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const groundHit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, groundHit)) {
        const targetX = Math.max(-130, Math.min(130, groundHit.x));
        const targetZ = Math.max(-130, Math.min(130, groundHit.z));
        targetWalkPosRef.current = { x: targetX, z: targetZ };
        clickMarkerMesh.position.set(targetX, 0.08, targetZ);
        clickMarkerMesh.visible = true;
        sound.playStep();
        triggerNotification(`Destino marcado: [X: ${targetX.toFixed(1)}, Z: ${targetZ.toFixed(1)}]`);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const wasDragging = cameraAngleRef.current.isDragging;
      cameraAngleRef.current.isDragging = false;

      if (wasDragging && pointerDragDistance < 8) {
        handleSceneClick(e);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      cameraAngleRef.current.distance = Math.max(
        6,
        Math.min(26, cameraAngleRef.current.distance + e.deltaY * 0.015)
      );
    };

    domCanvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    domCanvas.addEventListener('wheel', handleWheel, { passive: true });

    let playerY = 0;
    let velocityY = 0;
    let isGrounded = true;
    let playerFacingAngle = 0;
    let animTime = 0;
    let lastStepTime = 0;
    let lastMoveSend = 0;
    let moveBlend = 0; // 0 = idle, 1 = walk/run (smooth transition)

    let animFrameId: number;
    const clock = new THREE.Clock();

    const lerpAngle = (from: number, to: number, t: number) => {
      const diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
      return from + diff * t;
    };

    const animate = () => {
      animFrameId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.1);
      animTime += delta;

      // FPS ao vivo + qualidade adaptativa (garante mundo fluido mesmo em PCs lentos)
      fpsFramesRef.current += 1;
      fpsAccRef.current += delta;
      if (fpsAccRef.current >= 1) {
        const fps = Math.round(fpsFramesRef.current / fpsAccRef.current);
        setFpsDisplay(fps);
        if (fps < 20 && qualityStepRef.current < 2) {
          const step = ++qualityStepRef.current;
          if (step === 1) {
            renderer.setPixelRatio(1);
          } else {
            renderer.setPixelRatio(0.75);
            renderer.shadowMap.enabled = false;
            scene.traverse((o) => {
              const mat = (o as THREE.Mesh).material;
              if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((m) => (m.needsUpdate = true));
            });
          }
        }
        fpsFramesRef.current = 0;
        fpsAccRef.current = 0;
      }

      const {
        playerMesh,
        playerLegL,
        playerLegR,
        playerArmL,
        playerArmR,
        beaconMesh,
        clickMarkerMesh,
        waterMesh,
        fountainParticles,
        animatedTickerMesh,
        workingNpcMeshes,
        carMeshes,
        buildingBoxes,
        remotePlayerMeshes,
        dirLight,
        hemiLight,
        streetLamps,
        particles,
      } = sceneRef.current!;

      const currentKeys = keysRef.current;
      const camYaw = cameraAngleRef.current.yaw;
      const camPitch = cameraAngleRef.current.pitch;
      const camDist = cameraAngleRef.current.distance;

      // Pulse tap-to-move marker if visible
      if (clickMarkerMesh && clickMarkerMesh.visible) {
        const pulse = 1 + Math.sin(animTime * 7) * 0.18;
        clickMarkerMesh.scale.set(pulse, pulse, pulse);
      }

      // Day / Night Cycle
      const isNight = inGameHour < 6 || inGameHour >= 20;
      const sunAngle = (inGameHour / 24) * Math.PI * 2 - Math.PI / 2;
      dirLight.position.x = Math.cos(sunAngle) * 55;
      dirLight.position.y = Math.max(5, Math.sin(sunAngle) * 55);

      if (isNight) {
        scene.background = new THREE.Color(0x020617);
        scene.fog?.color.setHex(0x020617);
        hemiLight.intensity = 0.38;
        dirLight.intensity = 0.45;
        streetLamps.forEach((l) => (l.intensity = 2.4));
      } else {
        scene.background = new THREE.Color(0x075985);
        scene.fog?.color.setHex(0x075985);
        hemiLight.intensity = 0.9;
        dirLight.intensity = 1.45;
        streetLamps.forEach((l) => (l.intensity = 0.5));
      }

      // Animate Ocean Water Ripples
      if (waterMesh.material instanceof THREE.MeshStandardMaterial && waterMesh.material.map) {
        waterMesh.material.map.offset.x = Math.sin(animTime * 0.08) * 0.05;
        waterMesh.material.map.offset.y = animTime * 0.02;
      }

      // Animate Palace Fountain Water Spray
      if (fountainParticles) {
        const fArray = fountainParticles.geometry.attributes.position.array as Float32Array;
        for (let fi = 1; fi < fArray.length; fi += 3) {
          fArray[fi] -= delta * 1.8;
          if (fArray[fi] < 0.6) fArray[fi] = 4.2;
        }
        fountainParticles.geometry.attributes.position.needsUpdate = true;
      }

      // Animate Bank Digital Ticker Tape
      if (animatedTickerMesh && animatedTickerMesh.material instanceof THREE.MeshBasicMaterial && animatedTickerMesh.material.map) {
        animatedTickerMesh.material.map.offset.x = (animTime * 0.08) % 1;
      }

      // Check keyboard / touch input
      let inputForward = 0;
      let inputRight = 0;

      if (currentKeys.forward) inputForward += 1;
      if (currentKeys.backward) inputForward -= 1;
      if (currentKeys.left) inputRight -= 1;
      if (currentKeys.right) inputRight += 1;

      // If user uses keys, cancel tap-to-move destination immediately
      if (inputForward !== 0 || inputRight !== 0) {
        targetWalkPosRef.current = null;
        if (clickMarkerMesh) clickMarkerMesh.visible = false;
      }

      let isMoving = inputForward !== 0 || inputRight !== 0;
      const moveSpeed = currentKeys.sprint ? 14 : 8;

      let moveX = 0;
      let moveZ = 0;

      if (isMoving) {
        const forwardX = -Math.sin(camYaw);
        const forwardZ = -Math.cos(camYaw);
        const rightX = Math.cos(camYaw);
        const rightZ = -Math.sin(camYaw);

        moveX = forwardX * inputForward + rightX * inputRight;
        moveZ = forwardZ * inputForward + rightZ * inputRight;

        const len = Math.sqrt(moveX * moveX + moveZ * moveZ);
        if (len > 0.001) {
          moveX = (moveX / len) * moveSpeed * delta;
          moveZ = (moveZ / len) * moveSpeed * delta;
        }
      } else if (targetWalkPosRef.current) {
        // Tap-to-Move Point & Click Walking
        const dx = targetWalkPosRef.current.x - playerMesh.position.x;
        const dz = targetWalkPosRef.current.z - playerMesh.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist < 0.6) {
          targetWalkPosRef.current = null;
          if (clickMarkerMesh) clickMarkerMesh.visible = false;
        } else {
          isMoving = true;
          moveX = (dx / dist) * moveSpeed * delta;
          moveZ = (dz / dist) * moveSpeed * delta;
        }
      }

      // Robust Collision Sliding Physics & Anti-Stuck Resolution
      if (isMoving && (moveX !== 0 || moveZ !== 0)) {
        const r = 0.45;
        const currX = playerMesh.position.x;
        const currZ = playerMesh.position.z;

        // 1. Move on X axis with boundary clamp against boxes
        let nextX = currX + moveX;
        for (const box of buildingBoxes) {
          if (
            nextX + r > box.minX &&
            nextX - r < box.maxX &&
            currZ + r > box.minZ &&
            currZ - r < box.maxZ
          ) {
            if (moveX > 0 && currX <= box.minX) nextX = box.minX - r;
            else if (moveX < 0 && currX >= box.maxX) nextX = box.maxX + r;
            else nextX = currX;
            break;
          }
        }
        playerMesh.position.x = nextX;

        // 2. Move on Z axis with boundary clamp against boxes
        let nextZ = currZ + moveZ;
        for (const box of buildingBoxes) {
          if (
            playerMesh.position.x + r > box.minX &&
            playerMesh.position.x - r < box.maxX &&
            nextZ + r > box.minZ &&
            nextZ - r < box.maxZ
          ) {
            if (moveZ > 0 && currZ <= box.minZ) nextZ = box.minZ - r;
            else if (moveZ < 0 && currZ >= box.maxZ) nextZ = box.maxZ + r;
            else nextZ = currZ;
            break;
          }
        }
        playerMesh.position.z = nextZ;

        // 3. Anti-stuck resolution: push avatar out of obstacle if ever inside
        for (const box of buildingBoxes) {
          if (
            playerMesh.position.x >= box.minX &&
            playerMesh.position.x <= box.maxX &&
            playerMesh.position.z >= box.minZ &&
            playerMesh.position.z <= box.maxZ
          ) {
            const dMinX = Math.abs(playerMesh.position.x - box.minX);
            const dMaxX = Math.abs(playerMesh.position.x - box.maxX);
            const dMinZ = Math.abs(playerMesh.position.z - box.minZ);
            const dMaxZ = Math.abs(playerMesh.position.z - box.maxZ);
            const minD = Math.min(dMinX, dMaxX, dMinZ, dMaxZ);
            if (minD === dMinX) playerMesh.position.x = box.minX - r - 0.2;
            else if (minD === dMaxX) playerMesh.position.x = box.maxX + r + 0.2;
            else if (minD === dMinZ) playerMesh.position.z = box.minZ - r - 0.2;
            else playerMesh.position.z = box.maxZ + r + 0.2;
          }
        }

        const targetRot = Math.atan2(moveX, moveZ);
        playerFacingAngle = lerpAngle(playerFacingAngle, targetRot, delta * 14);
        playerMesh.rotation.y = playerFacingAngle;
      }

      // Smooth blend between idle and walk/run
      const targetBlend = isMoving ? 1 : 0;
      moveBlend = THREE.MathUtils.lerp(moveBlend, targetBlend, delta * 8);

      const stride = (currentKeys.sprint ? 14 : 9) * moveBlend;
      const swing = Math.sin(animTime * (stride || 1)) * 0.6 * moveBlend;
      playerLegL.rotation.x = swing;
      playerLegR.rotation.x = -swing;
      playerArmL.rotation.x = -swing * 0.8;
      playerArmR.rotation.x = swing * 0.8;

      const idleBob = Math.sin(animTime * 2) * 0.04 * (1 - moveBlend);
      const walkBob = Math.abs(Math.sin(animTime * (stride || 1))) * 0.12 * moveBlend;
      playerMesh.position.y = playerY + idleBob + walkBob;

      if (isMoving && isGrounded && animTime - lastStepTime > (currentKeys.sprint ? 0.28 : 0.42)) {
        lastStepTime = animTime;
        sound.playStep();
      }

      // Jump Physics
      if (currentKeys.jump && isGrounded) {
        velocityY = 9.5;
        isGrounded = false;
        sound.playJump();
      }

      if (!isGrounded) {
        velocityY -= 22 * delta;
        playerY += velocityY * delta;
        if (playerY <= 0) {
          playerY = 0;
          velocityY = 0;
          isGrounded = true;
        }
      }

      // Boundaries of world (expanded - free roam across islands)
      playerMesh.position.x = Math.max(-135, Math.min(135, playerMesh.position.x));
      playerMesh.position.z = Math.max(-135, Math.min(135, playerMesh.position.z));

      setPlayerCoord({
        x: playerMesh.position.x,
        z: playerMesh.position.z,
        rot: playerFacingAngle,
        speedKmh: isMoving ? (currentKeys.sprint ? 14 : 8) : 0,
      });

      // Track distance traveled for quests
      if (lastPosRef.current) {
        const dx = playerMesh.position.x - lastPosRef.current.x;
        const dz = playerMesh.position.z - lastPosRef.current.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < 5) distanceTraveledRef.current += d;
      }
      lastPosRef.current = { x: playerMesh.position.x, z: playerMesh.position.z };

      // Debug global for diagnostics
      (window as any).__bwPlayer = {
        x: playerMesh.position.x,
        z: playerMesh.position.z,
        rot: playerFacingAngle,
        moving: isMoving,
      };

      // Throttled multiplayer position sync
      const nowMs = performance.now();
      if (nowMs - lastMoveSend > 120) {
        lastMoveSend = nowMs;
        sendMove(playerMesh.position.x, playerMesh.position.z, playerFacingAngle, cameraMode, citizenId || 'anon', selectedCityId);
      }

      // Auto-follow: camera yaw slowly follows player facing when moving
      if (autoFollowCamera && isMoving) {
        const targetYaw = playerFacingAngle;
        cameraAngleRef.current.yaw = THREE.MathUtils.lerp(
          cameraAngleRef.current.yaw,
          targetYaw,
          delta * 1.8
        );
      }

      // Última interação do jogador (alimenta o modo cinematográfico)
      if (isMoving || currentKeys.jump || currentKeys.sprint || cameraAngleRef.current.isDragging) {
        lastUserInputRef.current = performance.now();
      }

      // Órbita cinematográfica: quando o jogador fica ocioso por 5s, a câmera
      // gira lentamente ao redor dele mostrando o mundo vivo em 360°.
      const idleMs = performance.now() - lastUserInputRef.current;
      if (idleMs > 5000 && !isMoving) {
        cameraAngleRef.current.yaw += delta * 0.22;
      }

      // Camera Positioning
      if (cameraMode === 'third') {
        // Speed-based zoom: pull back when sprinting
        const targetDist = currentKeys.sprint ? Math.min(22, camDist + 2) : camDist;
        const effectiveDist = THREE.MathUtils.lerp(camDist, targetDist, delta * 3);

        let desiredX = playerMesh.position.x + Math.sin(camYaw) * Math.cos(camPitch) * effectiveDist;
        let desiredY = playerMesh.position.y + Math.sin(camPitch) * effectiveDist + 2.2;
        let desiredZ = playerMesh.position.z + Math.cos(camYaw) * Math.cos(camPitch) * effectiveDist;

        // Camera collision: raycast from player to desired camera pos, clamp if wall hit
        const rayDir = new THREE.Vector3(desiredX - playerMesh.position.x, desiredY - (playerMesh.position.y + 1.8), desiredZ - playerMesh.position.z);
        const rayLen = rayDir.length();
        if (rayLen > 0.1) {
          rayDir.normalize();
          const raycaster = new THREE.Raycaster(playerMesh.position.clone().add(new THREE.Vector3(0, 1.8, 0)), rayDir, 0.5, rayLen);
          const hits = raycaster.intersectObjects(buildingBoxes.map(() => null).filter(Boolean) as any[], true);
          // Use buildingBoxes for collision test
          let minHit = rayLen;
          for (const box of buildingBoxes) {
            // simple slab test along ray
            const t = rayBoxIntersect(playerMesh.position.x, playerMesh.position.y + 1.8, playerMesh.position.z, rayDir.x, rayDir.y, rayDir.z, box);
            if (t !== null && t < minHit) minHit = t;
          }
          if (minHit < rayLen - 0.5) {
            const scale = Math.max(0.5, minHit / rayLen);
            desiredX = playerMesh.position.x + rayDir.x * minHit * 0.85;
            desiredY = playerMesh.position.y + 1.8 + rayDir.y * minHit * 0.85;
            desiredZ = playerMesh.position.z + rayDir.z * minHit * 0.85;
          }
        }

        camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, delta * 10);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, delta * 10);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, delta * 10);

        camera.lookAt(playerMesh.position.x, playerMesh.position.y + 1.8, playerMesh.position.z);
      } else if (cameraMode === 'first') {
        camera.position.x = playerMesh.position.x;
        camera.position.y = playerMesh.position.y + 2.3;
        camera.position.z = playerMesh.position.z;
        const lookTarget = new THREE.Vector3(
          playerMesh.position.x - Math.sin(camYaw) * 10,
          playerMesh.position.y + 2.3 - Math.sin(camPitch) * 4,
          playerMesh.position.z - Math.cos(camYaw) * 10
        );
        camera.lookAt(lookTarget);
      } else {
        camera.position.x = playerMesh.position.x + 24;
        camera.position.y = 28;
        camera.position.z = playerMesh.position.z + 24;
        camera.lookAt(playerMesh.position.x, 0, playerMesh.position.z);
      }

      // Working NPCs Animations
      workingNpcMeshes.forEach((item) => {
        const { mesh, toolMesh, crateMesh, actionType, baseX, baseZ } = item;

        if (actionType === 'hammer') {
          if (toolMesh) {
            toolMesh.rotation.x = Math.sin(animTime * 8) * 0.8;
          }
        } else if (actionType === 'cook') {
          mesh.rotation.y = Math.sin(animTime * 3) * 0.3;
          if (mesh.children[5]) {
            mesh.children[5].rotation.x = Math.sin(animTime * 6) * 0.5;
          }
        } else if (actionType === 'carry_crate') {
          const patrolOffset = Math.sin(animTime * 1.5) * 4;
          mesh.position.x = baseX + patrolOffset;
          mesh.rotation.y = patrolOffset >= 0 ? Math.PI / 2 : -Math.PI / 2;
          if (crateMesh) {
            crateMesh.position.y = 1.15 + Math.sin(animTime * 6) * 0.05;
          }
        } else if (actionType === 'patrol') {
          mesh.position.x = baseX + Math.sin(animTime * 0.8) * 6;
          mesh.position.z = baseZ + Math.cos(animTime * 0.8) * 6;
          mesh.rotation.y = animTime * 0.8 + Math.PI / 2;
        } else if (actionType === 'speech') {
          mesh.rotation.y = Math.sin(animTime * 1.2) * 0.2;
          if (mesh.children[4]) {
            mesh.children[4].rotation.z = -Math.PI / 4 + Math.sin(animTime * 4) * 0.3;
          }
        }
      });

      // Realistic Vehicles Animation (Wheel Rotation & Traffic)
      carMeshes.forEach((car) => {
        car.mesh.position.x += car.speed * car.dir;
        if (car.dir > 0 && car.mesh.position.x > 75) {
          car.mesh.position.x = -75;
        } else if (car.dir < 0 && car.mesh.position.x < -75) {
          car.mesh.position.x = 75;
        }

        // Spin wheels
        car.wheels.forEach((wheel) => {
          wheel.rotation.z += car.speed * 2.2 * car.dir;
        });

        car.mesh.position.y = Math.sin(animTime * 4 + car.laneZ) * 0.03;
      });

      // Ambient Dust Particles
      const posArray = particles.geometry.attributes.position.array as Float32Array;
      for (let i = 1; i < posArray.length; i += 3) {
        posArray[i] -= delta * 0.5;
        if (posArray[i] < 0) posArray[i] = 22;
      }
      particles.geometry.attributes.position.needsUpdate = true;

      // Proximity Target Evaluation
      type InteractiveTarget = {
        type: 'plot' | 'npc';
        id: string;
        name: string;
        actionText: string;
        subText?: string;
        targetX: number;
        targetZ: number;
        targetY: number;
        dist: number;
      };

      let closestTarget: InteractiveTarget | null = null;

      for (const { group, plot } of buildingBanners) {
        const dx = playerMesh.position.x - group.position.x;
        const dz = playerMesh.position.z - group.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist < 11.5 && (!closestTarget || dist < closestTarget.dist)) {
          if (plot.owner === null) {
            closestTarget = {
              type: 'plot',
              id: plot.id,
              name: plot.name,
              actionText: `Comprar Terreno (${plot.price.toLocaleString()} BC)`,
              subText: `Lote ${plot.size} • ${plot.district}`,
              targetX: group.position.x,
              targetZ: group.position.z,
              targetY: 4.5,
              dist,
            };
          } else if (plot.owner === 'player') {
            closestTarget = {
              type: 'plot',
              id: plot.id,
              name: plot.building?.name || plot.name,
              actionText:
                plot.building && plot.building.dailyRevenue > 0
                  ? `Coletar Lucro (+${plot.building.dailyRevenue.toLocaleString()} BC)`
                  : 'Gerenciar Negócio',
              subText: `Propriedade da sua empresa • Tier ${plot.building?.tier || 1}`,
              targetX: group.position.x,
              targetZ: group.position.z,
              targetY: 6.5,
              dist,
            };
          } else {
            closestTarget = {
              type: 'plot',
              id: plot.id,
              name: plot.building?.name || plot.name,
              actionText:
                plot.id === 'bc-plot-04' ? 'Acessar Eleições & Decretos' : 'Gerenciar / Inspecionar',
              subText: `${plot.district}`,
              targetX: group.position.x,
              targetZ: group.position.z,
              targetY: 6.5,
              dist,
            };
          }
        }
      }

      for (const { mesh, npc } of workingNpcMeshes) {
        const dx = playerMesh.position.x - mesh.position.x;
        const dz = playerMesh.position.z - mesh.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist < 6.5 && (!closestTarget || dist < closestTarget.dist)) {
          closestTarget = {
            type: 'npc',
            id: npc.id,
            name: npc.name,
            actionText: `Conversar com ${npc.name}`,
            subText: `${npc.profession} • Salário: ${npc.salary.toLocaleString()} BC`,
            targetX: mesh.position.x,
            targetZ: mesh.position.z,
            targetY: 4.2,
            dist,
          };
        }
      }

      if (closestTarget) {
        const target: InteractiveTarget = closestTarget;
        beaconMesh.visible = true;
        beaconMesh.position.set(
          target.targetX,
          target.targetY + Math.sin(animTime * 4) * 0.35,
          target.targetZ
        );
        beaconMesh.rotation.y = animTime * 3;

        setActiveInteractive({
          type: target.type,
          id: target.id,
          name: target.name,
          actionText: target.actionText,
          subText: target.subText,
        });
      } else {
        beaconMesh.visible = false;
        setActiveInteractive(null);
      }

      // Plugin update hook
      pluginManager.update(delta, animTime);

      // Sync remote multiplayer players
      try {
        const remotes = remotePlayersStore.getAll().filter((rp) => rp.id !== (citizenId || 'anon'));
        const activeIds = new Set(remotes.map((r) => r.id));
        // remove stale
        for (const [id, mesh] of remotePlayerMeshes) {
          if (!activeIds.has(id)) {
            scene.remove(mesh);
            remotePlayerMeshes.delete(id);
          }
        }
        // add/update
        for (const rp of remotes) {
          let mesh = remotePlayerMeshes.get(rp.id);
          if (!mesh) {
            mesh = new THREE.Group();
            const body = new THREE.Mesh(
              new THREE.BoxGeometry(0.82, 1.25, 0.46),
              new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.5, metalness: 0.2 })
            );
            body.position.y = 1.35;
            body.castShadow = true;
            mesh.add(body);
            const head = new THREE.Mesh(
              new THREE.SphereGeometry(0.36, 16, 16),
              new THREE.MeshStandardMaterial({ color: 0xf5d0b5, roughness: 0.6 })
            );
            head.position.y = 2.22;
            head.castShadow = true;
            mesh.add(head);
            // name tag
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = 'rgba(2,6,23,0.85)';
              ctx.roundRect(4, 4, 248, 56, 12);
              ctx.fill();
              ctx.strokeStyle = '#22d3ee';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 22px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(rp.name.substring(0, 18), 128, 40);
            }
            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            const tag = new THREE.Mesh(
              new THREE.PlaneGeometry(2.0, 0.5),
              new THREE.MeshBasicMaterial({ map: tex, transparent: true })
            );
            tag.position.y = 3.0;
            mesh.add(tag);
            scene.add(mesh);
            remotePlayerMeshes.set(rp.id, mesh);
          }
          // smooth lerp position
          mesh.position.x = THREE.MathUtils.lerp(mesh.position.x, rp.x, 0.25);
          mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, rp.z, 0.25);
          mesh.position.y = 0;
          mesh.rotation.y = rp.rot || 0;
        }
      } catch (e) {
        // ignore
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', handleResize);
      domCanvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      domCanvas.removeEventListener('wheel', handleWheel);
      pluginManager.unregister('floating-orbs');
      pluginManager.unregister('weather');
      pluginManager.unregister('air-traffic');
      pluginManager.unregister('world-expansion');
      pluginManager.unregister('pedestrian-traffic');
      pluginManager.unregister('infinite-world');
      pluginManager.unregister('workers');
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [currentCity, npcs, inGameHour, cameraMode]);

  // Handle Quick Construction on vacant plots inside 3D
  const handleBuildNewEnterprise = async () => {
    if (!selectedPlotForManagement || !buildFormName.trim()) return;

    const success = await constructBuilding(
      selectedPlotForManagement.id,
      buildFormType,
      buildFormName.trim()
    );

    if (success) {
      triggerNotification(`Empresa ${buildFormName} construída com sucesso!`);
      setSelectedPlotForManagement(null);
      sound.playChime();
    } else {
      triggerNotification('Saldo insuficiente para iniciar obras!');
    }
  };

  return (
    <div className="fixed inset-0 w-full h-screen bg-slate-950 overflow-hidden select-none">
      {/* 3D WebGL Canvas Container */}
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

      {/* TOP LEFT: Status compacto da sala principal */}
      <div className="absolute top-4 left-4 z-20 flex flex-col items-start gap-2 pointer-events-auto">
        <div className="flex items-center gap-2 bg-slate-950/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-cyan-500/40 text-[11px] shadow-xl">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-black text-cyan-300 uppercase tracking-wider">{currentCity.name}</span>
          <span className="w-[1px] h-3.5 bg-slate-700" />
          <span className="font-mono text-cyan-400/80">{fpsDisplay} FPS</span>
          <span className="w-[1px] h-3.5 bg-slate-700" />
          <span className="font-mono text-emerald-400">{remoteCount + 1} online</span>
          <span className="w-[1px] h-3.5 bg-slate-700" />
          <span className="font-mono text-cyan-300">{player.blueCoins.toLocaleString()} BC</span>
        </div>

        {/* Atalhos rápidos (ícones) — economia e sistema */}
        <div className="flex items-center gap-1.5">
          <button onClick={() => setShowExchange(true)} title="💱 Câmbio Blue Coin" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-cyan-500/60 text-sm flex items-center justify-center transition">💱</button>
          <button onClick={() => setShowMarketplace(true)} title="🛒 Marketplace" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-purple-500/60 text-sm flex items-center justify-center transition">🛒</button>
          <button onClick={() => setShowLandMarket(true)} title="🏘️ Terrenos" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-amber-500/60 text-sm flex items-center justify-center transition">🏘️</button>
          <button onClick={() => setShowRegistration(true)} title="📝 Registro" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-emerald-500/60 text-sm flex items-center justify-center transition">📝</button>
          <button onClick={() => setShowProfile(true)} title="👤 Perfil" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-cyan-500/60 text-sm flex items-center justify-center transition">👤</button>
          <button onClick={() => setShowQuests(true)} title="📜 Missões" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-amber-500/60 text-sm flex items-center justify-center transition">📜</button>
          <button onClick={() => setShowServers(true)} title="🌐 Servidores" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-emerald-500/60 text-sm flex items-center justify-center transition">🌐</button>
          <button onClick={() => setShowHelp((v) => !v)} title="❓ Controles" className="w-8 h-8 rounded-lg bg-slate-950/90 backdrop-blur-md border border-slate-800 hover:border-cyan-500/60 text-sm flex items-center justify-center transition">❓</button>
        </div>

        {/* Câmera: modo + auto-follow (compacto) */}
        <div className="flex items-center gap-1 bg-slate-950/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-800 text-xs shadow-lg">
          {(['third', 'first', 'iso'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setCameraMode(m)}
              className={`px-2 py-1 rounded-lg font-bold transition ${
                cameraMode === m ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m === 'third' ? '3ª' : m === 'first' ? '1ª' : 'Iso'}
            </button>
          ))}
          <button
            onClick={() => setAutoFollowCamera((v) => !v)}
            title="Câmera segue o personagem automaticamente"
            className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
              autoFollowCamera ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            🎯
          </button>
        </div>
      </div>

      {/* TOP RIGHT: Minimap Radar with Compass Direction (abaixo do botão ☰ Menu) */}
      <div className="absolute top-16 right-4 z-20 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="w-40 h-40 rounded-2xl bg-slate-950/95 border-2 border-cyan-500/50 p-2 shadow-2xl backdrop-blur-md relative overflow-hidden">
          {/* Compass Cardinals */}
          <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-black text-cyan-400 z-10">
            N
          </span>
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-500 z-10">
            S
          </span>
          <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-500 z-10">
            O
          </span>
          <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] font-black text-slate-500 z-10">
            L
          </span>

          {/* Radar Grid Circles */}
          <div className="absolute inset-2 rounded-full border border-cyan-500/20" />
          <div className="absolute inset-6 rounded-full border border-cyan-500/20" />
          <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-cyan-500/20" />
          <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-cyan-500/20" />

          {/* Sweeping Radar Beam */}
          <div className="absolute inset-0 bg-[conic-gradient(from_0deg,transparent_0_300deg,rgba(56,189,248,0.25)_360deg)] animate-spin pointer-events-none" />

          {/* Buildings blips on radar */}
          {currentCity.plots.map((p) => {
            const isOwned = p.owner === 'player';
            const isFree = p.owner === null;
            return (
              <div
                key={p.id}
                className={`absolute w-2.5 h-2.5 rounded-sm transform -translate-x-1/2 -translate-y-1/2 ${
                  isOwned ? 'bg-emerald-400 ring-2 ring-emerald-300/40' : isFree ? 'bg-amber-400' : 'bg-indigo-400'
                }`}
                style={{
                  left: `${50 + (p.gridX - 1.5) * 22}%`,
                  top: `${50 + (p.gridY - 1) * 25}%`,
                }}
                title={p.name}
              />
            );
          })}

          {/* Player Blip with heading cone */}
          <div
            className="absolute left-1/2 top-1/2 w-4 h-4 bg-cyan-400 rounded-full transform -translate-x-1/2 -translate-y-1/2 border-2 border-white shadow-lg shadow-cyan-400"
            style={{
              transform: `translate(-50%, -50%) rotate(${playerCoord.rot}rad)`,
            }}
          >
            <div className="w-0 h-0 border-x-4 border-x-transparent border-b-6 border-b-cyan-300 absolute -top-2.5 left-1/2 -translate-x-1/2" />
          </div>

          <div className="absolute bottom-1 right-2 text-[9px] font-mono font-black text-cyan-400">
            RADAR 3D
          </div>
        </div>

        {/* Legend */}
        <div className="bg-slate-950/85 px-3 py-1 rounded-xl border border-slate-800 text-[10px] font-mono text-slate-300 flex items-center gap-2.5">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Seu
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Venda
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Você
          </span>
        </div>
      </div>

      {/* CENTER PROXIMITY ACTION PROMPT (When near a building or NPC) */}
      {activeInteractive && !selectedPlotForManagement && !talkingNpc && (
        <div className="absolute bottom-32 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            onClick={executeInteraction}
            className="group flex items-center gap-4 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-blue-950/95 via-slate-900/95 to-cyan-950/95 border-2 border-cyan-400 shadow-2xl shadow-cyan-500/50 backdrop-blur-md hover:scale-105 active:scale-95 transition-all text-left"
          >
            <div className="w-11 h-11 rounded-xl bg-cyan-400 flex items-center justify-center font-black text-slate-950 text-lg shadow-lg shadow-cyan-500/50 group-hover:rotate-12 transition">
              E
            </div>

            <div>
              <div className="text-sm font-black text-slate-100 flex items-center gap-2">
                <span>{activeInteractive.actionText}</span>
              </div>
              <div className="text-xs text-cyan-300 font-semibold">{activeInteractive.name}</div>
              {activeInteractive.subText && (
                <div className="text-[10px] text-slate-400 mt-0.5">{activeInteractive.subText}</div>
              )}
            </div>

            <div className="text-xs font-bold font-mono px-3.5 py-1.5 rounded-xl bg-cyan-950 text-cyan-300 border border-cyan-500/40 group-hover:bg-cyan-500 group-hover:text-slate-950 transition">
              [Pressione E ou Clique]
            </div>
          </button>
        </div>
      )}

      {/* NOTIFICATION TOAST */}
      {notifText && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 rounded-2xl bg-slate-900/95 border border-cyan-400 text-xs font-bold text-cyan-300 shadow-2xl shadow-cyan-500/30 animate-bounce">
          {notifText}
        </div>
      )}

      {/* BOTTOM LEFT: ON-SCREEN VIRTUAL KEYPAD (WASD KEYS WITH POINTER CAPTURE) */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-col items-center select-none pointer-events-auto">
        <div className="text-[10px] font-mono font-bold text-cyan-400/90 mb-1 flex items-center gap-1">
          <Crosshair className="w-3.5 h-3.5" /> TECLAS NA TELA (W A S D)
        </div>

        {/* W (Up) Key */}
        <button
          onPointerDown={() => setKeyActive('forward', true)}
          onPointerUp={() => setKeyActive('forward', false)}
          onPointerLeave={() => setKeyActive('forward', false)}
          onPointerCancel={() => setKeyActive('forward', false)}
          className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-black transition-all shadow-xl ${
            keys.forward
              ? 'bg-cyan-400 text-slate-950 scale-95 shadow-cyan-500/50 ring-4 ring-cyan-300/40'
              : 'bg-slate-900/95 text-cyan-300 border-2 border-cyan-500/40 hover:border-cyan-400 hover:bg-slate-800 backdrop-blur-md'
          }`}
        >
          <span className="text-xs text-slate-400 leading-none">▲</span>
          <span className="text-base font-mono leading-none">W</span>
        </button>

        {/* A, S, D Row */}
        <div className="flex items-center gap-2 mt-2">
          {/* A (Left) Key */}
          <button
            onPointerDown={() => setKeyActive('left', true)}
            onPointerUp={() => setKeyActive('left', false)}
            onPointerLeave={() => setKeyActive('left', false)}
            onPointerCancel={() => setKeyActive('left', false)}
            className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-black transition-all shadow-xl ${
              keys.left
                ? 'bg-cyan-400 text-slate-950 scale-95 shadow-cyan-500/50 ring-4 ring-cyan-300/40'
                : 'bg-slate-900/95 text-cyan-300 border-2 border-cyan-500/40 hover:border-cyan-400 hover:bg-slate-800 backdrop-blur-md'
            }`}
          >
            <span className="text-xs text-slate-400 leading-none">◀</span>
            <span className="text-base font-mono leading-none">A</span>
          </button>

          {/* S (Down) Key */}
          <button
            onPointerDown={() => setKeyActive('backward', true)}
            onPointerUp={() => setKeyActive('backward', false)}
            onPointerLeave={() => setKeyActive('backward', false)}
            onPointerCancel={() => setKeyActive('backward', false)}
            className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-black transition-all shadow-xl ${
              keys.backward
                ? 'bg-cyan-400 text-slate-950 scale-95 shadow-cyan-500/50 ring-4 ring-cyan-300/40'
                : 'bg-slate-900/95 text-cyan-300 border-2 border-cyan-500/40 hover:border-cyan-400 hover:bg-slate-800 backdrop-blur-md'
            }`}
          >
            <span className="text-xs text-slate-400 leading-none">▼</span>
            <span className="text-base font-mono leading-none">S</span>
          </button>

          {/* D (Right) Key */}
          <button
            onPointerDown={() => setKeyActive('right', true)}
            onPointerUp={() => setKeyActive('right', false)}
            onPointerLeave={() => setKeyActive('right', false)}
            onPointerCancel={() => setKeyActive('right', false)}
            className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center font-black transition-all shadow-xl ${
              keys.right
                ? 'bg-cyan-400 text-slate-950 scale-95 shadow-cyan-500/50 ring-4 ring-cyan-300/40'
                : 'bg-slate-900/95 text-cyan-300 border-2 border-cyan-500/40 hover:border-cyan-400 hover:bg-slate-800 backdrop-blur-md'
            }`}
          >
            <span className="text-xs text-slate-400 leading-none">▶</span>
            <span className="text-base font-mono leading-none">D</span>
          </button>
        </div>
      </div>

      {/* BOTTOM RIGHT: ON-SCREEN ACTION CLUSTER (INTERACT, JUMP, SPRINT) */}
      <div className="absolute bottom-4 right-4 z-20 flex items-end gap-3 select-none pointer-events-auto">
        {/* Sprint / Turbo Button */}
        <button
          onClick={() => setKeyActive('sprint', !keys.sprint)}
          className={`h-12 px-3.5 rounded-2xl flex items-center gap-1.5 font-bold text-xs transition-all shadow-xl ${
            keys.sprint
              ? 'bg-amber-500 text-slate-950 ring-4 ring-amber-400/30'
              : 'bg-slate-900/95 text-amber-300 border border-amber-500/40 hover:bg-slate-800 backdrop-blur-md'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span>TURBO (SHIFT)</span>
        </button>

        {/* Jump Button */}
        <button
          onPointerDown={() => setKeyActive('jump', true)}
          onPointerUp={() => setKeyActive('jump', false)}
          onPointerLeave={() => setKeyActive('jump', false)}
          onPointerCancel={() => setKeyActive('jump', false)}
          className={`h-12 px-3.5 rounded-2xl flex items-center gap-1.5 font-bold text-xs transition-all shadow-xl ${
            keys.jump
              ? 'bg-indigo-500 text-white ring-4 ring-indigo-400/30'
              : 'bg-slate-900/95 text-indigo-300 border border-indigo-500/40 hover:bg-slate-800 backdrop-blur-md'
          }`}
        >
          <span>PULAR (ESPAÇO)</span>
        </button>

        {/* Destravar / Reset Position Button */}
        <button
          onClick={triggerPositionReset}
          title="Destravar jogador e reposicionar no centro do Boulevard (Z)"
          className="h-12 px-3 rounded-2xl flex items-center gap-1.5 font-bold text-xs bg-slate-900/95 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 transition-all shadow-xl backdrop-blur-md active:scale-95"
        >
          <RotateCcw className="w-4 h-4 text-cyan-400" />
          <span className="hidden sm:inline">DESTRAVAR (Z)</span>
          <span className="sm:hidden">Z</span>
        </button>

        {/* Large Interact [E] Button */}
        <button
          onClick={executeInteraction}
          disabled={!activeInteractive}
          className={`h-14 px-5 rounded-2xl flex items-center gap-2 font-black text-sm transition-all shadow-2xl ${
            activeInteractive
              ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 ring-4 ring-cyan-400/40 scale-105 animate-pulse'
              : 'bg-slate-900/80 text-slate-500 border border-slate-800 cursor-not-allowed backdrop-blur-md'
          }`}
        >
          <span className="w-6 h-6 rounded-lg bg-slate-950 text-cyan-300 flex items-center justify-center text-xs font-mono">
            E
          </span>
          <span>INTERAGIR</span>
        </button>
      </div>

      {/* QUICK PC CONTROLS CHEATSHEET OVERLAY (Top Center) */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 hidden lg:flex items-center gap-3 bg-slate-950/85 backdrop-blur-md px-4 py-1.5 rounded-full border border-cyan-500/40 text-[11px] font-mono text-slate-300 shadow-xl">
        <span>
          <strong className="text-cyan-300">[WASD]</strong> Mover
        </span>
        <span>
          <strong className="text-cyan-300">[Clique no Chão]</strong> Andar
        </span>
        <span>
          <strong className="text-cyan-300">[Clique em Objetos/NPCs]</strong> Interagir
        </span>
        <span>
          <strong className="text-cyan-300">[Z]</strong> Destravar
        </span>
        <span>
          <strong className="text-cyan-300">[Arraste]</strong> Olhar 360°
        </span>
      </div>

      {/* ========================================================
          IN-GAME 3D MODAL: GESTÃO DO LOTE / EDIFÍCIO (OVER 3D SCENE)
          ======================================================== */}
      {selectedPlotForManagement && (
        <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900/95 border-2 border-cyan-500/50 rounded-3xl p-6 shadow-2xl shadow-cyan-500/20 text-slate-100 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-cyan-500/40">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-100 flex items-center gap-2">
                    {selectedPlotForManagement.building
                      ? selectedPlotForManagement.building.name
                      : selectedPlotForManagement.name}
                  </h3>
                  <p className="text-xs text-cyan-400 font-mono">
                    {selectedPlotForManagement.district} • Lote {selectedPlotForManagement.size}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedPlotForManagement(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Case 1: Terreno Desocupado (Comprar ou Construir) */}
            {selectedPlotForManagement.owner === null ? (
              <div className="flex flex-col gap-4 py-2">
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400">Preço de Aquisição</span>
                    <div className="text-xl font-black text-amber-400 font-mono">
                      {selectedPlotForManagement.price.toLocaleString()} Blue Coins
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-400">Seu Saldo Atual</span>
                    <div className="text-sm font-bold text-cyan-300 font-mono">
                      {player.blueCoins.toLocaleString()} BC
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-300 leading-relaxed">
                  Adquira este terreno comercial para iniciar as fundações de um novo negócio em Blue
                  City, contratar operários e receber lucros diários gerados pelas rotinas dos NPCs!
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      if (player.blueCoins >= selectedPlotForManagement.price) {
                        buyPlot(selectedPlotForManagement.id);
                        triggerNotification(
                          `Terreno ${selectedPlotForManagement.name} comprado com sucesso!`
                        );
                        setSelectedPlotForManagement({
                          ...selectedPlotForManagement,
                          owner: 'player',
                        });
                        sound.playChime();
                      } else {
                        triggerNotification('Saldo insuficiente!');
                      }
                    }}
                    disabled={player.blueCoins < selectedPlotForManagement.price}
                    className={`flex-1 py-3.5 rounded-2xl font-black text-sm transition flex items-center justify-center gap-2 shadow-xl ${
                      player.blueCoins >= selectedPlotForManagement.price
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-emerald-500/30'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <DollarSign className="w-4 h-4" />
                    <span>Confirmar Compra do Terreno</span>
                  </button>

                  <button
                    onClick={() => setSelectedPlotForManagement(null)}
                    className="px-5 py-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-bold transition"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : selectedPlotForManagement.owner === 'player' &&
              !selectedPlotForManagement.building ? (
              /* Case 2: Terreno do Jogador Pronto para Construir */
              <div className="flex flex-col gap-4 py-2">
                <div className="text-xs text-slate-300">
                  Parabéns! O terreno é seu. Escolha a atividade econômica para erguer a estrutura em 3D:
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { type: 'restaurant', label: 'Bistrô / Restaurante', icon: Store, cost: 35000 },
                      { type: 'market', label: 'Mercado / Varejo', icon: Building2, cost: 42000 },
                      {
                        type: 'factory',
                        label: 'Fábrica / Indústria',
                        icon: Sparkles,
                        cost: 65000,
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.type}
                      onClick={() => setBuildFormType(opt.type)}
                      className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 transition ${
                        buildFormType === opt.type
                          ? 'border-cyan-400 bg-cyan-950/60 text-cyan-300 ring-2 ring-cyan-400/30'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <opt.icon className="w-5 h-5 text-cyan-400" />
                      <span className="text-xs font-bold text-center">{opt.label}</span>
                      <span className="text-[10px] text-amber-400 font-mono">
                        {opt.cost.toLocaleString()} BC
                      </span>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                    Nome da Empresa
                  </label>
                  <input
                    type="text"
                    value={buildFormName}
                    onChange={(e) => setBuildFormName(e.target.value)}
                    placeholder="Ex: Blue Gourmet Plaza"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <button
                  onClick={handleBuildNewEnterprise}
                  className="w-full py-3 rounded-2xl font-black text-sm bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 shadow-xl shadow-cyan-500/30 transition flex items-center justify-center gap-2"
                >
                  <Building2 className="w-4 h-4" />
                  <span>Construir Imediatamente</span>
                </button>
              </div>
            ) : selectedPlotForManagement.owner === 'player' &&
              selectedPlotForManagement.building ? (
              /* Case 3: Empresa do Jogador em Plena Atividade */
              <div className="flex flex-col gap-4 py-2">
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400">Nível / Tier</span>
                    <div className="text-base font-black text-cyan-400">
                      Tier {selectedPlotForManagement.building.tier}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400">Receita Diária</span>
                    <div className="text-base font-black text-emerald-400 font-mono">
                      +{selectedPlotForManagement.building.dailyRevenue.toLocaleString()} BC
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-center">
                    <span className="text-[10px] text-slate-400">Funcionários</span>
                    <div className="text-base font-black text-indigo-400">
                      {selectedPlotForManagement.building.employees.length} NPCs
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Coletar Lucros */}
                  <button
                    onClick={() => {
                      if (selectedPlotForManagement.building?.dailyRevenue) {
                        const collected = collectDirectProfits(selectedPlotForManagement.id);
                        triggerNotification(
                          `+${collected.toLocaleString()} BC recolhidos da caixa!`
                        );
                        sound.playChime();
                      }
                    }}
                    className="flex-1 py-3 rounded-2xl font-black text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/30 transition flex items-center justify-center gap-2"
                  >
                    <DollarSign className="w-4 h-4" />
                    <span>Recolher Lucro Diário</span>
                  </button>

                  {/* Fazer Upgrade */}
                  <button
                    onClick={() => {
                      const cost = (selectedPlotForManagement.building?.tier || 1) * 2500;
                      if (player.blueCoins >= cost) {
                        upgradeBuilding(selectedPlotForManagement.id);
                        triggerNotification(
                          `Empresa evoluída para Tier ${
                            (selectedPlotForManagement.building?.tier || 1) + 1
                          }!`
                        );
                        sound.playChime();
                      } else {
                        triggerNotification(`Saldo insuficiente! Custa ${cost} BC`);
                      }
                    }}
                    className="flex-1 py-3 rounded-2xl font-black text-xs bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/30 transition flex items-center justify-center gap-2"
                  >
                    <TrendingUp className="w-4 h-4" />
                    <span>
                      Evoluir Prédio (
                      {((selectedPlotForManagement.building?.tier || 1) * 2500).toLocaleString()} BC)
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                  <button
                    onClick={() => {
                      selectPlot(selectedPlotForManagement.id);
                      setCameraLevel('INTERIOR');
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 transition flex items-center gap-1.5"
                  >
                    <span>Entrar no Interior 3D</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setSelectedPlotForManagement(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                  >
                    Voltar ao Jogo 3D
                  </button>
                </div>
              </div>
            ) : (
              /* Case 4: Prédio Público / Concorrente */
              <div className="flex flex-col gap-3 py-2">
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                  {selectedPlotForManagement.id === 'bc-plot-04' ? (
                    <div>
                      <strong className="text-cyan-300">
                        Palácio Presidencial & Prefeitura de Blue City
                      </strong>
                      <p className="mt-1">
                        Sede do poder executivo municipal. A prefeita Helena Vance administra a
                        alíquota de impostos sobre vendas e os decretos econômicos da ilha.
                      </p>
                      <button
                        onClick={() => {
                          setSelectedPlotForManagement(null);
                          setActiveModal('politics');
                        }}
                        className="mt-3 px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white transition flex items-center gap-1.5"
                      >
                        <span>Abrir Painel de Decretos & Eleições</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      Edifício corporativo de terceiros. Emprega diversos cidadãos de Blue City e
                      alimenta o fluxo comercial regional.
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setSelectedPlotForManagement(null)}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition"
                >
                  Fechar Painel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
          IN-GAME 3D MODAL: CONVERSA RPG COM NPC (OVER 3D SCENE)
          ======================================================== */}
      {talkingNpc && (
        <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-slate-900/95 border-2 border-cyan-400 rounded-3xl p-6 shadow-2xl shadow-cyan-500/30 text-slate-100 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
            {/* NPC Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 to-cyan-400 flex items-center justify-center text-slate-950 font-black shadow-lg">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-100">{talkingNpc.name}</h3>
                  <p className="text-xs text-cyan-300 font-mono">
                    {talkingNpc.profession} • Salário: {talkingNpc.salary.toLocaleString()} BC
                  </p>
                </div>
              </div>

              <button
                onClick={() => setTalkingNpc(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* In-Character Dialogue Bubble */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/30 text-xs text-slate-200 leading-relaxed italic relative">
              <span className="font-bold not-italic text-cyan-400 block mb-1">
                💬 {talkingNpc.name} diz:
              </span>
              {talkingNpc.id === 'npc-carlos' &&
                '"Olá chefe! O concreto de Blue City nunca para de secar. Estamos erguendo novas torres na avenida principal. Se você abrir uma construtora ou expandir seus lotes, estou pronto para trabalhar com força total!"'}
              {talkingNpc.id === 'npc-maria' &&
                '"Bem-vindo ao centro comercial! As encomendas de alimentos e eletrônicos acabaram de chegar pelo porto. A circulação de Blue Coins hoje está ótima. Quer fazer negócios comigo?"'}
              {talkingNpc.id === 'npc-lucas' &&
                '"Bom apetite! No Blue Gourmet, estamos servindo as receitas mais saborosas da ilha. O segredo de uma boa cidade é manter os trabalhadores bem alimentados e motivados!"'}
              {talkingNpc.id === 'npc-thiago' &&
                '"Cargas, logística e entregas expressas! Se sua loja precisar de abastecimento rápido, minha van está no ponto de partida."'}
              {talkingNpc.id === 'npc-sofia' &&
                '"A saúde pública de Blue City é prioridade. Com boa qualidade de vida, os cidadãos produzem mais e a economia prospera."'}
              {talkingNpc.id === 'npc-helena' &&
                '"Como representante de Blue City, meu compromisso é equilibrar os impostos com os investimentos em infraestrutura e inovação."'}
            </div>

            {/* NPC Goal & Needs */}
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400">Meta Pessoal:</span>
              <span className="font-semibold text-amber-300 font-mono">
                {talkingNpc.goal}
              </span>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => {
                  const playerPlot = currentCity.plots.find(
                    (p) => p.owner === 'player' && p.building
                  );
                  if (playerPlot && playerPlot.building) {
                    hireNpc(playerPlot.id, talkingNpc.id, talkingNpc.profession);
                    triggerNotification(
                      `${talkingNpc.name} foi contratado(a) para ${playerPlot.building.name}!`
                    );
                    sound.playChime();
                    setTalkingNpc(null);
                  } else {
                    triggerNotification(
                      'Você precisa ter uma empresa construída para contratar funcionários!'
                    );
                  }
                }}
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-cyan-600 hover:bg-cyan-500 text-white shadow-md transition flex items-center justify-center gap-2"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Contratar para Empresa Própria</span>
              </button>

              <button
                onClick={() => {
                  if (player.blueCoins >= 500) {
                    player.blueCoins -= 500;
                    talkingNpc.wallet += 500;
                    triggerNotification(
                      `Você doou 500 BC para incentivar o trabalho de ${talkingNpc.name}!`
                    );
                    sound.playChime();
                  } else {
                    triggerNotification('Saldo insuficiente!');
                  }
                }}
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 transition flex items-center justify-center gap-2"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Oferecer Bonificação (+500 BC)</span>
              </button>

              <button
                onClick={() => setTalkingNpc(null)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
              >
                Até logo! (Fechar conversa)
              </button>
            </div>
          </div>
        </div>
      )}

      {showWelcome && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
          <div className="max-w-md w-full mx-4 bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-5xl mb-2">🌍</div>
              <h2 className="text-2xl font-black text-cyan-300">Blue World</h2>
              <p className="text-sm text-slate-300 mt-1">MMO &amp; Mundo Económico e Social</p>
            </div>
            <div className="mt-4 text-xs text-slate-300 space-y-2">
              <p>Entre, construa, negocie e governe no Blue World. Cidades vivas, NPCs com rotinas próprias, economia dinâmica, clima, tráfego e multiplayer em tempo real.</p>
              <p className="text-cyan-400 font-semibold">Jogue no PC ou instale como app (PWA) para uma experiência completa.</p>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={() => {
                  try { localStorage.setItem('bw-welcomed', '1'); } catch {}
                  setShowWelcome(false);
                }}
                className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm transition"
              >
                Começar a jogar
              </button>
              <button
                onClick={async () => {
                  try {
                    if ((navigator as any).share) {
                      await (navigator as any).share({
                        title: 'Blue World',
                        text: 'Entre, construa, negocie e governe no Blue World — MMO & Mundo Económico e Social!',
                        url: window.location.href,
                      });
                    } else {
                      await navigator.clipboard.writeText(window.location.href);
                      alert('Link copiado!');
                    }
                  } catch {}
                }}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-semibold text-xs border border-cyan-500/30 transition"
              >
                📣 Compartilhar com o mundo
              </button>
            </div>
          </div>
        </div>
      )}

      {showQuests && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
          <div className="max-w-lg w-full mx-4 bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black text-amber-300">📜 Missões</h2>
              <button onClick={() => setShowQuests(false)} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
            </div>
            <div className="space-y-3">
              {quests.map((q) => (
                <div key={q.id} className={`p-3 rounded-2xl border ${q.completed ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-700 bg-slate-950/60'}`}>
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm text-slate-100">{q.title}</div>
                    <div className="text-[10px] font-mono text-amber-300">+{q.reward} BC</div>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{q.description}</div>
                  <div className="mt-2">
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all ${q.completed ? 'bg-emerald-400' : 'bg-amber-400'}`}
                        style={{ width: `${(q.progress / q.target) * 100}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                      {q.progress.toLocaleString()} / {q.target.toLocaleString()}
                    </div>
                  </div>
                  {q.completed && !q.claimed && (
                    <button
                      onClick={() => claimQuest(q.id)}
                      className="mt-2 w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                    >
                      Resgatar recompensa
                    </button>
                  )}
                  {q.claimed && (
                    <div className="mt-2 text-[10px] text-emerald-400 font-bold text-center">✓ Resgatada</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showServers && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
          <div className="max-w-md w-full mx-4 bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-black text-emerald-300">🌐 Servidores Online</h2>
              <button onClick={() => setShowServers(false)} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
            </div>
            <div className="space-y-2">
              {servers.length === 0 && <div className="text-slate-400 text-sm">Carregando...</div>}
              {servers.map((s) => (
                <div key={s.id} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm text-slate-100">{s.id}</div>
                    <div className="text-[10px] text-slate-400">{s.region} • {s.load} jogadores • {s.status}</div>
                  </div>
                  <div className={`w-2.5 h-2.5 rounded-full ${s.status === 'online' ? 'bg-emerald-400' : 'bg-red-400'}`} />
                </div>
              ))}
            </div>
            <div className="mt-4 text-[10px] text-slate-500">
              Redis sincroniza presença entre shards para evitar bugs com vários usuários.
            </div>
          </div>
        </div>
      )}

      {showExchange && <ExchangeModal onClose={() => setShowExchange(false)} />}
      {showMarketplace && <MarketplaceModal onClose={() => setShowMarketplace(false)} />}
      {showRegistration && <UserRegistrationModal onClose={() => setShowRegistration(false)} />}
      {showLandMarket && <LandMarketModal onClose={() => setShowLandMarket(false)} />}
      {showProfile && <UserProfileModal onClose={() => setShowProfile(false)} />}

      {/* BOTTOM: Multiplayer Chat + Online Count */}
      <div className="absolute bottom-4 left-4 z-30 pointer-events-auto flex flex-col gap-2 max-w-sm">
        <div className="flex items-center gap-2 bg-slate-950/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-cyan-500/40 text-xs shadow-xl">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-cyan-300 font-bold">{remoteCount + 1} online</span>
          <button
            onClick={() => setShowChat((v) => !v)}
            className="ml-auto text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            {showChat ? 'Ocultar Chat' : 'Chat Global'}
          </button>
        </div>
        {showChat && (
          <div className="bg-slate-950/95 backdrop-blur-md rounded-2xl border border-cyan-500/40 shadow-2xl overflow-hidden">
            <div className="h-40 overflow-y-auto p-2 space-y-1 text-xs">
              {chatMessages.length === 0 && (
                <div className="text-slate-500 text-center mt-12">Nenhuma mensagem ainda.</div>
              )}
              {chatMessages.map((m, i) => (
                <div key={i} className="flex gap-1.5">
                  <span className="text-cyan-400 font-bold">{m.name}:</span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                sendChat(chatInput.trim(), citizenId || 'anon', player.name || 'Cidadão', selectedCityId);
                setChatInput('');
              }}
              className="flex gap-1.5 p-2 border-t border-slate-800"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Digite uma mensagem..."
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition"
              >
                Enviar
              </button>
            </form>
          </div>
        )}

        {showHelp && (
          <div className="absolute top-44 left-4 z-30 bg-slate-950/95 backdrop-blur-md border border-cyan-500/40 rounded-2xl p-3 text-xs text-slate-200 shadow-2xl w-64">
            <div className="font-black text-cyan-300 mb-1.5">Como jogar / mover</div>
            <ul className="space-y-0.5 text-[11px]">
              <li><kbd className="px-1 bg-slate-800 rounded">W A S D</kbd> ou <kbd className="px-1 bg-slate-800 rounded">↑↓←→</kbd> — andar</li>
              <li><kbd className="px-1 bg-slate-800 rounded">Mouse</kbd> arrastar — girar câmera</li>
              <li><kbd className="px-1 bg-slate-800 rounded">Clique no chão</kbd> — andar até o ponto</li>
              <li><kbd className="px-1 bg-slate-800 rounded">Espaço</kbd> — pular • <kbd className="px-1 bg-slate-800 rounded">Shift</kbd> — correr</li>
              <li><kbd className="px-1 bg-slate-800 rounded">E / Enter</kbd> — interagir • <kbd className="px-1 bg-slate-800 rounded">C</kbd> — trocar câmera</li>
              <li><kbd className="px-1 bg-slate-800 rounded">Z</kbd> — voltar ao centro</li>
            </ul>
            <div className="mt-2 text-[10px] text-slate-400">Dica: clique em prédios/NPCs para interagir.</div>
          </div>
        )}
      </div>
    </div>
  );
};
