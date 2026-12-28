/**
 * Procedural Web Audio Horror SFX & Ambience Engine
 * Zero external audio downloads required — instant startup in any browser.
 */
class HorrorAudio {
  constructor() {
    this.ctx = null;
    this.droneGain = null;
    this.started = false;
  }

  unlock() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.started = true;
    this._startAmbientDrone();
  }

  _startAmbientDrone() {
    const ctx = this.ctx;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.value = 38;
    osc2.type = 'triangle';
    osc2.frequency.value = 56.5;

    filter.type = 'lowpass';
    filter.frequency.value = 120;

    gain.gain.value = 0.045;
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    this.droneGain = gain;
  }

  playTone(freq, duration, type = 'sine', vol = 0.12, slideTo = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playStep(isMine = false) {
    this.playTone(isMine ? 92 : 74, 0.09, 'triangle', isMine ? 0.065 : 0.05, 38);
  }

  playPickup() {
    this.playTone(320, 0.09, 'triangle', 0.1, 480);
  }

  playDrop() {
    this.playTone(180, 0.18, 'sawtooth', 0.13, 55);
  }

  playClick() {
    this.playTone(680, 0.045, 'square', 0.06, 520);
  }

  playDoor() {
    this.playTone(145, 0.28, 'sawtooth', 0.08, 72);
  }

  playKeyBeep(ok = null) {
    if (ok === true) {
      this.playTone(540, 0.12, 'triangle', 0.12);
      setTimeout(() => this.playTone(760, 0.18, 'triangle', 0.13), 120);
    } else if (ok === false) {
      this.playTone(170, 0.24, 'sawtooth', 0.14, 110);
    } else {
      this.playTone(880, 0.05, 'sine', 0.07);
    }
  }

  playSpotSting() {
    this.playTone(520, 0.45, 'sawtooth', 0.14, 140);
    this.playTone(215, 0.55, 'square', 0.09, 65);
  }

  playHit() {
    this.playTone(140, 0.35, 'sawtooth', 0.24, 32);
    this.playTone(65, 0.45, 'square', 0.18, 24);
  }

  playWin() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.32, 'triangle', 0.12), i * 140);
    });
  }
}

export const audio = new HorrorAudio();
