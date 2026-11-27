/**
 * WeatherPlugin3D — Clima dinâmico do Blue World.
 *
 * O clima é determinístico e muda a cada 8 horas de jogo (não a cada hora).
 * Chuva, neve, nevoeiro e relâmpagos; a névoa é gerida pelo World, que também
 * garante que o clima não entra nos interiores.
 */
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGame } from '../../context/GameContext';
import { worldBus } from '../worldBus';
import { getWeather, type WeatherKind } from '../weather';

const PARTICLES = 2200;
const AREA = 90;

const RAIN_COLOR = new THREE.Color('#a5d8ff');
const SNOW_COLOR = new THREE.Color('#ffffff');
const MIST_COLOR = new THREE.Color('#c7d2dc');

export function WeatherPlugin3D() {
  const { inGameHour, inGameDay, selectedCityId }: any = useGame();
  const pointsRef = useRef<THREE.Points>(null!);
  const flashRef = useRef<THREE.PointLight>(null!);
  const kindRef = useRef<WeatherKind>('limpo');
  const intensity = useRef(0);
  const lightning = useRef(0);
  const nextLightning = useRef(6);

  // Clima lento: bloco de 8 horas por cidade.
  const weather = useMemo<WeatherKind>(
    () => getWeather(selectedCityId || 'blue-city', inGameDay || 0, inGameHour),
    [inGameDay, inGameHour, selectedCityId]
  );

  // Geometria das partículas
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(PARTICLES * 3);
    for (let i = 0; i < PARTICLES; i++) {
      pos[i * 3] = (Math.random() - 0.5) * AREA * 2;
      pos[i * 3 + 1] = Math.random() * 45;
      pos[i * 3 + 2] = (Math.random() - 0.5) * AREA * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: '#bfe9ff',
      size: 0.16,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
    });
    return { geometry: geo, material: mat };
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const inside = worldBus.interior.inside;
    kindRef.current = weather;

    // Transição suave de intensidade (≈1,5 s entre estados)
    const target = inside ? 0 : weather === 'limpo' ? 0 : weather === 'nevoeiro' ? 0.3 : 1;
    intensity.current += (target - intensity.current) * Math.min(1, dt * 0.7);

    // Relâmpagos apenas na chuva e ao ar livre
    nextLightning.current -= dt;
    if (!inside && weather === 'chuva' && nextLightning.current <= 0) {
      lightning.current = 1;
      nextLightning.current = 8 + Math.random() * 16;
    }
    lightning.current = Math.max(0, lightning.current - dt * 2.6);

    if (flashRef.current) {
      flashRef.current.intensity = lightning.current * lightning.current * 900;
    }

    const pts = pointsRef.current;
    if (!pts) return;

    if (inside) {
      pts.visible = false;
      return;
    }

    const isSnow = weather === 'neve';
    const isMist = weather === 'nevoeiro';
    const targetColor = isSnow ? SNOW_COLOR : isMist ? MIST_COLOR : RAIN_COLOR;
    material.color.lerp(targetColor, Math.min(1, dt * 1.4));
    material.size = THREE.MathUtils.lerp(material.size, isSnow ? 0.24 : isMist ? 0.09 : 0.13, Math.min(1, dt * 1.4));
    material.opacity = intensity.current * (isSnow ? 0.85 : isMist ? 0.22 : 0.55);
    pts.visible = intensity.current > 0.02;

    const arr = geometry.attributes.position.array as Float32Array;
    const speed = isSnow ? 3.2 : 34;
    for (let i = 0; i < PARTICLES; i++) {
      const iy = i * 3 + 1;
      arr[iy] -= speed * dt;
      if (arr[iy] < -2) {
        arr[iy] = 45;
        arr[i * 3] = (Math.random() - 0.5) * AREA * 2;
        arr[i * 3 + 2] = (Math.random() - 0.5) * AREA * 2;
      }
      if (!isSnow) arr[i * 3] += (Math.random() - 0.5) * dt * 6;
    }
    geometry.attributes.position.needsUpdate = true;

    // Segue o jogador
    pts.position.set(state.camera.position.x, 0, state.camera.position.z);
  });

  return (
    <>
      <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />

      {/* Relâmpago — luz branca pulsante */}
      <pointLight ref={flashRef} position={[0, 60, 0]} intensity={0} distance={260} color="#e0f2fe" />
    </>
  );
}
