import * as THREE from 'three';

/**
 * Procedural PBR and High-Fidelity Canvas Textures for Blue World 3D
 * Zero external file dependencies - pure algorithmic canvas generation.
 */

// 1. High-Detail Asphalt Road Texture
export function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base dark asphalt
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 1024, 1024);

    // Procedural asphalt grain noise
    const imgData = ctx.getImageData(0, 0, 1024, 1024);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 22;
      data[i] = Math.max(10, Math.min(35, data[i] + noise));
      data[i + 1] = Math.max(12, Math.min(40, data[i + 1] + noise));
      data[i + 2] = Math.max(18, Math.min(50, data[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle tar streaks & road patches
    ctx.fillStyle = 'rgba(8, 12, 20, 0.4)';
    for (let j = 0; j < 8; j++) {
      const rx = Math.random() * 900;
      const ry = Math.random() * 900;
      ctx.fillRect(rx, ry, 60 + Math.random() * 120, 15 + Math.random() * 40);
    }

    // Outer curb white solid edge lines
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(20, 40, 984, 14);
    ctx.fillRect(20, 970, 984, 14);

    // Central double yellow dividing lines
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(20, 502, 984, 8);
    ctx.fillRect(20, 514, 984, 8);

    // Manhole covers along the road
    [240, 780].forEach((mx) => {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(mx, 320, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Radial slots on manhole
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(a) * 10, 320 + Math.sin(a) * 10);
        ctx.lineTo(mx + Math.cos(a) * 26, 320 + Math.sin(a) * 26);
        ctx.stroke();
      }
    });

    // Pedestrian crosswalk stripes at both ends
    ctx.fillStyle = '#f8fafc';
    for (let z = 120; z < 900; z += 90) {
      ctx.fillRect(60, z, 50, 45);
      ctx.fillRect(914, z, 50, 45);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// 2. High-Fidelity Sidewalk Paver Texture
export function createSidewalkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Paver base stone color
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 512);

    // Individual paving tiles (64x64 grid)
    const tileSize = 64;
    for (let x = 0; x < 512; x += tileSize) {
      for (let y = 0; y < 512; y += tileSize) {
        const shade = Math.floor(Math.random() * 12);
        ctx.fillStyle = `rgb(${30 + shade}, ${41 + shade}, ${59 + shade})`;
        ctx.fillRect(x + 2, y + 2, tileSize - 4, tileSize - 4);

        // Subtle tile bevel
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, tileSize - 4, tileSize - 4);
      }
    }

    // Grout lines
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Tactile warning braille strip (yellow pedestrian guidance)
    ctx.fillStyle = '#eab308';
    for (let tx = 20; tx < 500; tx += 40) {
      ctx.beginPath();
      ctx.arc(tx, 480, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// 3. Modern Glass Facade & Window Grid Texture
export function createFacadeTexture(
  theme: 'tower' | 'commercial' | 'palace' | 'residential',
  isPlayerOwned: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Exterior wall cladding
    ctx.fillStyle = isPlayerOwned ? '#03192e' : theme === 'palace' ? '#1e293b' : '#0f172a';
    ctx.fillRect(0, 0, 512, 512);

    const rows = theme === 'tower' ? 12 : 8;
    const cols = 8;
    const padX = 14;
    const padY = 16;
    const winW = (512 - padX * (cols + 1)) / cols;
    const winH = (512 - padY * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = padX + c * (winW + padX);
        const y = padY + r * (winH + padY);

        // Window frame
        ctx.fillStyle = '#334155';
        ctx.fillRect(x - 2, y - 2, winW + 4, winH + 4);

        // Glass pane: randomly lit or reflective
        const isLit = Math.random() > 0.45;
        if (isLit) {
          const warmOrCyan = Math.random() > 0.4;
          ctx.fillStyle = isPlayerOwned
            ? 'rgba(56, 189, 248, 0.9)'
            : warmOrCyan
            ? 'rgba(254, 240, 138, 0.85)'
            : 'rgba(186, 230, 253, 0.85)';
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
        }
        ctx.fillRect(x, y, winW, winH);

        // Glass reflection diagonal highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + winW * 0.6, y);
        ctx.lineTo(x, y + winH * 0.8);
        ctx.fill();
      }
    }

    // Accent architectural stripes
    ctx.fillStyle = isPlayerOwned ? '#0284c7' : '#38bdf8';
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 500, 512, 12);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// 4. Island Ocean Water Normal / Ripple Texture
export function createWaterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep turquoise water base
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#0369a1');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#0ea5e9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Wave foam caustics
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2.5;

    for (let i = 0; i < 40; i++) {
      const cx = Math.random() * 512;
      const cy = Math.random() * 512;
      const rad = 25 + Math.random() * 45;

      ctx.beginPath();
      ctx.arc(cx, cy, rad, Math.random() * Math.PI, Math.PI * 1.8);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// 5. Lawn / Greenery Park Texture
export function createLawnTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 512, 512);

    const imgData = ctx.getImageData(0, 0, 512, 512);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const gDelta = (Math.random() - 0.5) * 35;
      data[i] = Math.max(2, Math.min(25, data[i] + gDelta * 0.3));
      data[i + 1] = Math.max(50, Math.min(130, data[i + 1] + gDelta));
      data[i + 2] = Math.max(30, Math.min(90, data[i + 2] + gDelta * 0.7));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
