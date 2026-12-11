import { AlarmStage } from './types';

export class SoundManager {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  private alarmStage: AlarmStage = 0;
  private muted = false;
  private musicVolume = 0.45;
  private sfxVolume = 0.7;
  private playingMusic = false;

  public configure(opts: { muted: boolean; musicVolume: number; sfxVolume: number }): void {
    this.muted = opts.muted;
    this.musicVolume = opts.musicVolume;
    this.sfxVolume = opts.sfxVolume;
  }

  public setAlarmStage(stage: AlarmStage): void {
    this.alarmStage = stage;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startMusic(): void {
    if (this.playingMusic) return;
    this.playingMusic = true;
    const tick = () => {
      if (!this.playingMusic) return;
      this.playMusicBeat();
      const tempoMs = this.alarmStage >= 4 ? 220 : this.alarmStage >= 2 ? 280 : 380;
      this.musicTimer = window.setTimeout(tick, tempoMs);
    };
    tick();
  }

  public stopMusic(): void {
    this.playingMusic = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(): void {
    if (this.muted || this.musicVolume <= 0.01) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const bassNotes = [55, 55, 65.41, 61.74, 55, 55, 73.42, 65.41]; // A1 noir stealth bassline
    const alertNotes = [55, 82.41, 73.42, 82.41, 61.74, 82.41, 92.5, 73.42];
    const seq = this.alarmStage >= 3 ? alertNotes : bassNotes;
    const freq = seq[this.stepIdx % seq.length];

    // Deep muted bass pulse
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = this.alarmStage >= 3 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.alarmStage >= 3 ? 420 : 210, now);

    const vol = this.musicVolume * (this.alarmStage >= 3 ? 0.14 : 0.1);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // Subtle tension chime on offbeats
    if (this.stepIdx % 4 === 2 && this.alarmStage >= 1) {
      const ping = ctx.createOscillator();
      const pg = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(this.alarmStage >= 3 ? 659.25 : 440, now);
      pg.gain.setValueAtTime(this.musicVolume * 0.04, now);
      pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      ping.connect(pg);
      pg.connect(ctx.destination);
      ping.start(now);
      ping.stop(now + 0.2);
    }

    this.stepIdx++;
  }

  public play(event: string, intensity = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx || this.sfxVolume <= 0.01) return;

    const now = ctx.currentTime;
    const vol = Math.min(1, this.sfxVolume * intensity);
    const jitter = 0.92 + Math.random() * 0.16;

    const tone = (
      type: OscillatorType,
      fStart: number,
      fEnd: number,
      dur: number,
      gainScale = 0.18,
      delay = 0
    ) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(fStart * jitter, now + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd * jitter), now + delay + dur);
      g.gain.setValueAtTime(Math.max(0.0001, vol * gainScale), now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.02);
    };

    switch (event) {
      case 'footstep':
        tone('triangle', 125, 58, 0.05, 0.1);
        break;
      case 'jump':
        tone('sine', 160, 320, 0.11, 0.12);
        break;
      case 'land':
        tone('triangle', 110, 42, 0.09, 0.16);
        break;
      case 'click':
        tone('square', 680, 420, 0.04, 0.08);
        break;
      case 'coin_clink':
        tone('sine', 1680, 2120, 0.08, 0.14);
        tone('sine', 2240, 1890, 0.12, 0.1, 0.06);
        break;
      case 'loot':
        tone('triangle', 587, 880, 0.12, 0.18);
        tone('triangle', 880, 1174, 0.18, 0.16, 0.08);
        break;
      case 'hack_success':
        tone('sine', 523, 659, 0.09, 0.15);
        tone('sine', 784, 1046, 0.14, 0.15, 0.08);
        break;
      case 'lock_open':
        tone('triangle', 420, 740, 0.08, 0.14);
        tone('sine', 880, 1020, 0.1, 0.12, 0.06);
        break;
      case 'lock_fail':
        tone('sawtooth', 240, 120, 0.14, 0.16);
        break;
      case 'emp':
        tone('sawtooth', 420, 48, 0.35, 0.22);
        tone('sine', 900, 110, 0.25, 0.14, 0.04);
        break;
      case 'smoke':
        tone('triangle', 260, 75, 0.28, 0.16);
        break;
      case 'takedown':
        tone('triangle', 150, 42, 0.14, 0.26);
        tone('square', 95, 38, 0.09, 0.15, 0.03);
        break;
      case 'stun_fire':
        tone('sawtooth', 980, 260, 0.12, 0.15);
        break;
      case 'shot':
        tone('sawtooth', 320, 55, 0.12, 0.22);
        break;
      case 'spotted':
        tone('sawtooth', 440, 620, 0.14, 0.18);
        tone('sawtooth', 620, 580, 0.16, 0.16, 0.11);
        break;
      case 'alarm':
        tone('sawtooth', 640, 480, 0.22, 0.22);
        tone('sawtooth', 640, 480, 0.22, 0.2, 0.24);
        break;
      case 'siren':
        tone('sine', 520, 880, 0.36, 0.18);
        tone('sine', 880, 520, 0.36, 0.16, 0.36);
        break;
      case 'hurt':
        tone('sawtooth', 180, 52, 0.22, 0.28);
        break;
      case 'victory':
        tone('triangle', 440, 554, 0.16, 0.2);
        tone('triangle', 554, 659, 0.16, 0.2, 0.12);
        tone('triangle', 659, 880, 0.32, 0.22, 0.24);
        break;
      case 'defeat':
        tone('sawtooth', 293, 220, 0.22, 0.2);
        tone('sawtooth', 220, 146, 0.36, 0.22, 0.18);
        break;
    }
  }
}
