/**
 * spatialIndex — índice espacial em grelha (chunking) do Blue Engine v2.
 *
 * Em cidades grandes, procurar/pré-renderizar todos os edifícios a cada
 * frame é O(n). Com este índice, só visitamos os chunks que intersectam
 * a área de interesse (raio), passando a complexidade a O(k), onde k é o
 * número de edifícios visíveis — independentemente do tamanho总 da cidade.
 */
export const CHUNK_SIZE = 80;

export function chunkCoord(value: number): number {
  return Math.floor(value / CHUNK_SIZE);
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx}:${cz}`;
}

export type IndexedPoint<T> = {
  x: number;
  z: number;
  item: T;
};

export class SpatialIndex<T> {
  private buckets = new Map<string, IndexedPoint<T>[]>();
  private all: IndexedPoint<T>[] = [];

  constructor(points: IndexedPoint<T>[] = []) {
    for (const point of points) this.insert(point);
  }

  insert(point: IndexedPoint<T>) {
    this.all.push(point);
    const key = chunkKey(chunkCoord(point.x), chunkCoord(point.z));
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    bucket.push(point);
  }

  /** Todos os pontos dentro de um círculo (raio em metros). */
  queryRadius(x: number, z: number, radius: number): IndexedPoint<T>[] {
    const out: IndexedPoint<T>[] = [];
    const r2 = radius * radius;
    const minCX = chunkCoord(x - radius);
    const maxCX = chunkCoord(x + radius);
    const minCZ = chunkCoord(z - radius);
    const maxCZ = chunkCoord(z + radius);
    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const bucket = this.buckets.get(chunkKey(cx, cz));
        if (!bucket) continue;
        for (const point of bucket) {
          const dx = point.x - x;
          const dz = point.z - z;
          if (dx * dx + dz * dz <= r2) out.push(point);
        }
      }
    }
    return out;
  }

  /** Pontos cujo chunk está dentro de um raio em chunks. */
  queryChunks(x: number, z: number, chunkRadius: number): IndexedPoint<T>[] {
    const out: IndexedPoint<T>[] = [];
    const pcx = chunkCoord(x);
    const pcz = chunkCoord(z);
    for (let cx = pcx - chunkRadius; cx <= pcx + chunkRadius; cx++) {
      for (let cz = pcz - chunkRadius; cz <= pcz + chunkRadius; cz++) {
        const bucket = this.buckets.get(chunkKey(cx, cz));
        if (bucket) out.push(...bucket);
      }
    }
    return out;
  }

  get size() {
    return this.all.length;
  }

  get chunkCount() {
    return this.buckets.size;
  }
}
