/**
 * music — Trilha sonora adaptativa do Blue World.
 *
 * Música 100% procedural (Web Audio, sem ficheiros de áudio):
 * cada zona do mundo tem o seu humor — pad, arpejo e ritmo próprios —
 * e a mudança é feita por crossfade.
 *
 * Zonas: cidade · mato · interior · voo · clube · noite
 */

export type MusicMood = 'cidade' | 'mato' | 'interior' | 'voo' | 'clube' | 'noite';

type MoodDef = {
  /** nota base (MIDI) */
  root: number;
  /** escala: intervalos em semitons */
  scale: number[];
  /** BPM */
  bpm: number;
  /** timbre do pad */
  pad: 'sine' | 'triangle' | 'sawtooth';
  /** timbre do arpejo */
  arp: 'sine' | 'triangle' | 'square';
  /** padrão de notas do arpejo (índices na escala, -1 = pausa) */
  pattern: number[];
  /** volume do pad 0..1 */
  padLevel: number;
  /** volume do arpejo 0..1 */
  arpLevel: number;
  /** pulso de bateria 0..1 */
  drumLevel: number;
  /** filtro do pad (Hz) */
  cutoff: number;
};

const MOODS: Record<MusicMood, MoodDef> = {
  cidade: {
    root: 57, // A3
    scale: [0, 3, 5, 7, 10], // pentatónica menor
    bpm: 78,
    pad: 'triangle',
    arp: 'sine',
    pattern: [0, -1, 2, -1, 4, -1, 2, -1],
    padLevel: 0.05,
    arpLevel: 0.055,
    drumLevel: 0.05,
    cutoff: 1100,
  },
  mato: {
    root: 55, // G3
    scale: [0, 2, 4, 7, 9],
    bpm: 62,
    pad: 'sine',
    arp: 'sine',
    pattern: [0, -1, -1, 2, -1, 4, -1, -1],
    padLevel: 0.07,
    arpLevel: 0.035,
    drumLevel: 0.012,
    cutoff: 760,
  },
  interior: {
    root: 60, // C4
    scale: [0, 2, 4, 5, 7, 9],
    bpm: 70,
    pad: 'triangle',
    arp: 'triangle',
    pattern: [0, 2, 4, 2, 5, 4, 2, 0],
    padLevel: 0.055,
    arpLevel: 0.04,
    drumLevel: 0.03,
    cutoff: 1400,
  },
  voo: {
    root: 53, // F3
    scale: [0, 2, 4, 7, 9, 12],
    bpm: 96,
    pad: 'sawtooth',
    arp: 'triangle',
    pattern: [0, 2, 4, 5, 4, 2, 0, -1],
    padLevel: 0.06,
    arpLevel: 0.06,
    drumLevel: 0.055,
    cutoff: 1800,
  },
  clube: {
    root: 52, // E3
    scale: [0, 3, 5, 6, 7, 10],
    bpm: 124,
    pad: 'sawtooth',
    arp: 'square',
    pattern: [0, -1, 3, -1, 4, -1, 3, 0],
    padLevel: 0.05,
    arpLevel: 0.05,
    drumLevel: 0.075,
    cutoff: 2400,
  },
  noite: {
    root: 50, // D3
    scale: [0, 1, 5, 7, 8],
    bpm: 54,
    pad: 'sine',
    arp: 'sine',
    pattern: [0, -1, -1, -1, 3, -1, -1, -1],
    padLevel: 0.06,
    arpLevel: 0.022,
    drumLevel: 0.008,
    cutoff: 620,
  },
};

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class MusicEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private padGain: GainNode | null = null;
  private arpGain: GainNode | null = null;
  private drumGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private timer: number | undefined = undefined;
  private step = 0;
  private nextTime = 0;
  private mood: MusicMood = 'cidade';
  private target: MusicMood = 'cidade';
  public enabled = true;
  private started = false;

  /** Inicia a música (precisa de gesto do utilizador) */
  start() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);

      this.padGain = this.ctx.createGain();
      this.padGain.gain.value = 0;
      this.padFilter = this.ctx.createBiquadFilter();
      this.padFilter.type = 'lowpass';
      this.padFilter.frequency.value = MOODS[this.mood].cutoff;
      this.padFilter.Q.value = 0.6;
      this.padGain.connect(this.padFilter);
      this.padFilter.connect(this.master);

      this.arpGain = this.ctx.createGain();
      this.arpGain.gain.value = 0;
      this.arpGain.connect(this.master);

      this.drumGain = this.ctx.createGain();
      this.drumGain.gain.value = 0;
      this.drumGain.connect(this.master);

      this.started = true;
      this.nextTime = this.ctx.currentTime + 0.1;
      this.applyMoodLevels(this.mood, 0.01);
      this.schedule();
    } catch {}
  }

  /** Define o humor (com crossfade) */
  setMood(mood: MusicMood) {
    if (!this.enabled) return;
    this.target = mood;
    if (!this.started) {
      this.mood = mood;
      return;
    }
    if (mood === this.mood) return;
    const t = this.ctx!.currentTime;
    const def = MOODS[mood];
    // crossfade dos níveis
    this.padGain?.gain.linearRampToValueAtTime(def.padLevel, t + 2.2);
    this.arpGain?.gain.linearRampToValueAtTime(def.arpLevel, t + 2.2);
    this.drumGain?.gain.linearRampToValueAtTime(def.drumLevel, t + 2.2);
    this.padFilter?.frequency.linearRampToValueAtTime(def.cutoff, t + 2.2);
    this.mood = mood;
    this.step = 0;
  }

  private applyMoodLevels(mood: MusicMood, time: number) {
    const def = MOODS[mood];
    this.padGain?.gain.setValueAtTime(def.padLevel, time);
    this.arpGain?.gain.setValueAtTime(def.arpLevel, time);
    this.drumGain?.gain.setValueAtTime(def.drumLevel, time);
    this.padFilter?.frequency.setValueAtTime(def.cutoff, time);
  }

  /** Agenda as notas com lookahead (padrão de Web Audio) */
  private schedule() {
    if (!this.ctx) return;
    const lookahead = 0.2;
    const tick = () => {
      if (!this.ctx) return;
      const def = MOODS[this.mood];
      const stepDur = 60 / def.bpm / 2; // colcheias
      while (this.nextTime < this.ctx.currentTime + lookahead) {
        this.playStep(this.step, this.nextTime, def);
        this.nextTime += stepDur;
        this.step = (this.step + 1) % 32;
      }
    };
    this.timer = window.setInterval(tick, 60);
  }

  private playStep(step: number, time: number, def: MoodDef) {
    if (!this.ctx) return;

    // ——— Pad: acorde sustentado no início de cada compasso ———
    if (step % 8 === 0) {
      const chordRoot = def.root - 12;
      [0, 3, 7].forEach((iv, i) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = def.pad;
        osc.frequency.value = midiToFreq(chordRoot + iv);
        osc.detune.value = (i - 1) * 6;
        g.gain.setValueAtTime(0, time);
        g.gain.linearRampToValueAtTime(0.34, time + 0.6);
        g.gain.linearRampToValueAtTime(0, time + 3.2);
        osc.connect(g);
        g.connect(this.padGain!);
        osc.start(time);
        osc.stop(time + 3.4);
      });
    }

    // ——— Arpejo ———
    const idx = def.pattern[step % def.pattern.length];
    if (idx >= 0) {
      const note = def.root + def.scale[idx % def.scale.length] + (idx >= def.scale.length ? 12 : 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = def.arp;
      osc.frequency.value = midiToFreq(note);
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(0.5, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.42);
      osc.connect(g);
      g.connect(this.arpGain!);
      osc.start(time);
      osc.stop(time + 0.45);
    }

    // ——— Percussão suave ———
    if (def.drumLevel > 0.02) {
      // bumbo no 1 e 3
      if (step % 8 === 0 || step % 16 === 8) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, time);
        osc.frequency.exponentialRampToValueAtTime(45, time + 0.14);
        g.gain.setValueAtTime(0.7, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
        osc.connect(g);
        g.connect(this.drumGain!);
        osc.start(time);
        osc.stop(time + 0.2);
      }
      // chimbal nos contratempos
      if (step % 4 === 2) {
        const buf = this.ctx.createBuffer(1, 2205, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
        src.connect(g);
        g.connect(this.drumGain!);
        src.start(time);
      }
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    try {
      this.master?.gain.linearRampToValueAtTime(0, this.ctx!.currentTime + 0.6);
    } catch {}
  }

  resume() {
    try {
      this.ctx?.resume();
    } catch {}
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) {
      try {
        this.padGain?.gain.linearRampToValueAtTime(0, this.ctx!.currentTime + 0.5);
        this.arpGain?.gain.linearRampToValueAtTime(0, this.ctx!.currentTime + 0.5);
        this.drumGain?.gain.linearRampToValueAtTime(0, this.ctx!.currentTime + 0.5);
      } catch {}
    } else if (this.started && this.ctx) {
      const def = MOODS[this.mood];
      const t = this.ctx.currentTime;
      this.padGain?.gain.linearRampToValueAtTime(def.padLevel, t + 1.5);
      this.arpGain?.gain.linearRampToValueAtTime(def.arpLevel, t + 1.5);
      this.drumGain?.gain.linearRampToValueAtTime(def.drumLevel, t + 1.5);
    }
  }
}

export const music = new MusicEngine();

/**
 * Escolhe o humor musical a partir do estado do jogador.
 */
export function moodFor(playerZ: number, inside: boolean, flying: boolean, inGameHour: number, nearClub: boolean): MusicMood {
  if (flying) return 'voo';
  if (inside) return 'interior';
  if (nearClub) return 'clube';
  if (playerZ > 190) return 'mato';
  if (inGameHour < 6 || inGameHour >= 21) return 'noite';
  return 'cidade';
}
