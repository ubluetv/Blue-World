/**
 * textures — texturas procedurais leves (sem downloads) para dar vida ao 3D:
 *  • signTexture(name, accent)  → placa da loja com texto real
 *  • windowTexture()            → grelha de janelas iluminadas
 *  • bannerTexture(text)        → outdoor/banner da cidade
 * Tudo CanvasTexture (GPU-friendly, gerado 1x e reutilizado).
 */
import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/** Placa de loja com nome real (canvas → textura) */
export function signTexture(name: string, accent = '#22d3ee'): THREE.Texture {
  const key = `sign:${name}:${accent}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d')!;
  // fundo escuro premium
  const grad = ctx.createLinearGradient(0, 0, 512, 128);
  grad.addColorStop(0, '#0b1220');
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);
  // borda accent
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);
  // brilho
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.15;
  ctx.fillRect(8, 8, 496, 10);
  ctx.globalAlpha = 1;
  // texto
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = name.length > 26 ? name.slice(0, 24) + '…' : name;
  ctx.fillText(text.toUpperCase(), 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** Grelha de janelas (tileável) */
export function windowTexture(): THREE.Texture {
  const key = 'windows';
  if (cache.has(key)) return cache.get(key)!;
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, 256, 256);
  const cols = 4, rows = 4;
  const gw = 256 / cols, gh = 256 / rows;
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      const lit = (x * 7 + y * 13) % 5 !== 0;
      ctx.fillStyle = lit ? '#fbbf24' : '#1e293b';
      ctx.fillRect(x * gw + gw * 0.22, y * gh + gh * 0.22, gw * 0.56, gh * 0.5);
      // moldura
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x * gw + gw * 0.22, y * gh + gh * 0.22, gw * 0.56, gh * 0.5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

/** Outdoor/banner grande com texto da cidade */
export function bannerTexture(title: string, subtitle: string, accent = '#22d3ee'): THREE.Texture {
  const key = `banner:${title}:${subtitle}:${accent}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = makeCanvas(1024, 256);
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#020617');
  grad.addColorStop(0.5, '#0f172a');
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 1008, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title.toUpperCase(), 512, 120);
  ctx.fillStyle = accent;
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(subtitle, 512, 196);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** Balão de fala flutuante sobre o NPC (ex.: "Olá! Quer falar?") */
export function bubbleTexture(text: string, sub = '', accent = '#38bdf8'): THREE.Texture {
  const key = `bubble:${text}:${sub}:${accent}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = makeCanvas(512, 192);
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 192);

  // corpo do balão
  const r = 34;
  ctx.beginPath();
  ctx.moveTo(r, 10);
  ctx.lineTo(512 - r, 10);
  ctx.quadraticCurveTo(506, 10, 506, 74);
  ctx.quadraticCurveTo(506, 138, 512 - r, 138);
  ctx.lineTo(256 + 26, 138);
  ctx.lineTo(256, 182);
  ctx.lineTo(256 - 26, 138);
  ctx.lineTo(r, 138);
  ctx.quadraticCurveTo(6, 138, 6, 74);
  ctx.quadraticCurveTo(6, 10, r, 10);
  ctx.closePath();
  ctx.fillStyle = 'rgba(2,6,23,0.94)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.stroke();

  // texto principal
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let font = 56;
  do {
    ctx.font = `bold ${font}px Arial, sans-serif`;
    if (ctx.measureText(text).width <= 456) break;
    font -= 3;
  } while (font > 22);
  ctx.fillText(text, 256, sub ? 58 : 74);

  // subtítulo
  if (sub) {
    ctx.fillStyle = accent;
    let f2 = 34;
    do {
      ctx.font = `bold ${f2}px Arial, sans-serif`;
      if (ctx.measureText(sub).width <= 440) break;
      f2 -= 2;
    } while (f2 > 18);
    ctx.fillText(sub, 256, 108);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** Marcador flutuante (ex.: TERRENO À VENDA, LOJA, BANCO) */
export function markerTexture(label: string, color = '#22c55e'): THREE.Texture {
  const key = `marker:${label}:${color}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  const r = 60;
  ctx.beginPath();
  ctx.moveTo(r, 6);
  ctx.lineTo(512 - r, 6);
  ctx.quadraticCurveTo(506, 6, 506, 64);
  ctx.quadraticCurveTo(506, 122, 512 - r, 122);
  ctx.lineTo(r, 122);
  ctx.quadraticCurveTo(6, 122, 6, 64);
  ctx.quadraticCurveTo(6, 6, r, 6);
  ctx.closePath();
  ctx.fillStyle = 'rgba(2,6,23,0.92)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(52, 64, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const text = label.length > 26 ? label.slice(0, 24) + '…' : label;
  let font = 46;
  do {
    ctx.font = `bold ${font}px Arial, sans-serif`;
    if (ctx.measureText(text.toUpperCase()).width <= 512 - 104) break;
    font -= 3;
  } while (font > 20);
  ctx.fillText(text.toUpperCase(), 90, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/**
 * Vitral gótico procedural — rosácea ou janela em lanceta.
 * Usado na igreja (fachada, torre e interior) e brilha com o bloom à noite.
 */
export function stainedGlassTexture(kind: 'rose' | 'lancet' = 'rose'): THREE.Texture {
  const key = `stained:${kind}`;
  if (cache.has(key)) return cache.get(key)!;
  const c = kind === 'rose' ? makeCanvas(512, 512) : makeCanvas(384, 512);
  const ctx = c.getContext('2d')!;
  const palette = ['#f59e0b', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#eab308', '#06b6d4', '#fb7185'];

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, c.width, c.height);

  if (kind === 'rose') {
    const cx = 256;
    const cy = 256;
    const r = 232;
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2;
      const a1 = ((i + 1) / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = palette[i % palette.length];
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    // anéis de chumbo e pétalas
    for (const ring of [0.78, 0.54, 0.3]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ring, 0, Math.PI * 2);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * ring + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(226,232,240,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.54, cy + Math.sin(a) * r * 0.54, 24, 0, Math.PI * 2);
      ctx.fillStyle = palette[(i + 2) % palette.length];
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.stroke();
    // moldura de pedra
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 18;
    ctx.stroke();
  } else {
    const w = c.width;
    const h = c.height;
    const left = 34;
    const right = w - 34;
    const bottom = h - 26;
    const top = 44;
    const midX = w / 2;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(left, bottom);
      ctx.lineTo(left, top + 96);
      ctx.quadraticCurveTo(left, top, midX, top);
      ctx.quadraticCurveTo(right, top, right, top + 96);
      ctx.lineTo(right, bottom);
      ctx.closePath();
    };

    ctx.save();
    trace();
    ctx.clip();
    const grad = ctx.createLinearGradient(0, top, 0, bottom);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.55, '#0c4a6e');
    grad.addColorStop(1, '#3b0764');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // panos de vidro em losango
    const cell = 62;
    for (let row = 0; row < Math.ceil(h / cell); row++) {
      for (let col = 0; col < Math.ceil(w / cell); col++) {
        const x = col * cell + (row % 2 ? cell / 2 : 0);
        const y = row * cell;
        ctx.beginPath();
        ctx.moveTo(x, y - cell / 2);
        ctx.lineTo(x + cell / 2, y);
        ctx.lineTo(x, y + cell / 2);
        ctx.lineTo(x - cell / 2, y);
        ctx.closePath();
        ctx.fillStyle = palette[(row * 3 + col * 5) % palette.length];
        ctx.globalAlpha = 0.72;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }

    // figura central com auréola
    ctx.fillStyle = 'rgba(253,230,138,0.95)';
    ctx.beginPath();
    ctx.arc(midX, 196, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(midX - 58, 420);
    ctx.quadraticCurveTo(midX - 48, 246, midX, 246);
    ctx.quadraticCurveTo(midX + 48, 246, midX + 58, 420);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.stroke();
    // cruz dourada
    ctx.fillStyle = '#facc15';
    ctx.fillRect(midX - 7, 108, 14, 150);
    ctx.fillRect(midX - 46, 146, 92, 14);
    ctx.restore();

    trace();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}
