/**
 * World — componente raiz do novo motor (React Three Fiber).
 * Canvas + céu procedural + luzes + cidade + NPCs + carros + player.
 *
 * Melhorias gráficas:
 *  • Ciclo dia/noite contínuo (getDayCycle) — sem saltos entre hora e hora
 *  • Céu procedural com gradiente, sol, lua e estrelas
 *  • Névoa sincronizada com o clima e restaurada ao sair de interiores
 *  • Post-processing: Bloom (janelas/neon à noite), Vignette, SMAA, ACES
 *  • Qualidade adaptativa (desliga efeitos em dispositivos móveis/fracos)
 */
import { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { AdaptiveDpr, AdaptiveEvents, Preload } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, SMAA, ToneMapping, BrightnessContrast, HueSaturation, N8AO, GodRays, DepthOfField, ChromaticAberration, Noise } from '@react-three/postprocessing';
import { ToneMappingMode, BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import { PlayerR3F } from './PlayerR3F';
import { CityWorld } from './CityWorld';
import { ForestLayer } from './ForestLayer';
import { AirportLayer } from './AirportLayer';
import { WeatherPlugin3D } from './plugins/WeatherPlugin3D';
import { LandscapePlugin } from './plugins/LandscapePlugin';
import { ProfessionVisuals } from './ProfessionVisuals';
import { ProfessionController } from './ProfessionController';
import { NpcLayer, CarLayer } from './NpcLayer';
import { PoliceLayer } from './PoliceLayer';
import { RaceTrackLayer } from './RaceTrackLayer';
import { EffectsLayer } from './EffectsLayer';
import { AutoAgents } from './AutoAgents';
import { InteriorLayer } from './InteriorLayer';
import { RemotePlayersLayer } from './RemotePlayersLayer';
import { useGame } from '../context/GameContext';
import { worldBus } from './worldBus';
import { getDayCycle, type DayCycle } from './dayCycle';
import { getWeather, getFogTarget } from './weather';
import { loadQuality, QUALITY_PRESETS, type QualityLevel } from './graphicsQuality';
import { useDeviceProfile } from './deviceProfile';

/** Malha do sol usada pelo efeito de raios de luz (GodRays). */
export const sunMesh = new THREE.Mesh(
  new THREE.SphereGeometry(6, 16, 12),
  new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false })
);
sunMesh.frustumCulled = false;
sunMesh.visible = false;

