/**
 * Le présentateur du puits : un petit bonhomme stylisé (façon figurine) en
 * costume-cravate brun, avec une moustache. Il se tient à côté de l'écran mis
 * en avant, le présente, le fait glisser quand on change de rubrique et le
 * pointe quand on clique dessus.
 *
 * Construit uniquement avec des formes three.js (aucun modèle externe).
 * Il regarde vers -x (où se trouve l'écran) ; son bras « écran » est le gauche
 * de l'image (côté -x).
 */
import * as THREE from "three";

const COLORS = {
  skin: "#e7b48f",
  suit: "#6e4429",
  trousers: "#4f301c",
  shirt: "#f1ece4",
  tie: "#8e2233",
  hair: "#3a2416",
  shoe: "#1c130e",
  eye: "#1a1210",
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOutBack = (t) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

function material(color, roughness = 0.7) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 });
}

function mesh(geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  return m;
}

// Forme plate (chemise, cravate, revers) posée sur le torse
function flat(points, mat) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
}

export class Presenter {
  constructor() {
    this.group = new THREE.Group(); // positionné par la scène
    this.root = new THREE.Group(); // apparition (échelle) + balancement
    this.group.add(this.root);

    this.visible = 0;
    this.target = 0;
    this.time = 0;
    this.swipeT = -1; // geste de glissement en cours (0 → 1)
    this.pointT = -1; // pointage en cours
    this.nextBlink = 2.5;

    this.build();
    this.group.visible = false;
  }

