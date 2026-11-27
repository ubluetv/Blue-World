import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { X, UserPlus, Mail, Phone, MapPin } from 'lucide-react';

export const UserRegistrationModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { registerUser, isUserRegistered, userAccount } = useGame();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('blue-city');
  const [registering, setRegistering] = useState(false);
  const [done, setDone] = useState(false);

  const cities = ['blue-city', 'blue-beach', 'blue-industrial', 'blue-island', 'blue-capital', 'blue-metropolis'];
  const cityLabels: Record<string, string> = {
    'blue-city': 'Blue City',
    'blue-beach': 'Blue Beach',
    'blue-industrial': 'Blue Industrial',
    'blue-island': 'Blue Island',
    'blue-capital': 'Blue Capital',
    'blue-metropolis': 'Blue Metropolis',
  };

  const handleRegister = async () => {
    if (!email.trim() || !name.trim()) return;
    setRegistering(true);
    const ok = await registerUser(email.trim(), name.trim(), phone.trim() || undefined, city);
    if (ok) setDone(true);
    setRegistering(false);
  };

  if (done && userAccount) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 backdrop-blur-sm">
        <div className="max-w-md w-full mx-4 bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 shadow-2xl text-center">
          <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <UserPlus className="w-8 h-8 text-emerald-400 mx-auto" />
          </div>
          <h2 className="text-xl font-black text-emerald-300 mb-1">Conta Criada!</h2>
          <p className="text-sm text-slate-300 mb-4">Bem-vindo(a), {userAccount.name}</p>
          <div className="text-xs text-slate-500 mb-4">
            CID: {userAccount.citizenId} • Cidade: {cityLabels[userAccount.city] || userAccount.city}
          </div>
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition"
          >
            Começar a Jogar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="max-w-md w-full mx-4 bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-cyan-300">📝 Cadastro de Usuário</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
        </div>
        {isUserRegistered && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm text-center">
            ✅ Você já possui uma conta registrada: {userAccount?.name}
          </div>
        )}
        {!isUserRegistered && (
          <>
            <div className="mb-4">
              <label className="text-xs text-slate-400 mb-1 block">E-mail</label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="mb-4">
              <label className="text-xs text-slate-400 mb-1 block">Nome Completo</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="João Silva"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="mb-4">
              <label className="text-xs text-slate-400 mb-1 block">Telefone (opcional)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+258 84 xxx xxxx"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="mb-4">
              <label className="text-xs text-slate-400 mb-1 block">Cidade Inicial</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>{cityLabels[c]}</option>
                ))}
              </select>
            </div>
            <div className="mb-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <div className="flex justify-between"><span className="text-slate-400">Saldo inicial MT:</span><span className="text-emerald-300">0 MT</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Blue Coins iniciais:</span><span className="text-cyan-300">50.000 BC</span></div>
            </div>
            <button
              onClick={handleRegister}
              disabled={registering || !email.trim() || !name.trim()}
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm transition disabled:bg-slate-800 disabled:text-slate-500 flex items-center justify-center gap-2"
            >
              {registering ? '⟳ Criando...' : 'Criar Conta'}
            </button>
            <div className="mt-3 text-[10px] text-slate-500 text-center">
              O cadastro é grátis. Você pode comprar terrenos a partir de 100 MT e trocar Blue Coin por valor real.
            </div>
          </>
        )}
      </div>
    </div>
  );
};