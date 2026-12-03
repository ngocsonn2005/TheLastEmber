class AudioSystem {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.sfxVolume = 0.6;
    this.bgmVolume = 0.35;
    this.bgmTimer = null;
    this.ambientTimer = null;
    this.currentTrack = null;
    this.currentAmbient = null;
    this.stepIdx = 0;
  }

  ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setSettings({ muted, sfxVolume, bgmVolume }) {
    if (typeof muted === 'boolean') this.muted = muted;
    if (typeof sfxVolume === 'number') this.sfxVolume = sfxVolume;
    if (typeof bgmVolume === 'number') this.bgmVolume = bgmVolume;
  }

  playTone({ freq = 440, endFreq = null, type = 'triangle', duration = 0.12, gain = 0.2, attack = 0.01, startOffset = 0 }) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + Math.max(0, startOffset);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain * this.sfxVolume, now + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  playNoise(duration = 0.1, gain = 0.15) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.value = gain * this.sfxVolume;
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(ctx.currentTime);
    } catch {
      // Ignore
    }
  }

  playSwing(combo = 0) {
    this.playNoise(0.09, 0.18);
    this.playTone({ freq: 320 + combo * 55, endFreq: 130, type: 'sawtooth', duration: 0.1, gain: 0.12 });
  }

  playHit() {
    this.playNoise(0.07, 0.25);
    this.playTone({ freq: 180, endFreq: 55, type: 'square', duration: 0.11, gain: 0.22 });
  }

  playHurt() {
    this.playTone({ freq: 210, endFreq: 75, type: 'sawtooth', duration: 0.18, gain: 0.28 });
  }

  playRoll() {
    this.playNoise(0.12, 0.14);
    this.playTone({ freq: 190, endFreq: 110, type: 'sine', duration: 0.12, gain: 0.1 });
  }

  playSkill() {
    this.playTone({ freq: 240, endFreq: 680, type: 'triangle', duration: 0.22, gain: 0.22 });
    this.playNoise(0.18, 0.18);
  }

  playPotion() {
    this.playTone({ freq: 440, endFreq: 880, type: 'sine', duration: 0.24, gain: 0.2, startOffset: 0 });
    this.playTone({ freq: 660, endFreq: 1046, type: 'sine', duration: 0.2, gain: 0.16, startOffset: 0.09 });
  }

  playClick() {
    this.playTone({ freq: 560, endFreq: 380, type: 'triangle', duration: 0.05, gain: 0.12 });
  }

  playChest() {
    [440, 554, 659, 880].forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.16, gain: 0.18, startOffset: i * 0.07 });
    });
  }

  playLevelUp() {
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      this.playTone({ freq: f, type: 'triangle', duration: 0.26, gain: 0.22, startOffset: i * 0.095 });
    });
  }

  playBonfire() {
    [293.66, 369.99, 440, 587.33].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.35, gain: 0.15, startOffset: i * 0.11 });
    });
  }

  playBossSlam() {
    this.playNoise(0.28, 0.32);
    this.playTone({ freq: 115, endFreq: 36, type: 'sawtooth', duration: 0.36, gain: 0.32 });
  }

  playUnlock() {
    [330, 440, 554.37, 659.25].forEach((f, i) => {
      this.playTone({ freq: f, type: 'sine', duration: 0.2, gain: 0.16, startOffset: i * 0.075 });
    });
  }

  playAmbient(zone = 'village') {
    if (this.currentAmbient === zone && this.ambientTimer) return;
    this.stopAmbient();
    this.currentAmbient = zone;

    const intervalMs = zone === 'woods' ? 2400 : zone === 'ruins' || zone === 'sanctuary' ? 3200 : 3800;
    this.ambientTimer = setInterval(() => {
      if (this.muted || this.bgmVolume <= 0.01) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      try {
        if (zone === 'woods') {
          const dur = 0.9;
          const bufLen = Math.floor(ctx.sampleRate * dur);
          const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufLen; i++) {
            const env = Math.sin((Math.PI * i) / bufLen);
            data[i] = (Math.random() * 2 - 1) * env;
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 460 + Math.random() * 220;
          bp.Q.value = 1.8;
          const g = ctx.createGain();
          g.gain.value = 0.045 * this.bgmVolume;
          src.connect(bp);
          bp.connect(g);
          g.connect(ctx.destination);
          src.start(ctx.currentTime);

          if (Math.random() < 0.45) {
            const now = ctx.currentTime + 0.15;
            const osc = ctx.createOscillator();
            const cg = ctx.createGain();
            osc.type = 'sine';
            const f0 = 1150 + Math.random() * 450;
            osc.frequency.setValueAtTime(f0, now);
            osc.frequency.exponentialRampToValueAtTime(f0 * 1.25, now + 0.09);
            cg.gain.setValueAtTime(0.0001, now);
            cg.gain.linearRampToValueAtTime(0.028 * this.bgmVolume, now + 0.02);
            cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
            osc.connect(cg);
            cg.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
          }
        } else if (zone === 'ruins' || zone === 'sanctuary') {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(zone === 'sanctuary' ? 74 : 92, now);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.032 * this.bgmVolume, now + 0.4);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 1.45);
        }
      } catch {
        // Ignore ambient synth errors
      }
    }, intervalMs);
  }

  stopAmbient() {
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.currentAmbient = null;
  }

  playBGM(track = 'village') {
    if (this.currentTrack === track && this.bgmTimer) return;
    this.stopBGM();
    this.currentTrack = track;
    this.stepIdx = 0;

    const scales = {
      menu: [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63],
      village: [220, 261.63, 329.63, 293.66, 220, 246.94, 293.66, 261.63],
      woods: [196, 233.08, 261.63, 293.66, 233.08, 196, 174.61, 196],
      ruins: [164.81, 196, 220, 246.94, 196, 174.61, 164.81, 146.83],
      sanctuary: [146.83, 174.61, 220, 207.65, 174.61, 146.83, 130.81, 146.83],
      boss: [146.83, 146.83, 220, 207.65, 174.61, 196, 164.81, 130.81]
    };

    const tempoMs = track === 'boss' ? 280 : track === 'sanctuary' ? 520 : 620;
    const notes = scales[track] || scales.village;

    this.bgmTimer = setInterval(() => {
      if (this.muted || this.bgmVolume <= 0.01) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.stepIdx % notes.length];
      this.stepIdx++;

      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = track === 'boss' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        const dur = (tempoMs / 1000) * 0.9;
        const vol = (track === 'boss' ? 0.07 : 0.055) * this.bgmVolume;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = track === 'boss' ? 1100 : 720;

        osc.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch {
        // Ignore
      }
    }, tempoMs);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.currentTrack = null;
    this.stopAmbient();
  }
}

export const audioSystem = new AudioSystem();
