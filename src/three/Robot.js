/**
 * Le robot assistant de la version 3D, en bas à droite : un petit robot
 * futuriste flottant (coque blanche nacrée, visière noire, yeux cyan, antenne
 * lumineuse, anneau de propulsion). Un clic ouvre le chatbot du portfolio.
 *
 * Construit uniquement avec des formes three.js (aucun modèle externe).
 */
import * as THREE from "three";

const CYAN = "#4ff0ff";
const lerp = (a, b, t) => a + (b - a) * t;

function shell(color, roughness, metalness) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glow(color, intensity) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
}

function mesh(geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  return m;
}

export class Robot {
  constructor() {
    this.group = new THREE.Group(); // positionné par la scène (coin bas droit)
    this.root = new THREE.Group();
    this.group.add(this.root);
    this.time = 0;
    this.hover = 0;
    this.active = 0;
    this.wave = 0; // coucou en cours (0 → 1)
    this.nextWave = 6;
    this.nextBlink = 2;
    this.build();
  }

  build() {
    const white = shell("#eef2f8", 0.22, 0.35);
    const graphite = shell("#1a1f2b", 0.35, 0.6);
    const visorMat = shell("#05070c", 0.08, 0.7);
    this.eyeMat = glow(CYAN, 2.2);
    this.lineMat = glow(CYAN, 1.6);
    this.tipMat = glow(CYAN, 2.5);
    this.ringMat = glow(CYAN, 2.0);
    this.materials = [white, graphite, visorMat, this.eyeMat, this.lineMat, this.tipMat, this.ringMat];
    const r = this.root;

    // Corps : capsule nacrée + plastron en verre sombre + ligne lumineuse
    const body = mesh(new THREE.CapsuleGeometry(0.15, 0.12, 10, 24), white, 0, 0.22, 0);
    body.scale.set(1, 1, 0.85);
    r.add(body);
    const chest = mesh(new THREE.CapsuleGeometry(0.075, 0.05, 8, 16), visorMat, 0, 0.23, 0.11);
    chest.scale.set(1.1, 0.8, 0.35);
    r.add(chest);
    const line = mesh(new THREE.TorusGeometry(0.07, 0.006, 6, 32, Math.PI), this.lineMat, 0, 0.2, 0.135);
    line.rotation.z = Math.PI;
    r.add(line);
    this.core = mesh(new THREE.SphereGeometry(0.018, 12, 10), this.lineMat, 0, 0.26, 0.138);
    r.add(this.core);

    // Tête : coque arrondie, visière, yeux, antenne
    const head = new THREE.Group();
    head.position.set(0, 0.5, 0);
    this.head = head;
    r.add(head);
    const skull = mesh(new THREE.SphereGeometry(0.14, 32, 24), white);
    skull.scale.set(1.25, 0.92, 1);
    head.add(skull);
    // Visière : bandeau incurvé en verre noir qui épouse l'avant de la tête
    const visor = mesh(
      new THREE.SphereGeometry(0.1435, 40, 16, Math.PI / 2 - 1.05, 2.1, Math.PI * 0.37, Math.PI * 0.26),
      visorMat
    );
    visor.scale.set(1.25, 0.92, 1);
    head.add(visor);
    this.eyes = [];
    for (const x of [-0.055, 0.055]) {
      const eye = mesh(new THREE.CapsuleGeometry(0.016, 0.022, 6, 12), this.eyeMat, x, 0.002, 0.142);
      this.eyes.push(eye);
      head.add(eye);
    }
    for (const x of [-0.175, 0.175]) {
      const ear = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), graphite, x, 0, 0);
      ear.rotation.z = Math.PI / 2;
      head.add(ear);
    }
    head.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), graphite, 0.04, 0.16, 0));
    this.tip = mesh(new THREE.SphereGeometry(0.02, 12, 10), this.tipMat, 0.04, 0.21, 0);
    head.add(this.tip);

    // Bras flottants
    this.arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.2, 0.3, 0);
      const arm = mesh(new THREE.CapsuleGeometry(0.03, 0.09, 6, 12), white, 0, -0.07, 0);
      pivot.add(arm);
      pivot.add(mesh(new THREE.SphereGeometry(0.032, 12, 10), graphite, 0, -0.15, 0));
      r.add(pivot);
      this.arms.push(pivot);
    }

    // Propulsion : anneau lumineux et halo sous le robot
    this.ring = mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 40), this.ringMat, 0, 0.0, 0);
    this.ring.rotation.x = Math.PI / 2;
    r.add(this.ring);
    this.halo = mesh(
      new THREE.CircleGeometry(0.16, 32),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }),
      0,
      -0.01,
      0
    );
    this.halo.rotation.x = -Math.PI / 2;
    r.add(this.halo);
    this.materials.push(this.halo.material);

    // Zone de clic (invisible, plus large que le robot)
    this.hitbox = mesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshBasicMaterial({ visible: false }), 0, 0.3, 0);
    r.add(this.hitbox);
  }

  // hover / active : 0 ou 1 ; look : direction de la souris (-1 → 1)
  update(dt, { hover = false, active = false, look = { x: 0, y: 0 } } = {}) {
    this.time += dt;
    const t = this.time;
    const k = 1 - Math.pow(0.003, dt);
    this.hover = lerp(this.hover, hover ? 1 : 0, k);
    this.active = lerp(this.active, active ? 1 : 0, k);

    // Flottement et légère rotation
    this.root.position.y = Math.sin(t * 2) * 0.03;
    this.root.rotation.y = lerp(this.root.rotation.y, -0.18 + look.x * 0.35, k);
    this.head.rotation.x = lerp(this.head.rotation.x, -look.y * 0.3, k);
    this.head.rotation.z = Math.sin(t * 1.3) * 0.05;

    // Yeux qui clignent, plus lumineux au survol / pendant la discussion
    this.nextBlink -= dt;
    const blink = this.nextBlink < 0.1 ? 0.2 : 1;
    if (this.nextBlink < 0) this.nextBlink = 2.5 + ((t * 5.1) % 2.5);
    for (const eye of this.eyes) eye.scale.y = blink * (1 + this.hover * 0.25);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    this.eyeMat.emissiveIntensity = 2.2 + this.hover * 1.5 + this.active * pulse * 1.5;
    this.tipMat.emissiveIntensity = 1.5 + pulse * 2 + this.active * 2;
    this.lineMat.emissiveIntensity = 1.2 + this.active * pulse * 2;
    this.ringMat.emissiveIntensity = 1.6 + Math.sin(t * 18) * 0.25 + this.active * 1.2;
    this.halo.material.opacity = 0.18 + 0.08 * Math.sin(t * 9) + this.hover * 0.12;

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
    right.rotation.z = lerp(right.rotation.z, 0.25 + waving * 2.2 + Math.sin(t * 12) * 0.35 * waving, k);
    left.rotation.z = lerp(left.rotation.z, -0.25 + Math.sin(t * 2) * 0.05, k);
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const mat of this.materials) mat.dispose();
  }
}
