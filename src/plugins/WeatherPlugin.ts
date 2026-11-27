// src/plugins/WeatherPlugin.ts
// Dynamic weather system: rain, fog, wind. Reacts to in-game hour and randomness.

import * as THREE from 'three';
import { BlueWorldPlugin } from './types';

export type WeatherState = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog';

export const WeatherPlugin: BlueWorldPlugin = {
  id: 'weather',
  name: 'Dynamic Weather',
  version: '1.0.0',
  objects: [],
  init(ctx) {
    // Rain particles
    const rainCount = 1500;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount * 3; i += 3) {
      rainPos[i] = (Math.random() - 0.5) * 120;
      rainPos[i + 1] = Math.random() * 40;
      rainPos[i + 2] = (Math.random() - 0.5) * 120;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.15,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const rain = new THREE.Points(rainGeo, rainMat);
    (this as any)._rain = rain;
    (this as any)._rainPos = rainPos;
    ctx.scene.add(rain);

    // Weather state
    (this as any)._state = 'clear' as WeatherState;
    (this as any)._targetOpacity = 0;
    (this as any)._wind = 0;

    // Random weather changes every ~30s
    (this as any)._timer = setInterval(() => {
      const r = Math.random();
      let next: WeatherState = 'clear';
      if (r < 0.35) next = 'clear';
      else if (r < 0.55) next = 'cloudy';
      else if (r < 0.75) next = 'rain';
      else if (r < 0.88) next = 'fog';
      else next = 'storm';
      (this as any)._state = next;
      (this as any)._targetOpacity =
        next === 'rain' ? 0.55 : next === 'storm' ? 0.85 : 0.0;
      (this as any)._wind = next === 'storm' ? 0.6 : next === 'rain' ? 0.25 : 0;
      ctx.emit('weather:changed', { state: next });
    }, 30000);
  },
  update(ctx, delta, time) {
    const rain = (this as any)._rain as THREE.Points;
    const rainPos = (this as any)._rainPos as Float32Array;
    const mat = rain.material as THREE.PointsMaterial;
    const target = (this as any)._targetOpacity as number;
    mat.opacity += (target - mat.opacity) * delta * 0.5;
    const wind = (this as any)._wind as number;

    // Animate rain
    for (let i = 1; i < rainPos.length; i += 3) {
      rainPos[i] -= delta * (18 + Math.random() * 6);
      rainPos[i - 1] += wind * delta * 2;
      if (rainPos[i] < 0) {
        rainPos[i] = 40;
        rainPos[i - 1] = (Math.random() - 0.5) * 120;
        rainPos[i + 1] = (Math.random() - 0.5) * 120;
      }
    }
    rain.geometry.attributes.position.needsUpdate = true;

    // Fog density based on weather
    const state = (this as any)._state as WeatherState;
    if (state === 'fog' || state === 'storm') {
      ctx.scene.fog = new THREE.FogExp2(0x0f172a, state === 'storm' ? 0.025 : 0.035);
    } else {
      // restore default-ish
      if (ctx.scene.fog && (ctx.scene.fog as THREE.FogExp2).density > 0.02) {
        ctx.scene.fog = new THREE.FogExp2(0x075985, 0.008);
      }
    }
  },
  dispose(ctx) {
    const rain = (this as any)._rain as THREE.Points;
    if (rain) ctx.scene.remove(rain);
    if ((this as any)._timer) clearInterval((this as any)._timer);
  },
};