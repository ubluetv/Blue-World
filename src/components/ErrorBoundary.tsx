/**
 * ErrorBoundary — Impede que um erro na cena 3D deixe a app toda em branco.
 * Mostra um aviso com opção de recarregar.
 */
import React from 'react';

type Props = { children: React.ReactNode; label?: string };
type State = { error: Error | null; info: string };

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null, info: '' };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: any) {
    console.error('[Blue World] Erro capturado:', error, info?.componentStack);
    this.setState({ info: String(info?.componentStack || '').split('\n').slice(0, 4).join('\n') });
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950 p-6">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl">
            <div className="text-4xl mb-3">⚠️</div>
            <h2 className="text-lg font-black text-rose-300 mb-2">Ocorreu um erro</h2>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              {this.props.label ? `Módulo: ${this.props.label}. ` : ''}
              O resto do jogo continua a funcionar. Podes recarregar para recuperar.
            </p>
            <pre className="text-[10px] text-slate-500 bg-slate-950/70 rounded-lg p-3 mb-4 overflow-auto max-h-32 whitespace-pre-wrap">
              {this.state.error.message}
            </pre>
            <div className="flex gap-2">
              <button
                onClick={() => this.setState({ error: null, info: '' })}
                className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-sm transition"
              >
                Tentar de novo
              </button>
              <button
                onClick={() => window.location.reload()}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm transition"
              >
                Recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