/** Detecta dispositivos móveis/fracos para reduzir efeitos */
function useLowPower(): boolean {
  const [low, setLow] = useState(false);
  useEffect(() => {
    const check = () => {
      const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      const cores = navigator.hardwareConcurrency || 4;
      const smallMem = (navigator as any).deviceMemory || 8;
      setLow(mobile || cores <= 4 || smallMem <= 4);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return low;
}

// ---------- Céu procedural (gradiente + sol + lua + estrelas) ----------
const skyVert = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const skyFrag = /* glsl */ `
  varying vec3 vWorldPos;
  uniform vec3 topColor;
  uniform vec3 bottomColor;
  uniform vec3 sunColor;
  uniform vec3 sunDir;
  uniform vec3 moonDir;
  uniform float sunIntensity;
  uniform float moonIntensity;
  uniform float nightFactor;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(bottomColor, topColor, pow(h, 0.85));

    // estrelas — só aparecem quando a noite fecha
    vec3 cell = floor(dir * 420.0);
    float star = step(0.9972, hash(cell));
    float twinkle = 0.6 + 0.4 * sin(hash(cell + 3.1) * 40.0);
    col += vec3(0.85, 0.92, 1.0) * star * twinkle * nightFactor * smoothstep(0.02, 0.25, dir.y) * 2.2;

    // sol
    float sun = max(dot(dir, normalize(sunDir)), 0.0);
    col += sunColor * pow(sun, 1400.0) * 2.6 * (1.0 - nightFactor);
    col += sunColor * pow(sun, 14.0) * sunIntensity;

    // lua (disco + halo frio)
    float moon = max(dot(dir, normalize(moonDir)), 0.0);
    col += vec3(0.82, 0.88, 1.0) * pow(moon, 2600.0) * 2.8 * moonIntensity;
    col += vec3(0.48, 0.6, 1.0) * pow(moon, 30.0) * 0.22 * moonIntensity;

    // banda de horizonte quente ao nascer/pôr do sol
    float horizon = 1.0 - abs(dir.y);
    col += sunColor * pow(horizon, 7.0) * 0.14 * (1.0 - nightFactor);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function ProceduralSky({ cycle }: { cycle: DayCycle }) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const { camera } = useThree();
  const matRef = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#3aa4e8') },
      bottomColor: { value: new THREE.Color('#cfe9ff') },
      sunColor: { value: new THREE.Color('#fff3c4') },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      moonDir: { value: new THREE.Vector3(0, -1, 0) },
      sunIntensity: { value: 0.35 },
      moonIntensity: { value: 0 },
      nightFactor: { value: 0 },
    },
  }), []);

  useEffect(() => () => matRef.dispose(), [matRef]);

  useFrame(() => {
    // O céu acompanha sempre a câmara — nunca se "sai" dele ao voar
    if (meshRef.current) meshRef.current.position.copy(camera.position);

    const ang = cycle.sunAngle;
    const dir = new THREE.Vector3(Math.cos(ang) * 0.7, Math.sin(ang), 0.5).normalize();
    const u = matRef.uniforms;
    (u.sunDir.value as THREE.Vector3).copy(dir);
    (u.moonDir.value as THREE.Vector3).copy(dir).multiplyScalar(-1);
    (u.topColor.value as THREE.Color).set(cycle.skyTop);
    (u.bottomColor.value as THREE.Color).set(cycle.skyBottom);
    (u.sunColor.value as THREE.Color).set(cycle.nightFactor > 0.45 ? '#ffb877' : '#fff3c4');
    u.sunIntensity.value = 0.34 * (1 - cycle.nightFactor);
    u.moonIntensity.value = cycle.nightFactor;
    u.nightFactor.value = cycle.nightFactor;
  });

  return (
    <mesh ref={meshRef} frustumCulled={false} renderOrder={-100}>
      <sphereGeometry args={[900, 32, 20]} />
      <primitive object={matRef} attach="material" />
    </mesh>
  );
}

// ---------- Luzes ----------
function Lights({ lowPower }: { lowPower: boolean }) {
  const { inGameHour } = useGame();
  const cycle = getDayCycle(inGameHour);
  const { nightFactor, sunAngle, sunElevation } = cycle;

  // Luz principal: sol de dia, lua de noite (lado oposto do céu).
  const moonSide = nightFactor > 0.5;
  const lightAngle = moonSide ? sunAngle + Math.PI : sunAngle;
  const sunX = Math.cos(lightAngle) * 70;
  const sunY = Math.max(8, Math.sin(lightAngle) * 80);
  const warm = !moonSide && Math.abs(sunElevation) < 0.3;

  const lightRef = useRef<THREE.DirectionalLight>(null!);
  const targetRef = useRef<THREE.Object3D>(null!);

  useEffect(() => {
    if (lightRef.current && targetRef.current) {
      lightRef.current.target = targetRef.current;
    }
  }, []);

  // A luz e a câmara de sombra seguem o jogador — sombras corretas em todo o mundo
  useFrame(() => {
    const px = worldBus.playerX || 0;
    const pz = worldBus.playerZ || 0;
    if (lightRef.current) {
      lightRef.current.position.set(px + sunX, sunY, pz + 28);
    }
    if (targetRef.current) {
      targetRef.current.position.set(px, 0, pz);
      targetRef.current.updateMatrixWorld();
    }
    if (sunMesh) {
      sunMesh.position.set(px + sunX, sunY, pz - 160);
      sunMesh.visible = !moonSide && sunElevation > -0.1;
    }
  });

  const sunIntensity = (warm ? 1.15 : 1.6) * (1 - nightFactor);
  const moonIntensity = 0.3 * nightFactor;
  const sunColor = moonSide ? '#9db4ff' : warm ? '#ffb877' : '#fff6e0';

  const hemiColor = useMemo(() => {
    const day = new THREE.Color(warm ? '#ffd9a8' : '#e0f2fe');
    return day.lerp(new THREE.Color('#94a3b8'), nightFactor).getStyle();
  }, [warm, nightFactor]);

  const hemiGround = useMemo(
    () => new THREE.Color('#134e4a').lerp(new THREE.Color('#0b1220'), nightFactor).getStyle(),
    [nightFactor]
  );

  return (
    <>
      <primitive object={sunMesh} />
      <hemisphereLight
        intensity={0.9 - 0.35 * nightFactor}
        color={hemiColor}
        groundColor={hemiGround}
      />
      <directionalLight
        ref={lightRef}
        position={[sunX, sunY, 28]}
        intensity={sunIntensity + moonIntensity}
        color={sunColor}
        castShadow
        shadow-mapSize-width={lowPower ? 512 : 2048}
        shadow-mapSize-height={lowPower ? 512 : 2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-camera-near={1}
        shadow-camera-far={260}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
      />
      <object3D ref={targetRef} />
      {/* Luz de preenchimento (evita pretos chapados) */}
      <directionalLight
        position={[-40, 35, -50]}
        intensity={0.4 - 0.24 * nightFactor}
        color="#93c5fd"
      />
      {/* A noite é mais escura que o dia, mas nunca fica preta */}
      <ambientLight
        intensity={0.38 - 0.16 * nightFactor}
        color={warm ? '#ffe9cc' : '#ffffff'}
      />
    </>
  );
}

// ---------- Névoa / fundo ----------
function SkyAndFog() {
  const { inGameHour, inGameDay, selectedCityId } = useGame();
  const { scene } = useThree();
  const cycle = getDayCycle(inGameHour);
  const weather = getWeather(selectedCityId || 'blue-city', inGameDay || 0, inGameHour);
  const target = useMemo(
    () => getFogTarget(weather, cycle.nightFactor),
    [weather, cycle.nightFactor]
  );
  const insideRef = useRef(false);
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      if (insideRef.current !== worldBus.interior.inside) {
        insideRef.current = worldBus.interior.inside;
        force((v) => v + 1);
      }
    }, 250);
    return () => clearInterval(t);
  }, []);

  const inside = insideRef.current;

  // Névoa suave: transita para a cor/distância do clima e restaura ao sair.
  useFrame((_, delta) => {
    const fog = scene.fog as THREE.Fog | null;
    if (!fog) return;
    const dt = Math.min(delta, 0.1);

    if (inside) {
      fog.color.lerp(new THREE.Color('#050b18'), Math.min(1, dt * 3));
      fog.near = THREE.MathUtils.lerp(fog.near, 40, Math.min(1, dt * 3));
      fog.far = THREE.MathUtils.lerp(fog.far, 140, Math.min(1, dt * 3));
      return;
    }

    const alt = worldBus.flight.active ? worldBus.flight.altitude : 0;
    const near = target.near + alt * 0.15;
    const far = target.far + alt * 2.4;
    fog.color.lerp(new THREE.Color(target.color), Math.min(1, dt * 0.9));
    fog.near = THREE.MathUtils.lerp(fog.near, near, Math.min(1, dt * 0.9));
    fog.far = THREE.MathUtils.lerp(fog.far, far, Math.min(1, dt * 0.9));
  });

  if (inside) {
    return (
      <>
        <color attach="background" args={['#050b18']} />
        <fog attach="fog" args={['#050b18', 40, 140]} />
      </>
    );
  }

  return (
    <>
      <color attach="background" args={[target.color]} />
      <fog attach="fog" args={[target.color, target.near, target.far]} />
    </>
  );
}

// ---------- Composer de pós-processamento ----------
function PostFX({ quality }: { quality: QualityLevel }) {
  const { inGameHour } = useGame();
  const { nightFactor } = getDayCycle(inGameHour);
  const p = QUALITY_PRESETS[quality];
  const [level, setLevel] = useState(quality);

  useEffect(() => {
    const onQuality = (e: Event) => setLevel((e as CustomEvent<QualityLevel>).detail);
    window.addEventListener('bw:graphics-quality', onQuality);
    return () => window.removeEventListener('bw:graphics-quality', onQuality);
  }, []);
  const q = QUALITY_PRESETS[level];

  // Baixo: apenas tone mapping e vinheta (barato, funciona em qualquer telemóvel).
  if (level === 'low') {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette eskil={false} offset={0.25} darkness={0.55} />
      </EffectComposer>
    );
  }

  // Médio: bloom + correções de cor + anti-aliasing.
  if (level === 'medium') {
    return (
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom intensity={0.35 + 0.55 * nightFactor} luminanceThreshold={0.72 - 0.36 * nightFactor} luminanceSmoothing={0.25} mipmapBlur radius={0.72} />
        <BrightnessContrast brightness={0.015 * nightFactor} contrast={0.035 + 0.035 * nightFactor} />
        <HueSaturation saturation={0.05 - 0.13 * nightFactor} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <SMAA />
        <Vignette eskil={false} offset={0.22} darkness={0.62} />
      </EffectComposer>
    );
  }

  // Alto/Ultra: oclusão ambiente (N8AO), raios solares, bloom e grão de filme.
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {q.ao && (
        <N8AO
          aoRadius={2.4}
          distanceFalloff={1.2}
          intensity={1.1}
          quality={q.aoQuality}
          halfRes={level === 'high'}
          depthAwareUpsampling
        />
      )}
      {q.godRays && nightFactor < 0.45 && (
        <GodRays
          sun={sunMesh}
          blendFunction={BlendFunction.SCREEN}
          samples={level === 'ultra' ? 60 : 30}
          density={0.92}
          decay={0.95}
          weight={0.5}
          exposure={0.32 * (1 - nightFactor)}
          clampMax={1}
          blur
        />
      )}
      <Bloom intensity={0.32 + 0.6 * nightFactor} luminanceThreshold={0.7 - 0.34 * nightFactor} luminanceSmoothing={0.25} mipmapBlur radius={0.75} />
      {q.depthOfField && <DepthOfField focusDistance={0.012} focalLength={0.05} bokehScale={2.2} height={480} />}
      <BrightnessContrast brightness={0.015 * nightFactor} contrast={0.045 + 0.04 * nightFactor} />
      <HueSaturation saturation={0.06 - 0.14 * nightFactor} />
      {q.chromatic && <ChromaticAberration offset={new THREE.Vector2(0.0006, 0.0006)} radialModulation modulationOffset={0.3} />}
      {q.noise && <Noise opacity={0.018 + 0.022 * nightFactor} blendFunction={BlendFunction.OVERLAY} />}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
      <Vignette eskil={false} offset={0.2} darkness={0.66} />
    </EffectComposer>
  );
}

// ---------- Câmara adaptativa ----------
/**
 * Ajusta o campo de visão ao dispositivo/orientação:
 *  • telemóvel em retrato precisa de mais FOV vertical para não ficar com um
 *    "túnel" estreito;
 *  • telemóvel/tablet na horizontal mantém um FOV natural;
 *  • desktop fica nos 55° originais.
 */
function AdaptiveCamera() {
  const device = useDeviceProfile();
  const { camera, size } = useThree();

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (typeof cam.fov !== 'number') return;

    const portrait = device.orientation === 'portrait';
    let fov = 55;
    if (device.kind === 'phone') fov = portrait ? 76 : 58;
    else if (device.kind === 'tablet') fov = portrait ? 66 : 60;

    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
  }, [camera, device.kind, device.orientation, size.width, size.height]);

  return null;
}

// ---------- Canvas ----------
function CanvasRoot({ lowPower }: { lowPower: boolean }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.08;
    // three r187 removeu PCFSoftShadowMap; PCF é o filtro suportado e mais nítido.
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.enabled = true;
  }, [gl]);
  return null;
}

export function World() {
  const lowPower = useLowPower();
  const [quality, setQuality] = useState<QualityLevel>(() => loadQuality());
  const { inGameHour } = useGame();
  const cycle = getDayCycle(inGameHour);
  const preset = QUALITY_PRESETS[quality];

  useEffect(() => {
    const onQuality = (e: Event) => setQuality((e as CustomEvent<QualityLevel>).detail);
    window.addEventListener('bw:graphics-quality', onQuality);
    return () => window.removeEventListener('bw:graphics-quality', onQuality);
  }, []);

  return (
    <div
      id="bw-canvas-root"
      className="fixed inset-0 w-full h-screen h-screen-dvh bg-slate-950 select-none"
      style={{ touchAction: 'none' }}
    >
      <Canvas
        shadows
        dpr={preset.dpr}
        camera={{ position: [0, 12, 26], fov: 55, near: 0.3, far: 16000 }}
        gl={{
          antialias: false,
          powerPreference: 'high-performance',
          stencil: false,
          depth: true,
          logarithmicDepthBuffer: true,
        }}
      >
        <CanvasRoot lowPower={lowPower} />
        <AdaptiveCamera />
        <SkyAndFog />
        <Lights lowPower={lowPower || !preset.shadows} />
        <ProceduralSky cycle={cycle} />
        <Suspense fallback={null}>
          <ForestLayer />
          <CityWorld />
          <AirportLayer />
          <LandscapePlugin />
          <WeatherPlugin3D />
          <ProfessionVisuals />
          <ProfessionController />
          <NpcLayer />
          <CarLayer />
          <PoliceLayer />
          <RaceTrackLayer />
          <EffectsLayer />
          <AutoAgents />
          <InteriorLayer />
          <RemotePlayersLayer />
          <PlayerR3F />
          <Preload all />
        </Suspense>
        {/* Sombras reais seguem o jogador (ver Lights) */}
        <PostFX quality={quality} />
        <AdaptiveDpr />
        <AdaptiveEvents />
      </Canvas>
    </div>
  );
}
