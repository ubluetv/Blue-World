/**
 * GameViewR3F — tela principal do jogo com o NOVO motor (React Three Fiber).
 * World (Canvas 3D) + GameHud (HUD) + ActionDock (botões de ação à direita).
 */
import { useEffect, useState } from 'react';
import { World } from './World';
import { GameHud } from './GameHud';
import { ActionDock } from './ActionDock';
import { OrientationGate } from './OrientationGate';
import { MissionRunner } from './MissionRunner';
import { TutorialOverlay, shouldShowTutorial } from '../components/TutorialOverlay';
import { ReceptionOverlay } from '../components/ReceptionOverlay';
import { ChurchSermonOverlay } from '../components/ChurchSermonOverlay';
import { NewcomerToast } from '../components/NewcomerToast';
import { RaceOverlay } from '../components/RaceOverlay';
import { FitnessHud } from '../components/FitnessHud';
import { CelebrationToast } from '../components/CelebrationToast';
import { initMultiplayer } from '../net/initMultiplayer';
import { useGame } from '../context/GameContext';

export function GameViewR3F() {
  const [showTutorial, setShowTutorial] = useState(false);
  const { citizenId, player, selectedCityId }: any = useGame();

  // Liga o multijogador e o telemóvel social à identidade atual.
  // O mesmo efeito volta a correr quando a conta muda (visitante → login).
  useEffect(() => {
    initMultiplayer(
      () => citizenId || player?.citizenId || 'anon',
      () => player?.name || 'Cidadão Blue',
      () => selectedCityId || 'blue-city'
    );
  }, [citizenId, player?.name, selectedCityId]);

  // Mostra o tutorial na primeira visita (guardado em localStorage)
  useEffect(() => {
    if (shouldShowTutorial()) {
      // pequeno atraso para a cena 3D assentar
      const t = setTimeout(() => setShowTutorial(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  // Escuta o pedido do menu (⋮ → Rever Tutorial)
  useEffect(() => {
    const onOpen = () => setShowTutorial(true);
    window.addEventListener('bw:open-tutorial', onOpen);
    return () => window.removeEventListener('bw:open-tutorial', onOpen);
  }, []);

  return (
    <div className="fixed inset-0 w-full h-screen h-screen-dvh bg-slate-950 overflow-hidden select-none">
      <World />
      <GameHud />
      <ActionDock />
      <OrientationGate />
      <ReceptionOverlay />
      <ChurchSermonOverlay />
      <NewcomerToast />
      <RaceOverlay />
      <FitnessHud />
      <CelebrationToast />
      <MissionRunner />
      {showTutorial && <TutorialOverlay onClose={() => setShowTutorial(false)} />}
    </div>
  );
}
