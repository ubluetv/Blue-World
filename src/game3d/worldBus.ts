/**
 * worldBus — ponte leve (fora do React) entre o loop 3D (PlayerR3F/CarLayer)
 * e a UI (ActionDock, minimapa, minimapa, modais). Evita re-renders: tudo é mutável.
 */
export type WorldCar = {
  id: string;
  x: number;
  z: number;
  rot: number;
  color: string;
  kind?: string;
  /** carro estacionado (pode ser roubado) */
  parked?: boolean;
  /** tem alarme / bloqueio — roubo dá nível de procura maior */
  locked?: boolean;
  /** já foi roubado por um jogador */
  stolen?: boolean;
};

/** Perseguição policial — ativa quando alguém rouba um carro. */
export type PoliceState = {
  active: boolean;
  x: number;
  z: number;
  rot: number;
  wantedLevel: number; // 1..5
  distance: number;
  chaseSeconds: number;
  caught: boolean;
  sirenPhase: number;
};

type RideState = {
  active: boolean;
  t: number;
  dur: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  color: string;
  onArrive?: () => void;
};

/** NPC próximo que quer conversar */
export type NearbyNpc = {
  id: string;
  name: string;
  profession: string;
  greeting: string;
  x: number;
  z: number;
  dist: number;
  /** já-lhe foi mostrada a saudação */
  greeted: boolean;
  color: string;
};

export type BuildingMeta = {
  name: string;
  dist: number;
  type: string;
  owned: boolean;
  plotId: string | null;
};

/** Cadeira/sofá onde o jogador se pode sentar. */
export type SeatInfo = {
  id: string;
  x: number;
  z: number;
  /** direção para onde o personagem fica virado */
  rot: number;
  label: string;
  kind: 'cadeira' | 'sofa' | 'banco';
  dist?: number;
};

