/**
 * Minimap — Mapa do Blue World com GPS.
 *
 * Mostra a zona atual, as localizações, a rota até ao destino da missão
 * e os carros na rua. É o "mapa" que segue o jogador pelo mundo.
 */
import React, { useEffect, useRef, useState } from 'react';
import { worldBus } from './worldBus';
import {
  LOCATIONS,
  FOREST_PATH,
  FOREST_START_Z,
  CITY_LIMIT,
  locationById,
  buildRoute,
  nextWaypoint,
  formatDistance,
  type RouteStep,
} from './worldMap';

const ZOOM_LEVELS = [120, 200, 320];

export function Minimap({
  targetLocationId,
  missionLabel,
  className = '',
}: {
  targetLocationId?: string | null;
  missionLabel?: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoomIdx, setZoomIdx] = useState(1);
  const [distance, setDistance] = useState(0);
  const [heading, setHeading] = useState(0);
  const zoom = ZOOM_LEVELS[zoomIdx];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 66) return; // ~15 fps (basta para um minimapa)
      last = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = canvas.clientWidth || 180;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const px = worldBus.playerX;
      const pz = worldBus.playerZ;
      const scale = size / zoom;

      // converte mundo → ecrã (centro no jogador)
      const wx = (x: number) => (x - px) * scale + size / 2;
      const wz = (z: number) => (z - pz) * scale + size / 2;

      // ——— Fundo: cidade vs mato ———
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 0, size, size);

      // zona da cidade
      ctx.fillStyle = '#16213a';
      ctx.fillRect(wx(-CITY_LIMIT), wz(-CITY_LIMIT), CITY_LIMIT * 2 * scale, CITY_LIMIT * 2 * scale);

      // mato
      ctx.fillStyle = '#1c2e14';
      ctx.fillRect(0, wz(FOREST_START_Z), size, size - wz(FOREST_START_Z));

      // ——— Ruas ———
      ctx.strokeStyle = '#243349';
      ctx.lineWidth = Math.max(2, 5 * scale);
      [-42, 42].forEach((r) => {
        ctx.beginPath();
        ctx.moveTo(wx(-CITY_LIMIT), wz(r));
        ctx.lineTo(wx(CITY_LIMIT), wz(r));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(wx(r), wz(-CITY_LIMIT));
        ctx.lineTo(wx(r), wz(CITY_LIMIT));
        ctx.stroke();
      });

      // praça
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath();
      ctx.arc(wx(0), wz(0), 26 * scale, 0, Math.PI * 2);
      ctx.fill();

      // ——— Trilho do mato ———
      ctx.strokeStyle = '#6b5b3e';
      ctx.lineWidth = Math.max(1.5, 4 * scale);
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      FOREST_PATH.forEach((p, i) => (i === 0 ? ctx.moveTo(wx(p.x), wz(p.z)) : ctx.lineTo(wx(p.x), wz(p.z))));
      ctx.stroke();
      ctx.setLineDash([]);

      // ——— Rota do GPS ———
      const target = targetLocationId ? locationById(targetLocationId) : undefined;
      if (target) {
        const route: RouteStep[] = buildRoute({ x: px, z: pz }, { x: target.x, z: target.z });
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = Math.max(1.5, 3 * scale);
        ctx.beginPath();
        route.forEach((p, i) => (i === 0 ? ctx.moveTo(wx(p.x), wz(p.z)) : ctx.lineTo(wx(p.x), wz(p.z))));
        ctx.stroke();

        // ponta da rota
        const np = nextWaypoint(route, px, pz);
        if (np) {
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.arc(wx(np.x), wz(np.z), Math.max(2.5, 4 * scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ——— Carros ———
      ctx.fillStyle = '#facc15';
      for (const c of worldBus.cars) {
        const cx = wx(c.x);
        const cz = wz(c.z);
        if (cx < -4 || cx > size + 4 || cz < -4 || cz > size + 4) continue;
        ctx.fillRect(cx - 1.5, cz - 1.5, 3, 3);
      }

      // ——— Localizações ———
      for (const l of LOCATIONS) {
        const cx = wx(l.x);
        const cz = wz(l.z);
        if (cx < -10 || cx > size + 10 || cz < -10 || cz > size + 10) continue;
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.arc(cx, cz, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(2,6,23,0.8)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // ——— Jogador ———
      // A seta base aponta para cima (-Z = norte). O corpo olha para
      // (sin(rot), cos(rot)); no mapa +Z é para baixo. Por isso a rotação
      // correta é π − rot (antes estava ao contrário).
      const rot = worldBus.playerRot;
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI - rot);
      ctx.fillStyle = '#67e8f9';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.shadowBlur = 0;

      // ——— Bússola ———
      ctx.fillStyle = 'rgba(148,163,184,0.85)';
      ctx.font = 'bold 9px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('N', size / 2, 11);

      // ——— Escala ——
      const barMeters = 50;
      const barPx = barMeters * scale;
      ctx.strokeStyle = 'rgba(226,232,240,0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(8, size - 8);
      ctx.lineTo(8 + barPx, size - 8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(226,232,240,0.6)';
      ctx.font = '8px Arial';
      ctx.textAlign = 'left';
      ctx.fillText(`${barMeters} m`, 8, size - 11);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [zoom, targetLocationId]);

  // distância ao destino (para o texto por baixo do mapa)
  useEffect(() => {
    const t = setInterval(() => {
      const target = targetLocationId ? locationById(targetLocationId) : undefined;
      if (target) {
        setDistance(Math.hypot(target.x - worldBus.playerX, target.z - worldBus.playerZ));
        setHeading(worldBus.playerRot);
      } else {
        setDistance(0);
      }
    }, 300);
    return () => clearInterval(t);
  }, [targetLocationId]);

  return (
    <div className={`pointer-events-auto select-none ${className}`}>
      <div className="relative rounded-2xl overflow-hidden border border-cyan-500/40 bg-slate-950/85 backdrop-blur-md shadow-2xl">
        <canvas ref={canvasRef} className="block w-full h-full" style={{ width: '100%', height: '100%' }} />

        {/* Botões de zoom */}
        <div className="absolute top-1 right-1 flex flex-col gap-1">
          <button
            onClick={() => setZoomIdx((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1))}
            className="w-6 h-6 rounded-lg bg-slate-900/90 border border-cyan-500/40 text-cyan-300 text-xs font-black flex items-center justify-center"
            title="Afastar"
          >
            +
          </button>
          <button
            onClick={() => setZoomIdx((z) => Math.max(0, z - 1))}
            className="w-6 h-6 rounded-lg bg-slate-900/90 border border-cyan-500/40 text-cyan-300 text-xs font-black flex items-center justify-center"
            title="Aproximar"
          >
            −
          </button>
        </div>

        {/* Objetivo atual */}
        {missionLabel && (
          <div className="absolute bottom-0 left-0 right-0 px-2 py-1 bg-gradient-to-t from-slate-950/95 to-transparent">
            <div className="text-[9px] font-black text-cyan-300 truncate">{missionLabel}</div>
            {distance > 0 && (
              <div className="text-[8px] text-slate-400 font-mono">{formatDistance(distance)}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
