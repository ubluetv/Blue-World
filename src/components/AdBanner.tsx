/**
 * AdBanner — publicidade externa (Google AdSense) com fallback para house ads.
 *
 * • Se o servidor tiver ADSENSE_CLIENT + slot configurado, renderiza o anúncio
 *   real do AdSense e regista impressões/cliques na API económica.
 * • Sem AdSense (ou sem preenchimento), mostra uma campanha interna do mundo,
 *   também com tracking no servidor.
 *
 * O browser nunca calcula receita: apenas informa o evento; o servidor aplica
 * AD_ECPM_USD / AD_CPC_USD e grava em SQLite.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import { economyApi, type AdsConfig } from '../utils/economyApi';
import { INITIAL_CAMPAIGNS, type AdCampaign } from '../data/adSlots';

type Variant = 'banner' | 'card' | 'inline';

let scriptPromise: Promise<void> | null = null;

function loadAdSense(client: string): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    if (typeof document === 'undefined') return reject(new Error('sem document'));
    const existing = document.querySelector<HTMLScriptElement>('script[data-bw-adsense]');
    if (existing) {
      if ((window as any).adsbygoogle) resolve();
      else existing.addEventListener('load', () => resolve(), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.bwAdsense = 'true';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('AdSense bloqueado'));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

function pickHouseAd(placement: string): AdCampaign | null {
  const active = INITIAL_CAMPAIGNS.filter((c) => c.status === 'ativa');
  if (!active.length) return null;
  let hash = 0;
  for (let i = 0; i < placement.length; i++) hash = (hash * 31 + placement.charCodeAt(i)) >>> 0;
  return active[hash % active.length];
}

function track(placement: string, kind: 'impression' | 'click', campaignId?: string) {
  economyApi.adEvent({ placement, kind, campaignId: campaignId || null }).catch(() => {});
}

export function AdBanner({
  placement,
  variant = 'banner',
  className = '',
}: {
  placement: string;
  variant?: Variant;
  className?: string;
}) {
  const [config, setConfig] = useState<AdsConfig | null>(null);
  const [failed, setFailed] = useState(false);
  const [house] = useState(() => pickHouseAd(placement));
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const insRef = useRef<HTMLModElement | null>(null);
  const impression = useRef(false);

  const adsenseSlot = config?.adsense?.slots?.[placement] || '';
  const adsenseEnabled = Boolean(config?.adsense?.enabled && config?.adsense?.client && adsenseSlot);
  const showAdSense = adsenseEnabled && !failed;

  useEffect(() => {
    let alive = true;
    economyApi
      .adsConfig()
      .then((c) => {
        if (alive) setConfig(c);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Impressão apenas quando o banner entra realmente no ecrã.
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      if (!impression.current) {
        impression.current = true;
        track(placement, 'impression', house?.id);
      }
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !impression.current) {
          impression.current = true;
          track(placement, 'impression', house?.id);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [placement, house?.id]);

  // Carrega o script do AdSense e pede um anúncio.
  useEffect(() => {
    if (!showAdSense || !config) return;
    let alive = true;
    loadAdSense(config.adsense.client)
      .then(() => {
        if (!alive) return;
        try {
          ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
        } catch {}
        // Se o AdSense não preencher em 3,5s, mostra house ad.
        window.setTimeout(() => {
          if (!alive) return;
          const status = insRef.current?.getAttribute('data-ad-status');
          if (status === 'unfilled' || status === 'error') setFailed(true);
        }, 3500);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [showAdSense, config]);

  const houseStyle = useMemo(() => {
    if (variant === 'inline') return 'px-3 py-2';
    if (variant === 'card') return 'p-4';
    return 'px-3 py-2.5 sm:px-4 sm:py-3';
  }, [variant]);

  if (showAdSense && config) {
    return (
      <div ref={wrapRef} className={`relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/50 ${className}`}>
        <div className="flex items-center justify-between px-3 pt-1.5">
          <span className="text-[8px] uppercase tracking-[0.2em] text-slate-600 font-bold">Publicidade</span>
          <span className="text-[8px] text-slate-700">Google AdSense</span>
        </div>
        <ins
          ref={insRef}
          className="adsbygoogle block"
          style={{ display: 'block', minHeight: variant === 'inline' ? 60 : 90 }}
          data-ad-client={config.adsense.client}
          data-ad-slot={adsenseSlot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  if (!house) {
    return (
      <div ref={wrapRef} className={`rounded-2xl border border-dashed border-slate-800 bg-slate-950/30 px-4 py-6 text-center ${className}`}>
        <Megaphone className="w-5 h-5 text-slate-600 mx-auto mb-1" />
        <p className="text-[10px] text-slate-600">Espaço publicitário disponível · fala com a administração</p>
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className={`relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-950/90 via-slate-900/80 to-slate-950/90 ${className}`}
    >
      <div className={`flex items-center gap-3 ${houseStyle}`}>
        <div className="w-9 h-9 shrink-0 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-lg">
          {house.id.includes('motors') ? '🚗' : house.id.includes('gourmet') ? '🍽️' : '☕'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[8px] uppercase tracking-[0.18em] text-slate-600 font-bold">Publicidade</span>
            <span className="text-[8px] text-slate-700">·</span>
            <span className="text-[8px] text-slate-600 truncate">{house.advertiser}</span>
          </div>
          <div className="text-xs font-black text-slate-200 truncate">{house.title}</div>
          {variant !== 'inline' && <div className="text-[10px] text-slate-500 truncate">{house.body}</div>}
        </div>
        <button
          onClick={() => {
            track(placement, 'click', house.id);
            try {
              window.dispatchEvent(new CustomEvent('bw:open-marketplace'));
            } catch {}
          }}
          className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-cyan-600/90 hover:bg-cyan-500 px-2.5 py-1.5 text-[10px] font-black text-white transition active:scale-95"
        >
          Ver <ExternalLink className="w-3 h-3" />
        </button>
      </div>
      <div className="h-[2px] bg-gradient-to-r from-cyan-500/60 via-violet-500/40 to-transparent" />
    </div>
  );
}