type WorldBusState = {
  playerX: number;
  playerZ: number;
  playerRot: number;
  /** prédio mais próximo (nome, distância e metadados) */
  nearestBuilding: BuildingMeta | null;
  /** carro mais próximo para entrar */
  nearestCar: WorldCar | null;
  /** todos os carros (escritos por CarLayer, lidos por PlayerR3F/UI) */
  cars: WorldCar[];
  /** índice do carro conduzido pelo jogador (-1 = nenhum) */
  drivenCarIndex: number;
  /** estado de condução */
  driving: boolean;
  carColor: string;
  /** teleporte pendente (Táxi / entrar numa casa) — consumido pelo PlayerR3F */
  teleport: { x: number; z: number } | null;
  /** Interior 3D (andar dentro de casa/loja) */
  interior: {
    inside: boolean;
    name: string;
    type: string;
    owned: boolean;
    plotId: string | null;
    returnX: number;
    returnZ: number;
  };
  /** Perto da porta de saída (quando dentro) */
  nearExit: boolean;
  /** Cadeira/sofá mais próximo (quando dentro) */
  nearSeat: SeatInfo | null;
  /** O jogador está sentado */
  seated: boolean;
  seatId: string | null;
  /** Viagem de táxi (conduzida, FPS) */
  ride: RideState;
  /** Carro comprado (null = não possui) */
  ownedCar: { id: string; name: string; color: string; kind: string } | null;
  /** Perseguição policial (roubo de carro) */
  police: PoliceState;
  /** Conversa com o atendente: pergunta do jogador + resposta */
  reception: {
    question: string;
    answer: string;
    speaking: boolean;
    version: number;
  };
  /** O atendente aproxima-se do jogador ao entrar */
  receptionApproach: boolean;
  /** Corrida de carros ativa */
  race: {
    active: boolean;
    finished: boolean;
    trackId: string;
    lap: number;
    totalLaps: number;
    checkpoint: number;
    startTime: number;
    elapsed: number;
    position: number;
    prizeBC: number;
  };
  /** Táxi a caminho do jogador (antes da viagem) */
  taxiPickup: {
    active: boolean;
    x: number;
    z: number;
    rot: number;
    arrived: boolean;
    targetX: number;
    targetZ: number;
  };
  /** Massa corporal / forma física do cidadão (0..100) */
  bodyMass: number;
  distanceWalked: number;
  /** Efeito de celebração ativo (partículas brilhantes) */
  celebration: {
    active: boolean;
    color: string;
    label: string;
    until: number;
  };
  /** Callback de multa (ligado pelo React) */
  onFine?: (amount: number, reason: string) => void;
  /** Callback de fim de corrida (ligado pelo React) */
  onRaceFinish?: (position: number, prizeBC: number) => void;

  // ——— Missões / GPS ———
  /** missão ativa (id) e objetivo ativo (índice) */
  missionId: string | null;
  objectiveIndex: number;
  /** destino atual da missão (id de localização) */
  waypointLocationId: string | null;
  /** pontos da rota atual (para minimapa e seta 3D) */
  route: { x: number; z: number }[];
  /** próxima posição a seguir (para a seta 3D) */
  nextPoint: { x: number; z: number } | null;
  /** distância restante até ao destino, em metros */
  distanceToTarget: number;
  /** progresso 0..1 da rota */
  routeProgress: number;

  // ——— NPCs sociais ———
  /** NPC mais próximo que quer conversar */
  nearbyNpc: NearbyNpc | null;
  /** histórico curto de conversas */
  lastNpcId: string | null;
  /** Conversa aberta — o NPC para e o jogador fica parado a respirar. */
  conversation: {
    open: boolean;
    npcId: string | null;
    name: string;
    /** posição do NPC no mundo (para o jogador se virar para ele) */
    x: number;
    z: number;
    startedAt: number;
    /** pequena pausa de cumprimento; depois pode andar e falar */
    lockedUntil: number;
  };

  // ——— Voo (Aeroporto da Blue City) ———
  flight: {
    active: boolean;
    /** altitude atual (metros) */
    altitude: number;
    /** velocidade de cruzeiro */
    speed: number;
    /** inclinação da nave */
    bank: number;
    /** altitude de cruzeiro desejada */
    targetAltitude: number;
    /** destino do voo */
    destX: number;
    destZ: number;
    /** tempo restante de voo */
    remaining: number;
    /**已经把 o jogador landed? */
    landed: boolean;
  };

  // ——— Profissões jogáveis ———
  profession: {
    id: 'taxista' | 'estafeta' | 'comerciante' | null;
    passenger: {
      id: string;
      name: string;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      destination: string;
      distance: number;
      fare: number;
      progress: number;
      state: 'esperando' | 'a bordo' | 'entregue';
    } | null;
    /** passageiro a fazer sinal (para apanhar) */
    hailing: { name: string; x: number; z: number; dest: string } | null;
    delivery: {
      id: string;
      item: string;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      destination: string;
      reward: number;
      progress: number;
      state: 'recolhida' | 'entregue';
    } | null;
    stall: {
      id: string;
      x: number;
      z: number;
      product: string;
      price: number;
      stock: number;
      sold: number;
      earnings: number;
      customers: number;
    } | null;
  };
};

export const worldBus: WorldBusState = {
  playerX: 0,
  playerZ: 258,
  playerRot: 0,
  nearestBuilding: null,
  nearestCar: null,
  cars: [],
  drivenCarIndex: -1,
  driving: false,
  carColor: '#22d3ee',
  teleport: null,
  interior: { inside: false, name: '', type: 'residence', owned: false, plotId: null, returnX: 0, returnZ: 12 },
  nearExit: false,
  nearSeat: null,
  seated: false,
  seatId: null,
  ride: { active: false, t: 0, dur: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0, color: '#facc15' },
  ownedCar: null,
  police: {
    active: false,
    x: 0,
    z: 0,
    rot: 0,
    wantedLevel: 0,
    distance: 0,
    chaseSeconds: 0,
    caught: false,
    sirenPhase: 0,
  },
  reception: { question: '', answer: '', speaking: false, version: 0 },
  receptionApproach: false,
  race: {
    active: false,
    finished: false,
    trackId: 'blue-circuit',
    lap: 0,
    totalLaps: 2,
    checkpoint: 0,
    startTime: 0,
    elapsed: 0,
    position: 1,
    prizeBC: 8000,
  },
  taxiPickup: {
    active: false,
    x: 0,
    z: 0,
    rot: 0,
    arrived: false,
    targetX: 0,
    targetZ: 0,
  },
  bodyMass: 50,
  distanceWalked: 0,
  celebration: { active: false, color: '#facc15', label: '', until: 0 },

  missionId: null,
  objectiveIndex: 0,
  waypointLocationId: null,
  route: [],
  nextPoint: null,
  distanceToTarget: 0,
  routeProgress: 0,

  nearbyNpc: null,
  lastNpcId: null,
  conversation: { open: false, npcId: null, name: '', x: 0, z: 0, startedAt: 0, lockedUntil: 0 },

  flight: {
    active: false,
    altitude: 0,
    speed: 0,
    bank: 0,
    targetAltitude: 0,
    destX: 0,
    destZ: 0,
    remaining: 0,
    landed: false,
  },

  profession: {
    id: null,
    passenger: null,
    hailing: null,
    delivery: null,
    stall: null,
  },
};

