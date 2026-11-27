/**
 * InteriorLayer — sala 3D onde o jogador ENTRA A ANDAR.
 * Renderiza piso, paredes, teto, iluminação, móveis por tipo (loja/restaurante/banco/fábrica/hotel/casa),
 * clientes NPC e a porta de SAÍDA (verde) para voltar à rua.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { worldBus } from './worldBus';
import { ROOM, EXIT_DOOR, interiorTheme, seatsForInterior, type InteriorSeat } from './interiorLayout';
import { ChurchSanctuary } from './plugins/DivineForgePlugin';
import { bubbleTexture } from './textures';
import { NPC_PERSONAS, type NpcPersona } from './npcSocial';

/** Cliente/empregado NPC que passeia dentro do estabelecimento */
function InteriorNpc({ x, z, color, speed, persona }: { x: number; z: number; color: string; speed: number; persona?: NpcPersona }) {
  const ref = useRef<THREE.Group>(null!);
  const target = useRef(new THREE.Vector2(x, z));
  const legL = useRef<THREE.Mesh>(null!);
  const legR = useRef<THREE.Mesh>(null!);
  const bubble = useRef<THREE.Sprite>(null!);
  const t0 = useRef(Math.random() * 10);
  const greeted = useRef(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const g = ref.current;
    if (!g) return;
    t0.current += dt;
    const dx = target.current.x - g.position.x;
    const dz = target.current.y - g.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8) {
      // novo alvo dentro da sala (fora do balcão)
      target.current.set(
        ROOM.x + (Math.random() * 2 - 1) * (ROOM.w / 2 - 3.5),
        ROOM.z + (Math.random() * 2 - 1) * (ROOM.d / 2 - 3.5)
      );
    } else {
      g.position.x += (dx / dist) * speed * dt;
      g.position.z += (dz / dist) * speed * dt;
      g.rotation.y = Math.atan2(dx, dz);
    }
    const swing = Math.sin(t0.current * 6) * 0.4;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;

    // ——— Saudação ao jogador (também dentro) ———
    const dPlayer = Math.hypot(g.position.x - worldBus.playerX, g.position.z - worldBus.playerZ);
    if (dPlayer < 5.5) {
      if (!greeted.current) {
        greeted.current = true;
        if (bubble.current) {
          bubble.current.material.map = bubbleTexture('Olá!', 'Quer falar?', '#38bdf8');
          bubble.current.material.needsUpdate = true;
          bubble.current.visible = true;
        }
      }
      if (persona && dPlayer < 4.2) {
        worldBus.nearbyNpc = {
          id: `interior-${persona.id}`,
          name: persona.name,
          profession: persona.profession,
          greeting: persona.greeting,
          x: g.position.x,
          z: g.position.z,
          dist: dPlayer,
          greeted: greeted.current,
          color: persona.color,
        };
      }
    } else if (dPlayer > 8) {
      greeted.current = false;
      if (bubble.current) bubble.current.visible = false;
    }
  });

  return (
    <group ref={ref} position={[x, 0, z]}>
      {/* Balão de saudação */}
      <sprite ref={bubble} position={[0, 2.3, 0]} scale={[2.9, 1.1, 1]} visible={false}>
        <spriteMaterial map={bubbleTexture('Olá!', 'Quer falar?', '#38bdf8')} transparent depthWrite={false} toneMapped={false} />
      </sprite>

      <mesh castShadow position={[0, 0.9, 0]}><cylinderGeometry args={[0.3, 0.32, 1.1, 10]} /><meshStandardMaterial color={color} roughness={0.6} /></mesh>
      <mesh castShadow position={[0, 1.7, 0]}><sphereGeometry args={[0.26, 12, 10]} /><meshStandardMaterial color={persona?.skin || '#e0ac69'} roughness={0.6} /></mesh>
      <mesh castShadow position={[0, 1.86, -0.02]}><sphereGeometry args={[0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6]} /><meshStandardMaterial color={persona?.hair || '#1c1917'} /></mesh>

      {/* Óculos */}
      {persona?.glasses && (
        <group position={[0, 1.72, 0.2]}>
          {[-0.07, 0.07].map((gx, k) => (
            <mesh key={k} position={[gx, 0, 0]}>
              <torusGeometry args={[0.055, 0.014, 6, 12]} />
              <meshStandardMaterial color="#111827" metalness={0.6} roughness={0.3} />
            </mesh>
          ))}
        </group>
      )}

      <mesh ref={legL} castShadow position={[-0.15, 0.55, 0]}><cylinderGeometry args={[0.09, 0.08, 0.75, 8]} /><meshStandardMaterial color="#334155" /></mesh>
      <mesh ref={legR} castShadow position={[0.15, 0.55, 0]}><cylinderGeometry args={[0.09, 0.08, 0.75, 8]} /><meshStandardMaterial color="#334155" /></mesh>
    </group>
  );
}

