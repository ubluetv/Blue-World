import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  X,
  User,
  Shield,
  Award,
  Building,
  TrendingUp,
  DollarSign,
  Briefcase,
  Vote,
  Edit2,
  Check,
  CheckCircle2,
  Lock,
  FileText,
  ExternalLink,
  LogOut,
  Mail,
  Fingerprint,
} from 'lucide-react';

export const ProfileModal: React.FC = () => {
  const {
    player,
    cities,
    setActiveModal,
    currentUser,
    citizenId,
    userEmail,
    isGoogleAuthenticated,
    signInGoogle,
    signOutGoogle,
  } = useGame();

  const [editingBrand, setEditingBrand] = useState(false);
  const [brandName, setBrandName] = useState(player.corporateBrand);
  const [activeTab, setActiveTab] = useState<'profile' | 'contract'>('profile');

  const playerPlots = cities.flatMap((c) => c.plots).filter((p) => p.owner === 'player');
  const totalEmployees = playerPlots.reduce(
    (acc, p) => acc + (p.building ? p.building.employees.length : 0),
    0
  );
  const estimatedAssetsValue =
    player.blueCoins +
    playerPlots.reduce((acc, p) => acc + p.price + (p.building ? p.building.tier * 35000 : 0), 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border-2 border-cyan-500/40 w-full max-w-2xl rounded-3xl p-6 shadow-2xl flex flex-col space-y-5 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-950 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/20">
              <Fingerprint className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-mono text-cyan-400 uppercase font-black tracking-wider flex items-center gap-1.5">
                <Shield className="w-3 h-3 text-emerald-400" /> PASSAPORTE CÍVICO & CONTRATO GOOGLE
              </span>
              <h3 className="text-lg font-black text-slate-100 flex items-center gap-2">
                ID ÚNICO: <span className="font-mono text-cyan-300">{citizenId || player.citizenId || 'BW-7749-936'}</span>
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'profile'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Meu Perfil
            </button>
            <button
              onClick={() => setActiveTab('contract')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'contract'
                  ? 'bg-cyan-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Contrato Oficial
            </button>
            <button
              onClick={() => setActiveModal('none')}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* GOOGLE SINGLE SIGN-ON & AUTH BANNER */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900/90 to-cyan-950/80 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white p-2 flex items-center justify-center shadow-md">
              <svg className="w-full h-full" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            </div>

            <div>
              {isGoogleAuthenticated ? (
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> CONTA GOOGLE CONECTADA & VÁLIDA
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono border border-emerald-500/40">
                      CONTA ÚNICA
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 font-mono mt-0.5 flex items-center gap-1">
                    <Mail className="w-3 h-3 text-cyan-400" />
                    <span>{userEmail || player.email || 'Email autenticado'}</span>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-cyan-400" />
                    LOGIN ÚNICO COM A GOOGLE (VALIDAÇÃO DE IDENTIDADE)
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Vincule seu e-mail para validar seu ID único sem duplicação de conta e salvar seu império no Firestore.
                  </div>
                </div>
              )}
            </div>
          </div>

          <div>
            {isGoogleAuthenticated ? (
              <button
                onClick={signOutGoogle}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Desconectar</span>
              </button>
            ) : (
              <button
                onClick={signInGoogle}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-black transition flex items-center gap-2 shadow-lg shadow-cyan-500/30"
              >
                <span>Conectar Conta Google</span>
              </button>
            )}
          </div>
        </div>

        {activeTab === 'profile' ? (
          <>
            {/* Identity Card */}
            <div className="bg-slate-950/80 p-5 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={currentUser?.photoURL || player.avatar}
                  alt={player.name}
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-cyan-400 shadow-lg"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-extrabold text-slate-100 flex items-center gap-1.5">
                      <span>👑</span>
                      <span>{currentUser?.displayName || player.name}</span>
                    </h4>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800">
                      {player.title}
                    </span>
                    {(player.isFounder || userEmail?.toLowerCase().includes('ocerebro936')) && (
                      <span className="text-[9px] font-mono font-black px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/50">
                        FUNDADOR BLUEWHITE CORP
                      </span>
                    )}
                  </div>

                  {/* Corporate Brand */}
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <Briefcase className="w-3.5 h-3.5 text-cyan-400" />
                    {editingBrand ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-200"
                        />
                        <button
                          onClick={() => {
                            player.corporateBrand = brandName;
                            setEditingBrand(false);
                          }}
                          className="p-1 rounded bg-emerald-600 text-white"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <strong className="text-slate-200">{player.corporateBrand}</strong>
                        <button
                          onClick={() => setEditingBrand(true)}
                          className="text-slate-500 hover:text-slate-300"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] text-slate-500 uppercase font-mono">Reputação Social</div>
                <div className="text-lg font-black text-amber-400 font-mono">
                  {player.reputation} / 100 PTS
                </div>
              </div>
            </div>

            {/* Financial Ledger */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Saldo Líquido</div>
                <div className="text-base font-black text-cyan-300 mt-0.5">
                  {player.blueCoins.toLocaleString()} BC
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Patrimônio Total</div>
                <div className="text-base font-black text-emerald-400 mt-0.5">
                  {estimatedAssetsValue.toLocaleString()} BC
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Propriedades</div>
                <div className="text-base font-black text-indigo-300 mt-0.5">
                  {playerPlots.length} Lotes
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Funcionários</div>
                <div className="text-base font-black text-purple-300 mt-0.5">
                  {totalEmployees} NPCs
                </div>
              </div>
            </div>

            {/* Historical Track Record */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Total Faturado no Histórico:</span>
                <span className="font-mono text-emerald-400">
                  +{player.totalEarned.toLocaleString()} BC
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Tributos Pagos à Prefeitura:</span>
                <span className="font-mono text-purple-400">
                  {player.totalTaxesPaid.toLocaleString()} BC
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Produtos Virtuais Entregues:</span>
                <span className="font-mono text-cyan-300">
                  {player.productsSold.toLocaleString()} unidades
                </span>
              </div>
            </div>
          </>
        ) : (
          /* OFFICIAL GOOGLE CONTRACT & BLUE WORLD CHARTER */
          <div className="space-y-4 py-1">
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-cyan-500/30 text-xs text-slate-300 space-y-3 leading-relaxed">
              <div className="flex items-center gap-2 text-cyan-300 font-black uppercase tracking-wider text-xs border-b border-slate-800 pb-2">
                <FileText className="w-4 h-4 text-cyan-400" />
                CONTRATO SOCIAL DE CIDADÃO DO BLUE WORLD & PROTOCOLO GOOGLE
              </div>

              <div>
                <strong className="text-slate-100 block mb-0.5">
                  1. Unicidade de Conta e Não-Duplicação
                </strong>
                Cada cidadão no Blue World possui um identificador digital único (
                <span className="font-mono text-cyan-400">{citizenId}</span>) vinculado
                exclusivamente à sua conta Google verificada (
                <span className="font-mono text-emerald-400">{userEmail || 'Conta do Jogador'}</span>
                ). É expressamente proibida e tecnicamente bloqueada a criação de contas clonadas
                ou fantasmas para manipulação de mercado.
              </div>

              <div>
                <strong className="text-slate-100 block mb-0.5">
                  2. Persistência 24/7 e Titularidade de Terrenos
                </strong>
                Seus títulos de propriedade de lotes, prédios construídos, contratos de funcionários
                e balanço financeiro de Blue Coins são persistidos na nuvem (Google Cloud
                Firestore), continuando a render lucros e transacionar mesmo com o jogador offline.
              </div>

              <div>
                <strong className="text-slate-100 block mb-0.5">
                  3. Separação Econômica Soberana
                </strong>
                A moeda oficial da jogo é a **Blue Coin (BC)**, regulada pelo Banco Central de
                Blue City e pelas leis municipais. Nenhuma entidade externa pode inflacionar ou
                degradar os ativos legítimos conquistados pelo trabalho dos cidadãos.
              </div>

              <div>
                <strong className="text-slate-100 block mb-0.5 text-amber-300">
                  4. Fundação Supremo & Governança Corporativa
                </strong>
                Blue World foi fundado por **Genesis Wine** através da **Bluewhite Corporation** (
                <span className="font-mono text-cyan-400">ocerebro936@gmail.com</span>), garantindo a soberania do ecossistema, auditoria econômica e continuidade da jogo persistente 24/7.
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                <span>Protocolo: BW-FOUNDER-GENESIS-WHITE</span>
                <span className="text-emerald-400 font-bold">✔ Validação Criptográfica Ativa</span>
              </div>
            </div>
          </div>
        )}

        {/* Close Button */}
        <button
          onClick={() => setActiveModal('none')}
          className="w-full py-2.5 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
        >
          Fechar Passaporte Cívico
        </button>
      </div>
    </div>
  );
};