/** Inicia uma viagem de táxi conduzida (o jogador vê o percurso) */
export function startRide(toX: number, toZ: number, dur: number, onArrive: () => void, color = '#facc15') {
  worldBus.ride = {
    active: true, t: 0, dur,
    fromX: worldBus.playerX, fromZ: worldBus.playerZ,
    toX, toZ, color, onArrive,
  };
}

export const INTERIOR_ORIGIN = { x: 500, z: 500 }; // sala 3D longe da cidade

export function enterInterior(name: string, meta?: Partial<Omit<BuildingMeta, 'name' | 'dist'>>) {
  worldBus.seated = false;
  worldBus.seatId = null;
  worldBus.nearSeat = null;
  worldBus.interior = {
    inside: true,
    name,
    type: meta?.type || 'residence',
    owned: !!meta?.owned,
    plotId: meta?.plotId ?? null,
    returnX: worldBus.playerX,
    returnZ: worldBus.playerZ,
  };
  worldBus.teleport = { x: INTERIOR_ORIGIN.x, z: INTERIOR_ORIGIN.z + 3 }; // entra pela porta
  worldBus.receptionApproach = true;
  worldBus.reception.question = '';
  worldBus.reception.answer = '';
  worldBus.reception.version += 1;
}

export function exitInterior() {
  if (!worldBus.interior.inside) return;
  const { returnX, returnZ } = worldBus.interior;
  worldBus.seated = false;
  worldBus.seatId = null;
  worldBus.nearSeat = null;
  worldBus.interior.inside = false;
  worldBus.interior.name = '';
  worldBus.interior.type = 'residence';
  worldBus.interior.owned = false;
  worldBus.interior.plotId = null;
  worldBus.nearExit = false;
  worldBus.receptionApproach = false;
  worldBus.teleport = { x: returnX, z: returnZ + 2 }; // volta para a rua
}

export function requestTeleport(x: number, z: number) {
  worldBus.teleport = { x, z };
}

export function setDriving(on: boolean, color?: string, carIndex = -1) {
  worldBus.seated = false;
  worldBus.seatId = null;
  worldBus.driving = on;
  if (on && carIndex < 0 && worldBus.nearestCar) {
    carIndex = worldBus.cars.findIndex((c) => c.id === worldBus.nearestCar!.id);
  }
  worldBus.drivenCarIndex = on ? carIndex : -1;
  if (color) worldBus.carColor = color;
}

/** Inicia uma perseguição policial contra o jogador. */
export function startChase(wantedLevel = 1) {
  const police = worldBus.police;
  const behind = 14 + wantedLevel * 3;
  police.active = true;
  police.caught = false;
  police.wantedLevel = Math.max(1, Math.min(5, wantedLevel));
  police.chaseSeconds = 0;
  police.x = worldBus.playerX - Math.sin(worldBus.playerRot) * behind;
  police.z = worldBus.playerZ - Math.cos(worldBus.playerRot) * behind;
  police.rot = worldBus.playerRot;
  police.distance = behind;
}

/** Termina a perseguição (fuga ou apreensão). */
export function endChase(caught = false) {
  const police = worldBus.police;
  police.active = false;
  police.wantedLevel = 0;
  police.caught = caught;
  police.distance = 0;
}

/** Rouba o carro indicado: entra, marca como roubado e dispara a perseguição. */
export function stealCar(carIndex: number): boolean {
  const car = worldBus.cars[carIndex];
  if (!car) return false;
  worldBus.seated = false;
  worldBus.seatId = null;
  worldBus.driving = true;
  worldBus.drivenCarIndex = carIndex;
  worldBus.carColor = car.color;
  car.stolen = true;
  car.parked = false;
  startChase(car.locked ? 2 : 1);
  return true;
}

