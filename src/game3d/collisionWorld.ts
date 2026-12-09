/**
 * collisionWorld — colisores estáticos do mundo.
 *
 * As camadas 3D (cidade, mato, aeroporto, mobiliário urbano) registam aqui as
 * suas caixas/círculos quando montam. O PlayerR3F lê a lista já achatada e
 * resolve o movimento contra ela. Assim o objeto desenhado e o objeto sólido
 * usam exatamente a mesma posição.
 */

export type CircleCollider = { x: number; z: number; r: number };
export type BoxCollider = { minX: number; maxX: number; minZ: number; maxZ: number };

type ColliderGroup = {
  circles: CircleCollider[];
  boxes: BoxCollider[];
};

const groups = new Map<string, ColliderGroup>();
let circlesCache: CircleCollider[] = [];
let boxesCache: BoxCollider[] = [];
let dirty = true;

/** Regista (ou substitui) um grupo de colisores com uma chave estável. */
export function setColliders(
  key: string,
  data: { circles?: CircleCollider[]; boxes?: BoxCollider[] }
): void {
  groups.set(key, { circles: data.circles ?? [], boxes: data.boxes ?? [] });
  dirty = true;
}

/** Remove um grupo (ex.: cidade que saiu do raio de visão). */
export function clearColliders(key: string): void {
  if (groups.delete(key)) dirty = true;
}

function rebuild(): void {
  if (!dirty) return;
  const circles: CircleCollider[] = [];
  const boxes: BoxCollider[] = [];
  for (const group of groups.values()) {
    for (const c of group.circles) circles.push(c);
    for (const b of group.boxes) boxes.push(b);
  }
  circlesCache = circles;
  boxesCache = boxes;
  dirty = false;
}

export function getCircleColliders(): CircleCollider[] {
  rebuild();
  return circlesCache;
}

export function getBoxColliders(): BoxCollider[] {
  rebuild();
  return boxesCache;
}

/** Empurra um ponto para fora de círculos sólidos (árvores, postes, etc.). */
export function pushOutOfCircles(
  x: number,
  z: number,
  radius: number,
  circles: readonly CircleCollider[],
  passes = 2
): { x: number; z: number; hit: boolean } {
  let nx = x;
  let nz = z;
  let hit = false;
  for (let pass = 0; pass < passes; pass++) {
    for (const c of circles) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const rr = radius + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2);
        if (d > 1e-4) {
          const push = (rr - d) / d;
          nx += dx * push;
          nz += dz * push;
        } else {
          nx += rr;
        }
        hit = true;
      }
    }
  }
  return { x: nx, z: nz, hit };
}

/**
 * Resolve um passo de movimento contra caixas (AABB) e círculos.
 * Primeiro tenta o eixo X, depois o Z (para deslizar ao longo das paredes) e
 * por fim empurra para fora dos círculos. As caixas são revalidadas no fim
 * para o empurrão de um círculo nunca deixar o jogador dentro de um edifício.
 */
export function resolveMovement(
  prevX: number,
  prevZ: number,
  dx: number,
  dz: number,
  radius: number,
  boxes: readonly BoxCollider[],
  circles: readonly CircleCollider[]
): { x: number; z: number; hit: boolean } {
  let x = prevX + dx;
  let z = prevZ;
  let hit = false;

  for (const b of boxes) {
    if (
      x + radius > b.minX &&
      x - radius < b.maxX &&
      z + radius > b.minZ &&
      z - radius < b.maxZ
    ) {
      x = dx > 0 ? b.minX - radius : dx < 0 ? b.maxX + radius : prevX;
      hit = true;
    }
  }

  z = prevZ + dz;
  for (const b of boxes) {
    if (
      x + radius > b.minX &&
      x - radius < b.maxX &&
      z + radius > b.minZ &&
      z - radius < b.maxZ
    ) {
      z = dz > 0 ? b.minZ - radius : dz < 0 ? b.maxZ + radius : prevZ;
      hit = true;
    }
  }

  const pushed = pushOutOfCircles(x, z, radius, circles, 2);
  x = pushed.x;
  z = pushed.z;
  hit = hit || pushed.hit;

  // Revalida as caixas: se o empurrão de um círculo entrou numa parede,
  // sai pelo lado mais próximo (nunca atravessa para o outro lado).
  for (const b of boxes) {
    if (
      x + radius > b.minX &&
      x - radius < b.maxX &&
      z + radius > b.minZ &&
      z - radius < b.maxZ
    ) {
      const pushLeft = b.minX - radius - x;
      const pushRight = b.maxX + radius - x;
      const pushBack = b.minZ - radius - z;
      const pushFront = b.maxZ + radius - z;
      const min = Math.min(
        Math.abs(pushLeft),
        Math.abs(pushRight),
        Math.abs(pushBack),
        Math.abs(pushFront)
      );
      if (min === Math.abs(pushLeft)) x = b.minX - radius;
      else if (min === Math.abs(pushRight)) x = b.maxX + radius;
      else if (min === Math.abs(pushBack)) z = b.minZ - radius;
      else z = b.maxZ + radius;
      hit = true;
    }
  }

  return { x, z, hit };
}
