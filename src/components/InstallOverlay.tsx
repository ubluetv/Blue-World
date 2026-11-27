/**
 * InstallOverlay — painel para instalar o Blue World em qualquer dispositivo.
 *
 * Explica como instalar a PWA (telemóvel e PC) e como obter o APK Android,
 * e deteta se a app já está instalada (standalone).
 */
import { useState } from 'react';
import { Download, Monitor, Smartphone, X } from 'lucide-react';

const standalone =
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true);

type Tab = 'phone' | 'pc';

export function InstallOverlay({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('phone');

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-cyan-500/40 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-cyan-950 to-slate-900 border-b border-slate-800">
          <Download size={20} className="text-cyan-300" />
          <div className="flex-1">
            <div className="text-sm font-black text-cyan-200">Instalar o Blue World</div>
            <div className="text-[10px] text-slate-400">Joga instalado, com ícone próprio e sem browser</div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">
            <X size={16} />
          </button>
        </div>

        <div className="flex gap-2 px-4 pt-3">
          <button
            onClick={() => setTab('phone')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${tab === 'phone' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            <Smartphone size={14} /> Telemóvel
          </button>
          <button
            onClick={() => setTab('pc')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${tab === 'pc' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            <Monitor size={14} /> PC
          </button>
        </div>

        <div className="p-4 text-[12px] text-slate-300 leading-relaxed space-y-3">
          {standalone && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 text-emerald-200 px-3 py-2 text-[11px]">
              ✅ O Blue World já está instalado neste dispositivo.
            </div>
          )}

          {tab === 'phone' ? (
            <>
              <div>
                <b className="text-cyan-300">Android — instalar em 2 toques:</b>
                <ol className="list-decimal ml-5 mt-1 space-y-1 text-[11px]">
                  <li>Abre o jogo no Chrome.</li>
                  <li>Menu ⋮ → <b>Adicionar ao ecrã inicial</b> / <b>Instalar aplicação</b>.</li>
                  <li>Confirma. O ícone BW aparece no telemóvel.</li>
                </ol>
              </div>
              <div>
                <b className="text-cyan-300">iPhone (iOS):</b>
                <ol className="list-decimal ml-5 mt-1 space-y-1 text-[11px]">
                  <li>Abre no Safari → botão <b>Partilhar</b> (quadrado com seta).</li>
                  <li><b>Adicionar ao Ecrã Inicial</b> → Adicionar.</li>
                </ol>
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-[10px]">
                APK Android completo: compila automaticamente com o workflow
                <span className="font-mono text-violet-300"> .github/workflows/build-apk.yml </span>
                no GitHub (Actions → Build Blue World APK → descarregar o artefacto).
              </div>
            </>
          ) : (
            <>
              <div>
                <b className="text-cyan-300">Windows / PC:</b>
                <ol className="list-decimal ml-5 mt-1 space-y-1 text-[11px]">
                  <li>Executa <span className="font-mono text-amber-300">install-windows.bat</span> (duplo clique).</li>
                  <li>Cria o atalho «Blue World» no Ambiente de Trabalho e no menu Iniciar.</li>
                  <li>Abre o atalho — o servidor arranca e o jogo abre no browser.</li>
                </ol>
              </div>
              <div>
                <b className="text-cyan-300">Chrome / Edge (PWA):</b>
                <ol className="list-decimal ml-5 mt-1 space-y-1 text-[11px]">
                  <li>No Chrome/Edge: ícone de <b>Instalar</b> na barra de endereço.</li>
                  <li>Ou Menu → <b>Guardar e partilhar</b> → <b>Instalar página como aplicação</b>.</li>
                </ol>
              </div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-[10px]">
                macOS/Linux: <span className="font-mono text-amber-300">bash install-unix.sh</span>
                e depois <span className="font-mono text-amber-300">./start-blue-world.sh</span>.
              </div>
            </>
          )}
        </div>

        <div className="px-4 pb-4">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black transition"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
