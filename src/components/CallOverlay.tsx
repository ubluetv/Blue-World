/**
 * CallOverlay — chamada de voz e vídeo do telemóvel Blue World.
 * Mostra chamadas recebidas, a chamar, em curso e terminadas.
 * O vídeo é ponto-a-ponto (WebRTC); o áudio toca no mesmo elemento remoto.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneCall, PhoneOff, Video, VideoOff } from 'lucide-react';
import {
  acceptCall,
  endCall,
  rejectCall,
  toggleCamera,
  toggleMute,
  useCall,
} from '../net/callManager';

function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function CallOverlay() {
  const call = useCall();
  const remoteRef = useRef<HTMLVideoElement>(null);
  const localRef = useRef<HTMLVideoElement>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (call.status !== 'active') return;
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [call.status]);

  useEffect(() => {
    if (remoteRef.current) remoteRef.current.srcObject = call.remoteStream;
  }, [call.remoteStream]);

  useEffect(() => {
    if (localRef.current) localRef.current.srcObject = call.localStream;
  }, [call.localStream]);

  if (call.status === 'idle') return null;

  const peer = call.peer;
  const initial = (peer?.name || '?').trim().charAt(0).toUpperCase() || '?';
  const elapsed = call.startedAt > 0 ? Date.now() - call.startedAt : 0;
  const video = call.video;

  const statusText =
    call.status === 'incoming'
      ? video
        ? 'Videochamada recebida'
        : 'Chamada recebida'
      : call.status === 'ringing'
      ? 'A chamar…'
      : call.status === 'connecting'
      ? 'A ligar…'
      : call.status === 'active'
      ? formatDuration(elapsed)
      : call.error || 'Chamada terminada';

  const statusColor =
    call.status === 'incoming'
      ? 'text-emerald-300'
      : call.status === 'active'
      ? 'text-cyan-300'
      : call.status === 'ended'
      ? 'text-slate-400'
      : 'text-amber-300';

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
      <div className="w-full max-w-[400px] rounded-[2rem] border border-cyan-500/30 bg-gradient-to-b from-slate-900 to-slate-950 shadow-[0_0_80px_rgba(34,211,238,0.25)] p-5 flex flex-col items-center gap-4">
        <div className="text-[9px] uppercase tracking-[0.25em] text-cyan-400/80 font-bold">
          Blue World · {video ? 'Videochamada' : 'Chamada'}
        </div>

        {video ? (
          <div className="relative w-full aspect-[4/3] rounded-3xl overflow-hidden bg-slate-800 border border-slate-700">
            <video
              ref={remoteRef}
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            />
            {!call.remoteStream && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400">
                <div
                  className={`w-20 h-20 rounded-[1.6rem] bg-gradient-to-br from-cyan-500 to-blue-700 flex items-center justify-center text-3xl font-black text-white shadow-2xl ${
                    call.status === 'incoming' || call.status === 'ringing' ? 'animate-pulse' : ''
                  }`}
                >
                  {initial}
                </div>
                <span className="text-[10px]">
                  {call.status === 'active' ? 'À espera de vídeo…' : 'Câmara desligada'}
                </span>
              </div>
            )}
            {call.localStream && (
              <video
                ref={localRef}
                autoPlay
                playsInline
                muted
                className="absolute bottom-2 right-2 w-24 h-16 rounded-xl object-cover border border-cyan-400/50 shadow-lg"
              />
            )}
          </div>
        ) : (
          <div className="relative">
            <div
              className={`w-24 h-24 rounded-[2rem] bg-gradient-to-br from-cyan-500 to-blue-700 flex items-center justify-center text-4xl font-black text-white shadow-2xl ${
                call.status === 'incoming' || call.status === 'ringing' ? 'animate-pulse' : ''
              }`}
            >
              {initial}
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-500 border-4 border-slate-950 flex items-center justify-center">
              <PhoneCall size={12} className="text-white" />
            </div>
          </div>
        )}

        <div className="text-center">
          <div className="text-lg font-black text-slate-100">{peer?.name || 'Cidadão Blue'}</div>
          <div className={`text-[11px] font-mono mt-1 ${statusColor}`}>{statusText}</div>
          {peer?.extension && (
            <div className="text-[9px] text-slate-500 mt-0.5">Ext. {peer.extension}</div>
          )}
        </div>

        {call.micError && (
          <div className="text-[9px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-xl px-3 py-1.5 text-center">
            Microfone indisponível — estás em modo só ouvir.
          </div>
        )}
        {video && !call.cameraOn && call.status === 'active' && (
          <div className="text-[9px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-xl px-3 py-1.5 text-center">
            A tua câmara está desligada.
          </div>
        )}

        {call.status === 'incoming' && (
          <div className="flex items-center gap-5 mt-1">
            <button
              onClick={rejectCall}
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-xl transition active:scale-95"
              title="Recusar"
            >
              <PhoneOff size={24} />
            </button>
            <button
              onClick={() => void acceptCall()}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-xl transition active:scale-95 animate-bounce"
              title={video ? 'Aceitar videochamada' : 'Aceitar'}
            >
              <Phone size={26} />
            </button>
          </div>
        )}

        {(call.status === 'ringing' || call.status === 'connecting') && (
          <div className="flex flex-col items-center gap-2 mt-1">
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"
                  style={{ animationDelay: `${i * 0.18}s` }}
                />
              ))}
            </div>
            <button
              onClick={endCall}
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-xl transition active:scale-95"
              title="Terminar"
            >
              <PhoneOff size={24} />
            </button>
          </div>
        )}

        {call.status === 'active' && (
          <div className="flex items-center gap-4 mt-1">
            <button
              onClick={toggleMute}
              className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition active:scale-95 ${
                call.muted
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
              title={call.muted ? 'Ativar microfone' : 'Silenciar'}
            >
              {call.muted ? <MicOff size={22} /> : <Mic size={22} />}
            </button>
            {video && (
              <button
                onClick={toggleCamera}
                className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition active:scale-95 ${
                  call.cameraOn
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    : 'bg-amber-500 text-slate-950'
                }`}
                title={call.cameraOn ? 'Desligar câmara' : 'Ligar câmara'}
              >
                {call.cameraOn ? <Video size={22} /> : <VideoOff size={22} />}
              </button>
            )}
            <button
              onClick={endCall}
              className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-xl transition active:scale-95"
              title="Terminar"
            >
              <PhoneOff size={24} />
            </button>
          </div>
        )}

        {call.status === 'ended' && (
          <button
            onClick={endCall}
            className="px-5 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
          >
            Fechar
          </button>
        )}

        <div className="text-[8px] text-slate-600 text-center leading-relaxed">
          {video ? 'Videochamada' : 'Chamada de voz'} ponto-a-ponto · WebRTC
        </div>
      </div>
    </div>
  );
}
