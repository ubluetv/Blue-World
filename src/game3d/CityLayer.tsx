/**
 * CityLayer — mundo estático: chão, ruas, prédios e decoração.
 * Usa cityLayout para posições idênticas à física (PlayerR3F).
 * Otimizado: sem pointLights (usa emissive) para manter FPS alto.
 */
import { useMemo, useState, useEffect } from 'react';
import type { ReactElement } from 'react';
import * as THREE from 'three';
import { useGame } from '../context/GameContext';
import { computeBuildingSpecs, computeFillerBuildings, BUILDING_VARIANTS } from './cityLayout';
import { InstancedDistricts } from './InstancedDistricts';
import { ChurchExterior } from './plugins/DivineForgePlugin';
import { signTexture, windowTexture, bannerTexture, markerTexture } from './textures';
import { cityTheme } from './cityTheme';
import { CITY_LIMIT } from './worldMap';
import { getDayCycle } from './dayCycle';
import { clearColliders, setColliders, type CircleCollider } from './collisionWorld';

/** Cor de destaque por especialização da cidade (cada cidade tem identidade) */
function cityAccent(specialization: string): string {
  const s = (specialization || '').toLowerCase();
  if (s.includes('turismo')) return '#22d3ee';
  if (s.includes('tecnologia') || s.includes('tech')) return '#818cf8';
  if (s.includes('indústria') || s.includes('industria')) return '#fb923c';
  if (s.includes('agro')) return '#84cc16';
  if (s.includes('comércio') || s.includes('comercio') || s.includes('finan')) return '#eab308';
  return '#38bdf8';
}

const AWNING_COLORS: Record<string, string> = {
  restaurant: '#f97316',
  market: '#22c55e',
  bank: '#eab308',
  hotel: '#06b6d4',
  nightclub: '#d946ef',
  hospital: '#f43f5e',
  factory: '#94a3b8',
  residence: '#60a5fa',
  farm: '#84cc16',
  arena: '#8b5cf6',
  church: '#facc15',
};

const TYPE_LABELS: Record<string, string> = {
  restaurant: 'Restaurante',
  market: 'Loja / Mercado',
  bank: 'Banco',
  hotel: 'Hotel',
  nightclub: 'Clube',
  hospital: 'Hospital',
  factory: 'Fábrica',
  residence: 'Casa',
  farm: 'Quinta',
  arena: 'Arena',
  church: 'Igreja',
};

