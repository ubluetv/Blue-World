/**
 * CityWorld — O arquipélago jogável.
 *
 * As seis cidades do Blue World existem como áreas reais do mesmo mundo.
 * Só se desenha o que está perto do jogador (culling por distância),
 * para manter o FPS mesmo com milhares de edifícios.
 */
import { useMemo, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGame } from '../context/GameContext';
import { CityLayer } from './CityLayer';
import { CITY_WORLD_POSITIONS, CITY_CULL_DISTANCE } from './cityPositions';
import { worldBus } from './worldBus';

export function CityWorld() {
  const { cities }: any = useGame();
  const [visible, setVisible] = useState<string[]>(['blue-city']);
  const [nearest, setNearest] = useState<string>('blue-city');

  // Recalcula as cidades visíveis quando o jogador se desloca
  useFrame(() => {
    const px = worldBus.playerX;
    const pz = worldBus.playerZ;
    const near = CITY_WORLD_POSITIONS
      .filter((c) => Math.hypot(c.x - px, c.z - pz) < CITY_CULL_DISTANCE)
      .map((c) => c.cityId);
    const key = near.join(',');
    if (key !== visible.join(',')) setVisible(near);

    // Só a cidade mais próxima desenha o seu chão temático — evita planos sobrepostos
    let bestId = '';
    let bestDist = Infinity;
    for (const c of CITY_WORLD_POSITIONS) {
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < bestDist) {
        bestDist = d;
        bestId = c.cityId;
      }
    }
    if (bestId && bestId !== nearest) setNearest(bestId);
  });

  const list = useMemo(
    () =>
      CITY_WORLD_POSITIONS.map((pos) => {
        const city = cities?.find((c: any) => c.id === pos.cityId);
        return { pos, city };
      }).filter((x) => x.city),
    [cities]
  );

  return (
    <group name="city-world">
      {/* ——— Chão global ÚNICO (sem planos sobrepostos) ——— */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]} receiveShadow>
        <planeGeometry args={[9000, 9000]} />
        <meshStandardMaterial color="#3f6212" roughness={1} />
      </mesh>

      {list.map(({ pos, city }) =>
        visible.includes(pos.cityId) ? (
          <CityLayer
            key={pos.cityId}
            city={city}
            origin={[pos.x, 0, pos.z]}
            showGround={pos.cityId === nearest}
          />
        ) : null
      )}
    </group>
  );
}
