export class AmbientHorrorAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGainNode: GainNode | null = null;
  private cricketTimer: number | null = null;
  private volume = 0.7;
  private muted = false;
  private running = false;
  private isUnderground = false;

  public unlockAndStart(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.running) {
      this.running = true;
      this.startNightWind();
      this.scheduleNextCricket();
    }
  }

  public setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.05,
      );
    }
  }

  public setUnderground(underground: boolean): void {
    if (this.isUnderground === underground) return;
    this.isUnderground = underground;
    if (this.ctx && this.windFilter && this.windGainNode) {
      const now = this.ctx.currentTime;
      this.windFilter.frequency.setTargetAtTime(underground ? 130 : 320, now, 0.25);
      this.windGainNode.gain.setTargetAtTime(underground ? 0.14 : 0.22, now, 0.25);
    }
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  private lastFootstepMs = 0;

  public playFootstep(
    surface: 'dirt' | 'wood' | 'stone' | 'underground' = 'dirt',
    mode: 'walk' | 'run' | 'crouch' = 'walk',
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - this.lastFootstepMs < 135) return;
    this.lastFootstepMs = nowMs;

    const now = this.ctx.currentTime;
    const duration = surface === 'underground' ? 0.11 : 0.075;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp(-i / (bufferSize * 0.3));
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq =
      surface === 'stone'
        ? 720
        : surface === 'wood'
          ? 275
          : surface === 'underground'
            ? 430
            : 350;
    filter.frequency.value = baseFreq * (0.91 + Math.random() * 0.18);
    filter.Q.value = surface === 'underground' ? 2.5 : surface === 'wood' ? 2.1 : 1.5;

    const vol = mode === 'crouch' ? 0.075 : mode === 'run' ? 0.22 : 0.15;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playJumpTakeoff(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.075);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playLandingThud(surface: 'dirt' | 'wood' | 'stone' | 'underground' = 'dirt'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const startHz = surface === 'wood' ? 125 : surface === 'stone' ? 155 : 98;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.11);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playInteractInspect(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.11);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  private lastGhostCueMs = 0;

  public playGhostCue(
    cue: 'alert' | 'attack_windup' | 'attack_hit' | 'vanish' | 'whisper' | 'spawn' | 'despawn',
    distance: number,
    ghostId?: string,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const nowMs = performance.now();
    if (cue !== 'attack_hit' && cue !== 'spawn' && nowMs - this.lastGhostCueMs < 480) return;
    this.lastGhostCueMs = nowMs;

    const now = this.ctx.currentTime;
    const atten = Math.max(0.22, 1 - Math.min(distance, 28) / 32);

    if (cue === 'spawn' || cue === 'despawn') {
      const volScale = cue === 'spawn' ? 0.14 : 0.08;
      if (ghostId === 'haunted_monk') {
        // Distant solemn temple bell overtone
        for (const freq of [240, 588]) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          gain.gain.setValueAtTime(volScale * 0.8 * atten, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 1.2);
        }
        return;
      }
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = ghostId === 'shadow_monster' ? 'sawtooth' : 'sine';
      const f0 =
        ghostId === 'female_ghost' || ghostId === 'white_woman'
          ? 520
          : ghostId === 'cemetery_ghost'
            ? 130
            : ghostId === 'forest_spirit'
              ? 290
              : 170;
      const f1 = cue === 'spawn' ? f0 * 0.72 : f0 * 0.45;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + 0.55);
      gain.gain.setValueAtTime(volScale * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.62);
      return;
    }

    if (cue === 'attack_hit') {
      // Heavy impact + creature-weighted sting
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = ghostId === 'haunted_monk' ? 'triangle' : 'sawtooth';
      const startHz =
        ghostId === 'haunted_monk'
          ? 240
          : ghostId === 'female_ghost'
            ? 340
            : ghostId === 'shadow_monster' || ghostId === 'underground_entity'
              ? 135
              : 165;
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.26);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    if (cue === 'attack_windup') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type =
        ghostId === 'female_ghost' || ghostId === 'white_woman'
          ? 'sine'
          : ghostId === 'shadow_monster'
            ? 'sawtooth'
            : 'triangle';
      const lo = ghostId === 'female_ghost' ? 380 : ghostId === 'cemetery_ghost' ? 140 : 220;
      const hi = ghostId === 'female_ghost' ? 860 : ghostId === 'haunted_monk' ? 440 : 520;
      osc.frequency.setValueAtTime(lo, now);
      osc.frequency.exponentialRampToValueAtTime(hi, now + 0.28);
      gain.gain.setValueAtTime(0.14 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.34);
      return;
    }

    if (cue === 'alert') {
      if (ghostId === 'haunted_monk') {
        for (const freq of [293, 586]) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.65);
          gain.gain.setValueAtTime(0.15 * atten, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.72);
        }
        return;
      }

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type =
        ghostId === 'shadow_monster' || ghostId === 'underground_entity' ? 'sawtooth' : 'sine';
      const fStart =
        ghostId === 'female_ghost' || ghostId === 'white_woman'
          ? 760
          : ghostId === 'forest_spirit'
            ? 430
            : ghostId === 'cemetery_ghost'
              ? 220
              : 620;
      osc.frequency.setValueAtTime(fStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(85, fStart * 0.34), now + 0.36);
      gain.gain.setValueAtTime(0.18 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.42);
      return;
    }

    // whisper / vanish airy breath or wood rattle
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = ghostId === 'cemetery_ghost' || ghostId === 'forest_spirit' ? 'triangle' : 'sine';
    const wFreq =
      cue === 'vanish'
        ? 390
        : ghostId === 'female_ghost'
          ? 490
          : ghostId === 'cemetery_ghost'
            ? 145
            : 280;
    osc.frequency.setValueAtTime(wFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(70, wFreq * 0.5), now + 0.3);
    gain.gain.setValueAtTime(0.1 * atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playScareEventCue(kind: string): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (kind === 'sudden_door') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.36);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.42);
      return;
    }

    if (kind === 'falling_object') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.28);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.34);
      return;
    }

    if (kind === 'ghost_footsteps') {
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.42;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115 - i * 8, t);
        osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
        gain.gain.setValueAtTime(0.11 + i * 0.025, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.17);
      }
      return;
    }

    if (kind === 'jump_scare') {
      for (const freq of [195, 540, 890]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.55);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.6);
      }
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (kind === 'temple_omen') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(172, now + 0.85);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    } else if (kind === 'well_whisper' || kind === 'lake_ripple' || kind === 'flicker_lights') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.55);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.4);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    }
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.92);
  }

  public playPickupChime(kind: 'battery' | 'medkit' | 'key' | 'document'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const f1 = kind === 'key' ? 580 : kind === 'document' ? 440 : 490;
    const f2 = kind === 'key' ? 880 : kind === 'document' ? 660 : 720;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + 0.14);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playUseItemCue(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.2);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playDoorLocked(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.setValueAtTime(120, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDoorUnlock(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playQuestComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25];
    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    }
  }

  public playGameOverSting(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.85);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.98);
  }

  public playUiSelect(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGainNode: GainNode | null = null;
  private lastThunderMs = 0;

  private startNightWind(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleLen = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, sampleLen, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < sampleLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 1.8;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.isUnderground ? 130 : 320;

    const windGain = this.ctx.createGain();
    windGain.gain.value = this.isUnderground ? 0.14 : 0.22;

    src.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.masterGain);
    src.start();
    this.windSource = src;
    this.windFilter = filter;
    this.windGainNode = windGain;

    // Continuous bandpass-filtered monsoon rainfall loop (silent until rainIntensity > 0)
    const rainBuf = this.ctx.createBuffer(1, sampleLen, this.ctx.sampleRate);
    const rData = rainBuf.getChannelData(0);
    for (let i = 0; i < sampleLen; i++) {
      rData[i] = (Math.random() * 2 - 1) * 0.45;
    }
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    const rFilter = this.ctx.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.value = 1450;
    rFilter.Q.value = 0.7;

    const rGain = this.ctx.createGain();
    rGain.gain.value = 0;

    rainSrc.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(this.masterGain);
    rainSrc.start();
    this.rainSource = rainSrc;
    this.rainFilter = rFilter;
    this.rainGainNode = rGain;
  }

  public setWeatherAudio(rainIntensity: number, lightningFlash: number, isUnderground: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.rainGainNode && this.rainFilter) {
      const targetGain = isUnderground ? rainIntensity * 0.04 : rainIntensity * 0.18;
      this.rainGainNode.gain.setTargetAtTime(targetGain, now, 0.25);
      this.rainFilter.frequency.setTargetAtTime(isUnderground ? 380 : 1200 + rainIntensity * 750, now, 0.25);
    }

    if (lightningFlash > 0.72 && !this.muted) {
      const nowMs = performance.now();
      if (nowMs - this.lastThunderMs > 4200) {
        this.lastThunderMs = nowMs;
        this.playThunderClap(isUnderground);
      }
    }
  }

  private playThunderClap(isUnderground: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 2.6;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.exp(-t * 2.4) * (0.65 + 0.35 * Math.sin(t * 22));
      const white = Math.random() * 2 - 1;
      lp = lp * 0.92 + white * 0.08;
      ch[i] = lp * env * 3.2;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isUnderground ? 115 : 220;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isUnderground ? 0.18 : 0.38, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now + 0.14);
  }

  private scheduleNextCricket(): void {
    if (!this.running) return;
    const delayMs = 1400 + Math.random() * 2800;
    this.cricketTimer = window.setTimeout(() => {
      if (!this.isUnderground) {
        this.playCricketChirp();
      }
      this.scheduleNextCricket();
    }, delayMs);
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const pulses = 3 + Math.floor(Math.random() * 2);
    const baseFreq = 4150 + Math.random() * 350;

    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.018, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }

  public dispose(): void {
    this.running = false;
    if (this.cricketTimer !== null) {
      clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    try {
      this.windSource?.stop();
      this.rainSource?.stop();
    } catch {
      // Ignore if already stopped.
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
