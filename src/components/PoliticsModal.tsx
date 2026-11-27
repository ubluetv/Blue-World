import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  X,
  Vote,
  ShieldCheck,
  Percent,
  Landmark,
  Scale,
  Award,
  CheckCircle2,
  FileText,
  UserCheck,
  TrendingUp,
} from 'lucide-react';

export const PoliticsModal: React.FC = () => {
  const {
    cities,
    selectedCityId,
    laws,
    candidates,
    player,
    registerForElection,
    voteInElection,
    toggleLaw,
    updateCityTaxes,
    setActiveModal,
  } = useGame();

  const currentCity = cities.find((c) => c.id === selectedCityId) || cities[0];

  const [commercialTax, setCommercialTax] = useState<number>(currentCity.commercialTaxRate);
  const [propertyTax, setPropertyTax] = useState<number>(currentCity.propertyTaxRate);
  const [playerSlogan, setPlayerSlogan] = useState<string>('');
  const [campaignProposal, setCampaignProposal] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'hall' | 'elections' | 'constitution'>('hall');

  const playerCandidate = candidates.find((c) => c.isPlayer);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-purple-500/30 w-full max-w-4xl max-h-[90vh] rounded-3xl flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-950 border border-purple-500/40 flex items-center justify-center text-purple-400">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-100">
                Governança Municipal — {currentCity.name}
              </h3>
              <p className="text-xs text-slate-400">
                Presidente Municipal, Decretos Cívicos, Alíquotas e Eleições Democráticas.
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

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-4">
          <button
            onClick={() => setActiveTab('hall')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'hall'
                ? 'border-purple-400 text-purple-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Landmark className="w-4 h-4" />
            <span>Prefeitura & Alíquotas</span>
          </button>
          <button
            onClick={() => setActiveTab('elections')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'elections'
                ? 'border-purple-400 text-purple-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Vote className="w-4 h-4" />
            <span>Campanha & Urnas Eleitorais</span>
          </button>
          <button
            onClick={() => setActiveTab('constitution')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'constitution'
                ? 'border-purple-400 text-purple-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Scale className="w-4 h-4" />
            <span>Constituição do Blue World</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* TAB 1: PREFEITURA & LEIS */}
          {activeTab === 'hall' && (
            <div className="space-y-6">
              {/* Leader Card */}
              <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={currentCity.currentLeader.avatar}
                    alt={currentCity.currentLeader.name}
                    className="w-14 h-14 rounded-2xl object-cover border-2 border-purple-500/50"
                  />
                  <div>
                    <span className="text-[10px] font-mono text-purple-400 uppercase font-bold">
                      {currentCity.currentLeader.role}
                    </span>
                    <h4 className="text-base font-extrabold text-slate-100">
                      {currentCity.currentLeader.name}
                    </h4>
                    <p className="text-xs text-slate-400">
                      Índice de Popularidade Cívica:{' '}
                      <strong className="text-emerald-400">
                        {currentCity.currentLeader.approvalRate}%
                      </strong>
                    </p>
                  </div>
                </div>

                <div className="bg-slate-900 px-4 py-2.5 rounded-xl border border-slate-800 text-right">
                  <div className="text-[10px] text-slate-400 uppercase font-mono">
                    Tesouro Municipal Acumulado
                  </div>
                  <div className="text-lg font-black font-mono text-cyan-300">
                    {currentCity.treasury.toLocaleString()} <span className="text-xs text-slate-400">BC</span>
                  </div>
                </div>
              </div>

              {/* Taxation Sliders */}
              <div className="bg-slate-950/60 p-5 rounded-2xl border border-slate-800 space-y-4">
                <h4 className="font-bold text-sm text-slate-200 flex items-center gap-2">
                  <Percent className="w-4 h-4 text-cyan-400" />
                  Alíquotas e Tributos Municipais
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5 font-bold">
                      <span className="text-slate-300">Imposto Comercial sobre Vendas:</span>
                      <span className="font-mono text-cyan-400">{commercialTax}%</span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="20"
                      step="0.5"
                      value={commercialTax}
                      onChange={(e) => setCommercialTax(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Menor imposto atrai novos negócios; maior imposto enche o tesouro municipal.
                    </p>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5 font-bold">
                      <span className="text-slate-300">Imposto Predial Territorial (IPTU):</span>
                      <span className="font-mono text-cyan-400">{propertyTax}%</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      step="0.5"
                      value={propertyTax}
                      onChange={(e) => setPropertyTax(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Cobrado por ciclo sobre todos os lotes residenciais e comerciais.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={() => updateCityTaxes(currentCity.id, commercialTax, propertyTax)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-md transition"
                  >
                    Promulgar Novas Alíquotas
                  </button>
                </div>
              </div>

              {/* Active Municipal Laws & Decrees */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-200">
                  Decretos e Legislação Vigente
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {laws.map((law) => (
                    <div
                      key={law.id}
                      className={`p-4 rounded-2xl border transition ${
                        law.active
                          ? 'bg-slate-900/90 border-emerald-500/40'
                          : 'bg-slate-950/60 border-slate-800 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-bold text-xs text-slate-200">{law.title}</span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                            law.active
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {law.active ? 'EM VIGOR' : 'REVOGADO'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{law.description}</p>
                      <div className="mt-2 text-[11px] font-mono text-cyan-300">
                        Impacto: {law.effectDescription}
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                        <span className="text-[10px] text-slate-500">Aprovação: {law.approvalScore}%</span>
                        <button
                          onClick={() => toggleLaw(law.id)}
                          className="text-xs font-semibold text-purple-400 hover:text-purple-300 hover:underline"
                        >
                          {law.active ? 'Revogar' : 'Aprovar Decreto'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ELEIÇÕES & CANDIDATURAS */}
          {activeTab === 'elections' && (
            <div className="space-y-6">
              {/* Registration Banner */}
              {!playerCandidate ? (
                <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 p-5 rounded-2xl border border-purple-500/30">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="font-extrabold text-sm text-purple-200">
                        Lance sua Candidatura a Presidente de Blue City!
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 max-w-xl">
                        Apresente seu programa de governo, promova propostas econômicas para conquistar o voto dos NPCs e concorra ao cargo máximo municipal.
                      </p>
                    </div>
                    <span className="text-xs font-mono px-3 py-1 rounded-xl bg-purple-900/60 text-purple-300 border border-purple-500/40">
                      Taxa de Registro: 25.000 BC
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={playerSlogan}
                      onChange={(e) => setPlayerSlogan(e.target.value)}
                      placeholder="Seu Slogan de Campanha..."
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-400"
                    />
                    <input
                      type="text"
                      value={campaignProposal}
                      onChange={(e) => setCampaignProposal(e.target.value)}
                      placeholder="Principal proposta (Ex: Crédito fácil para microlojas)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() =>
                        registerForElection(playerSlogan, campaignProposal ? [campaignProposal] : [])
                      }
                      disabled={player.blueCoins < 25000}
                      className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg transition disabled:opacity-50"
                    >
                      Registrar Candidatura Oficial
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-500/40 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <UserCheck className="w-6 h-6 text-purple-400" />
                    <div>
                      <div className="text-xs font-bold text-purple-300">
                        Candidatura do Jogador Ativa!
                      </div>
                      <div className="text-xs text-slate-300 font-mono">
                        Intenção de Voto: <strong>{playerCandidate.pollPercentage}%</strong> nas pesquisas
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                    Campanha em Andamento
                  </span>
                </div>
              )}

              {/* Candidates Polling & Voting Booth */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-200 flex items-center gap-2">
                  <Vote className="w-4 h-4 text-purple-400" />
                  Pesquisa Eleitoral & Urna Democrática
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {candidates.map((cand) => (
                    <div
                      key={cand.id}
                      className={`p-4 rounded-2xl border transition ${
                        cand.isPlayer
                          ? 'bg-slate-900 border-purple-500/50 shadow-lg shadow-purple-500/20'
                          : 'bg-slate-950/70 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={cand.avatar}
                          alt={cand.name}
                          className="w-12 h-12 rounded-xl object-cover border border-purple-400/50"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-xs text-slate-100 truncate">{cand.name}</div>
                          <div className="text-[10px] text-purple-400 truncate">{cand.party}</div>
                          <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                            {cand.pollPercentage}% dos Votos
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 text-xs italic text-slate-400">"{cand.slogan}"</div>

                      <div className="mt-2 text-[11px] text-slate-300 space-y-0.5">
                        {cand.proposals.map((prop, i) => (
                          <div key={i} className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                            <span>{prop}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end">
                        <button
                          onClick={() => voteInElection(cand.id)}
                          className="px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-purple-900/60 hover:text-purple-200 border border-slate-700 transition"
                        >
                          Votar neste Candidato
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONSTITUIÇÃO */}
          {activeTab === 'constitution' && (
            <div className="space-y-4">
              <div className="bg-slate-950/70 p-5 rounded-2xl border border-slate-800 space-y-3">
                <h4 className="font-extrabold text-sm text-cyan-300 flex items-center gap-2">
                  <Scale className="w-4 h-4" />
                  Carta Magna e Constituição Fundamental do BLUE WORLD
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  O Blue World foi fundado sobre o princípio do Estado de Direito Virtual. Nenhum cargo, nem mesmo o de Presidente ou Blue World Boss, possui poderes absolutos.
                </p>

                <div className="space-y-2 pt-2 text-xs text-slate-300">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-cyan-400 block mb-0.5">Artigo 1º — Liberdade Comercial e Terrenos</strong>
                    Todo cidadão tem o direito inalienável de adquirir terrenos disponíveis, edificar negócios e definir os preços de seus produtos dentro das faixas de mercado.
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-cyan-400 block mb-0.5">Artigo 2º — Direitos Trabalhistas dos Blue NPCs</strong>
                    NPCs contratados têm direito a descanso noturno, remuneração justa e condições adequadas de trabalho, sob pena de perda de produtividade ou demissão voluntária.
                  </div>
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                    <strong className="text-cyan-400 block mb-0.5">Artigo 3º — Teto de Tributação Municipal</strong>
                    Nenhum governo municipal pode fixar alíquota comercial acima de 25%, resguardando a atratividade do livre comércio insular.
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
