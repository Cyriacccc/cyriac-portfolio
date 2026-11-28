/**
 * CYR-1, l'assistant IA de la version 3D (en bas à droite) : un robot, avec
 * quelques touches d'astronaute (reflet doré au bas de la visière, anneau de
 * col, petit sac à réacteurs, écusson de mission, satellite en orbite).
 *
 * Gestes d'assistant IA, enchaînés de lui-même : tablette holographique,
 * balayage de l'œil, réflexion (anneau de données), coucou, hochement.
 * Il écoute quand la discussion est ouverte et réfléchit pendant qu'une
 * réponse se prépare.
 *
 * Construit uniquement avec des formes three.js (aucun modèle externe).
 */
import * as THREE from "three";

const CYAN = "#4ff0ff";
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const bump = (t) => Math.sin(clamp(t, 0, 1) * Math.PI); // 0 → 1 → 0

function standard(color, roughness = 0.45, metalness = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glow(color, intensity = 2) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
}

function mesh(geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  return m;
}

// Visière-écran : verre sombre, reflet bleu et liseré doré en bas (clin d'œil
// aux visières d'astronautes)
function visorTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "#05070d");
  grad.addColorStop(0.62, "#0b1630");
  grad.addColorStop(0.82, "#1d3f7a");
  grad.addColorStop(0.92, "#d8a54f");
  grad.addColorStop(1, "#6b4413");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "rgba(255,255,255,0.22)";
  g.beginPath();
  g.ellipse(70, 26, 44, 10, -0.2, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Écran de la tablette holographique : lignes de « code » qui défilent
function hologramTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "rgba(10, 40, 70, 0.5)";
  g.fillRect(0, 0, 128, 256);
  for (let y = 8; y < 256; y += 12) {
    const w = 20 + ((y * 37) % 80);
    g.fillStyle = y % 36 === 8 ? "rgba(255,210,127,0.9)" : "rgba(127,240,255,0.85)";
    g.fillRect(10 + ((y * 13) % 20), y, w, 4);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 0.5);
  return t;
}

const ACTIONS = ["type", "scan", "wave", "think", "nod"];

export class Robot {
  constructor() {
    this.group = new THREE.Group(); // positionné par la scène (coin bas droit)
    this.root = new THREE.Group();
    this.group.add(this.root);
    this.time = 0;
    this.hover = 0;
    this.active = 0;
    this.thinking = false;
    this.action = null; // { name, t }
    this.nextAction = 4;
    this.actionIndex = 0;
    this.nextBlink = 2;
    this.build();
  }

