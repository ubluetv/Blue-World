import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { X, Smartphone, CreditCard, CheckCircle, Loader } from 'lucide-react';
import { saveTransaction } from '../firebase';

export type PaymentMethod = 'mpesa' | 'emola' | 'bank';

export const PaymentModal: React.FC<{ onClose: () => void; amountMT: number; onSuccess: (method: PaymentMethod, ref: string) => void }> = ({ onClose, amountMT, onSuccess }) => {
  const { player } = useGame();
  const [method, setMethod] = useState<PaymentMethod>('mpesa');
  const [phone, setPhone] = useState('');
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState(false);
  const [ref, setRef] = useState('');

  const handlePay = async () => {
    if (!phone.trim()) return;
    setProcessing(true);
    // Simulate payment gateway call (M-Pesa/e-Mola)
    await new Promise((r) => setTimeout(r, 2000));
    const txRef = `TX-${Date.now().toString(36).toUpperCase()}`;
    setRef(txRef);
    setProcessing(false);
    setDone(true);
    // Persist transaction
    saveTransaction({
      id: txRef,
      userId: player.id,
      type: 'deposit',
      amountMT,
      amountBC: amountMT * 10 * 0.95,
      fee: amountMT * 0.05,
      status: 'completed',
      paymentMethod: method,
      reference: txRef,
      createdAt: new Date().toISOString(),
    });
    onSuccess(method, txRef);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 backdrop-blur-sm">
      <div className="max-w-md w-full mx-4 bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-emerald-300">💳 Pagamento Móvel</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">✕</button>
        </div>

        {!done ? (
          <>
            <div className="mb-4 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs">
              <div className="flex justify-between"><span className="text-slate-400">Valor:</span><span className="text-emerald-300 font-mono">{amountMT} MT</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Recebe:</span><span className="text-cyan-300 font-mono">{(amountMT * 10 * 0.95).toFixed(0)} BC</span></div>
            </div>

            <div className="flex gap-2 mb-4">
              {(['mpesa', 'emola', 'bank'] as PaymentMethod[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setMethod(m)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${method === m ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  {m === 'mpesa' ? 'M-Pesa' : m === 'emola' ? 'e-Mola' : 'Banco'}
                </button>
              ))}
            </div>

            <div className="mb-4">
              <label className="text-xs text-slate-400 mb-1 block">
                {method === 'bank' ? 'Número de conta' : 'Número de telefone'}
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={method === 'mpesa' ? '84/85 xxx xxxx' : method === 'emola' ? '86/87 xxx xxxx' : 'Conta bancária'}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              onClick={handlePay}
              disabled={processing || !phone.trim()}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition disabled:bg-slate-800 disabled:text-slate-500 flex items-center justify-center gap-2"
            >
              {processing ? <><Loader className="w-4 h-4 animate-spin" /> Processando...</> : <><Smartphone className="w-4 h-4" /> Pagar {amountMT} MT</>}
            </button>

            <div className="mt-3 text-[10px] text-slate-500 text-center">
              Pagamento processado em tempo real. A carteira é enviada para o seu e-mail assim que o banco confirma.
            </div>
          </>
        ) : (
          <div className="text-center py-6">
            <CheckCircle className="w-16 h-16 text-emerald-400 mx-auto mb-3" />
            <div className="text-lg font-black text-emerald-300 mb-1">Pagamento Aprovado!</div>
            <div className="text-xs text-slate-400 mb-2">Referência: {ref}</div>
            <div className="text-sm text-cyan-300 font-mono">{(amountMT * 10 * 0.95).toFixed(0)} BC creditados</div>
            <button onClick={onClose} className="mt-4 px-6 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition">Fechar</button>
          </div>
        )}
      </div>
    </div>
  );
};