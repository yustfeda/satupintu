/**
 * Generator musik latar atmosfer Japanese Samurai (skala pentatonik Hirajoshi)
 * menggunakan Web Audio API murni — tanpa ketergantungan file eksternal.
 *
 * Lapisan suara:
 * 1. Drone rendah hangat (D2 + A2) dengan filter dinamis lambat
 * 2. Angin pegunungan / bambu tipis (filtered noise)
 * 3. Petikan koto / biwa meditatif dalam skala Hirajoshi (D, E, F, A, Bb)
 * 4. Hembusan shakuhachi jauh & lonceng kuil halus
 * 5. Reverb ruang luas prosedural
 */

const HIRAJOSHI_FREQS = [
  146.83, // D3
  164.81, // E3
  174.61, // F3
  220.0,  // A3
  233.08, // Bb3
  293.66, // D4
  329.63, // E4
  349.23, // F4
  440.0,  // A4
  466.16, // Bb4
  587.33, // D5
];

const MELODY_PATTERNS: number[][] = [
  [5, 7, 8, 5, 3, 4, 3, 0],
  [8, 9, 8, 7, 5, 3, 5, 3],
  [5, 3, 5, 8, 10, 8, 7, 5],
  [3, 4, 5, 7, 8, 7, 5, 0],
];

function createReverbImpulse(ctx: AudioContext, seconds = 3.6, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      channelData[i] = (Math.random() * 2 - 1) * env * 0.55;
    }
  }
  return impulse;
}

function createNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Pink-ish noise yang lebih lembut di telinga
    data[i] = (lastOut + 0.028 * white) / 1.028;
    lastOut = data[i];
    data[i] *= 2.8;
  }
  return buffer;
}

