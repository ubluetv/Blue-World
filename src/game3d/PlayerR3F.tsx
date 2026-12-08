/**
 * PlayerR3F — personagem do jogador.
 * - Movimento: W/S andam, A/D viram o corpo (tanque) ou setas
 * - Correr (Shift), pular (Espaço), gravidade e chão
 * - Câmera em 3ª pessoa que segue sempre (a menos que esteja em 1ª pessoa)
 * - Animação procedural de pernas/braços conforme a velocidade
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { inputState, resetInputState } from './inputState';
import { computeBuildingSpecs } from './cityLayout';
import { OUTFIT_CATALOG, loadEquippedLocal } from './outfitCatalog';
import { worldBus, type BuildingMeta, type SeatInfo } from './worldBus';
import { sendMove } from '../net/initMultiplayer';
import { ROOM_ALL_BOXES, EXIT_DOOR, ROOM, seatsForInterior } from './interiorLayout';
import { CharacterModel, useLocalCharacterStyle, type CharacterMotion } from './CharacterModel';
import { PLAYER_SPAWN, buildRoute, nextWaypoint, locationById } from './worldMap';
import { useGame } from '../context/GameContext';
import { sound } from '../utils/audio';

const WALK_SPEED = 7;
const RUN_SPEED = 13;
const TURN_SPEED = 2.9;
const JUMP_FORCE = 9.5;
const GRAVITY = 22;

/** Altura do grupo raiz: o avatar (escalado) assenta os pés no chão. */
const GROUND_Y = 0.8;

/** O mundo é aberto: as seis cidades e o mato cabem com folga. */
const WORLD_LIMIT = 4200;

/** Altitude máxima de voo — praticamente sem limite para cima */
const FLIGHT_MAX_ALTITUDE = 12000;

const clampMap = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
const clampWorldX = (v: number) => clampMap(v, WORLD_LIMIT);
const clampWorldZ = (v: number) => clampMap(v, WORLD_LIMIT);

