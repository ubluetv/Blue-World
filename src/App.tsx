/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { GameProvider, useGame } from './context/GameContext';
import { GameMenu } from './components/GameMenu';
import { AuthModal } from './components/AuthModal';
import { WorldMap } from './components/WorldMap';
import { CityIsometricView } from './components/CityIsometricView';
import { BuildingDetailModal } from './components/BuildingDetailModal';
import { InteriorView } from './components/InteriorView';
import { GameViewR3F } from './game3d/GameViewR3F';
import { NPCsDirectoryModal } from './components/NPCsDirectoryModal';
import { PoliticsModal } from './components/PoliticsModal';
import { TradeModal } from './components/TradeModal';
import { BlueMindModal } from './components/BlueMindModal';
import { OfflineReportModal } from './components/OfflineReportModal';
import { ProfileModal } from './components/ProfileModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BluePhone } from './components/BluePhone';
import { CallOverlay } from './components/CallOverlay';
import { PhoneNotifications } from './components/PhoneNotifications';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';

const GameViewport: React.FC = () => {
  const { cameraLevel, activeModal, authReady, isAuthenticated, setActiveModal } = useGame();

  // Primeira visita: convida a criar conta (uma vez por navegador)
  useEffect(() => {
    if (!authReady || isAuthenticated) return;
    let seen = false;
    try {
      seen = localStorage.getItem('bw-auth-welcome') === '1';
    } catch {}
    if (seen) return;
    const t = setTimeout(() => setActiveModal('auth'), 4200);
    return () => clearTimeout(t);
  }, [authReady, isAuthenticated, setActiveModal]);

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Tela principal: o jogo animado 3D (sem barra estática em cima) */}
      <main className="w-full h-full">
        <ErrorBoundary label="Cena 3D">
          {cameraLevel === 'GAME_3D' && <GameViewR3F />}
        </ErrorBoundary>
        {cameraLevel === 'WORLD' && <WorldMap />}
        {cameraLevel === 'CITY' && <CityIsometricView />}
        {cameraLevel === 'BUILDING' && <BuildingDetailModal />}
        {cameraLevel === 'INTERIOR' && <InteriorView />}
      </main>

      {/* Menu ☰ global — sempre visível para trocar de sala */}
      <GameMenu />

      {/* Telemóvel Blue World, chamadas e avisos */}
      <BluePhone />
      <CallOverlay />
      <PhoneNotifications />
      <PwaInstallPrompt />

      {/* Modals & Dialogues */}
      {activeModal === 'npcs' && <NPCsDirectoryModal />}
      {activeModal === 'politics' && <PoliticsModal />}
      {activeModal === 'trade' && <TradeModal />}
      {(activeModal === 'blueMind' || activeModal === 'news') && <BlueMindModal />}
      {activeModal === 'offlineReport' && <OfflineReportModal />}
      {activeModal === 'profile' && <ProfileModal />}
      {activeModal === 'auth' && <AuthModal />}
    </div>
  );
};

export default function App() {
  return (
    <GameProvider>
      <GameViewport />
    </GameProvider>
  );
}