  build() {
    const suit = standard("#f3f5f9", 0.55, 0.05);
    const suitShade = standard("#c9cfd9", 0.6, 0.05);
    const metal = standard("#9aa3b2", 0.28, 0.8);
    const dark = standard("#1b2030", 0.4, 0.4);
    this.visorTex = visorTexture();
    this.holoTex = hologramTexture();
    const visorMat = new THREE.MeshStandardMaterial({ map: this.visorTex, emissive: "#ffffff", emissiveMap: this.visorTex, emissiveIntensity: 0.4, roughness: 0.08, metalness: 0.6 });
    this.eyeMat = glow(CYAN, 2.6);
    this.mouthMat = glow(CYAN, 1.4);
    this.tipMat = glow("#ff5c5c", 2.5);
    this.flameMat = new THREE.MeshBasicMaterial({ color: "#5fb8ff", transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
    this.satMat = glow("#ffd27f", 2.2);
    this.holoMat = new THREE.MeshBasicMaterial({ map: this.holoTex, color: "#9ff3ff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.beamMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.dataMat = new THREE.PointsMaterial({ color: CYAN, size: 0.018, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.haloTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "rgba(90,160,255,1)");
      grad.addColorStop(0.45, "rgba(60,130,255,0.35)");
      grad.addColorStop(1, "rgba(40,100,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    this.haloMat = new THREE.MeshBasicMaterial({ map: this.haloTex, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
    const leds = [glow("#ff5c5c", 2), glow("#ffd24d", 2), glow(CYAN, 2)];
    this.leds = leds;
    this.materials = [suit, suitShade, metal, dark, visorMat, this.eyeMat, this.mouthMat, this.tipMat, this.flameMat, this.satMat, this.holoMat, this.beamMat, this.dataMat, this.haloMat, ...leds];
    const r = this.root;

    // Halo lumineux derrière lui (le rend plus visible sur le fond sombre)
    const halo = mesh(new THREE.PlaneGeometry(0.9, 0.9), this.haloMat, 0, 0.38, -0.25);
    this.halo = halo;
    r.add(halo);

    // --- Combinaison ---------------------------------------------------------
    const torso = mesh(new THREE.CapsuleGeometry(0.15, 0.11, 10, 24), suit, 0, 0.24, 0);
    torso.scale.set(1.05, 1, 0.9);
    this.torso = torso;
    r.add(torso);
    const belt = mesh(new THREE.TorusGeometry(0.15, 0.022, 10, 32), suitShade, 0, 0.14, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.05, 0.9, 1);
    r.add(belt);
    r.add(mesh(new THREE.BoxGeometry(0.11, 0.07, 0.03), dark, 0, 0.25, 0.13));
    leds.forEach((mat, i) => r.add(mesh(new THREE.SphereGeometry(0.009, 10, 8), mat, -0.03 + i * 0.03, 0.258, 0.147)));
    r.add(mesh(new THREE.BoxGeometry(0.07, 0.008, 0.005), glow(CYAN, 1.2), 0, 0.235, 0.146));
    const badge = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 24), glow("#2f6dff", 1.2), 0.1, 0.31, 0.105);
    badge.rotation.x = Math.PI / 2;
    r.add(badge);

    // Sac de survie et réacteurs
    r.add(mesh(new THREE.BoxGeometry(0.22, 0.24, 0.1), suitShade, 0, 0.27, -0.14));
    this.flames = [];
    for (const x of [-0.06, 0.06]) {
      r.add(mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.05, 16), metal, x, 0.13, -0.15));
      const flame = mesh(new THREE.ConeGeometry(0.024, 0.14, 16, 1, true), this.flameMat, x, 0.04, -0.15);
      flame.rotation.x = Math.PI;
      this.flames.push(flame);
      r.add(flame);
    }

    // --- Tête : coque blanche, visière-écran sombre, yeux et « bouche » LED
    const head = new THREE.Group();
    head.position.set(0, 0.52, 0);
    this.head = head;
    r.add(head);
    const shell = mesh(new THREE.SphereGeometry(0.14, 36, 28), suit);
    shell.scale.set(1.18, 0.95, 1);
    head.add(shell);
    // (SphereGeometry : phi = π/2 correspond à l'avant)
    const visor = mesh(new THREE.SphereGeometry(0.1425, 40, 18, Math.PI / 2 - 1.05, 2.1, Math.PI * 0.3, Math.PI * 0.4), visorMat);
    visor.scale.set(1.18, 0.95, 1);
    head.add(visor);
    this.eyes = [];
    for (const x of [-0.05, 0.05]) {
      const eye = mesh(new THREE.CapsuleGeometry(0.015, 0.02, 6, 12), this.eyeMat, x, 0.012, 0.135);
      this.eyes.push(eye);
      head.add(eye);
    }
    this.mouth = mesh(new THREE.BoxGeometry(0.05, 0.007, 0.004), this.mouthMat, 0, -0.035, 0.133);
    head.add(this.mouth);
    for (const x of [-0.168, 0.168]) {
      const ear = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.028, 20), metal, x, 0, 0);
      ear.rotation.z = Math.PI / 2;
      head.add(ear);
      head.add(mesh(new THREE.SphereGeometry(0.012, 10, 8), glow(CYAN, 1.8), x * 1.1, 0, 0));
    }
    // anneau de col (touche astronaute)
    const collar = mesh(new THREE.TorusGeometry(0.1, 0.022, 12, 36), metal, 0, -0.125, 0);
    collar.rotation.x = Math.PI / 2;
    head.add(collar);
    head.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 8), metal, 0.06, 0.16, -0.02));
    this.tip = mesh(new THREE.SphereGeometry(0.015, 12, 10), this.tipMat, 0.06, 0.21, -0.02);
    head.add(this.tip);

    // Rayon de balayage depuis l'œil cyan
    const beam = mesh(new THREE.ConeGeometry(0.14, 0.9, 24, 1, true), this.beamMat, 0, 0, 0.45);
    beam.rotation.x = -Math.PI / 2;
    this.beam = new THREE.Group();
    this.beam.position.set(0.05, 0.012, 0.13);
    this.beam.add(beam);
    head.add(this.beam);

    // Anneau de données autour de la tête (réflexion)
    const count = 60;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * 0.22;
      pos[i * 3 + 1] = Math.sin(i * 1.7) * 0.012;
      pos[i * 3 + 2] = Math.sin(a) * 0.22;
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.dataRing = new THREE.Points(ringGeo, this.dataMat);
    this.dataRing.position.y = 0.6;
    r.add(this.dataRing);

    // --- Bras (épaule → coude → gant) ------------------------------------------
    const arm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.19, 0.33, 0);
      shoulder.add(mesh(new THREE.CapsuleGeometry(0.035, 0.06, 6, 12), suit, 0, -0.05, 0));
      const elbow = new THREE.Group();
      elbow.position.y = -0.1;
      const ring = mesh(new THREE.TorusGeometry(0.034, 0.008, 8, 20), suitShade, 0, 0, 0);
      ring.rotation.x = Math.PI / 2;
      elbow.add(ring);
      elbow.add(mesh(new THREE.CapsuleGeometry(0.032, 0.05, 6, 12), suit, 0, -0.045, 0));
      elbow.add(mesh(new THREE.SphereGeometry(0.034, 14, 12), suitShade, 0, -0.1, 0));
      shoulder.add(elbow);
      r.add(shoulder);
      return { shoulder, elbow };
    };
    this.rightArm = arm(1); // côté droit de l'image : coucou, tablette
    this.leftArm = arm(-1); // côté gauche : micro-casque, menton

    // Tablette holographique, tenue devant la main droite
    const holo = new THREE.Group();
    const panel = mesh(new THREE.PlaneGeometry(0.16, 0.11), this.holoMat);
    holo.add(panel);
    // cadre lumineux un peu plus grand, juste derrière l'écran
    holo.add(mesh(new THREE.PlaneGeometry(0.17, 0.12), this.holoMat, 0, 0, -0.001));
    holo.position.set(0.12, 0.2, 0.17);
    holo.rotation.set(-0.5, -0.3, 0);
    this.holo = holo;
    r.add(holo);

    // Jambes et bottes (il flotte)
    this.legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.065, 0.1, 0);
      leg.add(mesh(new THREE.CapsuleGeometry(0.04, 0.06, 6, 14), suit, 0, -0.05, 0));
      const boot = mesh(new THREE.SphereGeometry(0.045, 14, 12), suitShade, 0, -0.11, 0.012);
      boot.scale.set(1, 0.75, 1.2);
      leg.add(boot);
      r.add(leg);
      this.legs.push(leg);
    }

    // Satellite en orbite
    this.orbit = new THREE.Group();
    this.orbit.position.y = 0.32;
    this.orbit.rotation.z = 0.35;
    this.orbit.add(mesh(new THREE.SphereGeometry(0.018, 12, 10), this.satMat, 0.34, 0, 0));
    const path = mesh(new THREE.TorusGeometry(0.34, 0.0025, 6, 80), new THREE.MeshBasicMaterial({ color: "#7fd6ff", transparent: true, opacity: 0.35, depthWrite: false }));
    path.rotation.x = Math.PI / 2;
    this.orbit.add(path);
    this.materials.push(path.material);
    r.add(this.orbit);

    // Zone de clic
    this.hitbox = mesh(new THREE.SphereGeometry(0.44, 12, 10), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.32, 0);
    r.add(this.hitbox);
  }

  setThinking(on) {
    this.thinking = on;
  }

  // hover / active : booléens ; look : direction de la souris (-1 → 1) ;
  // target : { yaw, pitch } pour regarder quelqu'un (le présentateur), ou null
  update(dt, { hover = false, active = false, look = { x: 0, y: 0 }, target = null } = {}) {
    this.time += dt;
    const t = this.time;
    const k = 1 - Math.pow(0.003, dt);
    this.hover = lerp(this.hover, hover ? 1 : 0, k);
    this.active = lerp(this.active, active ? 1 : 0, k);

    // Gestes enchaînés (pas pendant la discussion ni la réflexion)
    if (!this.action && !active && !this.thinking) {
      this.nextAction -= dt;
      if (this.nextAction <= 0) {
        this.action = { name: ACTIONS[this.actionIndex % ACTIONS.length], t: 0 };
        this.actionIndex += 1;
        this.nextAction = 5 + ((t * 3.7) % 4);
      }
    }
    let p = 0; // progression du geste en cours (0 → 1)
    const name = this.action?.name;
    if (this.action) {
      this.action.t += dt / (name === "type" ? 3.4 : name === "think" ? 3 : 2.4);
      p = this.action.t;
      if (p >= 1 || active || this.thinking) this.action = null;
    }
    const w = this.action ? bump(p) : 0; // intensité du geste

    // Apesanteur
    this.root.position.y = Math.sin(t * 1.4) * 0.035;
    this.root.rotation.z = Math.sin(t * 0.7) * 0.07;
    // Corps tourné vers le présentateur (de trois quarts), sinon vers la souris
    const bodyYaw = target ? clamp(target.yaw * 0.6, -0.95, 0.95) + look.x * 0.08 : -0.25 + look.x * 0.35;
    this.root.rotation.y = lerp(this.root.rotation.y, bodyYaw + Math.sin(t * 0.5) * 0.06, k);
    this.legs[0].rotation.x = Math.sin(t * 1.4) * 0.15;
    this.legs[1].rotation.x = Math.sin(t * 1.4 + 1.2) * 0.15;

    // Tête : suit la souris ; hochement, regard vers la tablette, balayage
    // Tête : complète le regard vers le présentateur (lève les yeux vers lui)
    let headX = target ? clamp(-target.pitch, -0.4, 0.2) - look.y * 0.05 : -look.y * 0.25;
    let headY = target ? clamp(target.yaw * 0.4, -0.55, 0.55) : look.x * 0.2;
    if (name === "nod" || (active && !this.thinking)) headX += Math.sin(t * (active ? 3 : 7)) * (active ? 0.06 : 0.18 * w);
    if (name === "type") headX += 0.35 * w;
    if (name === "scan") headY += Math.sin(p * Math.PI * 2) * 0.7 * w;
    if (name === "think" || this.thinking) {
      headX -= 0.15;
      headY += 0.25;
    }
    this.head.rotation.x = lerp(this.head.rotation.x, headX, k);
    this.head.rotation.y = lerp(this.head.rotation.y, headY, k);

    // Visage : clignement, bouche, sourcil
    this.nextBlink -= dt;
    const blink = this.nextBlink < 0.1 ? 0.15 : 1;
    if (this.nextBlink < 0) this.nextBlink = 2.5 + ((t * 5.1) % 2.5);
    for (const eye of this.eyes) eye.scale.y = blink * (1 + this.hover * 0.25);
    // « bouche » LED : sourit au survol, clignote pendant la réflexion
    this.mouth.scale.x = 1 + this.hover * 0.4;

    // Lumières : yeux, bouche LED, antenne
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    this.eyeMat.emissiveIntensity = 2.4 + this.hover * 1.4 + (name === "scan" ? 2 * w : 0) + this.active * pulse;
    this.mouthMat.emissiveIntensity = 1.2 + this.active * pulse * 1.5 + (this.thinking && Math.sin(t * 14) > 0 ? 1.5 : 0);
    this.tipMat.emissiveIntensity = 0.6 + (Math.sin(t * 6) > 0.6 ? 3 : 0);
    this.leds.forEach((mat, i) => (mat.emissiveIntensity = 1 + (Math.sin(t * (this.thinking ? 9 : 3) + i * 2) > 0 ? 1.8 : 0)));
    this.haloMat.opacity = 0.38 + this.hover * 0.2 + this.active * 0.15 + Math.sin(t * 2) * 0.05;

    // Rayon de balayage
    this.beamMat.opacity = name === "scan" ? 0.22 * w : Math.max(0, this.beamMat.opacity - dt);

    // Anneau de données (réflexion)
    const thinkLevel = this.thinking ? 1 : name === "think" ? w : 0;
    this.dataMat.opacity = lerp(this.dataMat.opacity, 0.85 * thinkLevel, k);
    this.dataRing.rotation.y = t * (this.thinking ? 3 : 1.5);
    this.dataRing.visible = this.dataMat.opacity > 0.01;

    // Tablette holographique (avec défilement des lignes)
    const holoLevel = name === "type" ? clamp(Math.min(p, 1 - p) * 6, 0, 1) : 0;
    this.holoMat.opacity = lerp(this.holoMat.opacity, 0.85 * holoLevel, k);
    this.holo.visible = this.holoMat.opacity > 0.01;
    this.holo.scale.setScalar(0.6 + 0.4 * holoLevel);
    this.holoTex.offset.y = (t * 0.25) % 1;

    // Bras droit : coucou, frappe sur la tablette, ou repos
    const R = this.rightArm;
    let rz = 0.3 + Math.sin(t * 1.4) * 0.05;
    let rx = 0;
    let re = 0;
    const waving = Math.max(this.hover, name === "wave" ? w : 0);
    if (waving > 0.01) {
      rz = lerp(rz, 2.3 + Math.sin(t * 12) * 0.3, waving);
      re = lerp(re, -0.5, waving);
    }
    if (name === "type") {
      rz = lerp(rz, 0.5, holoLevel);
      rx = lerp(rx, -1.1, holoLevel);
      re = lerp(re, -0.9 + Math.sin(t * 22) * 0.15, holoLevel);
    }
    R.shoulder.rotation.z = lerp(R.shoulder.rotation.z, rz, k);
    R.shoulder.rotation.x = lerp(R.shoulder.rotation.x, rx, k);
    R.elbow.rotation.x = lerp(R.elbow.rotation.x, re, k);

    // Bras gauche : main près de la tête (écoute), au menton (réflexion), repos
    const L = this.leftArm;
    let lz = -0.3 + Math.sin(t * 1.4) * 0.05;
    let lx = 0;
    let le = 0;
    if (active && !this.thinking) {
      lz = -2.0;
      lx = -0.2;
      le = -1.5;
    }
    if (thinkLevel > 0.01) {
      lz = lerp(lz, -0.9, thinkLevel);
      lx = lerp(lx, -1.25, thinkLevel);
      le = lerp(le, -1.9, thinkLevel);
    }
    L.shoulder.rotation.z = lerp(L.shoulder.rotation.z, lz, k);
    L.shoulder.rotation.x = lerp(L.shoulder.rotation.x, lx, k);
    L.elbow.rotation.x = lerp(L.elbow.rotation.x, le, k);

    // Réacteurs et satellite
    const thrust = 0.85 + Math.sin(t * 30) * 0.12 + Math.sin(t * 17) * 0.08 + this.active * 0.3;
    for (const flame of this.flames) flame.scale.set(1, thrust, 1);
    this.flameMat.opacity = 0.55 + this.active * 0.3 + Math.sin(t * 23) * 0.08;
    this.orbit.rotation.y = t * (0.9 + this.active * 1.2);
    this.satMat.emissiveIntensity = 1.8 + pulse;
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const mat of this.materials) mat.dispose();
    this.visorTex.dispose();
    this.holoTex.dispose();
    this.haloTex.dispose();
  }
}
