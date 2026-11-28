/**
 * Le robot assistant de la version 3D, en bas à droite : un petit astronaute
 * robotisé (casque rond à visière réfléchissante, combinaison blanche
 * rembourrée, boîtier de contrôle, écusson de mission, sac de survie à
 * réacteurs bleus, satellite en orbite). Il flotte en apesanteur ; un clic
 * ouvre le chatbot du portfolio.
 *
 * Construit uniquement avec des formes three.js (aucun modèle externe).
 */
import * as THREE from "three";

const CYAN = "#4ff0ff";
const lerp = (a, b, t) => a + (b - a) * t;

function standard(color, roughness = 0.4, metalness = 0.1) {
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

// Texture de la visière : dégradé bleu nuit → cyan, reflet doré et éclat
function visorTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  const base = g.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, "#0a1a44");
  base.addColorStop(0.45, "#163c8c");
  base.addColorStop(0.7, "#2fb7e6");
  base.addColorStop(0.86, "#e3b25a");
  base.addColorStop(1, "#5a3a14");
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 128);
  // reflet de l'horizon
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(0, 70, 256, 6);
  // éclat
  const shine = g.createRadialGradient(80, 34, 2, 80, 34, 40);
  shine.addColorStop(0, "rgba(255,255,255,0.95)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = shine;
  g.beginPath();
  g.ellipse(80, 34, 46, 22, -0.3, 0, Math.PI * 2);
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class Robot {
  constructor() {
    this.group = new THREE.Group(); // positionné par la scène (coin bas droit)
    this.root = new THREE.Group();
    this.group.add(this.root);
    this.time = 0;
    this.hover = 0;
    this.active = 0;
    this.wave = 0;
    this.nextWave = 6;
    this.nextBlink = 2;
    this.build();
  }

  build() {
    const suit = standard("#f3f5f9", 0.55, 0.05);
    const suitShade = standard("#c9cfd9", 0.6, 0.05);
    const metal = standard("#9aa3b2", 0.3, 0.75);
    const dark = standard("#1b2030", 0.4, 0.4);
    this.visorTex = visorTexture();
    const visorMat = new THREE.MeshStandardMaterial({
      map: this.visorTex,
      emissive: "#ffffff",
      emissiveMap: this.visorTex,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.6,
    });
    this.eyeMat = glow(CYAN, 2.4);
    this.tipMat = glow("#ff5c5c", 2.5);
    this.flameMat = new THREE.MeshBasicMaterial({ color: "#5fb8ff", transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
    this.satMat = glow("#ffd27f", 2.2);
    const leds = [glow("#ff5c5c", 2), glow("#ffd24d", 2), glow(CYAN, 2)];
    const patch = glow("#2f6dff", 1.2);
    this.leds = leds;
    this.materials = [suit, suitShade, metal, dark, visorMat, this.eyeMat, this.tipMat, this.flameMat, this.satMat, patch, ...leds];
    const r = this.root;

    // Combinaison : torse rembourré + ceinture
    const torso = mesh(new THREE.CapsuleGeometry(0.15, 0.11, 10, 24), suit, 0, 0.24, 0);
    torso.scale.set(1.05, 1, 0.9);
    r.add(torso);
    const belt = mesh(new THREE.TorusGeometry(0.15, 0.022, 10, 32), suitShade, 0, 0.14, 0);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.05, 0.9, 1);
    r.add(belt);

    // Boîtier de contrôle sur la poitrine (voyants) et écusson de mission
    const box = mesh(new THREE.BoxGeometry(0.11, 0.07, 0.03), dark, 0, 0.25, 0.13);
    r.add(box);
    leds.forEach((mat, i) => r.add(mesh(new THREE.SphereGeometry(0.009, 10, 8), mat, -0.03 + i * 0.03, 0.258, 0.147)));
    r.add(mesh(new THREE.BoxGeometry(0.07, 0.008, 0.005), glow(CYAN, 1.2), 0, 0.235, 0.146));
    const badge = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 24), patch, 0.1, 0.31, 0.105);
    badge.rotation.x = Math.PI / 2;
    badge.rotation.z = -0.4;
    r.add(badge);

    // Sac de survie et réacteurs (flammes bleues)
    const pack = mesh(new THREE.BoxGeometry(0.22, 0.24, 0.1), suitShade, 0, 0.27, -0.14);
    r.add(pack);
    this.flames = [];
    for (const x of [-0.06, 0.06]) {
      r.add(mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.05, 16), metal, x, 0.13, -0.15));
      const flame = mesh(new THREE.ConeGeometry(0.024, 0.14, 16, 1, true), this.flameMat, x, 0.04, -0.15);
      flame.rotation.x = Math.PI;
      this.flames.push(flame);
      r.add(flame);
    }

    // Casque : coque ronde, anneau de col, visière réfléchissante, yeux, antenne
    const head = new THREE.Group();
    head.position.set(0, 0.52, 0);
    this.head = head;
    r.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.155, 36, 28), suit));
    const collar = mesh(new THREE.TorusGeometry(0.11, 0.026, 12, 36), metal, 0, -0.13, 0);
    collar.rotation.x = Math.PI / 2;
    head.add(collar);
    const visor = mesh(new THREE.SphereGeometry(0.158, 40, 20, Math.PI / 2 - 1.0, 2.0, Math.PI * 0.3, Math.PI * 0.38), visorMat);
    head.add(visor);
    this.eyes = [];
    for (const x of [-0.048, 0.048]) {
      const eye = mesh(new THREE.CapsuleGeometry(0.014, 0.018, 6, 12), this.eyeMat, x, 0.01, 0.155);
      this.eyes.push(eye);
      head.add(eye);
    }
    for (const x of [-0.158, 0.158]) {
      const light = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 20), metal, x, 0.0, 0);
      light.rotation.z = Math.PI / 2;
      head.add(light);
      head.add(mesh(new THREE.SphereGeometry(0.014, 10, 8), glow(CYAN, 1.8), x * 1.1, 0, 0));
    }
    head.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.1, 8), metal, -0.07, 0.17, -0.03));
    this.tip = mesh(new THREE.SphereGeometry(0.016, 12, 10), this.tipMat, -0.07, 0.225, -0.03);
    head.add(this.tip);

    // Bras rembourrés (anneaux d'articulation, gants)
    this.arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.19, 0.32, 0);
      pivot.add(mesh(new THREE.CapsuleGeometry(0.036, 0.09, 6, 14), suit, 0, -0.07, 0));
      const ring = mesh(new THREE.TorusGeometry(0.036, 0.008, 8, 20), suitShade, 0, -0.13, 0);
      ring.rotation.x = Math.PI / 2;
      pivot.add(ring);
      pivot.add(mesh(new THREE.SphereGeometry(0.036, 14, 12), suitShade, 0, -0.17, 0));
      r.add(pivot);
      this.arms.push(pivot);
    }

    // Petites jambes et bottes (il flotte)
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
    this.orbit.position.y = 0.3;
    this.orbit.rotation.z = 0.35;
    this.satellite = mesh(new THREE.SphereGeometry(0.018, 12, 10), this.satMat, 0.32, 0, 0);
    this.orbit.add(this.satellite);
    const path = mesh(
      new THREE.TorusGeometry(0.32, 0.0025, 6, 80),
      new THREE.MeshBasicMaterial({ color: "#7fd6ff", transparent: true, opacity: 0.35, depthWrite: false })
    );
    path.rotation.x = Math.PI / 2;
    this.orbit.add(path);
    this.materials.push(path.material);
    r.add(this.orbit);

    // Zone de clic (invisible, plus large que le robot)
    this.hitbox = mesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.3, 0);
    r.add(this.hitbox);
  }

  // hover / active : booléens ; look : direction de la souris (-1 → 1)
  update(dt, { hover = false, active = false, look = { x: 0, y: 0 } } = {}) {
    this.time += dt;
    const t = this.time;
    const k = 1 - Math.pow(0.003, dt);
    this.hover = lerp(this.hover, hover ? 1 : 0, k);
    this.active = lerp(this.active, active ? 1 : 0, k);

    // Apesanteur : flottement, légère dérive et roulis
    this.root.position.y = Math.sin(t * 1.4) * 0.035;
    this.root.rotation.z = Math.sin(t * 0.7) * 0.08;
    this.root.rotation.y = lerp(this.root.rotation.y, -0.2 + look.x * 0.35 + Math.sin(t * 0.5) * 0.1, k);
    this.head.rotation.x = lerp(this.head.rotation.x, -look.y * 0.28, k);
    this.legs[0].rotation.x = Math.sin(t * 1.4) * 0.15;
    this.legs[1].rotation.x = Math.sin(t * 1.4 + 1.2) * 0.15;

    // Yeux qui clignent ; plus lumineux au survol et pendant la discussion
    this.nextBlink -= dt;
    const blink = this.nextBlink < 0.1 ? 0.2 : 1;
    if (this.nextBlink < 0) this.nextBlink = 2.5 + ((t * 5.1) % 2.5);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    for (const eye of this.eyes) eye.scale.y = blink * (1 + this.hover * 0.3);
    this.eyeMat.emissiveIntensity = 2.2 + this.hover * 1.5 + this.active * pulse * 1.6;
    this.tipMat.emissiveIntensity = 0.6 + (Math.sin(t * 6) > 0.6 ? 3 : 0);
    this.leds.forEach((mat, i) => (mat.emissiveIntensity = 1 + (Math.sin(t * 3 + i * 2) > 0 ? 1.8 : 0) + this.active));

    // Réacteurs : flammes qui vacillent, plus fortes pendant la discussion
    const thrust = 0.85 + Math.sin(t * 30) * 0.12 + Math.sin(t * 17) * 0.08 + this.active * 0.35;
    for (const flame of this.flames) flame.scale.set(1, thrust, 1);
    this.flameMat.opacity = 0.55 + this.active * 0.3 + Math.sin(t * 23) * 0.08;

    // Satellite en orbite
    this.orbit.rotation.y = t * (0.9 + this.active * 1.2);
    this.satMat.emissiveIntensity = 1.8 + pulse;

    // Coucou : au survol, et de temps en temps pour attirer l'attention
    this.nextWave -= dt;
    if (this.nextWave < 0 && this.wave === 0) {
      this.wave = 0.0001;
      this.nextWave = 12;
    }
    if (this.wave > 0) {
      this.wave += dt / 1.6;
      if (this.wave >= 1) this.wave = 0;
    }
    const waving = Math.max(this.hover, this.wave > 0 ? Math.sin(this.wave * Math.PI) : 0);
    const [left, right] = this.arms;
    right.rotation.z = lerp(right.rotation.z, 0.3 + waving * 2.2 + Math.sin(t * 12) * 0.35 * waving, k);
    left.rotation.z = lerp(left.rotation.z, -0.3 + Math.sin(t * 1.4) * 0.08, k);
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const mat of this.materials) mat.dispose();
    this.visorTex.dispose();
  }
}