/** Recepcionista que se aproxima do jogador — atendimento em todos os interiores. */
function Receptionist({ name, color, greeting }: { name: string; color: string; greeting: string }) {
  const group = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const t0 = useRef(0);
  const pos = useRef(new THREE.Vector3(ROOM.x, 0, ROOM.z - 3.9));
  const [bubble, setBubble] = useState(() =>
    bubbleTexture('Bem-vindo!', 'Atendimento', '#22d3ee')
  );
  const lastVersion = useRef(-1);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    t0.current += dt;

    // Reage a novas respostas do jogador.
    if (worldBus.reception.version !== lastVersion.current) {
      lastVersion.current = worldBus.reception.version;
      const answer = worldBus.reception.answer;
      if (answer) {
        setBubble(bubbleTexture(name, answer.slice(0, 42), color));
      }
    }

    // Aproxima-se do jogador mal ele entra (atendimento vem ter consigo).
    const approach = worldBus.interior.inside && worldBus.receptionApproach;
    const targetX = approach
      ? THREE.MathUtils.clamp(worldBus.playerX + 2.1, ROOM.x - ROOM.w / 2 + 2, ROOM.x + ROOM.w / 2 - 2)
      : ROOM.x;
    const targetZ = approach
      ? THREE.MathUtils.clamp(worldBus.playerZ + 1.4, ROOM.z - ROOM.d / 2 + 2, ROOM.z + ROOM.d / 2 - 2)
      : ROOM.z - 3.9;
    pos.current.x = THREE.MathUtils.lerp(pos.current.x, targetX, Math.min(1, dt * 1.7));
    pos.current.z = THREE.MathUtils.lerp(pos.current.z, targetZ, Math.min(1, dt * 1.7));

    if (group.current) {
      group.current.position.set(pos.current.x, 0, pos.current.z);
      const dx = worldBus.playerX - pos.current.x;
      const dz = worldBus.playerZ - pos.current.z;
      group.current.rotation.y = Math.atan2(dx, dz);
    }
    if (body.current) {
      body.current.position.y = Math.sin(t0.current * 1.7) * 0.035;
    }

    const dPlayer = Math.hypot(pos.current.x - worldBus.playerX, pos.current.z - worldBus.playerZ);
    if (worldBus.interior.inside && dPlayer < 7.5) {
      worldBus.nearbyNpc = {
        id: 'reception',
        name,
        profession: 'Recepcionista • Atendimento',
        greeting: worldBus.reception.answer || greeting,
        x: pos.current.x,
        z: pos.current.z,
        dist: dPlayer,
        greeted: true,
        color,
      };
    }
  });

  return (
    <group ref={group} position={[ROOM.x, 0, ROOM.z - 3.9]}>
      <sprite position={[0, 2.35, 0]} scale={[3.4, 1.25, 1]}>
        <spriteMaterial map={bubble} transparent depthWrite={false} toneMapped={false} />
      </sprite>

      <group ref={body}>
        {/* tronco */}
        <mesh castShadow position={[0, 0.95, 0]}>
          <cylinderGeometry args={[0.32, 0.34, 1.2, 10]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
        {/* cabeça */}
        <mesh castShadow position={[0, 1.78, 0]}>
          <sphereGeometry args={[0.27, 14, 12]} />
          <meshStandardMaterial color="#e0ac69" roughness={0.6} />
        </mesh>
        {/* cabelo */}
        <mesh castShadow position={[0, 1.94, -0.03]}>
          <sphereGeometry args={[0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        {/* crachá */}
        <mesh position={[0.16, 1.25, 0.28]}>
          <boxGeometry args={[0.16, 0.22, 0.03]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
      </group>
    </group>
  );
}

/** Cadeira simples mas confortável — usada nas mesas e na sala de espera. */
function Chair({ seat }: { seat: InteriorSeat }) {
  return (
    <group position={[seat.x, 0, seat.z]} rotation={[0, seat.rot, 0]}>
      {/* assento */}
      <mesh castShadow position={[0, 0.5, 0]}>
        <boxGeometry args={[0.72, 0.1, 0.72]} />
        <meshStandardMaterial color="#7c3f1d" roughness={0.65} />
      </mesh>
      {/* encosto (atrás de quem se senta) */}
      <mesh castShadow position={[0, 0.86, -0.3]}>
        <boxGeometry args={[0.72, 0.72, 0.09]} />
        <meshStandardMaterial color="#7c3f1d" roughness={0.7} />
      </mesh>
      {/* pernas */}
      {[[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]].map(([lx, lz], i) => (
        <mesh key={i} castShadow position={[lx, 0.24, lz]}>
          <boxGeometry args={[0.08, 0.48, 0.08]} />
          <meshStandardMaterial color="#3f2305" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

export function InteriorLayer() {
  const [inside, setInside] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('residence');

  // Sincroniza com o worldBus (não é reativo)
  useEffect(() => {
    const t = setInterval(() => {
      setInside(worldBus.interior.inside);
      setName(worldBus.interior.name);
      setType(worldBus.interior.type || 'residence');
    }, 150);
    return () => clearInterval(t);
  }, []);

  const theme = useMemo(() => interiorTheme(name, type), [name, type]);

  const receptionist = useMemo(() => {
    const base: Record<string, { name: string; greeting: string; color: string }> = {
      restaurant: {
        name: 'Marta Blue',
        greeting: `Bem-vindo ao ${name || 'restaurante'}! Posso reservar mesa, mostrar o menu ou pedir uma entrega.`,
        color: '#fb923c',
      },
      bank: {
        name: 'Dr. Nuno Blue',
        greeting: `Bem-vindo ao ${name || 'banco'}! Abro contas, explico o câmbio MT→BC e ajudo com depósitos.`,
        color: '#eab308',
      },
      factory: {
        name: 'Eng. Carla Blue',
        greeting: `Bem-vindo à ${name || 'fábrica'}! Vejo produção, stock e encomendas de fornecedores.`,
        color: '#94a3b8',
      },
      hotel: {
        name: 'Inês Blue',
        greeting: `Bem-vindo ao ${name || 'hotel'}! Faço check-in, reservas de quarto e serviços de hóspedes.`,
        color: '#a78bfa',
      },
      shop: {
        name: 'Sofia Blue',
        greeting: `Bem-vindo à ${name || 'loja'}! Ajudo com produtos, stock e compras por Blue Coins.`,
        color: '#22c55e',
      },
      house: {
        name: 'Rui Blue',
        greeting: `Bem-vindo a ${name || 'esta casa'}! Se é sua, posso mostrar os serviços e receber visitas.`,
        color: '#38bdf8',
      },
      church: {
        name: 'Pastor Elijah Blue',
        greeting: `A paz do Senhor! Bem-vindo à ${name || 'Igreja da Luz Divina'}. Senta-te num banco e ouve a palavra.`,
        color: '#facc15',
      },
    };
    return base[theme] || base.house;
  }, [theme, name]);

  const palette = useMemo(() => {
    switch (theme) {
      case 'restaurant': return { floor: '#3b2f2f', wall: '#7c2d12', counter: '#f59e0b', accent: '#fb923c' };
      case 'bank': return { floor: '#334155', wall: '#1e3a5f', counter: '#eab308', accent: '#facc15' };
      case 'factory': return { floor: '#475569', wall: '#334155', counter: '#94a3b8', accent: '#f97316' };
      case 'hotel': return { floor: '#4c1d95', wall: '#2e1065', counter: '#c084fc', accent: '#a78bfa' };
      case 'shop': return { floor: '#3f3f46', wall: '#164e63', counter: '#22c55e', accent: '#38bdf8' };
      case 'church': return { floor: '#57534e', wall: '#6b5b4b', counter: '#a16207', accent: '#facc15' };
      default: return { floor: '#3f3f46', wall: '#1e293b', counter: '#7dd3fc', accent: '#38bdf8' };
    }
  }, [theme]);

  if (!inside) return null;

  return (
    <group>
      {/* PISO */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROOM.x, 0.02, ROOM.z]} receiveShadow>
        <planeGeometry args={[ROOM.w, ROOM.d]} />
        <meshStandardMaterial color={palette.floor} roughness={0.75} />
      </mesh>
      {/* Tapete */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROOM.x, 0.03, ROOM.z + 2]}>
        <planeGeometry args={[9, 6]} />
        <meshStandardMaterial color={palette.accent} roughness={0.9} transparent opacity={0.35} />
      </mesh>
      {/* TETO */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[ROOM.x, ROOM.h, ROOM.z]}>
        <planeGeometry args={[ROOM.w, ROOM.d]} />
        <meshStandardMaterial color="#0f172a" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Luzes do teto (emissivas) */}
      {[-6, 0, 6].map((ox, i) => (
        <mesh key={i} position={[ROOM.x + ox, ROOM.h - 0.12, ROOM.z]}>
          <boxGeometry args={[3.4, 0.08, 0.7]} />
          <meshBasicMaterial color="#fef9c3" />
        </mesh>
      ))}
      <pointLight position={[ROOM.x, ROOM.h - 1, ROOM.z]} intensity={1.1} distance={34} color="#fef3c7" />

      {/* PAREDES */}
      <mesh position={[ROOM.x - ROOM.w / 2, ROOM.h / 2, ROOM.z]} receiveShadow>
        <boxGeometry args={[0.3, ROOM.h, ROOM.d]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
      <mesh position={[ROOM.x + ROOM.w / 2, ROOM.h / 2, ROOM.z]} receiveShadow>
        <boxGeometry args={[0.3, ROOM.h, ROOM.d]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
      <mesh position={[ROOM.x, ROOM.h / 2, ROOM.z - ROOM.d / 2]} receiveShadow>
        <boxGeometry args={[ROOM.w, ROOM.h, 0.3]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
      {/* Parede da frente com vão de porta (duas metades) */}
      <mesh position={[ROOM.x - ROOM.w / 4 - 0.9, ROOM.h / 2, ROOM.z + ROOM.d / 2]} receiveShadow>
        <boxGeometry args={[ROOM.w / 2 - 1.2, ROOM.h, 0.3]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
      <mesh position={[ROOM.x + ROOM.w / 4 + 0.9, ROOM.h / 2, ROOM.z + ROOM.d / 2]} receiveShadow>
        <boxGeometry args={[ROOM.w / 2 - 1.2, ROOM.h, 0.3]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
      {/* Bandeira acima da porta */}
      <mesh position={[ROOM.x, ROOM.h - 1.2, ROOM.z + ROOM.d / 2]}>
        <boxGeometry args={[4.2, 2.4, 0.3]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />

      </mesh>

      {/* SAÍDA (porta verde brilhante) */}
      <group position={[EXIT_DOOR.x, 0, EXIT_DOOR.z]}>
        <mesh position={[0, 1.4, 0]}>
          <boxGeometry args={[3.4, 2.8, 0.12]} />
          <meshStandardMaterial color="#052e16" />
        </mesh>
        <mesh position={[0, 2.95, 0]}>
          <boxGeometry args={[3.9, 0.4, 0.2]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[0, 1.4, 0.1]}>
          <boxGeometry args={[2.6, 2.4, 0.05]} />
          <meshStandardMaterial color="#16a34a" emissive="#16a34a" emissiveIntensity={0.35} transparent opacity={0.35} />
        </mesh>
        {/* tapete de saída */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, -1.6]}>
          <planeGeometry args={[3.6, 3.2]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.3} />
        </mesh>
      </group>

      {/* IGREJA — santuário de alta qualidade (Divine Forge) */}
      {theme === 'church' && <ChurchSanctuary name={name} />}

      {/* BALCÃO / ATENDIMENTO — não existe na igreja */}
      {theme !== 'church' && (
        <group position={[ROOM.x, 0, ROOM.z - 3]}>
          <mesh castShadow position={[0, 0.55, 0]}>
            <boxGeometry args={[10.5, 1.1, 1.1]} />
            <meshStandardMaterial color={palette.counter} metalness={0.15} roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.13, 0]}>
            <boxGeometry args={[10.6, 0.08, 1.2]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.3} />
          </mesh>
          {/* Campainha de atendimento */}
          <group position={[3.1, 1.2, 0.15]}>
            <mesh castShadow position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.28, 0.34, 0.14, 16]} />
              <meshStandardMaterial color="#facc15" metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <sphereGeometry args={[0.12, 12, 10]} />
              <meshStandardMaterial color="#fde68a" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
          {/* Monitor do atendimento */}
          <group position={[-3.4, 1.18, 0.1]}>
            <mesh position={[0, 0.28, 0]}>
              <boxGeometry args={[1.05, 0.68, 0.08]} />
              <meshBasicMaterial color="#0ea5e9" />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[0.12, 0.18, 0.12]} />
              <meshStandardMaterial color="#334155" metalness={0.6} />
            </mesh>
          </group>
        </group>
      )}

      {/* PRATELEIRAS LATERAIS (loja) */}
      {(theme === 'shop' || theme === 'hotel') && (
        <>
          {[-1, 1].map((side) => (
            <group key={side} position={[ROOM.x + side * 9, 0, ROOM.z + 2.5]}>
              {[0.9, 2.0, 3.1].map((h) => (
                <mesh key={h} position={[0, h, 0]} castShadow>
                  <boxGeometry args={[1.7, 0.14, 8.5]} />
                  <meshStandardMaterial color="#8b5e3c" roughness={0.8} />
                </mesh>
              ))}
              {/* produtos nas prateleiras */}
              {[0.9, 2.0, 3.1].map((h) => (
                <group key={`p-${h}`}>
                  {[-3, -1.2, 0.6, 2.4].map((oz, i) => (
                    <mesh key={i} position={[0, h + 0.25, oz]} castShadow>
                      <boxGeometry args={[0.5, 0.5, 0.5]} />
                      <meshStandardMaterial color={['#ef4444', '#22c55e', '#3b82f6', '#f59e0b'][i % 4]} roughness={0.5} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          ))}
        </>
      )}

      {/* MESAS (restaurante / hotel) */}
      {(theme === 'restaurant' || theme === 'hotel') && (
        <>
          {[[-7, 4], [0, 5], [7, 4]].map(([ox, oz], i) => (
            <group key={i} position={[ROOM.x + ox, 0, ROOM.z + oz]}>
              <mesh castShadow position={[0, 0.75, 0]}><cylinderGeometry args={[1.5, 1.5, 0.12, 16]} /><meshStandardMaterial color="#e2e8f0" roughness={0.4} /></mesh>
              <mesh castShadow position={[0, 0.37, 0]}><cylinderGeometry args={[0.15, 0.2, 0.75, 10]} /><meshStandardMaterial color="#475569" metalness={0.5} /></mesh>
            </group>
          ))}
        </>
      )}

      {/* CADEIRAS — mesas, sala de espera e sofá */}
      {seatsForInterior(name, type)
        .filter((seat) => seat.kind === 'cadeira')
        .map((seat) => (
          <Chair key={seat.id} seat={seat} />
        ))}

      {/* BANCO (caixas eletrónicos) */}
      {theme === 'bank' && (
        <>
          {[-7, 0, 7].map((ox, i) => (
            <group key={i} position={[ROOM.x + ox, 0, ROOM.z - 7]}>
              <mesh castShadow position={[0, 0.8, 0]}><boxGeometry args={[2, 1.6, 0.9]} /><meshStandardMaterial color="#facc15" metalness={0.3} roughness={0.4} /></mesh>
              <mesh position={[0, 1.15, 0.47]}><boxGeometry args={[1.2, 0.6, 0.04]} /><meshBasicMaterial color="#38bdf8" /></mesh>
            </group>
          ))}
        </>
      )}

      {/* FÁBRICA (máquinas) */}
      {theme === 'factory' && (
        <>
          {[-7, 3].map((ox, i) => (
            <group key={i} position={[ROOM.x + ox, 0, ROOM.z + 1]}>
              <mesh castShadow position={[0, 1.2, 0]}><boxGeometry args={[3, 2.4, 3]} /><meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.35} /></mesh>
              <mesh position={[0, 2.5, 0]}><cylinderGeometry args={[0.3, 0.3, 1.4, 8]} /><meshStandardMaterial color="#64748b" metalness={0.7} /></mesh>
            </group>
          ))}
        </>
      )}

      {/* CASA: sofá, cama e TV */}
      {theme === 'house' && (
        <>
          <group position={[ROOM.x - 6, 0, ROOM.z + 5]}>
            <mesh castShadow position={[0, 0.5, 0]}><boxGeometry args={[4, 0.7, 1.6]} /><meshStandardMaterial color="#38bdf8" roughness={0.7} /></mesh>
            <mesh castShadow position={[0, 0.95, -0.65]}><boxGeometry args={[4, 0.9, 0.4]} /><meshStandardMaterial color="#0ea5e9" roughness={0.7} /></mesh>
          </group>
          <group position={[ROOM.x + 7, 0, ROOM.z - 4]}>
            <mesh castShadow position={[0, 0.45, 0]}><boxGeometry args={[2.2, 0.5, 3.6]} /><meshStandardMaterial color="#f8fafc" roughness={0.8} /></mesh>
            <mesh castShadow position={[0, 0.75, -0.8]}><boxGeometry args={[2.2, 0.6, 1]} /><meshStandardMaterial color="#e2e8f0" roughness={0.8} /></mesh>
          </group>
          {/* TV na parede */}
          <mesh position={[ROOM.x - ROOM.w / 2 + 0.25, 2.6, ROOM.z + 5]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[3, 1.7, 0.1]} />
            <meshStandardMaterial color="#020617" emissive="#22d3ee" emissiveIntensity={0.5} />
          </mesh>
        </>
      )}

      {/* CLIENTES/EMPREGADOS NPC — também falam contigo (na igreja são os fiéis) */}
      {theme !== 'church' && (
        <>
          <InteriorNpc x={ROOM.x - 6} z={ROOM.z + 2} color="#f472b6" speed={1.1} persona={NPC_PERSONAS[0]} />
          <InteriorNpc x={ROOM.x + 5} z={ROOM.z + 4} color="#38bdf8" speed={1.4} persona={NPC_PERSONAS[3]} />
          <InteriorNpc x={ROOM.x + 1} z={ROOM.z - 1} color="#a3e635" speed={0.9} persona={NPC_PERSONAS[6]} />

          {/* ATENDIMENTO — recepcionista fixo atrás do balcão */}
          <Receptionist name={receptionist.name} color={receptionist.color} greeting={receptionist.greeting} />

          {/* Placa do estabelecimento na parede do fundo */}
          <mesh position={[ROOM.x, ROOM.h - 0.9, ROOM.z - ROOM.d / 2 + 0.2]}>
            <boxGeometry args={[12, 1.2, 0.12]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.5} />
          </mesh>
        </>
      )}
    </group>
  );
}
