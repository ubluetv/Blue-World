// src/net/initMultiplayer.ts
// Wires the socket client to the remote players store and exposes helpers.

import { blueWorldSocket } from './socket';
import { remotePlayersStore } from './remotePlayers';

let initialized = false;

let getPlayerId: () => string = () => 'anon';
let getPlayerName: () => string = () => 'Cidadão';
let getCityId: () => string = () => 'blue-city';

function joinNow() {
  const playerId = getPlayerId() || 'anon';
  const name = getPlayerName() || 'Cidadão';
  const cityId = getCityId() || 'blue-city';
  blueWorldSocket.join({ playerId, name, cityId, x: 0, z: 12 });
  // O telemóvel social usa a mesma identidade do mundo.
  blueWorldSocket.socialHello({ id: playerId, name, citizenId: playerId });
}

export function initMultiplayer(
  nextPlayerId: () => string,
  nextPlayerName: () => string,
  nextCityId: () => string
) {
  getPlayerId = nextPlayerId;
  getPlayerName = nextPlayerName;
  getCityId = nextCityId;

  if (!initialized) {
    initialized = true;

    blueWorldSocket.onPlayers = (players) => remotePlayersStore.snapshot(players);
    blueWorldSocket.onPlayerJoined = (p) => remotePlayersStore.set(p.id, p);
    blueWorldSocket.onPlayerMoved = (m) => remotePlayersStore.updateMove(m);
    blueWorldSocket.onPlayerLeft = (id) => remotePlayersStore.remove(id);

    blueWorldSocket.connect();
  }

  // Também funciona como rejoin: quando a conta muda (visitante → login),
  // o servidor recebe o novo ID e remove o jogador antigo.
  joinNow();

  return blueWorldSocket;
}

export function sendMove(
  x: number,
  z: number,
  rot: number,
  mode?: string,
  playerId?: string,
  _cityId?: string
) {
  blueWorldSocket.move({ playerId: playerId || getPlayerId() || 'anon', x, z, rot, mode });
}

export function sendChat(text: string, playerId?: string, name?: string, cityId?: string) {
  blueWorldSocket.chat({
    playerId: playerId || getPlayerId() || 'anon',
    name: name || getPlayerName() || 'Cidadão',
    cityId: cityId || getCityId() || 'blue-city',
    text,
  });
}

export function sendAction(type: string, data?: any) {
  blueWorldSocket.action({
    playerId: getPlayerId() || 'anon',
    cityId: getCityId() || 'blue-city',
    type,
    data,
  });
}
