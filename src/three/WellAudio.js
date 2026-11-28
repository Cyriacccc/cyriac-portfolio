/**
 * Sons du puits, entièrement synthétisés avec la Web Audio API (aucun fichier
 * audio, aucun problème de droits) :
 *   - entrée dans le tube : plongée grave + souffle + impact ;
 *   - ambiance : nappe grave discrète et vent qui forcit avec la vitesse ;
 *   - transition entre écrans : glissement + cloche, une note par rubrique ;
 *   - projection d'un écran au clic : souffle montant.
 *
 * Instance unique (wellAudio) : elle survit à la navigation vers une page
 * projet, pour retrouver le son au retour sans nouvelle autorisation.
 */

// Une note par rubrique (gamme pentatonique de ré, montante au fil de la descente)
const NOTES = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25];

class WellAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false; // son actif
    this.preferred = false; // choix du visiteur (conservé pendant la visite)
  }

  // Crée le contexte audio (doit être appelé depuis un clic)
  ensure() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      const ctx = new AudioContext();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(ctx.destination);

      // Réverbération générée (bruit qui décroît) : donne la profondeur du puits
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.impulse(3.2);
      this.reverb.connect(this.master);
      this.wet = ctx.createGain();
      this.wet.gain.value = 0.5;
      this.wet.connect(this.reverb);

      this.out = ctx.createGain(); // sortie des sons : directe + réverbérée
      this.out.connect(this.master);
      this.out.connect(this.wet);

      this.noise = this.noiseBuffer(2);
      this.startAmbience();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return true;
  }

  setEnabled(on) {
    if (on && !this.ensure()) return;
    this.enabled = on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(on ? 0.85 : 0, t, 0.12);
  }

  /* ---------------- outils ---------------- */

  impulse(seconds) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(2, rate * seconds, rate);
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
    }
    return buffer;
  }

  noiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, rate * seconds, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  envelope(param, t, peak, attack, release) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(peak, t + attack);
    param.exponentialRampToValueAtTime(0.0001, t + attack + release);
  }

  // Bruit filtré dont la fréquence glisse de `from` à `to` (souffle)
  sweep({ t, duration, from, to, peak, attack = 0.2, q = 1, pan = null, type = "bandpass" }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    const gain = ctx.createGain();
    this.envelope(gain.gain, t, peak, attack, Math.max(0.05, duration - attack));
    src.connect(filter).connect(gain);
    if (pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan[0], t);
      panner.pan.linearRampToValueAtTime(pan[1], t + duration);
      gain.connect(panner).connect(this.out);
    } else {
      gain.connect(this.out);
    }
    src.start(t);
    src.stop(t + duration + 0.1);
  }

  tone({ t, freq, to = null, duration, peak, type = "sine", attack = 0.01 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    const gain = ctx.createGain();
    this.envelope(gain.gain, t, peak, attack, duration);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + attack + duration + 0.05);
  }

  /* ---------------- ambiance ---------------- */

  startAmbience() {
    const ctx = this.ctx;
    const drone = ctx.createGain();
    drone.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;
    for (const [freq, detune] of [[55, -6], [82.41, 5], [110, 0]]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start();
    }
    // le filtre respire lentement
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 140;
    lfo.connect(depth).connect(filter.frequency);
    lfo.start();
    filter.connect(drone).connect(this.out);

    // vent : bruit filtré, plus fort quand on défile vite
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 0.8;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.out);
    wind.start();
  }

  setVelocity(velocity) {
    if (!this.ctx || !this.enabled) return;
    const speed = Math.min(1, Math.abs(velocity) * 2.2);
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(speed * 0.22, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(400 + speed * 1600, t, 0.2);
  }

  /* ---------------- événements ---------------- */

  // Entrée dans le tube (~3,5 s)
  playEntry() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime + 0.02;
    this.tone({ t, freq: 190, to: 42, duration: 3.2, peak: 0.32, attack: 0.4 });
    this.sweep({ t, duration: 3.1, from: 3200, to: 220, peak: 0.45, attack: 0.7, q: 1.3 });
    this.tone({ t, freq: 880, duration: 1.6, peak: 0.05, type: "triangle" });
    this.tone({ t: t + 0.12, freq: 1318.5, duration: 1.4, peak: 0.035, type: "triangle" });
    this.tone({ t: t + 3.0, freq: 78, to: 38, duration: 0.7, peak: 0.42 });
  }

  // Passage d'un écran à l'autre : glissement + cloche (note de la rubrique)
  playTransition(index) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime + 0.01;
    const f = NOTES[index % NOTES.length];
    this.sweep({ t, duration: 0.45, from: 900, to: 4200, peak: 0.16, attack: 0.12, q: 0.9, pan: [0.7, -0.7] });
    // cloche : partiels inharmoniques qui décroissent
    this.tone({ t: t + 0.12, freq: f, duration: 1.6, peak: 0.13 });
    this.tone({ t: t + 0.12, freq: f * 2.76, duration: 0.9, peak: 0.045 });
    this.tone({ t: t + 0.12, freq: f * 5.4, duration: 0.5, peak: 0.02 });
  }

  // Survol d'un écran du mur : petit « tic » cristallin (note légèrement variable)
  playHover(variant = 0) {
    if (!this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - (this.lastHover ?? 0) < 0.06) return;
    this.lastHover = now;
    const t = now + 0.005;
    const f = 1320 * Math.pow(2, ((variant % 5) - 2) / 12);
    this.tone({ t, freq: f, to: f * 1.5, duration: 0.09, peak: 0.05, type: "sine", attack: 0.004 });
    this.tone({ t, freq: f * 2, duration: 0.05, peak: 0.015, type: "triangle", attack: 0.002 });
    this.sweep({ t, duration: 0.12, from: 2600, to: 5200, peak: 0.03, attack: 0.02, q: 2 });
  }

  // Projection d'un écran vers la caméra
  playLaunch() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime + 0.01;
    this.sweep({ t, duration: 0.95, from: 260, to: 3800, peak: 0.3, attack: 0.75, q: 1.1 });
    this.tone({ t, freq: 110, to: 440, duration: 0.95, peak: 0.12, attack: 0.6 });
  }
}

export const wellAudio = new WellAudio();