export class SamuraiSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private running = false;
  private targetVolume = 0.42;
  private stepTimer: number | null = null;
  private bellTimer: number | null = null;
  private droneNodes: AudioNode[] = [];
  private patternIndex = 0;
  private noteIndex = 0;

  public async start(volume: number): Promise<boolean> {
    this.targetVolume = Math.min(Math.max(volume, 0), 1);

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }

    if (this.ctx.state !== 'running') {
      return false;
    }

    if (this.running) {
      this.setVolume(this.targetVolume);
      return true;
    }

    this.running = true;
    const now = this.ctx.currentTime;

    // Master bus
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(Math.max(this.targetVolume * 0.72, 0.001), now + 1.8);
    master.connect(this.ctx.destination);
    this.masterGain = master;

    // Reverb bus
    const reverb = this.ctx.createConvolver();
    reverb.buffer = createReverbImpulse(this.ctx, 3.8, 2.5);
    const reverbGain = this.ctx.createGain();
    reverbGain.gain.setValueAtTime(0.42, now);
    reverb.connect(reverbGain);
    reverbGain.connect(master);
    this.reverbNode = reverb;

    this.startDrone(now);
    this.startBambooWind(now);
    this.scheduleNextKotoNote(450);
    this.scheduleNextBell(6500);
    return true;
  }

  public stop(): void {
    if (!this.running || !this.ctx || !this.masterGain) {
      this.running = false;
      return;
    }

    this.running = false;
    if (this.stepTimer !== null) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.bellTimer !== null) {
      window.clearTimeout(this.bellTimer);
      this.bellTimer = null;
    }

    const now = this.ctx.currentTime;
    const currentGain = this.masterGain;
    try {
      currentGain.gain.cancelScheduledValues(now);
      currentGain.gain.setValueAtTime(Math.max(currentGain.gain.value, 0.0001), now);
      currentGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    } catch {
      // Abaikan jika audio context sudah ditutup
    }

    const nodesToStop = [...this.droneNodes];
    this.droneNodes = [];

    window.setTimeout(() => {
      nodesToStop.forEach((node) => {
        try {
          if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
            (node as OscillatorNode).stop();
          }
          node.disconnect();
        } catch {
          // Aman diabaikan
        }
      });
      try {
        currentGain.disconnect();
        this.reverbNode?.disconnect();
      } catch {
        // Aman diabaikan
      }
      if (this.masterGain === currentGain) {
        this.masterGain = null;
        this.reverbNode = null;
      }
    }, 620);
  }

  public setVolume(volume: number): void {
    this.targetVolume = Math.min(Math.max(volume, 0), 1);
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(this.targetVolume * 0.72, 0.0001), now, 0.12);
  }

  public destroy(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private startDrone(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(210, now);
    droneFilter.Q.setValueAtTime(1.1, now);

    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.18, now);

    // LFO lembut agar drone terasa bernapas
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.setValueAtTime(0.08, now);
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start(now);

    // D2 dan A2 (interval fifth khas atmosfer samurai)
    const freqs = [73.42, 110.0, 73.62];
    const types: OscillatorType[] = ['sawtooth', 'triangle', 'sine'];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = types[idx];
      osc.frequency.setValueAtTime(f, now);
      const individualGain = this.ctx.createGain();
      individualGain.gain.setValueAtTime(idx === 0 ? 0.34 : idx === 1 ? 0.28 : 0.42, now);
      osc.connect(individualGain);
      individualGain.connect(droneFilter);
      osc.start(now);
      this.droneNodes.push(osc, individualGain);
    });

    droneFilter.connect(droneGain);
    droneGain.connect(this.masterGain);
    if (this.reverbNode) droneGain.connect(this.reverbNode);

    this.droneNodes.push(lfo, lfoGain, droneFilter, droneGain);
  }

  private startBambooWind(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = createNoiseBuffer(this.ctx, 5);
    noiseSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(420, now);
    windFilter.Q.setValueAtTime(1.8, now);

    const windLfo = this.ctx.createOscillator();
    const windLfoGain = this.ctx.createGain();
    windLfo.frequency.setValueAtTime(0.055, now);
    windLfoGain.gain.setValueAtTime(210, now);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windLfo.start(now);

    const windGain = this.ctx.createGain();
    windGain.gain.setValueAtTime(0.06, now);

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.masterGain);
    if (this.reverbNode) windGain.connect(this.reverbNode);
    noiseSrc.start(now);

    this.droneNodes.push(noiseSrc, windFilter, windLfo, windLfoGain, windGain);
  }

  private playKotoPluck(freq: number, intensity = 0.26): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    // Sedikit bend nada khas petikan dawai Jepang
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.004, now + 0.08);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.45);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.15, 220), now + 1.5);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.14, now);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(intensity, now + 0.016);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

    osc1.connect(filter);
    osc2.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(env);

    env.connect(this.masterGain);
    if (this.reverbNode) env.connect(this.reverbNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 2.95);
    osc2.stop(now + 2.95);
  }

  private playShakuhachiBreath(freq: number): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.65);

    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    vib.frequency.setValueAtTime(4.8, now);
    vibGain.gain.setValueAtTime(2.6, now);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 1.6);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 5.8);

    osc.connect(env);
    env.connect(this.masterGain);
    if (this.reverbNode) env.connect(this.reverbNode);

    osc.start(now);
    vib.start(now);
    osc.stop(now + 6.0);
    vib.stop(now + 6.0);
  }

  private playTempleBell(): void {
    if (!this.ctx || !this.masterGain || !this.running) return;
    const now = this.ctx.currentTime;
    const base = 146.83; // D3
    const partials = [
      { ratio: 1, gain: 0.16, dur: 7.5 },
      { ratio: 2.02, gain: 0.08, dur: 5.5 },
      { ratio: 2.74, gain: 0.05, dur: 4.0 },
    ];

    partials.forEach((p) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * p.ratio, now);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(p.gain, now + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

      osc.connect(env);
      env.connect(this.masterGain);
      if (this.reverbNode) env.connect(this.reverbNode);

      osc.start(now);
      osc.stop(now + p.dur + 0.1);
    });
  }

  private scheduleNextKotoNote(delayMs: number): void {
    if (!this.running) return;
    this.stepTimer = window.setTimeout(() => {
      if (!this.running) return;

      const pattern = MELODY_PATTERNS[this.patternIndex];
      const idx = pattern[this.noteIndex];
      const freq = HIRAJOSHI_FREQS[idx] ?? 293.66;

      this.playKotoPluck(freq, 0.22 + Math.random() * 0.09);

      // Kadang padukan nada oktaf lembut atau hembusan seruling shakuhachi
      if (this.noteIndex === 0 || (this.noteIndex === 4 && Math.random() > 0.4)) {
        this.playShakuhachiBreath(HIRAJOSHI_FREQS[Math.min(idx + 3, HIRAJOSHI_FREQS.length - 1)] ?? 440);
      }

      this.noteIndex += 1;
      let nextDelay = 1350 + Math.floor(Math.random() * 1400);

      if (this.noteIndex >= pattern.length) {
        this.noteIndex = 0;
        this.patternIndex = (this.patternIndex + 1) % MELODY_PATTERNS.length;
        nextDelay = 2800 + Math.floor(Math.random() * 1500);
      }

      this.scheduleNextKotoNote(nextDelay);
    }, delayMs);
  }

  private scheduleNextBell(delayMs: number): void {
    if (!this.running) return;
    this.bellTimer = window.setTimeout(() => {
      if (!this.running) return;
      this.playTempleBell();
      this.scheduleNextBell(14000 + Math.floor(Math.random() * 9000));
    }, delayMs);
  }
}
