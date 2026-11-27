import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { NPC } from '../types/game';
import { X, Users, Search, Heart, Zap, Target, Briefcase, Home, Wallet, MessageSquare, Sparkles } from 'lucide-react';

export const NPCsDirectoryModal: React.FC = () => {
  const { npcs, setActiveModal, askBlueMind, isAiThinking } = useGame();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNpc, setSelectedNpc] = useState<NPC | null>(npcs[0]);
  const [chatLog, setChatLog] = useState<{ sender: string; text: string }[]>([]);
  const [userChatInput, setUserChatInput] = useState('');

  const filteredNpcs = npcs.filter(
    (n) =>
      n.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.profession.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.goal.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleNpcSelect = (npc: NPC) => {
    setSelectedNpc(npc);
    setChatLog([
      { sender: npc.name, text: npc.dialoguePreview },
    ]);
  };

  const handleSendMessage = async () => {
    if (!userChatInput.trim() || !selectedNpc) return;
    const userMsg = userChatInput;
    setUserChatInput('');

    setChatLog((prev) => [...prev, { sender: 'Você', text: userMsg }]);

    const prompt = `Simule uma conversa em primeira pessoa como o NPC do BLUE WORLD chamado ${selectedNpc.name}.
Profissão: ${selectedNpc.profession}. Salário: ${selectedNpc.salary} BC. Carteira: ${selectedNpc.wallet} BC.
Meta de Vida: ${selectedNpc.goal}.
Rotina atual: ${selectedNpc.currentAction}.
O jogador perguntou: "${userMsg}".
Responda brevemente (1 a 3 frases) com personalidade, mencionando seu trabalho, sonhos ou o custo de vida em Blue World.`;

    const reply = await askBlueMind(prompt, 'npc_dialogue');
    setChatLog((prev) => [...prev, { sender: selectedNpc.name, text: reply }]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-cyan-500/30 w-full max-w-4xl max-h-[90vh] rounded-3xl flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-950 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-100">
                Diretório de Cidadãos — Blue NPCs
              </h3>
              <p className="text-xs text-slate-400">
                Habitantes autônomos com profissões, salários, necessidades e rotinas reais no mundo.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Split: NPC List & Selected Profile */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-5 overflow-hidden">
          {/* Left Column: Search & NPC List */}
          <div className="md:col-span-2 border-r border-slate-800 p-4 flex flex-col overflow-y-auto">
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nome, profissão ou meta..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-2 flex-1 overflow-y-auto pr-1">
              {filteredNpcs.map((npc) => (
                <div
                  key={npc.id}
                  onClick={() => handleNpcSelect(npc)}
                  className={`p-3 rounded-2xl cursor-pointer transition border ${
                    selectedNpc?.id === npc.id
                      ? 'bg-cyan-950/70 border-cyan-400 shadow-md shadow-cyan-500/20'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={npc.avatar}
                      alt={npc.name}
                      className="w-10 h-10 rounded-full object-cover border border-cyan-500/40"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-xs text-slate-100 truncate">{npc.name}</div>
                      <div className="text-[11px] text-cyan-400 truncate">{npc.profession}</div>
                    </div>
                  </div>
                  <div className="mt-2 text-[10px] text-slate-400 line-clamp-1">{npc.currentAction}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Deep Profile, Needs & Live Chat */}
          {selectedNpc && (
            <div className="md:col-span-3 p-5 overflow-y-auto flex flex-col justify-between space-y-4">
              {/* NPC Top Bio */}
              <div>
                <div className="flex items-center gap-4">
                  <img
                    src={selectedNpc.avatar}
                    alt={selectedNpc.name}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-cyan-400 shadow-lg"
                  />
                  <div>
                    <h4 className="text-lg font-black text-slate-100">{selectedNpc.name}</h4>
                    <p className="text-xs font-semibold text-cyan-300">{selectedNpc.profession}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Residência: <span className="text-slate-300">Blue City</span> • Salário:{' '}
                      <strong className="text-emerald-400 font-mono">
                        {selectedNpc.salary.toLocaleString()} BC
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Personal Goal */}
                <div className="mt-4 p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-start gap-2.5">
                  <Target className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[10px] uppercase font-mono font-bold text-amber-400">
                      Objetivo de Vida do Cidadão
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">{selectedNpc.goal}</div>
                  </div>
                </div>

                {/* Needs Meters (Section 2: Necessidades -> Rotina -> Dinheiro) */}
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span className="flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-400" /> Felicidade
                      </span>
                      <span className="font-mono text-rose-300">{selectedNpc.needs.happiness}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-rose-500"
                        style={{ width: `${selectedNpc.needs.happiness}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span className="flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5 text-amber-400" /> Energia
                      </span>
                      <span className="font-mono text-amber-300">{selectedNpc.needs.energy}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${selectedNpc.needs.energy}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Fome</span>
                      <span className="font-mono text-orange-300">{selectedNpc.needs.hunger}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-orange-500"
                        style={{ width: `${selectedNpc.needs.hunger}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span className="flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-cyan-400" /> Carteira
                      </span>
                      <span className="font-mono text-cyan-300">
                        {selectedNpc.wallet.toLocaleString()} BC
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-500" style={{ width: `70%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Chat Log with this NPC */}
              <div className="flex-1 flex flex-col justify-end pt-3 border-t border-slate-800">
                <div className="text-[11px] font-bold text-slate-400 mb-2 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-cyan-400" /> Conversar com {selectedNpc.name}:
                </div>

                <div className="max-h-36 overflow-y-auto space-y-2 mb-3 bg-slate-950/70 p-3 rounded-2xl border border-slate-800/80">
                  {chatLog.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`text-xs p-2 rounded-xl ${
                        msg.sender === 'Você'
                          ? 'bg-blue-600/30 border border-blue-500/40 text-blue-200 ml-8 text-right'
                          : 'bg-slate-900 border border-slate-700 text-slate-200 mr-8'
                      }`}
                    >
                      <strong className="block text-[10px] opacity-75">{msg.sender}</strong>
                      {msg.text}
                    </div>
                  ))}
                  {isAiThinking && (
                    <div className="text-xs text-cyan-400 italic animate-pulse">
                      {selectedNpc.name} está pensando na resposta...
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={userChatInput}
                    onChange={(e) => setUserChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder={`Pergunte algo a ${selectedNpc.name}...`}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={isAiThinking}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white transition disabled:opacity-50"
                  >
                    Enviar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