/** Fala com o atendente: guarda a pergunta e a resposta para a cena 3D. */
export function sayToReceptionist(question: string, answer: string) {
  worldBus.reception.question = question;
  worldBus.reception.answer = answer;
  worldBus.reception.speaking = true;
  worldBus.reception.version += 1;
}

/** Pontos de controlo da corrida (elipse à volta do autódromo). */
export const RACE_CHECKPOINTS: Array<{ x: number; z: number }> = [
  { x: 96, z: 76 },
  { x: 116, z: 88 },
  { x: 116, z: 108 },
  { x: 96, z: 118 },
  { x: 76, z: 108 },
  { x: 76, z: 88 },
];

/** Inicia uma corrida no autódromo. */
export function startRace(laps = 2) {
  const race = worldBus.race;
  race.active = true;
  race.finished = false;
  race.lap = 0;
  race.totalLaps = Math.max(1, Math.min(5, laps));
  race.checkpoint = 0;
  race.startTime = performance.now();
  race.elapsed = 0;
  race.position = 1;
}

/** Termina a corrida. */
export function endRace(finished = true) {
  worldBus.race.active = false;
  worldBus.race.finished = finished;
}

/** Chama um táxi até à posição atual do jogador. */
export function callTaxiToPlayer(): void {
  const pickup = worldBus.taxiPickup;
  const a = Math.random() * Math.PI * 2;
  pickup.active = true;
  pickup.arrived = false;
  pickup.targetX = worldBus.playerX;
  pickup.targetZ = worldBus.playerZ;
  pickup.x = worldBus.playerX + Math.cos(a) * 46;
  pickup.z = worldBus.playerZ + Math.sin(a) * 46;
  pickup.rot = a + Math.PI;
}

/** Dispara uma celebração brilhante com cor e mensagem. */
export function celebrate(label: string, color = '#facc15', seconds = 2.4): void {
  worldBus.celebration = {
    active: true,
    color,
    label,
    until: performance.now() + seconds * 1000,
  };
}

/** Avança um ponto de controlo; devolve true quando a volta fecha. */
export function hitRaceCheckpoint(index: number): boolean {
  const race = worldBus.race;
  if (!race.active || index !== race.checkpoint) return false;
  race.checkpoint = (race.checkpoint + 1) % RACE_CHECKPOINTS.length;
  if (race.checkpoint === 0) {
    race.lap += 1;
    if (race.lap >= race.totalLaps) {
      race.elapsed = (performance.now() - race.startTime) / 1000;
      race.active = false;
      race.finished = true;
    }
    return true;
  }
  return false;
}

/** Define o destino atual do GPS (missão) */
export function setWaypoint(locationId: string | null, route: { x: number; z: number }[] = []) {
  worldBus.waypointLocationId = locationId;
  worldBus.route = route;
}

/** Define o estado da missão ativa */
export function setMission(missionId: string | null, objectiveIndex = 0) {
  worldBus.missionId = missionId;
  worldBus.objectiveIndex = objectiveIndex;
}

/** Inicia um voo a partir do aeroporto */
export function startFlight(destX: number, destZ: number, cruiseAltitude = 260, duration = 26) {
  worldBus.seated = false;
  worldBus.seatId = null;
  worldBus.flight = {
    active: true,
    altitude: 0,
    speed: 0,
    bank: 0,
    targetAltitude: cruiseAltitude,
    destX,
    destZ,
    remaining: duration,
    landed: false,
  };
}

/** Aterrissa o voo imediatamente */
export function endFlight() {
  worldBus.flight.active = false;
  worldBus.flight.altitude = 0;
  worldBus.flight.targetAltitude = 0;
  worldBus.flight.speed = 0;
  worldBus.flight.remaining = 0;
  worldBus.flight.landed = true;
}

// ——— Ponte de diagnóstico ———
// Permite testes automatizados e suporte técnico verem/alterarem o estado do
// mundo sem atravessar a cidade a pé. Não interfere com o jogo normal.
if (typeof window !== 'undefined') {
  (window as any).__bwWorldBus = worldBus;
  (window as any).__bwEnterInterior = enterInterior;
  (window as any).__bwExitInterior = exitInterior;
  (window as any).__bwStealCar = stealCar;
  (window as any).__bwStartChase = startChase;
  (window as any).__bwSayToReceptionist = sayToReceptionist;
  (window as any).__bwCallTaxi = callTaxiToPlayer;
  (window as any).__bwCelebrate = celebrate;
}