/** Terreno vazio à venda — cercado com placa de preço */
function PlotForSale({ spec, accent, padColor = '#b7c0cc' }: { spec: ReturnType<typeof computeBuildingSpecs>[number]; accent: string; padColor?: string }) {
  const priceLabel = `${spec.price.toLocaleString('pt-PT')} BC`;
  const marker = useMemo(() => markerTexture(`Terreno — ${priceLabel}`, '#22c55e'), [priceLabel]);
  return (
    <group position={spec.pos}>
      {/* Terreno vazio — lote urbanizado com cerca e placa de venda */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color={padColor} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#c69c6d" roughness={1} />
      </mesh>
      {/* relva tratada */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial color="#15803d" roughness={0.9} />
      </mesh>
      {/* limite do lote */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[9.4, 9.8, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color={accent} transparent opacity={0.9} />
      </mesh>
      {/* estacas nos cantos */}
      {[[-8, -8], [8, -8], [-8, 8], [8, 8]].map(([x, z], i) => (
        <mesh key={i} castShadow position={[x, 0.9, z]}>
          <boxGeometry args={[0.18, 1.8, 0.18]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
      ))}
      {/* placa flutuante de venda */}
      <sprite position={[0, 5.2, 0]} scale={[9, 2.25, 1]}>
        <spriteMaterial map={marker} transparent depthWrite={false} toneMapped={false} />
      </sprite>
    </group>
  );
}

function Building({ spec, night, accent, padColor = '#b7c0cc' }: { spec: ReturnType<typeof computeBuildingSpecs>[number]; night: number; accent: string; padColor?: string }) {
  const { pos, color, height, owned, name, type } = spec;
  const variant = spec.variant || 'clássico';
  const win = useMemo(() => windowTexture(), []);
  const sign = useMemo(() => signTexture(name, AWNING_COLORS[type] || accent), [name, type, accent]);
  const typeMarker = useMemo(() => markerTexture(TYPE_LABELS[type] || type, AWNING_COLORS[type] || accent), [type, accent]);
  const repeatY = Math.max(1, Math.floor((height - 3) / 3));
  const awning = AWNING_COLORS[type] || accent;
  const isGlass = variant.includes('vidro') || variant.includes('torre');
  const isNeon = variant.includes('neon');
  const isDome = variant.includes('domo') || variant.includes('estádio');
  const hasChimney = variant.includes('chaminé') || variant.includes('silo');
  const hasColonnade = variant.includes('colunata');

  // A igreja tem fachada própria de alta qualidade (torre, rosácea, vitrais).
  if (type === 'church') {
    return <ChurchExterior spec={spec} night={night} padColor={padColor} />;
  }

  return (
    <group position={pos}>
      {/* Lote urbanizado (calçada + pátio) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color={padColor} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#a3aebd" roughness={1} />
      </mesh>

      <group scale={[9 / 7, 1, 9 / 7]}>
      {/* Corpo do prédio */}
      <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
        <boxGeometry args={[7, height, 7]} />
        <meshStandardMaterial
          color={isGlass ? '#93c5fd' : color}
          metalness={isGlass ? 0.85 : owned ? 0.4 : 0.18}
          roughness={isGlass ? 0.08 : 0.5}
        />
      </mesh>

      {/* Janelas — textura grelha (acesa à noite) */}
      <mesh position={[0, height / 2 + 0.8, 3.52]}>
        <planeGeometry args={[5.9, Math.max(1.5, height - 2.8)]} />
        <meshStandardMaterial
          map={win}
          emissiveMap={win}
          emissive="#fbbf24"
          emissiveIntensity={0.12 + night * 0.88}
          color={night > 0.5 ? '#fbbf24' : '#0f172a'}
          roughness={0.85}
        />
      </mesh>
      {/* janelas laterais */}
      <mesh position={[3.52, height / 2 + 0.8, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[5.9, Math.max(1.5, height - 2.8)]} />
        <meshStandardMaterial map={win} emissiveMap={win} emissive="#fbbf24" emissiveIntensity={0.1 + night * 0.8} color={night > 0.5 ? '#fbbf24' : '#0f172a'} roughness={0.85} />
      </mesh>

      {/* Rés-do-chão: fachada de loja + toldo */}
      <mesh position={[0, 1.55, 3.56]}>
        <planeGeometry args={[6.4, 2.6]} />
        <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 2.95, 3.75]} rotation={[0.28, 0, 0]}>
        <boxGeometry args={[6.8, 0.16, 1.5]} />
        <meshStandardMaterial color={awning} roughness={0.7} />
      </mesh>
      {/* Porta */}
      <mesh position={[0, 1.35, 3.62]}>
        <planeGeometry args={[1.5, 2.5]} />
        <meshStandardMaterial color="#0b1220" metalness={0.5} roughness={0.25} />
      </mesh>

      {/* Placa com nome real da loja/edifício */}
      <mesh position={[0, 3.55, 3.66]}>
        <planeGeometry args={[5.6, 1.4]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>

      {/* ——— Diferenças entre tipos de edifício ——— */}

      {/* Toldo de moradia / sobrado */}
      {(type === 'residence' || variant.includes('sobrado')) && (
        <mesh castShadow position={[0, height + 0.9, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[5.6, 2.1, 4]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.85} />
        </mesh>
      )}

      {/* Torre de vidro: espelhado + antena */}
      {isGlass && (
        <>
          <mesh castShadow position={[0, height + 0.35, 0]}>
            <boxGeometry args={[7.4, 0.7, 7.4]} />
            <meshStandardMaterial color="#1e3a5f" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0, height + 3.2, 0]}>
            <cylinderGeometry args={[0.08, 0.12, 5.4, 6]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, height + 6, 0]}>
            <sphereGeometry args={[0.26, 8, 6]} />
            <meshBasicMaterial color="#ef4444" toneMapped={false} />
          </mesh>
        </>
      )}

      {/* Colunata de banco */}
      {hasColonnade && (
        <>
          {[-2.4, -0.8, 0.8, 2.4].map((cx, i) => (
            <mesh key={i} castShadow position={[cx, 2.6, 4.6]}>
              <cylinderGeometry args={[0.34, 0.4, 5.2, 12]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
            </mesh>
          ))}
          <mesh castShadow position={[0, 5.5, 4.6]}>
            <boxGeometry args={[7.4, 0.7, 1.6]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.55} />
          </mesh>
        </>
      )}

      {/* Chaminés de fábrica + fumo */}
      {hasChimney && (
        <>
          {[-1.8, 1.8].map((cx, i) => (
            <group key={i} position={[cx, 0, -1.2]}>
              <mesh castShadow position={[0, height + 3, 0]}>
                <cylinderGeometry args={[0.75, 1, 6, 10]} />
                <meshStandardMaterial color="#9ca3af" roughness={0.7} />
              </mesh>
              {[0, 1, 2].map((k) => (
                <mesh key={k} position={[k * 0.5, height + 6.5 + k * 1.6, 0]}>
                  <sphereGeometry args={[0.9 + k * 0.4, 8, 8]} />
                  <meshStandardMaterial color="#e5e7eb" transparent opacity={0.26 - k * 0.05} />
                </mesh>
              ))}
            </group>
          ))}
        </>
      )}

      {/* Neon de clube */}
      {isNeon && (
        <>
          {[1.2, 3.0, 4.8].map((ny, i) => (
            <mesh key={i} position={[0, ny, 3.62]}>
              <planeGeometry args={[6.6, 0.16]} />
              <meshBasicMaterial color={['#f0abfc', '#22d3ee', '#facc15'][i]} toneMapped={false} />
            </mesh>
          ))}
          <mesh position={[0, 6.2, 3.6]}>
            <planeGeometry args={[5, 1.4]} />
            <meshBasicMaterial color="#e879f9" transparent opacity={0.85} toneMapped={false} />
          </mesh>
        </>
      )}

      {/* Domo de arena */}
      {isDome && (
        <mesh castShadow position={[0, height + 1.2, 0]}>
          <sphereGeometry args={[4.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.5} />
        </mesh>
      )}

      {/* Telhado + ar-condicionado */}
      {!isDome && (
        <mesh castShadow position={[0, height + 0.18, 0]}>
          <boxGeometry args={[7.3, 0.36, 7.3]} />
          <meshStandardMaterial color="#0f172a" roughness={0.8} />
        </mesh>
      )}
      <mesh castShadow position={[1.4, height + 0.65, 1.1]}>
        <boxGeometry args={[1.4, 0.6, 1.0]} />
        <meshStandardMaterial color="#64748b" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh castShadow position={[-1.7, height + 0.6, -1.2]}>
        <boxGeometry args={[1.1, 0.5, 0.9]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.5} />
      </mesh>

      {/* Bandeira do dono */}
      {owned && (
        <>
          <mesh position={[2.6, height + 1.2, 2.4]}>
            <boxGeometry args={[0.1, 2.4, 0.1]} />
            <meshStandardMaterial color="#f1f5f9" />
          </mesh>
          <mesh position={[3.2, height + 2.1, 2.4]}>
            <boxGeometry args={[1.1, 0.7, 0.06]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.9} />
          </mesh>
        </>
      )}

      {/* Marcador flutuante do tipo (Loja, Banco, Casa…) */}
      <sprite position={[0, height + 4.6, 0]} scale={[8.5, 2.1, 1]}>
        <spriteMaterial map={typeMarker} transparent depthWrite={false} toneMapped={false} />
      </sprite>
      </group>
    </group>
  );
}

/** Edifício de preenchimento — cidade grande sem placa individual */
function FillerBlock({ f, night }: { f: ReturnType<typeof computeFillerBuildings>[number]; night: number }) {
  const { pos, color, height, type, variant } = f;
  const win = useMemo(() => windowTexture(), []);
  const isGlass = variant.includes('vidro') || variant.includes('torre');
  const isDome = variant.includes('domo') || variant.includes('estádio');
  const isNeon = variant.includes('neon');
  const hasChimney = variant.includes('chaminé') || variant.includes('silo');

  return (
    <group position={pos}>
      <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
        <boxGeometry args={[9, height, 9]} />
        <meshStandardMaterial
          color={isGlass ? '#7dd3fc' : color}
          metalness={isGlass ? 0.8 : 0.2}
          roughness={isGlass ? 0.1 : 0.6}
        />
      </mesh>

      {/* Janelas */}
      <mesh position={[0, height / 2 + 0.6, 4.52]}>
        <planeGeometry args={[7.6, Math.max(1.5, height - 2.4)]} />
        <meshStandardMaterial
          map={win}
          emissiveMap={win}
          emissive="#fbbf24"
          emissiveIntensity={0.1 + night * 0.8}
          color={night > 0.5 ? '#fbbf24' : '#0f172a'}
          roughness={0.85}
        />
      </mesh>

      {/* Cobertura variável */}
      {isDome ? (
        <mesh castShadow position={[0, height + 1, 0]}>
          <sphereGeometry args={[6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.3} roughness={0.5} />
        </mesh>
      ) : variant.includes('sobrado') || type === 'residence' ? (
        <mesh castShadow position={[0, height + 0.8, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[7, 2.4, 4]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.85} />
        </mesh>
      ) : (
        <mesh castShadow position={[0, height + 0.2, 0]}>
          <boxGeometry args={[9.4, 0.4, 9.4]} />
          <meshStandardMaterial color="#1e293b" roughness={0.8} />
        </mesh>
      )}

      {hasChimney && (
        <mesh castShadow position={[2.4, height + 2.6, -1.4]}>
          <cylinderGeometry args={[0.8, 1.1, 6.4, 10]} />
          <meshStandardMaterial color="#9ca3af" roughness={0.7} />
        </mesh>
      )}

      {isNeon && (
        <mesh position={[0, height * 0.55, 4.58]}>
          <planeGeometry args={[8, 0.22]} />
          <meshBasicMaterial color="#e879f9" toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/** Palmeira low-poly (praias e ilhas) */
function Palm({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 3, 0]} rotation={[0, 0, 0.06]}>
        <cylinderGeometry args={[0.18, 0.3, 6, 8]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.9} />
      </mesh>
      {Array.from({ length: 7 }).map((_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return (
          <mesh
            key={i}
            castShadow
            position={[Math.cos(a) * 1.05, 6.1 - (i % 2) * 0.15, Math.sin(a) * 1.05]}
            rotation={[0.55, -a, 0]}
          >
            <coneGeometry args={[0.5, 2.8, 5]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#166534' : '#15803d'} roughness={0.85} />
          </mesh>
        );
      })}
      <mesh position={[0, 5.95, 0]}>
        <sphereGeometry args={[0.34, 8, 8]} />
        <meshStandardMaterial color="#a16207" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Adereços únicos de cada cidade */
function CityProps({ theme, night }: { theme: ReturnType<typeof cityTheme>; night: number }) {
  const prop = theme.prop;

  if (prop === 'beach') {
    return (
      <group>
        {([[95, 0, 95], [-100, 0, 92], [88, 0, -100], [-92, 0, -98]] as [number, number, number][]).map((p, i) => (
          <Palm key={`palm-${i}`} position={p} />
        ))}
        {/* guarda-sóis */}
        {([[100, 0, 70], [92, 0, 78], [-104, 0, 74]] as [number, number, number][]).map((p, i) => (
          <group key={`umb-${i}`} position={p}>
            <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.06, 0.06, 2.4, 6]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
            <mesh castShadow position={[0, 2.5, 0]} rotation={[0, i, 0]}>
              <coneGeometry args={[2.1, 0.8, 8]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#f43f5e' : '#facc15'} roughness={0.7} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
              <planeGeometry args={[3.4, 2.2]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#fecdd3' : '#fef08a'} roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* salva-vidas */}
        <group position={[112, 0, 30]}>
          <mesh castShadow position={[0, 1.6, 0]}><boxGeometry args={[2.2, 3.2, 2.2]} /><meshStandardMaterial color="#f97316" roughness={0.7} /></mesh>
          <mesh position={[0, 3.5, 0]}><boxGeometry args={[2.8, 0.2, 2.8]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        </group>
      </group>
    );
  }

  if (prop === 'industrial') {
    return (
      <group>
        {/* armazém */}
        <group position={[-100, 0, -100]}>
          <mesh castShadow position={[0, 5, 0]}><boxGeometry args={[26, 10, 18]} /><meshStandardMaterial color="#6b7280" metalness={0.35} roughness={0.6} /></mesh>
          <mesh castShadow position={[0, 10.3, 0]} rotation={[0, 0, 0]}><boxGeometry args={[27, 0.6, 19]} /><meshStandardMaterial color="#374151" metalness={0.5} roughness={0.5} /></mesh>
          <mesh position={[0, 4, 9.2]}><planeGeometry args={[10, 7]} /><meshStandardMaterial color="#111827" metalness={0.4} roughness={0.4} /></mesh>
        </group>
        {/* chaminés + fumo */}
        {[[-86, -108], [-72, -100]].map(([x, z], i) => (
          <group key={`chim-${i}`} position={[x, 0, z]}>
            <mesh castShadow position={[0, 9, 0]}><cylinderGeometry args={[1.4, 1.8, 18, 10]} /><meshStandardMaterial color="#9ca3af" roughness={0.7} /></mesh>
            <mesh position={[0, 18.6, 0]}><cylinderGeometry args={[1.5, 1.5, 0.6, 10]} /><meshStandardMaterial color="#ef4444" /></mesh>
            {[0, 1, 2].map((k) => (
              <mesh key={k} position={[k * 0.7, 19.5 + k * 1.4, 0]}>
                <sphereGeometry args={[1.1 + k * 0.5, 8, 8]} />
                <meshStandardMaterial color="#e5e7eb" transparent opacity={0.28 - k * 0.06} />
              </mesh>
            ))}
          </group>
        ))}
        {/* contentores */}
        {[[92, -104], [102, -96], [96, -112]].map(([x, z], i) => (
          <mesh key={`cont-${i}`} castShadow position={[x, 1.6, z]}>
            <boxGeometry args={[6, 3.2, 2.6]} />
            <meshStandardMaterial color={['#ef4444', '#3b82f6', '#22c55e'][i]} metalness={0.4} roughness={0.6} />
          </mesh>
        ))}
      </group>
    );
  }

  if (prop === 'capital') {
    return (
      <group>
        {/* colunata em volta da fonte */}
        {Array.from({ length: 10 }).map((_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return (
            <group key={`col-${i}`} position={[Math.cos(a) * 14, 0, Math.sin(a) * 14]}>
              <mesh castShadow position={[0, 2.6, 0]}><cylinderGeometry args={[0.42, 0.5, 5.2, 12]} /><meshStandardMaterial color="#f1f5f9" roughness={0.5} /></mesh>
              <mesh castShadow position={[0, 5.3, 0]}><boxGeometry args={[1.3, 0.35, 1.3]} /><meshStandardMaterial color="#e2e8f0" roughness={0.5} /></mesh>
            </group>
          );
        })}
        {/* arco monumental */}
        <group position={[0, 0, -30]}>
          <mesh castShadow position={[-4, 4, 0]}><boxGeometry args={[1.4, 8, 1.4]} /><meshStandardMaterial color="#e2e8f0" roughness={0.55} /></mesh>
          <mesh castShadow position={[4, 4, 0]}><boxGeometry args={[1.4, 8, 1.4]} /><meshStandardMaterial color="#e2e8f0" roughness={0.55} /></mesh>
          <mesh castShadow position={[0, 8.4, 0]}><boxGeometry args={[9.4, 1.2, 1.5]} /><meshStandardMaterial color="#e2e8f0" roughness={0.55} /></mesh>
          <mesh position={[0, 6, 0]}><planeGeometry args={[5.6, 1.2]} /><meshBasicMaterial color={theme.accent} toneMapped={false} /></mesh>
        </group>
      </group>
    );
  }

  if (prop === 'neon') {
    return (
      <group>
        {[[100, 0], [-100, 0], [0, 100], [0, -100]].map(([x, z], i) => (
          <group key={`tw-${i}`} position={[x, 0, z]}>
            <mesh castShadow position={[0, 22, 0]}>
              <boxGeometry args={[11, 44, 11]} />
              <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, 22, 5.6]}>
              <planeGeometry args={[9, 38]} />
              <meshStandardMaterial map={windowTexture()} emissiveMap={windowTexture()} emissive={theme.accent} emissiveIntensity={0.5 + night * 0.8} color="#0f172a" />
            </mesh>
            <mesh position={[0, 45.5, 0]}>
              <boxGeometry args={[2, 3, 2]} />
              <meshBasicMaterial color={theme.accent} />
            </mesh>
          </group>
        ))}
        {/* outdoors de neon */}
        {[[26, -26], [-26, 26]].map(([x, z], i) => (
          <group key={`bb-${i}`} position={[x, 0, z]} rotation={[0, i === 0 ? Math.PI : 0, 0]}>
            <mesh position={[0, 6, 0]}><boxGeometry args={[8, 4, 0.3]} /><meshBasicMaterial color={theme.accent} toneMapped={false} /></mesh>
            <mesh position={[0, 6, 0.2]}><planeGeometry args={[7.2, 3.2]} /><meshBasicMaterial color="#0f172a" /></mesh>
            <mesh position={[0, 3, 0]}><boxGeometry args={[0.3, 6, 0.3]} /><meshStandardMaterial color="#334155" /></mesh>
          </group>
        ))}
      </group>
    );
  }

  if (prop === 'harbor') {
    return (
      <group>
        {/* cais */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[104, 0.05, 0]}><planeGeometry args={[52, 16]} /><meshStandardMaterial color="#8b5a2b" roughness={0.9} /></mesh>
        <mesh position={[130, 0.6, 0]}><boxGeometry args={[0.4, 1.2, 16]} /><meshStandardMaterial color="#57534e" /></mesh>
        {/* contentores e caixas */}
        {[[92, 4], [98, -4], [108, 5], [116, -3]].map(([x, z], i) => (
          <mesh key={`crate-${i}`} castShadow position={[x, 1.1, z]}>
            <boxGeometry args={[4, 2.2, 3.4]} />
            <meshStandardMaterial color={['#b45309', '#1d4ed8', '#0f766e', '#7c3aed'][i]} roughness={0.8} />
          </mesh>
        ))}
        {/* barco */}
        <group position={[118, 0, -26]}>
          <mesh castShadow position={[0, 0.8, 0]}><boxGeometry args={[7, 1.6, 16]} /><meshStandardMaterial color="#f8fafc" roughness={0.6} /></mesh>
          <mesh position={[0, 2.4, -1]}><boxGeometry args={[3.4, 2.2, 5]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
          <mesh position={[0, 5.4, -1]}><cylinderGeometry args={[0.12, 0.12, 5, 6]} /><meshStandardMaterial color="#475569" /></mesh>
          <mesh position={[0, 6.4, 0.9]}><planeGeometry args={[2.2, 1.4]} /><meshStandardMaterial color={theme.accent} side={THREE.DoubleSide} /></mesh>
        </group>
        {([[95, 0, 95], [-100, 0, 92]] as [number, number, number][]).map((p, i) => (
          <Palm key={`palm-i-${i}`} position={p} />
        ))}
      </group>
    );
  }

  return null;
}

export function CityLayer({
  city: cityProp,
  origin = [0, 0, 0] as [number, number, number],
  showGround = true,
}: {
  city?: any;
  origin?: [number, number, number];
  showGround?: boolean;
} = {}) {
  const { cities, selectedCityId, inGameHour }: any = useGame();
  const city = cityProp || cities.find((c: any) => c.id === selectedCityId) || cities[0];
  const night = getDayCycle(inGameHour).nightFactor;
  const theme = useMemo(() => cityTheme(city?.id), [city?.id]);
  const specs = useMemo(
    () => computeBuildingSpecs(city).map((s) => ({ ...s, height: Math.round(s.height * theme.heightMul) })),
    [city, theme.heightMul]
  );
  const accent = useMemo(() => cityAccent(city?.specialization || ''), [city?.specialization]);
  const banner = useMemo(() => bannerTexture(city?.name || 'BLUE WORLD', city?.tagline || 'Blue World — Cidade Viva', accent), [city?.name, city?.tagline, accent]);

  // Distritos — a cidade não tem limites
  const filler = useMemo(
    () => computeFillerBuildings(city, { radius: CITY_LIMIT, spacing: 46, avoid: { minX: -150, maxX: 150, minZ: -150, maxZ: 150 } }),
    [city]
  );
  const [prefabs, setPrefabs] = useState<any[]>([]);
  useEffect(() => {
    const load = () => { try { setPrefabs(JSON.parse(localStorage.getItem('bw-prefabs') || '[]')); } catch {} };
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);

  // ——— Colisores locais dos objetos desenhados ———
  // As posições são exatamente as mesmas usadas no render; o efeito abaixo
  // aplica o offset da cidade para o jogador nunca atravessar nada.
  const decorCircles = useMemo(() => {
    const circles: CircleCollider[] = [];
    const add = (x: number, z: number, r: number) => circles.push({ x, z, r });

    // Fonte central
    add(0, 0, 5.25);

    // Anéis de vegetação
    for (const ring of [122, 210, 300, 390, 470]) {
      for (let i = 0; i < 22; i++) {
        const ang = (i / 22) * Math.PI * 2 + ring * 0.017;
        add(Math.cos(ang) * ring, Math.sin(ang) * ring, theme.tree === 'palm' ? 0.6 : 1.15);
      }
    }

    // Lâmpadas de rua
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      add(i * 24, 9, 0.35);
      add(9, i * 24, 0.35);
    }

    // Bancos + floreiras da praça
    for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) {
      add(x, z, 1.65);
      add(x, z + 2.6, 0.95);
    }

    // Pilares do arco de boas-vindas
    add(-9, 64, 0.65);
    add(9, 64, 0.65);

    // Adereços de cada cidade
    if (theme.prop === 'beach') {
      for (const [x, z] of [[95, 95], [-100, 92], [88, -100], [-92, -98]]) add(x, z, 0.7);
      for (const [x, z] of [[100, 70], [92, 78], [-104, 74]]) add(x, z, 0.8);
      add(112, 30, 2.0);
    } else if (theme.prop === 'industrial') {
      add(-100, -100, 14.5);
      add(-86, -108, 1.9);
      add(-72, -100, 1.9);
      for (const [x, z] of [[92, -104], [102, -96], [96, -112]]) add(x, z, 3.2);
    } else if (theme.prop === 'capital') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        add(Math.cos(a) * 14, Math.sin(a) * 14, 0.65);
      }
      add(-4, -30, 1.0);
      add(4, -30, 1.0);
    } else if (theme.prop === 'neon') {
      for (const [x, z] of [[100, 0], [-100, 0], [0, 100], [0, -100]]) add(x, z, 6.2);
      for (const [x, z] of [[26, -26], [-26, 26]]) add(x, z, 0.55);
    } else if (theme.prop === 'harbor') {
      for (const [x, z] of [[92, 4], [98, -4], [108, 5], [116, -3]]) add(x, z, 2.4);
      add(118, -26, 4.2);
      add(95, 95, 0.7);
      add(-100, 92, 0.7);
    }

    return circles;
  }, [theme]);

  // Publica os colisores com o offset do arquipélago.
  useEffect(() => {
    const key = `city-decor-${city?.id || 'city'}`;
    const ox = origin[0];
    const oz = origin[2];
    const boxes = prefabs.map((p: any, i: number) => {
      const px = p.x || 20 + i * 8;
      const pz = p.z || 20;
      const w = (p.w || 8) / 2;
      const d = (p.d || 8) / 2;
      return {
        minX: px - w + ox,
        maxX: px + w + ox,
        minZ: pz - d + oz,
        maxZ: pz + d + oz,
      };
    });
    setColliders(key, {
      circles: decorCircles.map((c) => ({ x: c.x + ox, z: c.z + oz, r: c.r })),
      boxes,
    });
    return () => clearColliders(key);
  }, [decorCircles, prefabs, city?.id, origin[0], origin[2]]);

  return (
    <group position={origin}>
      {/* Chão temático — apenas a cidade mais próxima o desenha (sem flicker) */}
      {showGround && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
          <circleGeometry args={[560, 72]} />
          <meshStandardMaterial color={theme.ground} roughness={0.95} />
        </mesh>
      )}
      {/* Praça central */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]} receiveShadow>
        <planeGeometry args={[58, 58]} />
        <meshStandardMaterial color={theme.plaza} roughness={0.8} />
      </mesh>

      {/* Avenidas em anel — a malha urbana estende-se sem limite */}
      {[-42, 42, -160, 160, -300, 300, -420, 420].map((z) => (
        <mesh key={`road-x-${z}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, z]} receiveShadow>
          <planeGeometry args={[1120, z === -42 || z === 42 ? 14 : 11]} />
          <meshStandardMaterial color={theme.road} roughness={0.7} />
        </mesh>
      ))}
      {[-42, 42, -160, 160, -300, 300, -420, 420].map((x) => (
        <mesh key={`road-z-${x}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.07, 0]} receiveShadow>
          <planeGeometry args={[x === -42 || x === 42 ? 14 : 11, 1120]} />
          <meshStandardMaterial color={theme.road} roughness={0.7} />
        </mesh>
      ))}

      {/* Traço central tracejado nas quatro avenidas */}
      {useMemo(() => {
        const marks: ReactElement[] = [];
        for (let i = -12; i <= 12; i++) {
          for (const z of [-42, 42]) {
            marks.push(
              <mesh key={`mark-x-${i}-${z}`} rotation={[-Math.PI / 2, 0, 0]} position={[i * 10, 0.09, z]}>
                <planeGeometry args={[2.6, 0.5]} />
                <meshBasicMaterial color="#facc15" />
              </mesh>
            );
          }
          for (const x of [-42, 42]) {
            marks.push(
              <mesh key={`mark-z-${i}-${x}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.09, i * 10]}>
                <planeGeometry args={[0.5, 2.6]} />
                <meshBasicMaterial color="#facc15" />
              </mesh>
            );
          }
        }
        return marks;
      }, [])}

      {/* Prédios e terrenos */}
      {specs.map((s) =>
        s.hasBuilding ? (
          <Building key={`${s.pos[0]}-${s.pos[2]}`} spec={s} night={night} accent={accent} padColor={theme.sidewalk} />
        ) : (
          <PlotForSale key={`plot-${s.pos[0]}-${s.pos[2]}`} spec={s} accent={accent} padColor={theme.sidewalk} />
        )
      )}

      {/* Distritos: a cidade cresce para lá dos lotes oficiais — renderização instanciada */}
      <InstancedDistricts filler={filler} night={night} />

      {/* Adereços próprios de cada cidade */}
      <CityProps theme={theme} night={night} />

      {/* Árvores nas bordas (pinheiros ou palmeiras, conforme a cidade) */}
      {useMemo(() => {
        const trees: ReactElement[] = [];
        // anéis de vegetação até ao limite da cidade
        for (const ring of [122, 210, 300, 390, 470]) {
          for (let i = 0; i < 22; i++) {
            const ang = (i / 22) * Math.PI * 2 + ring * 0.017;
            const tx = Math.cos(ang) * ring;
            const tz = Math.sin(ang) * ring;
            if (theme.tree === 'palm') {
              trees.push(<Palm key={`palm-${ring}-${i}`} position={[tx, 0, tz]} />);
              continue;
            }
            const h = 4 + (i % 4);
            trees.push(
              <group key={`tree-${ring}-${i}`} position={[tx, 0, tz]}>
                <mesh castShadow position={[0, h / 2, 0]}>
                  <cylinderGeometry args={[0.3, 0.4, h, 6]} />
                  <meshStandardMaterial color="#713f12" roughness={0.9} />
                </mesh>
                <mesh castShadow position={[0, h + 1.5, 0]}>
                  <coneGeometry args={[2.2, 4.5, 7]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#059669' : '#166534'} roughness={0.85} />
                </mesh>
              </group>
            );
          }
        }
        return trees;
      }, [theme.tree])}

      {/* Lâmpadas de rua — acendem devagar ao anoitecer (sem pointLight pesado) */}
      {useMemo(() => {
        const lamps: ReactElement[] = [];
        const lampColor = new THREE.Color('#94a3b8').lerp(
          new THREE.Color('#fde68a'),
          Math.min(1, night * 1.35)
        );
        for (let i = -5; i <= 5; i++) {
          if (i === 0) continue;
          const x = i * 24;
          lamps.push(
            <group key={`lamp-x-${i}`} position={[x, 0, 9]}>
              <mesh position={[0, 4, 0]}>
                <cylinderGeometry args={[0.12, 0.16, 8, 6]} />
                <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, 8, 0]}>
                <sphereGeometry args={[0.38, 10, 10]} />
                <meshBasicMaterial color={lampColor} />
              </mesh>
            </group>
          );
          lamps.push(
            <group key={`lamp-z-${i}`} position={[9, 0, x]}>
              <mesh position={[0, 4, 0]}>
                <cylinderGeometry args={[0.12, 0.16, 8, 6]} />
                <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, 8, 0]}>
                <sphereGeometry args={[0.38, 10, 10]} />
                <meshBasicMaterial color={lampColor} />
              </mesh>
            </group>
          );
        }
        return lamps;
      }, [night])}

      {/* Arco de boas-vindas da cidade (portal com o nome) */}
      <group position={[0, 0, 64]}>
        <mesh castShadow position={[-9, 3.2, 0]}><boxGeometry args={[0.7, 6.4, 0.7]} /><meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} /></mesh>
        <mesh castShadow position={[9, 3.2, 0]}><boxGeometry args={[0.7, 6.4, 0.7]} /><meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} /></mesh>
        <mesh position={[0, 6.9, 0]}>
          <boxGeometry args={[18.4, 4.9, 0.3]} />
          <meshStandardMaterial color="#0b1220" />
        </mesh>
        <mesh position={[0, 6.9, 0.18]}>
          <planeGeometry args={[18, 4.5]} />
          <meshBasicMaterial map={banner} toneMapped={false} />
        </mesh>
        <mesh position={[0, 6.9, -0.18]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[18, 4.5]} />
          <meshBasicMaterial map={banner} toneMapped={false} />
        </mesh>
      </group>

      {/* Anel de destaque da praça (identidade da cidade) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[24, 26.5, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={0.45} />
      </mesh>

      {/* Fonte central */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
        <circleGeometry args={[5, 40]} />
        <meshStandardMaterial color="#0ea5e9" metalness={0.15} roughness={0.12} transparent opacity={0.92} emissive="#0e7490" emissiveIntensity={0.25} />
      </mesh>
      {/* borda de pedra da fonte */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.085, 0]}>
        <ringGeometry args={[4.5, 5, 40]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.65} />
      </mesh>
      <mesh castShadow position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.6, 0.85, 1.1, 16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.35} roughness={0.45} />
      </mesh>
      {/* jato de água */}
      <mesh position={[0, 1.4, 0]}>
        <coneGeometry args={[0.5, 0.9, 12, 1, true]} />
        <meshStandardMaterial color="#67e8f9" transparent opacity={0.55} emissive="#22d3ee" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <sphereGeometry args={[0.32, 12, 10]} />
        <meshStandardMaterial color="#a5f3fc" emissive="#22d3ee" emissiveIntensity={0.7} transparent opacity={0.85} />
      </mesh>

      {/* Mobiliário da praça: bancos, floreiras e árvores */}
      {([[-14, -14], [14, -14], [-14, 14], [14, 14]] as [number, number][]).map(([x, z], i) => (
        <group key={`plaza-furn-${i}`} position={[x, 0, z]}>
          {/* banco */}
          <mesh castShadow position={[0, 0.48, 0]}>
            <boxGeometry args={[3, 0.14, 1]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.7} />
          </mesh>
          <mesh castShadow position={[0, 0.72, -0.4]}>
            <boxGeometry args={[3, 0.7, 0.12]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.7} />
          </mesh>
          <mesh position={[-1.2, 0.24, 0]}><boxGeometry args={[0.14, 0.48, 0.9]} /><meshStandardMaterial color="#334155" metalness={0.4} /></mesh>
          <mesh position={[1.2, 0.24, 0]}><boxGeometry args={[0.14, 0.48, 0.9]} /><meshStandardMaterial color="#334155" metalness={0.4} /></mesh>
          {/* floreira */}
          <group position={[0, 0, 2.6]}>
            <mesh castShadow position={[0, 0.35, 0]}><boxGeometry args={[1.4, 0.7, 1.4]} /><meshStandardMaterial color="#a16207" roughness={0.8} /></mesh>
            <mesh castShadow position={[0, 1.5, 0]}><coneGeometry args={[0.9, 2.2, 7]} /><meshStandardMaterial color={i % 2 ? '#15803d' : '#166534'} roughness={0.85} /></mesh>
          </group>
        </group>
      ))}
      <group position={[18, 0, 9]}>
        <mesh castShadow position={[0, 1.4, 0]}><boxGeometry args={[0.15, 2.8, 0.15]} /><meshStandardMaterial color="#475569" /></mesh>
        <mesh position={[0, 2.9, 0]}><boxGeometry args={[1.6, 0.5, 0.08]} /><meshBasicMaterial color="#facc15" /></mesh>
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[6, 3]} /><meshBasicMaterial color="#facc15" transparent opacity={0.35} /></mesh>
      </group>

      {/* Casas/lojas construídas pelos jogadores (prefabs prontos) */}
      {prefabs.map((p: any, i: number) => (
        <group key={`prefab-${i}`} position={[p.x || 20 + i * 8, 0, p.z || 20]}>
          <mesh castShadow position={[0, (p.h || 6) / 2, 0]}>
            <boxGeometry args={[p.w || 8, p.h || 6, p.d || 8]} />
            <meshStandardMaterial color={p.color || '#94a3b8'} roughness={0.5} metalness={0.1} />
          </mesh>
          {/* telhado */}
          <mesh castShadow position={[0, (p.h || 6) + 0.6, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[Math.max(p.w, p.d) * 0.72, 1.8, 4]} />
            <meshStandardMaterial color={p.roof || '#7f1d1d'} roughness={0.6} />
          </mesh>
          {/* placa de "construído" */}
          <mesh position={[0, (p.h || 6) / 2, (p.d || 8) / 2 + 0.1]}>
            <planeGeometry args={[Math.min(p.w || 8, 5), 1.2]} />
            <meshBasicMaterial color="#0f172a" transparent opacity={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
