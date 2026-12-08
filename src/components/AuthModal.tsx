/**
 * AuthModal — Entrar ou criar conta no Blue World.
 *
 * • Email + palavra-passe (servidor próprio, funciona já)
 * • Google (Firebase Identity)
 * • Conta guarda identidade e progresso essencial (BC / reputação)
 */
import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { sound } from '../utils/audio';
import { AdBanner } from './AdBanner';

type Mode = 'login' | 'register';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.86c2.26-2.09 3.56-5.17 3.56-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.98 3.09C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}

export function AuthModal() {
  const {
    activeModal,
    setActiveModal,
    signInEmail,
    registerEmail,
    signInGoogle,
    authError,
    clearAuthError,
    authUser,
    signOutGoogle,
    changePassword,
  } = useGame();

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');

  const close = () => {
    try {
      localStorage.setItem('bw-auth-welcome', '1');
    } catch {}
    clearAuthError();
    setActiveModal('none');
  };

  useEffect(() => {
    if (activeModal !== 'auth') return;
    clearAuthError();
    setDone(false);
    setPasswordMsg('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModal]);

  if (activeModal !== 'auth') return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    sound.playClick();
    const ok =
      mode === 'login'
        ? await signInEmail(email, password)
        : await registerEmail(email, password, name);
    setBusy(false);
    if (ok) {
      setDone(true);
      sound.playChime();
      setTimeout(() => setActiveModal('none'), 900);
    }
  };

  const google = async () => {
    setBusy(true);
    const ok = await signInGoogle();
    setBusy(false);
    if (ok) {
      setDone(true);
      setTimeout(() => setActiveModal('none'), 900);
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPasswordMsg('A nova palavra-passe precisa de 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg('As palavras-passe não coincidem.');
      return;
    }
    const ok = await changePassword(currentPassword, newPassword);
    setPasswordMsg(ok ? 'Palavra-passe atualizada!' : authError || 'Não foi possível atualizar.');
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-slate-900 border border-cyan-500/40 rounded-3xl shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="relative px-5 pt-5 pb-4 bg-gradient-to-br from-cyan-950/80 via-slate-900 to-violet-950/60 border-b border-slate-800">
          <button
            onClick={close}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-sm"
            aria-label="Fechar"
          >
            ✕
          </button>
          <div className="text-2xl mb-1">🌍</div>
          <h2 className="text-lg font-black text-cyan-200 leading-tight">
            {authUser ? 'A tua conta Blue World' : 'Entra no Blue World'}
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {authUser
              ? 'O teu progresso fica guardado nesta conta.'
              : 'Guarda o teu dinheiro, terrenos e reputação em qualquer dispositivo.'}
          </p>
        </div>

        {done && authUser ? (
          <div className="p-6 text-center">
            <div className="text-4xl mb-2">✅</div>
            <div className="text-base font-black text-emerald-300">Bem-vindo, {authUser.name}!</div>
            <div className="text-xs text-slate-400 mt-1">
              Cidadão {authUser.citizenId} • {authUser.provider === 'google' ? 'Google' : 'Email'}
            </div>
          </div>
        ) : authUser ? (
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-800 rounded-2xl p-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center font-black text-white text-lg overflow-hidden">
                {authUser.photoURL ? (
                  <img src={authUser.photoURL} alt="" className="w-full h-full object-cover" />
                ) : (
                  authUser.name.slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-slate-100 truncate">{authUser.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{authUser.email}</div>
                <div className="text-[9px] text-cyan-400/80 font-mono">{authUser.citizenId}</div>
              </div>
              <span className="text-[9px] font-bold uppercase px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {authUser.provider === 'google' ? 'Google' : 'Email'}
              </span>
            </div>

            <form onSubmit={submitPassword} className="bg-slate-950/50 border border-slate-800 rounded-2xl p-3 space-y-2">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Alterar palavra-passe
              </div>
              {authUser.provider === 'email' && (
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Palavra-passe atual"
                  autoComplete="current-password"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              )}
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nova palavra-passe (mín. 8)"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repetir nova palavra-passe"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
              {passwordMsg && (
                <div className="text-[10px] text-cyan-300">{passwordMsg}</div>
              )}
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition"
              >
                Guardar nova palavra-passe
              </button>
            </form>

            <button
              onClick={() => {
                signOutGoogle();
                setDone(false);
                setActiveModal('none');
              }}
              className="w-full py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/30 text-rose-300 hover:bg-rose-900/60 text-xs font-bold transition"
            >
              Terminar sessão
            </button>
          </div>
        ) : (
          <div className="p-5">
            {/* Tabs */}
            <div className="flex bg-slate-950/70 border border-slate-800 rounded-xl p-1 mb-4">
              <button
                onClick={() => {
                  setMode('login');
                  clearAuthError();
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-black transition ${
                  mode === 'login' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Entrar
              </button>
              <button
                onClick={() => {
                  setMode('register');
                  clearAuthError();
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-black transition ${
                  mode === 'register' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Criar conta
              </button>
            </div>

            {/* Google */}
            <button
              onClick={google}
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white text-slate-800 font-bold text-xs hover:bg-slate-100 disabled:opacity-60 transition mb-3"
            >
              <GoogleIcon />
              {mode === 'login' ? 'Entrar com Google' : 'Criar conta com Google'}
            </button>

            <div className="flex items-center gap-2 mb-3">
              <div className="h-px flex-1 bg-slate-800" />
              <span className="text-[9px] text-slate-500 uppercase font-bold">ou com email</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <form onSubmit={submit} className="space-y-3">
              {mode === 'register' && (
                <div>
                  <label className="text-[10px] text-slate-400 mb-1 block font-bold">Nome de cidadão</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Ana Blue"
                    autoComplete="nickname"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              )}
              <div>
                <label className="text-[10px] text-slate-400 mb-1 block font-bold">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                  autoComplete="email"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 mb-1 block font-bold">Palavra-passe</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Mínimo 8 caracteres' : 'A tua palavra-passe'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 pr-16 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-cyan-400 hover:text-cyan-300 px-2 py-1"
                  >
                    {showPassword ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-xl px-3 py-2">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !email.trim() || password.length < 8 || (mode === 'register' && name.trim().length < 2)}
                className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black text-sm transition"
              >
                {busy ? '⟳ A processar…' : mode === 'login' ? 'Entrar na conta' : 'Criar conta grátis'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="text-[10px] text-slate-500 text-center mt-3">
                Esqueceste-te da palavra-passe? Contacta o suporte Blue World com o teu email.
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                ['500 BC', 'saldo inicial'],
                ['🔒', 'conta segura'],
                ['☁️', 'progresso guardado'],
              ].map(([icon, label]) => (
                <div key={label} className="bg-slate-950/50 border border-slate-800 rounded-xl px-2 py-2">
                  <div className="text-sm font-black text-cyan-300">{icon}</div>
                  <div className="text-[8px] text-slate-500 uppercase font-bold">{label}</div>
                </div>
              ))}
            </div>

            <div className="mt-3">
              <AdBanner placement="auth-banner" variant="inline" />
            </div>

            <button
              onClick={close}
              className="w-full mt-3 py-2 rounded-xl text-[11px] font-bold text-slate-500 hover:text-slate-300 transition"
            >
              Continuar como visitante
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