export function PlayerR3F({ onReady }: { onReady?: (mesh: THREE.Group) => void }) {
  const group = useRef<THREE.Group>(null!);
  const carBody = useRef<THREE.Group>(null!);
  const taxiSign = useRef<THREE.Mesh>(null!);
  const humanBody = useRef<THREE.Group>(null!);
  const gpsArrow = useRef<THREE.Group>(null!);
  const gpsTick = useRef(0);
  const camRig = useRef({ yaw: 0, pitch: 0.38, dist: 9, look: new THREE.Vector3() });
  const camUser = useRef(0); // timestamp do último controlo manual da câmara
  const planeBody = useRef<THREE.Group>(null!);
  const velocityY = useRef(0);
  const jumpY = useRef(0);
  const grounded = useRef(true);
  const facing = useRef(Math.PI); // virado para norte (para a cidade)
  const animTime = useRef(0);
  const lastFineAt = useRef(0);
  const stepTimer = useRef(0);
  const lastPaint = useRef('');
  const lastMoveSent = useRef(0);
  const wasSeated = useRef(false);
  const moveSpeed = useRef(0);
  const motion = useRef<CharacterMotion>({ moving: false, sprint: false, seated: false });
  const { camera } = useThree();
  const { cities, selectedCityId, player, citizenId }: any = useGame();
  const characterStyle = useLocalCharacterStyle(citizenId || player?.citizenId || 'anon');

  // Caixas de colisão + nomes dos prédios (para "Entrar na casa")
  const buildingData = useMemo(() => {
    const city = cities?.find((c: any) => c.id === selectedCityId) || cities?.[0];
    const specs = computeBuildingSpecs(city);
    const names = (city?.plots || []).map((p: any, i: number) => p.building?.name || p.building?.type || `Edifício ${i + 1}`);
    return { boxes: specs.map((s) => s.box), specs, names };
  }, [cities, selectedCityId]);
  const boxes = buildingData.boxes;

  // Outfit equipado → cores do avatar 3D em tempo real
  const equippedItems = useMemo(() => {
    const eq = player?.equipped || loadEquippedLocal();
    const find = (id: string | null | undefined) => (id ? OUTFIT_CATALOG.find((i) => i.id === id) : undefined);
    return {
      top: find((eq as any)?.top),
      bottom: find((eq as any)?.bottom),
      shoes: find((eq as any)?.shoes),
      hat: find((eq as any)?.hat),
      glasses: find((eq as any)?.glasses),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player?.equipped, player?.wardrobe]);

  // Cores do outfit equipado → passadas ao modelo partilhado
  const outfit = useMemo(
    () => ({
      topColor: equippedItems.top?.color,
      topEmissive: equippedItems.top?.emissive || null,
      bottomColor: equippedItems.bottom?.color,
      shoeColor: equippedItems.shoes?.color,
      hatColor: equippedItems.hat?.color || null,
      hatEmissive: equippedItems.hat?.emissive || null,
      glassesColor: equippedItems.glasses?.color || null,
      glassesEmissive: equippedItems.glasses?.emissive || null,
    }),
    [equippedItems]
  );

  // Teclado global — sempre escuta, sem depender de focus (com excessão de inputs)
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': inputState.forward = true; break;
        case 'KeyS': case 'ArrowDown': inputState.backward = true; break;
        case 'KeyA': case 'ArrowLeft': inputState.left = true; break;
        case 'KeyD': case 'ArrowRight': inputState.right = true; break;
        case 'Space': e.preventDefault(); inputState.jump = true; break;
        case 'ShiftLeft': case 'ShiftRight': inputState.sprint = true; break;
        case 'KeyE': case 'Enter': inputState.interact = true; break;
        case 'KeyQ': camRig.current.yaw += 0.08; break;
        case 'KeyR': camRig.current.yaw -= 0.08; break;
        case 'KeyC':
          {
            const t = camRig.current;
            t.pitch = t.pitch > 0.7 ? 0.45 : t.pitch + 0.25; // muda ângulo vertical
          }
          break;
      }
    };
    const handleUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': inputState.forward = false; break;
        case 'KeyS': case 'ArrowDown': inputState.backward = false; break;
        case 'KeyA': case 'ArrowLeft': inputState.left = false; break;
        case 'KeyD': case 'ArrowRight': inputState.right = false; break;
        case 'Space': inputState.jump = false; break;
        case 'ShiftLeft': case 'ShiftRight': inputState.sprint = false; break;
        case 'KeyE': inputState.interact = false; break;
      }
    };
    const handleBlur = () => resetInputState();
    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Orbita a câmera com arrastar do mouse
  useEffect(() => {
    const el = document.getElementById('bw-canvas-root');
    if (!el) return;
    let dragging = false;
    let lastX = 0, lastY = 0;
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button, input, textarea, a, select')) return;
      dragging = true; lastX = e.clientX; lastY = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      camUser.current = performance.now();
      camRig.current.yaw -= (e.clientX - lastX) * 0.007;
      camRig.current.pitch = Math.max(0.12, Math.min(1.25, camRig.current.pitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX; lastY = e.clientY;
    };
    const up = () => { dragging = false; };
    const wheel = (e: WheelEvent) => {
      camUser.current = performance.now();
      camRig.current.dist = Math.max(4.5, Math.min(24, camRig.current.dist + e.deltaY * 0.015));
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('wheel', wheel);
    };
  }, []);

  useEffect(() => { if (group.current) onReady?.(group.current); }, [onReady]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    animTime.current += dt;
    const g = group.current;
    if (!g) return;

    // Teleporte pendente (táxi / viagem)
    if (worldBus.teleport) {
      g.position.x = worldBus.teleport.x;
      g.position.z = worldBus.teleport.z;
      g.position.y = GROUND_Y;
      jumpY.current = 0;
      velocityY.current = 0;
      grounded.current = true;
      worldBus.teleport = null;
    }

    // ——— Cadeiras / sentar ———
    let nearSeat: SeatInfo | null = null;
    if (worldBus.interior.inside) {
      const seats = seatsForInterior(worldBus.interior.name, worldBus.interior.type);
      for (const seat of seats) {
        const d = Math.hypot(seat.x - g.position.x, seat.z - g.position.z);
        if (d < 2.3 && (!nearSeat || d < (nearSeat.dist ?? 99))) {
          nearSeat = { ...seat, dist: d };
        }
      }
    }
    // Se a cadeira desapareceu (mudou de interior), levanta.
    if (worldBus.seated && !nearSeat) {
      worldBus.seated = false;
      worldBus.seatId = null;
    }
    // Andar/pular também levanta da cadeira.
    if (worldBus.seated && (inputState.forward || inputState.backward || inputState.jump)) {
      worldBus.seated = false;
      worldBus.seatId = null;
    }
    const seated = worldBus.seated && !!nearSeat;
    if (seated && nearSeat) {
      g.position.x = nearSeat.x;
      g.position.z = nearSeat.z;
      facing.current = nearSeat.rot;
      g.rotation.y = nearSeat.rot;
      jumpY.current = 0;
      velocityY.current = 0;
      grounded.current = true;
    }
    // Ao levantar, o personagem sai para a frente da cadeira.
    if (wasSeated.current && !seated && nearSeat) {
      g.position.x = nearSeat.x + Math.sin(nearSeat.rot) * 1.05;
      g.position.z = nearSeat.z + Math.cos(nearSeat.rot) * 1.05;
    }
    wasSeated.current = seated;
    worldBus.nearSeat = nearSeat;

    const rig = camRig.current;
    const isDriving = worldBus.driving;
    const ride = worldBus.ride;
    const flight = worldBus.flight;
    const inFlight = flight.active;
    const analogMagnitude = Math.hypot(inputState.analogX, inputState.analogY);
    const analogMoving = inputState.analogActive && analogMagnitude > 0.06;
    const sprint = inputState.sprint || (analogMoving && analogMagnitude > 0.82);
    // Cumprimento: para durante uns instantes; depois pode andar e falar.
    const conversationLock = !!worldBus.conversation.npcId && performance.now() < worldBus.conversation.lockedUntil;
    // Colisão ativa: cidade OU interior
    const activeBoxes = worldBus.interior.inside ? ROOM_ALL_BOXES : boxes;

    // ——— MODO DE VOO (Aeroporto da Blue City) ———
    if (inFlight) {
      // Controlos: W/S = manche (acelerar/desacelerar), A/D = guinada, Espaço = subir, Ctrl = descer
      const turn = (inputState.left ? 1 : 0) - (inputState.right ? 1 : 0);
      flight.bank += (turn * 0.9 - flight.bank) * Math.min(1, dt * 3);
      rig.yaw += turn * dt * 0.85;

      const throttle = (inputState.forward ? 1 : 0) - (inputState.backward ? 1 : 0);
      flight.speed = Math.max(0, Math.min(180, flight.speed + throttle * dt * 42));

      // Altitude — sem limite superior prático
      if (inputState.jump) flight.targetAltitude = Math.min(FLIGHT_MAX_ALTITUDE, flight.targetAltitude + dt * 110);
      if (inputState.sprint) flight.targetAltitude = Math.max(12, flight.targetAltitude - dt * 110);
      flight.altitude += (flight.targetAltitude - flight.altitude) * Math.min(1, dt * 1.6);

      // Movimento no plano horizontal
      const fx = Math.sin(rig.yaw);
      const fz = Math.cos(rig.yaw);
      g.position.x += fx * flight.speed * dt;
      g.position.z += fz * flight.speed * dt;
      g.position.y = flight.altitude;
      facing.current = rig.yaw;
      g.rotation.y = rig.yaw;
      g.rotation.z = -flight.bank * 0.35;
      g.rotation.x = -0.08;

      // Tempo de voo
      flight.remaining -= dt;
      if (flight.remaining <= 0) {
        flight.targetAltitude = 0;
        if (flight.altitude < 4) {
          flight.active = false;
          flight.landed = true;
          flight.altitude = 0;
        }
      }

      // Câmara atrás e acima da nave
      const camDist = 34;
      const desiredFX = g.position.x - Math.sin(rig.yaw) * camDist;
      const desiredFZ = g.position.z - Math.cos(rig.yaw) * camDist;
      const desiredFY = flight.altitude + 12;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredFX, dt * 3);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredFY, dt * 3);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredFZ, dt * 3);
      rig.look.lerp(new THREE.Vector3(g.position.x, flight.altitude + 1, g.position.z), dt * 6);
      camera.lookAt(rig.look);

      worldBus.playerX = g.position.x;
      worldBus.playerZ = g.position.z;
      worldBus.playerRot = facing.current;

      if (planeBody.current) planeBody.current.visible = true;
      if (humanBody.current) humanBody.current.visible = false;
      if (carBody.current) carBody.current.visible = false;
      if (gpsArrow.current) gpsArrow.current.visible = false;
      return; // sai do loop normal (sem gravidade nem colisão)
    }

    // Reset da inclinação ao sair do voo
    g.rotation.z = 0;
    g.rotation.x = 0;

    // ——— Viagem de táxi (conduzida até ao destino) ———
    if (ride.active) {
      ride.t = Math.min(ride.dur, ride.t + dt);
      const k = ride.dur > 0 ? ride.t / ride.dur : 1;
      const e = k * k * (3 - 2 * k); // aceleração/desaceleração suave
      g.position.x = ride.fromX + (ride.toX - ride.fromX) * e;
      g.position.z = ride.fromZ + (ride.toZ - ride.fromZ) * e;
      g.position.y = GROUND_Y;
      const ang = Math.atan2(ride.toX - ride.fromX, ride.toZ - ride.fromZ);
      facing.current = ang;
      g.rotation.y = ang;
      if (k >= 1) {
        const cb = ride.onArrive;
        ride.active = false;
        ride.onArrive = undefined;
        cb?.();
      }
    }

    // ——— Controlos de caminhada ———
    // Teclado: W/S andam, A/D viram. Telemóvel: joystick analógico suave,
    // relativo à câmara; a personagem roda e acelera gradualmente.
    const locked = seated || conversationLock;
    const forwardInput = locked ? 0 : (inputState.forward ? 1 : 0) - (inputState.backward ? 1 : 0);
    const turnInput = locked ? 0 : (inputState.left ? 1 : 0) - (inputState.right ? 1 : 0);
    let moving = forwardInput !== 0 && !ride.active && !seated;

    if (!ride.active) {
      let targetSpeed = 0;
      const useAnalog = analogMoving && !locked;

      if (useAnalog) {
        // Câmara olha do ponto atrás do jogador para ele; o "frente" no ecrã
        // é a direção da câmara projetada no chão.
        const fwdX = -Math.sin(rig.yaw);
        const fwdZ = -Math.cos(rig.yaw);
        const rightX = fwdZ;
        const rightZ = -fwdX;
        let dirX = fwdX * inputState.analogY + rightX * inputState.analogX;
        let dirZ = fwdZ * inputState.analogY + rightZ * inputState.analogX;
        const dirLen = Math.hypot(dirX, dirZ);
        if (dirLen > 0.001) {
          dirX /= dirLen;
          dirZ /= dirLen;
          const desired = Math.atan2(dirX, dirZ);
          const diff = ((desired - facing.current + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          facing.current += diff * Math.min(1, dt * 12);
          const base = isDriving ? 24 : sprint ? RUN_SPEED : WALK_SPEED;
          targetSpeed = base * analogMagnitude;
        }
      } else {
        // O corpo vira com A/D — a câmara acompanha a nova direção
        if (turnInput !== 0) {
          facing.current += turnInput * (isDriving ? 3.3 : TURN_SPEED) * dt;
        }
        targetSpeed = forwardInput !== 0
          ? (isDriving ? 24 : sprint ? RUN_SPEED : WALK_SPEED) * (forwardInput < 0 ? 0.55 : 1) * forwardInput
          : 0;
      }

      // Aceleração / travagem suave — o personagem não para nem arranca
      // instantaneamente, o que dá peso e fluidez ao movimento.
      moveSpeed.current = THREE.MathUtils.lerp(
        moveSpeed.current,
        targetSpeed,
        Math.min(1, dt * (targetSpeed !== 0 ? 5.5 : 9))
      );
      const speed = moveSpeed.current;
      moving = !seated && !ride.active && Math.abs(speed) > 0.35;

      if (Math.abs(speed) > 0.02) {
        const dx = Math.sin(facing.current) * speed * dt;
        const dz = Math.cos(facing.current) * speed * dt;

        // Colisão por eixo (raio do player 0.5) contra prédios
        const R = 0.5;
        let hitWall = false;
        let nx = worldBus.interior.inside ? g.position.x + dx : clampWorldX(g.position.x + dx);
        for (const b of activeBoxes) {
          if (nx + R > b.minX && nx - R < b.maxX && g.position.z + R > b.minZ && g.position.z - R < b.maxZ) {
            nx = dx > 0 ? b.minX - R : b.maxX + R;
            hitWall = true;
          }
        }
        g.position.x = nx;
        let nz = worldBus.interior.inside ? g.position.z + dz : clampWorldZ(g.position.z + dz);
        for (const b of activeBoxes) {
          if (g.position.x + R > b.minX && g.position.x - R < b.maxX && nz + R > b.minZ && nz - R < b.maxZ) {
            nz = dz > 0 ? b.minZ - R : b.maxZ + R;
            hitWall = true;
          }
        }
        g.position.z = nz;

        // 🚨 Multas por má condução (colidir a conduzir)
        if (hitWall && isDriving) {
          const now = performance.now();
          if (now - lastFineAt.current > 7000) {
            lastFineAt.current = now;
            worldBus.onFine?.(30 + Math.floor(Math.random() * 50), 'Condução perigosa (colisão)');
          }
        }
      }

      g.rotation.y = facing.current;
    }

    // Pulo + gravidade (não pula a conduzir, em viagem, sentado ou a cumprimentar)
    if (inputState.jump && grounded.current && !isDriving && !ride.active && !seated && !conversationLock) {
      velocityY.current = JUMP_FORCE;
      grounded.current = false;
    }
    if (!grounded.current) {
      velocityY.current -= GRAVITY * dt;
      jumpY.current += velocityY.current * dt;
      if (jumpY.current <= 0) {
        jumpY.current = 0;
        velocityY.current = 0;
        grounded.current = true;
      }
    }
    g.position.y = GROUND_Y + jumpY.current;

    // 🚶 Massa corporal: andar/correr ganha forma física (desbloqueia itens).
    if (moving && !isDriving && !ride.active) {
      worldBus.distanceWalked += Math.abs(moveSpeed.current) * dt;
      worldBus.bodyMass = Math.min(100, worldBus.bodyMass + Math.abs(moveSpeed.current) * dt * 0.06);
    }

    // O modelo partilhado anima pernas/braços/corpo a partir deste estado.
    motion.current.moving = moving;
    motion.current.sprint = sprint;
    motion.current.seated = seated;

    // ——— Passos (som) ———
    if (moving && !isDriving && !ride.active && !seated) {
      stepTimer.current -= dt;
      if (stepTimer.current <= 0) {
        stepTimer.current = sprint ? 0.28 : 0.42;
        // o mato é terra, a cidade é asfalto
        const inForest = g.position.z > 190;
        sound.playFootstep(inForest ? 'terra' : 'asfalto');
      }
    } else {
      stepTimer.current = 0;
    }
    const baseY = GROUND_Y + jumpY.current;

    // Câmera em 3ª pessoa sempre suave + clamp para nunca entrar nos prédios
    const inside = worldBus.interior.inside;
    // Nos bancos da igreja, uma câmera lateral no corredor mostra o jogador e o altar.
    const cinematicSeat = seated && nearSeat?.kind === 'banco';
    // Sentado: câmera mais perto e mais alta para ver por cima do espaldar do banco.
    const jitterless = inside ? (seated ? 3.4 : 4.8) : Math.max(4.5, rig.dist);
    const seatedLift = seated ? 1.5 : 0;

    // ——— A câmara cola-se atrás do personagem (facing + π) ———
    // Enquanto o jogador não arrastar o rato, acompanha sempre a direção do corpo.
    // Com o joystick, a câmara fica estável para o polegar não fazer o cidadão
    // andar em círculos; volta a alinhar quando largas a alavanca.
    if (!inside && !ride.active && !analogMoving) {
      const sinceUser = performance.now() - camUser.current;
      if (sinceUser > 1200) {
        const targetYaw = facing.current + Math.PI;
        const diff = ((targetYaw - rig.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        rig.yaw += diff * Math.min(1, dt * 3.6);
      }
    }

    let desiredX = g.position.x + Math.sin(rig.yaw) * Math.cos(rig.pitch) * jitterless;
    let desiredY = baseY + Math.sin(rig.pitch) * jitterless + 1.35 + seatedLift;
    let desiredZ = g.position.z + Math.cos(rig.yaw) * Math.cos(rig.pitch) * jitterless;

    if (cinematicSeat && nearSeat) {
      const fwdX = Math.sin(nearSeat.rot);
      const fwdZ = Math.cos(nearSeat.rot);
      const rightX = Math.cos(nearSeat.rot);
      const rightZ = -Math.sin(nearSeat.rot);
      desiredX = g.position.x + rightX * 2.3 + fwdX * 0.15;
      desiredZ = g.position.z + rightZ * 2.3 + fwdZ * 0.15;
      desiredY = baseY + 1.9;
    }

    if (inside) {
      // Dentro da sala: nunca sai das paredes nem do teto
      const pad = 1.4;
      desiredX = Math.max(ROOM.x - ROOM.w / 2 + pad, Math.min(ROOM.x + ROOM.w / 2 - pad, desiredX));
      desiredZ = Math.max(ROOM.z - ROOM.d / 2 + pad, Math.min(ROOM.z + ROOM.d / 2 - pad, desiredZ));
      desiredY = Math.max(2.2, Math.min(ROOM.h - 1.2, desiredY));
    }

    // Se o punto da câmera cair dentro de um prédio empurrado para fora
    for (const b of activeBoxes) {
      const pad = 1.2;
      if (desiredX > b.minX - pad && desiredX < b.maxX + pad && desiredZ > b.minZ - pad && desiredZ < b.maxZ + pad) {
        // deslocamento para o lado mais próximo fora do box
        const dL = Math.abs(desiredX - (b.minX - pad));
        const dR = Math.abs((b.maxX + pad) - desiredX);
        const dN = Math.abs(desiredZ - (b.minZ - pad));
        const dS = Math.abs((b.maxZ + pad) - desiredZ);
        const min = Math.min(dL, dR, dN, dS);
        if (min === dL) desiredX = b.minX - pad;
        else if (min === dR) desiredX = b.maxX + pad;
        else if (min === dN) desiredZ = b.minZ - pad;
        else desiredZ = b.maxZ + pad;
      }
    }
    desiredX = worldBus.interior.inside ? desiredX : clampWorldX(desiredX);
    desiredZ = worldBus.interior.inside ? desiredZ : clampWorldZ(desiredZ);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, dt * 8);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, dt * 8);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, dt * 8);
    // Sentado, o olhar vai para a frente (altar/palco) e não para a nuca.
    rig.look.lerp(
      cinematicSeat && nearSeat
        ? new THREE.Vector3(g.position.x, baseY + 1.15, g.position.z)
        : seated
          ? new THREE.Vector3(g.position.x, baseY + 1.45, g.position.z - 2.4)
          : new THREE.Vector3(g.position.x, baseY + 1.0, g.position.z),
      dt * 10
    );
    camera.lookAt(rig.look);

    // Visibilidade: a pé vs a conduzir (ou em viagem de táxi)
    const inVehicle = isDriving || ride.active;
    if (carBody.current) {
      carBody.current.visible = inVehicle;
      // Cor/forma do carro: táxi da viagem ou modelo comprado
      const kind = ride.active ? '' : (worldBus.ownedCar?.kind || '');
      const sxz = kind.includes('suv') ? 1.1 : kind.includes('van') ? 1.16 : kind.includes('sport') ? 1.02 : 1;
      const sy = kind.includes('suv') ? 1.14 : kind.includes('van') ? 1.28 : kind.includes('sport') ? 0.9 : 1;
      carBody.current.scale.set(sxz, sy, kind.includes('van') ? 1.12 : kind.includes('hatch') ? 0.94 : 1);
      if (lastPaint.current !== worldBus.carColor) {
        lastPaint.current = worldBus.carColor;
        carBody.current.traverse((o: any) => {
          if (o.material?.userData?.paint) o.material.color.set(worldBus.carColor || '#22d3ee');
        });
      }
    }
    if (humanBody.current) humanBody.current.visible = !inVehicle;
    if (taxiSign.current) taxiSign.current.visible = !!ride.active;

    // Sincroniza o carro conduzido (CarLayer deixa de o mover)
    if (isDriving && worldBus.drivenCarIndex >= 0 && worldBus.cars[worldBus.drivenCarIndex]) {
      const c = worldBus.cars[worldBus.drivenCarIndex];
      c.x = g.position.x; c.z = g.position.z; c.rot = facing.current;
    }

    // Próximo prédio (para 🚪 Entrar) — só fora de interiores
    let nearB: BuildingMeta | null = null;
    if (!worldBus.interior.inside) {
      buildingData.specs.forEach((s, i) => {
        const d = Math.hypot(s.pos[0] - g.position.x, s.pos[2] - g.position.z);
        if (d < 10 && (!nearB || d < nearB.dist)) {
          nearB = {
            name: buildingData.names[i] || 'Edifício',
            dist: d,
            type: s.type,
            owned: s.owned,
            plotId: s.plotId ?? null,
          };
        }
      });
    }

    // Próximo carro (para 🔑 Subir) — só fora de interiores
    let nearC = null as any;
    if (!isDriving && !worldBus.interior.inside) {
      worldBus.cars.forEach((c) => {
        const d = Math.hypot(c.x - g.position.x, c.z - g.position.z);
        if (d < 8 && (!nearC || d < nearC.d)) nearC = { car: c, d };
      });
    }

    // Porta de saída do interior
    if (worldBus.interior.inside) {
      const dExit = Math.hypot(EXIT_DOOR.x - g.position.x, EXIT_DOOR.z - g.position.z);
      worldBus.nearExit = dExit < EXIT_DOOR.radius;
    } else {
      worldBus.nearExit = false;
    }

    worldBus.playerX = g.position.x;
    worldBus.playerZ = g.position.z;
    worldBus.playerRot = facing.current;
    worldBus.nearestBuilding = nearB;
    worldBus.nearestCar = nearC ? nearC.car : null;

    // ——— GPS: rota, próximo ponto e distância até ao destino ———
    const wpId = worldBus.waypointLocationId;
    const target = wpId ? locationById(wpId) : undefined;
    if (target) {
      gpsTick.current += 1;
      if (gpsTick.current % 6 === 0) {
        // recalcula a rota a cada ~6 frames (evita alocações por frame)
        const route = buildRoute({ x: g.position.x, z: g.position.z }, { x: target.x, z: target.z });
        worldBus.route = route;
        worldBus.nextPoint = nextWaypoint(route, g.position.x, g.position.z);
      }
      worldBus.distanceToTarget = Math.hypot(target.x - g.position.x, target.z - g.position.z);
    } else {
      worldBus.route = [];
      worldBus.nextPoint = null;
      worldBus.distanceToTarget = 0;
    }

    // Seta flutuante que aponta para o destino — usa a direção do MUNDO diretamente.
    const np = worldBus.nextPoint;
    if (gpsArrow.current) {
      if (np && !worldBus.interior.inside) {
        gpsArrow.current.visible = true;
        const ang = Math.atan2(np.x - g.position.x, np.z - g.position.z);
        gpsArrow.current.rotation.y = ang - facing.current;
        gpsArrow.current.position.y = 2.9 + Math.sin(animTime.current * 3.2) * 0.12;
      } else {
        gpsArrow.current.visible = false;
      }
    }

    // Hook de debug
    (window as any).__bwPlayer = {
      x: g.position.x, z: g.position.z, y: baseY, rot: facing.current, moving, driving: isDriving,
    };

    // Sincronização multijogador (throttle ~8 Hz) — o telemóvel usa a mesma
    // identidade e os outros cidadãos vêem o jogador a andar.
    const nowMs = performance.now();
    if (nowMs - lastMoveSent.current > 120) {
      lastMoveSent.current = nowMs;
      sendMove(
        g.position.x,
        g.position.z,
        facing.current,
        seated ? 'sit' : isDriving ? 'driving' : worldBus.interior.inside ? 'interior' : sprint && moving ? 'run' : 'walk',
        citizenId || player?.citizenId || 'anon',
        selectedCityId
      );
    }    (window as any).__bwCamera = {
      x: camera.position.x, y: camera.position.y, z: camera.position.z,
      yaw: rig.yaw, facing: facing.current, dist: jitterless,
    };
    (window as any).__bwBus = worldBus;
    (window as any).__bwTeleport = (x: number, z: number) => { worldBus.teleport = { x, z }; };
  });

  return (
    <group ref={group} position={[PLAYER_SPAWN.x, GROUND_Y, PLAYER_SPAWN.z]}>
      {/* ——— MODO A PÉ — avatar do Character Forge (rosto único) ——— */}
      <group ref={humanBody}>
        <CharacterModel
          seed={citizenId || player?.citizenId || 'anon'}
          name={player?.name}
          style={characterStyle}
          outfit={outfit}
          motionRef={motion}
          scale={0.56}
        />
      </group>

      {/* ——— MODO CONDUÇÃO (carro do jogador, detalhado) ——— */}
      <group ref={carBody} visible={false} position={[0, -0.74, 0]}>
        <mesh castShadow position={[0, 0.38, 0]}>
          <boxGeometry args={[1.95, 0.55, 4.1]} />
          <meshStandardMaterial userData={{ paint: true }} color={worldBus.carColor || '#22d3ee'} metalness={0.65} roughness={0.25} />
        </mesh>
        <mesh castShadow position={[0, 0.52, 1.55]}>
          <boxGeometry args={[1.85, 0.28, 1.0]} />
          <meshStandardMaterial userData={{ paint: true }} color={worldBus.carColor || '#22d3ee'} metalness={0.6} roughness={0.28} />
        </mesh>
        <mesh castShadow position={[0, 0.92, -0.15]}>
          <boxGeometry args={[1.65, 0.62, 2.1]} />
          <meshStandardMaterial color="#38bdf8" metalness={0.85} roughness={0.08} transparent opacity={0.55} />
        </mesh>
        <mesh castShadow position={[0, 1.24, -0.15]}>
          <boxGeometry args={[1.68, 0.06, 2.15]} />
          <meshStandardMaterial userData={{ paint: true }} color={worldBus.carColor || '#22d3ee'} metalness={0.5} roughness={0.35} />
        </mesh>
        {/* Sinal de TÁXI (visível durante a viagem) */}
        <mesh ref={taxiSign} visible={false} position={[0, 1.42, -0.15]}>
          <boxGeometry args={[0.62, 0.2, 0.32]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        <mesh position={[-0.65, 0.4, 2.06]}><boxGeometry args={[0.4, 0.18, 0.04]} /><meshBasicMaterial color="#fef9c3" /></mesh>
        <mesh position={[0.65, 0.4, 2.06]}><boxGeometry args={[0.4, 0.18, 0.04]} /><meshBasicMaterial color="#fef9c3" /></mesh>
        <mesh position={[-0.65, 0.42, -2.06]}><boxGeometry args={[0.38, 0.16, 0.04]} /><meshBasicMaterial color="#ef4444" /></mesh>
        <mesh position={[0.65, 0.42, -2.06]}><boxGeometry args={[0.38, 0.16, 0.04]} /><meshBasicMaterial color="#ef4444" /></mesh>
        {[[-0.95, 1.25], [0.95, 1.25], [-0.95, -1.25], [0.95, -1.25]].map(([wx, wz], wi) => (
          <mesh key={wi} castShadow position={[wx, 0.22, wz]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.28, 0.28, 0.22, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.3} roughness={0.7} />
          </mesh>
        ))}
        {/* Detalhes premium */}
        <mesh position={[0, 0.3, 2.08]}>
          <boxGeometry args={[0.98, 0.16, 0.04]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`pm-${side}`} castShadow position={[side * 1.02, 0.95, 0.45]}>
            <boxGeometry args={[0.16, 0.1, 0.2]} />
            <meshStandardMaterial userData={{ paint: true }} color={worldBus.carColor || '#22d3ee'} metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 0.3, -2.1]}>
          <boxGeometry args={[0.46, 0.14, 0.03]} />
          <meshStandardMaterial color="#e2e8f0" emissive="#94a3b8" emissiveIntensity={0.2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <planeGeometry args={[1.9, 4.1]} />
          <meshBasicMaterial color={worldBus.carColor || '#22d3ee'} transparent opacity={0.14} toneMapped={false} />
        </mesh>
      </group>

      {/* Seta de GPS — aponta para o destino da missão */}
      <group ref={gpsArrow} position={[0, 2.75, 0]} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.3, 0.85, 4]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <sphereGeometry args={[0.16, 10, 8]} />
          <meshBasicMaterial color="#67e8f9" toneMapped={false} />
        </mesh>
      </group>

      {/* ——— MODO VOO (nave do Aeroporto da Blue City) ——— */}
      <group ref={planeBody} visible={false} position={[0, 0.8, 0]}>
        {/* Fuselagem */}
        <mesh castShadow position={[0, 0, 0]}>
          <cylinderGeometry args={[0.95, 0.55, 15, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh castShadow position={[0, 0, 7.6]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.55, 2.4, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh castShadow position={[0, 0.5, -5.6]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.9, 3.2, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.32} />
        </mesh>
        {/* Cockpit */}
        <mesh castShadow position={[0, 0.78, 4.4]}>
          <sphereGeometry args={[0.72, 14, 10]} />
          <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.08} transparent opacity={0.72} />
        </mesh>
        {/* Asas */}
        <mesh castShadow position={[0, 0.1, 0.4]} rotation={[0, 0, 0]}>
          <boxGeometry args={[21, 0.36, 3.6]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Estabilizadores */}
        <mesh castShadow position={[0, 0.6, -6.4]}>
          <boxGeometry args={[7.4, 0.26, 1.9]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.45} />
        </mesh>
        {/* Motores */}
        {[-3.6, 3.6].map((ex, i) => (
          <group key={i} position={[ex, -0.35, 1.6]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.62, 0.62, 2.6, 12]} />
              <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 1.4]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.5, 0.5, 10]} />
              <meshBasicMaterial color="#94a3b8" transparent opacity={0.55} />
            </mesh>
          </group>
        ))}
        {/* Faixa dasолетica Blue */}
        <mesh position={[0, 0.05, 0.4]}>
          <boxGeometry args={[21.1, 0.42, 0.6]} />
          <meshStandardMaterial color="#0ea5e9" emissive="#0ea5e9" emissiveIntensity={0.5} metalness={0.4} roughness={0.4} />
        </mesh>
        {/* luzes de navegação */}
        <mesh position={[-10.6, 0.1, 0.4]}>
          <sphereGeometry args={[0.22, 8, 6]} />
          <meshBasicMaterial color="#ef4444" toneMapped={false} />
        </mesh>
        <mesh position={[10.6, 0.1, 0.4]}>
          <sphereGeometry args={[0.22, 8, 6]} />
          <meshBasicMaterial color="#22c55e" toneMapped={false} />
        </mesh>
      </group>

      {/* Aura de presença */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.775, 0]}>
        <circleGeometry args={[0.8, 32]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.22} />
      </mesh>
      {/* Mira direcional */}
      <mesh position={[0, -0.7, 1.15]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.16, 0.5, 8]} />
        <meshBasicMaterial color="#f472b6" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}