  build() {
    const m = Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, material(c, k === "shoe" ? 0.35 : 0.7)]));
    this.materials = Object.values(m);
    const r = this.root;

    // Plateforme flottante lumineuse
    const platform = new THREE.Group();
    platform.add(mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.05, 40), material("#14131a", 0.5), 0, -0.025, 0));
    const ring = mesh(
      new THREE.TorusGeometry(0.335, 0.012, 8, 48),
      new THREE.MeshStandardMaterial({ color: "#2f6dff", emissive: "#2f6dff", emissiveIntensity: 2.2 }),
      0,
      0,
      0
    );
    ring.rotation.x = Math.PI / 2;
    platform.add(ring);
    this.platform = platform;
    r.add(platform);

    // Corps (tout sauf la plateforme) : se penche et pivote
    const body = new THREE.Group();
    this.body = body;
    r.add(body);

    // Chaussures et jambes
    for (const x of [-0.075, 0.075]) {
      const shoe = mesh(new THREE.SphereGeometry(1, 16, 12), m.shoe, x, 0.04, 0.035);
      shoe.scale.set(0.065, 0.045, 0.115);
      body.add(shoe);
      body.add(mesh(new THREE.CapsuleGeometry(0.056, 0.36, 6, 12), m.trousers, x, 0.29, 0));
    }

    // Torse (veste)
    const torso = mesh(new THREE.CapsuleGeometry(0.17, 0.27, 8, 20), m.suit, 0, 0.8, 0);
    torso.scale.set(1, 1, 0.74);
    this.torso = torso;
    body.add(torso);

    // Chemise, revers, cravate (sur l'avant du torse)
    const front = new THREE.Group();
    front.position.set(0, 1.02, 0.127);
    front.add(flat([[-0.075, 0], [0.075, 0], [0, -0.2]], m.shirt));
    const lapelL = flat([[-0.075, 0.002], [-0.02, -0.11], [-0.01, -0.22], [-0.11, -0.05]], m.trousers);
    const lapelR = flat([[0.075, 0.002], [0.02, -0.11], [0.01, -0.22], [0.11, -0.05]], m.trousers);
    lapelL.position.z = lapelR.position.z = 0.002;
    front.add(lapelL, lapelR);
    const tie = flat([[0, -0.015], [0.028, -0.05], [0.014, -0.19], [0, -0.21], [-0.014, -0.19], [-0.028, -0.05]], m.tie);
    tie.position.z = 0.004;
    const knot = flat([[-0.02, 0.0], [0.02, 0.0], [0.014, -0.03], [-0.014, -0.03]], m.tie);
    knot.position.z = 0.005;
    front.add(tie, knot);
    body.add(front);

    // Cou et tête
    body.add(mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 16), m.skin, 0, 1.13, 0));
    const head = new THREE.Group();
    head.position.set(0, 1.3, 0);
    this.head = head;
    body.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.16, 28, 20), m.skin));
    // Cheveux : calotte légèrement portée vers l'arrière
    const hair = mesh(new THREE.SphereGeometry(0.168, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), m.hair, 0, 0.012, -0.012);
    hair.rotation.x = -0.28;
    head.add(hair);
    // Mèche relevée sur le devant (coiffure vers le haut)
    const quiff = mesh(new THREE.SphereGeometry(0.11, 20, 14), m.hair, 0.025, 0.115, 0.07);
    quiff.scale.set(1.15, 0.55, 0.85);
    quiff.rotation.z = -0.25;
    head.add(quiff);
    for (const x of [-0.158, 0.158]) head.add(mesh(new THREE.SphereGeometry(0.034, 12, 10), m.skin, x, -0.005, 0));
    // Yeux, sourcils, nez
    this.eyes = [];
    for (const x of [-0.055, 0.055]) {
      const eye = mesh(new THREE.SphereGeometry(0.021, 12, 10), m.eye, x, 0.03, 0.143);
      this.eyes.push(eye);
      head.add(eye);
      const brow = mesh(new THREE.BoxGeometry(0.055, 0.012, 0.012), m.hair, x, 0.075, 0.146);
      brow.rotation.z = x < 0 ? 0.12 : -0.12;
      head.add(brow);
    }
    head.add(mesh(new THREE.SphereGeometry(0.03, 12, 10), material("#dca27c"), 0, -0.01, 0.158));
    // La moustache : un arc épais aux pointes tombantes
    const mustache = mesh(new THREE.TorusGeometry(0.058, 0.021, 10, 24, Math.PI), m.hair, 0, -0.035, 0.148);
    mustache.rotation.z = Math.PI;
    mustache.scale.set(1, 0.62, 0.8);
    head.add(mustache);

    // Bras : épaule → coude → main (groupes articulés)
    const arm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.205, 1.04, 0);
      shoulder.add(mesh(new THREE.CapsuleGeometry(0.05, 0.2, 6, 12), m.suit, 0, -0.13, 0));
      const elbow = new THREE.Group();
      elbow.position.y = -0.28;
      elbow.add(mesh(new THREE.CapsuleGeometry(0.045, 0.18, 6, 12), m.suit, 0, -0.11, 0));
      elbow.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 12), m.shirt, 0, -0.225, 0)); // poignet de chemise
      elbow.add(mesh(new THREE.SphereGeometry(0.048, 14, 12), m.skin, 0, -0.27, 0));
      shoulder.add(elbow);
      body.add(shoulder);
      return { shoulder, elbow };
    };
    this.screenArm = arm(-1); // côté écran
    this.otherArm = arm(1);
  }

  /* ---------------- commandes ---------------- */

  show(on) {
    this.target = on ? 1 : 0;
  }

  swipe() {
    this.swipeT = 0;
  }

  point() {
    this.pointT = 0;
  }

  stopPointing() {
    this.pointT = -1;
  }

  /* ---------------- animation ---------------- */

  update(dt) {
    this.time += dt;
    const t = this.time;

    // Apparition / disparition (petit rebond)
    this.visible = clamp(this.visible + (this.target ? dt * 2.4 : -dt * 3.5), 0, 1);
    this.group.visible = this.visible > 0.001;
    if (!this.group.visible) return;
    const s = this.target ? easeOutBack(this.visible) : this.visible;
    this.root.scale.setScalar(Math.max(0.0001, s));

    // Flottement de la plateforme et respiration
    this.root.position.y = Math.sin(t * 1.6) * 0.025;
    this.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.012;

    // Regard : vers l'écran, avec un coup d'œil vers le visiteur de temps en temps
    const glance = Math.sin(t * 0.45) > 0.75 ? 1 : 0;
    this.head.rotation.y = lerp(this.head.rotation.y, glance ? 0.35 : -0.55, 1 - Math.pow(0.02, dt));
    this.head.rotation.x = lerp(this.head.rotation.x, glance ? 0 : -0.06, 1 - Math.pow(0.02, dt));

    // Clignement des yeux
    this.nextBlink -= dt;
    const blink = this.nextBlink < 0.12 ? 0.12 : 1;
    if (this.nextBlink < 0) this.nextBlink = 2.5 + ((t * 7.3) % 2.2);
    for (const eye of this.eyes) eye.scale.y = blink;

    // Pose de base : présente l'écran, main ouverte vers lui
    let sz = -1.05 + Math.sin(t * 1.3) * 0.05;
    let sx = -0.25;
    let ez = -0.55;
    let lean = 0;
    let twist = -0.1;

    if (this.swipeT >= 0) {
      // Glissement : bras replié contre le corps, puis poussée vers l'écran
      this.swipeT = Math.min(1, this.swipeT + dt / 0.85);
      const p = this.swipeT;
      if (p < 0.35) {
        const k = easeInOut(p / 0.35);
        sz = lerp(sz, -0.25, k);
        sx = lerp(sx, -0.55, k);
        ez = lerp(ez, -1.6, k);
        lean = lerp(0, -0.06, k);
        twist = lerp(-0.1, 0.18, k);
      } else {
        const k = easeInOut((p - 0.35) / 0.65);
        sz = lerp(-0.25, -1.55, k) + (k > 0.85 ? (k - 0.85) * 3 : 0);
        sx = lerp(-0.55, -0.2, k);
        ez = lerp(-1.6, -0.08, k);
        lean = lerp(-0.06, 0.1, Math.sin(k * Math.PI));
        twist = lerp(0.18, -0.25, k);
      }
      if (this.swipeT >= 1) this.swipeT = -1;
    }

    if (this.pointT >= 0) {
      // Pointage : bras tendu vers l'écran, regard vers le visiteur
      this.pointT = Math.min(1, this.pointT + dt / 0.35);
      const k = easeInOut(this.pointT);
      sz = lerp(sz, -1.5, k);
      sx = lerp(sx, -0.35, k);
      ez = lerp(ez, -0.02, k);
      lean = lerp(lean, 0.06, k);
      this.head.rotation.y = lerp(this.head.rotation.y, 0.25, k);
    }

    const follow = 1 - Math.pow(0.0005, dt);
    const a = this.screenArm;
    a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, sz, follow);
    a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, sx, follow);
    a.elbow.rotation.z = lerp(a.elbow.rotation.z, ez, follow);
    a.elbow.rotation.x = lerp(a.elbow.rotation.x, -0.25, follow);

    // L'autre bras pend, avec un léger mouvement de balancier
    const o = this.otherArm;
    o.shoulder.rotation.z = lerp(o.shoulder.rotation.z, 0.12 + Math.sin(t * 1.3 + 1) * 0.03 + (this.swipeT >= 0 ? 0.12 : 0), follow);
    o.shoulder.rotation.x = lerp(o.shoulder.rotation.x, 0.05, follow);
    o.elbow.rotation.z = lerp(o.elbow.rotation.z, 0.15, follow);

    this.body.rotation.z = lerp(this.body.rotation.z, lean, follow);
    this.body.rotation.y = lerp(this.body.rotation.y, twist, follow);
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const mat of this.materials) mat.dispose();
  }
}
