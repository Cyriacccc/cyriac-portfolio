/**
 * Le présentateur du puits : un petit homme en costume noir, chemise blanche
 * et cravate noire, avec une moustache. Proportions d'adulte (≈ 7 têtes),
 * veste cintrée, épaules marquées. Il se tient à côté de l'écran mis en avant,
 * le présente, le fait glisser quand on change de rubrique, le pointe quand on
 * clique dessus et anime sa bouche quand il parle.
 *
 * Construit uniquement avec des formes three.js (aucun modèle externe).
 * Repère interne : l'écran est du côté -x ; screenSide: "right" retourne le
 * personnage en miroir pour un écran placé à sa droite (+x).
 */
import * as THREE from "three";

const COLORS = {
  skin: "#e2ad8a",
  skinShade: "#cf9473",
  suit: "#141518",
  lapel: "#22242a",
  shirt: "#f3f1ec",
  tie: "#0b0b0d",
  hair: "#3a2416",
  shoe: "#08080a",
  eye: "#1b1411",
  lip: "#9c5a4a",
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

function material(color, roughness = 0.65, metalness = 0.02) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  return m;
}

function flat(points, mat) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
}

// Volume de révolution (veste, jambes) défini par un profil [rayon, hauteur]
function lathe(profile, mat, segments = 28) {
  return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), mat);
}

export class Presenter {
  constructor({ screenSide = "left" } = {}) {
    this.group = new THREE.Group(); // positionné par la scène
    this.root = new THREE.Group(); // apparition + flottement
    this.group.add(this.root);
    this.flip = new THREE.Group(); // miroir éventuel
    this.flip.scale.x = screenSide === "right" ? -1 : 1;
    this.root.add(this.flip);

    this.visible = 0;
    this.target = 0;
    this.time = 0;
    this.swipeT = -1;
    this.pointT = -1;
    this.talking = false;
    this.talk = 0; // intensité de la parole (lissée)
    this.nextBlink = 2.5;

    this.build();
    this.group.visible = false;
  }

  build() {
    const m = {
      skin: material(COLORS.skin, 0.62),
      skinShade: material(COLORS.skinShade, 0.7),
      suit: material(COLORS.suit, 0.55, 0.05),
      lapel: material(COLORS.lapel, 0.32, 0.08),
      shirt: material(COLORS.shirt, 0.6),
      tie: material(COLORS.tie, 0.3, 0.1),
      hair: material(COLORS.hair, 0.8),
      shoe: material(COLORS.shoe, 0.22, 0.2),
      eye: material(COLORS.eye, 0.3),
      lip: material(COLORS.lip, 0.6),
    };
    this.materials = Object.values(m);
    const r = this.flip;

    // Plateforme flottante
    const platform = new THREE.Group();
    platform.add(mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.04, 44), material("#121117", 0.5), 0, -0.02, 0));
    const ring = mesh(
      new THREE.TorusGeometry(0.297, 0.01, 8, 56),
      new THREE.MeshStandardMaterial({ color: "#2f6dff", emissive: "#2f6dff", emissiveIntensity: 2.4 })
    );
    ring.rotation.x = Math.PI / 2;
    platform.add(ring);
    r.add(platform);

    const body = new THREE.Group();
    this.body = body;
    r.add(body);

    // Chaussures vernies et jambes (pantalon à pli)
    for (const x of [-0.07, 0.07]) {
      const shoe = mesh(new THREE.CapsuleGeometry(0.042, 0.11, 6, 14), m.shoe, x, 0.035, 0.035);
      shoe.rotation.x = Math.PI / 2;
      shoe.scale.set(1, 1, 0.72);
      body.add(shoe);
      const leg = lathe([[0.0, 0], [0.048, 0.02], [0.05, 0.2], [0.056, 0.42], [0.066, 0.62], [0.076, 0.76], [0.0, 0.77]], m.suit, 20);
      leg.position.set(x, 0.05, 0);
      leg.scale.z = 0.92;
      body.add(leg);
    }

    // Bassin
    const hips = mesh(new THREE.CapsuleGeometry(0.11, 0.09, 6, 16), m.suit, 0, 0.83, 0);
    hips.rotation.z = Math.PI / 2;
    hips.scale.set(1, 1, 0.68);
    body.add(hips);

    // Veste cintrée : épaules larges, taille marquée
    const jacket = lathe(
      [[0.0, 0.0], [0.15, 0.0], [0.152, 0.08], [0.138, 0.2], [0.15, 0.32], [0.178, 0.42], [0.2, 0.47], [0.17, 0.52], [0.07, 0.55], [0.0, 0.555]],
      m.suit,
      32
    );
    jacket.position.y = 0.76;
    jacket.scale.z = 0.62;
    this.jacket = jacket;
    body.add(jacket);
    for (const x of [-0.2, 0.2]) body.add(mesh(new THREE.SphereGeometry(0.058, 16, 12), m.suit, x, 1.215, 0));

    // Devant : chemise, col, cravate, revers satinés, pochette, boutons
    const front = new THREE.Group();
    front.position.set(0, 1.285, 0.105);
    front.add(flat([[-0.074, 0], [0.074, 0], [0, -0.26]], m.shirt));
    const collarL = flat([[-0.062, 0.004], [-0.004, -0.04], [-0.035, -0.055]], m.shirt);
    const collarR = flat([[0.062, 0.004], [0.004, -0.04], [0.035, -0.055]], m.shirt);
    collarL.position.z = collarR.position.z = 0.003;
    front.add(collarL, collarR);
    const tie = flat([[0, -0.028], [0.022, -0.06], [0.013, -0.21], [0, -0.235], [-0.013, -0.21], [-0.022, -0.06]], m.tie);
    tie.position.z = 0.005;
    const knot = flat([[-0.016, -0.012], [0.016, -0.012], [0.011, -0.04], [-0.011, -0.04]], m.tie);
    knot.position.z = 0.006;
    front.add(tie, knot);
    const lapelL = flat([[-0.064, 0.002], [-0.012, -0.12], [-0.006, -0.25], [-0.03, -0.25], [-0.125, -0.07]], m.lapel);
    const lapelR = flat([[0.064, 0.002], [0.012, -0.12], [0.006, -0.25], [0.03, -0.25], [0.125, -0.07]], m.lapel);
    lapelL.position.z = lapelR.position.z = 0.004;
    front.add(lapelL, lapelR);
    const pocket = flat([[0.085, -0.135], [0.125, -0.13], [0.112, -0.105], [0.1, -0.12]], m.shirt);
    pocket.position.z = 0.003;
    front.add(pocket);
    for (const y of [-0.3, -0.38]) front.add(mesh(new THREE.SphereGeometry(0.008, 8, 6), m.lapel, 0, y, -0.002));
    body.add(front);

    // Cou
    body.add(mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.09, 16), m.skin, 0, 1.355, 0));

    // Tête
    const head = new THREE.Group();
    head.position.set(0, 1.49, 0.005);
    this.head = head;
    body.add(head);
    const skull = mesh(new THREE.SphereGeometry(0.1, 32, 24), m.skin);
    skull.scale.set(0.9, 1.12, 0.98);
    head.add(skull);
    const jaw = mesh(new THREE.SphereGeometry(0.075, 24, 16), m.skin, 0, -0.048, 0.016);
    jaw.scale.set(0.95, 0.85, 0.95);
    head.add(jaw);
    for (const x of [-0.088, 0.088]) {
      const ear = mesh(new THREE.SphereGeometry(0.022, 12, 10), m.skinShade, x, -0.005, -0.005);
      ear.scale.set(0.5, 1, 0.8);
      head.add(ear);
    }
    // Cheveux : volume arrière + mèche relevée
    const hair = mesh(new THREE.SphereGeometry(0.104, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), m.hair, 0, 0.022, -0.01);
    hair.scale.set(0.93, 1.05, 1.02);
    hair.rotation.x = -0.32;
    head.add(hair);
    const quiff = mesh(new THREE.SphereGeometry(0.07, 20, 14), m.hair, 0.012, 0.09, 0.035);
    quiff.scale.set(1.15, 0.5, 0.9);
    quiff.rotation.z = -0.2;
    head.add(quiff);
    // Yeux, sourcils, nez
    this.eyes = [];
    for (const x of [-0.033, 0.033]) {
      const eye = mesh(new THREE.SphereGeometry(0.011, 12, 10), m.eye, x, 0.018, 0.088);
      this.eyes.push(eye);
      head.add(eye);
      const brow = mesh(new THREE.BoxGeometry(0.036, 0.007, 0.008), m.hair, x, 0.045, 0.09);
      brow.rotation.z = x < 0 ? 0.1 : -0.1;
      head.add(brow);
    }
    const nose = mesh(new THREE.CapsuleGeometry(0.012, 0.022, 4, 8), m.skinShade, 0, -0.005, 0.1);
    nose.rotation.x = 0.35;
    head.add(nose);
    // Moustache : deux mèches en chevron
    for (const side of [-1, 1]) {
      const half = mesh(new THREE.CapsuleGeometry(0.011, 0.034, 4, 10), m.hair, side * 0.019, -0.036, 0.095);
      half.rotation.z = side * 1.25;
      half.rotation.y = side * 0.25;
      head.add(half);
    }
    // Bouche (s'ouvre quand il parle)
    this.mouth = mesh(new THREE.SphereGeometry(0.016, 14, 10), m.lip, 0, -0.058, 0.088);
    this.mouth.scale.set(1.3, 0.25, 0.5);
    head.add(this.mouth);

    // Bras articulés : épaule → coude → main
    const arm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.205, 1.215, 0);
      shoulder.add(mesh(new THREE.CapsuleGeometry(0.044, 0.22, 6, 14), m.suit, 0, -0.14, 0));
      const elbow = new THREE.Group();
      elbow.position.y = -0.29;
      elbow.add(mesh(new THREE.CapsuleGeometry(0.039, 0.2, 6, 14), m.suit, 0, -0.12, 0));
      elbow.add(mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 14), m.shirt, 0, -0.245, 0));
      const hand = mesh(new THREE.SphereGeometry(0.04, 16, 12), m.skin, 0, -0.29, 0.005);
      hand.scale.set(0.75, 1.15, 0.5);
      elbow.add(hand);
      const thumb = mesh(new THREE.CapsuleGeometry(0.011, 0.03, 4, 8), m.skin, side * -0.025, -0.275, 0.02);
      thumb.rotation.z = side * -0.6;
      elbow.add(thumb);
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

  setTalking(on) {
    this.talking = on;
  }

  /* ---------------- animation ---------------- */

  update(dt) {
    this.time += dt;
    const t = this.time;

    this.visible = clamp(this.visible + (this.target ? dt * 2.4 : -dt * 3.5), 0, 1);
    this.group.visible = this.visible > 0.001;
    if (!this.group.visible) return;
    const s = this.target ? easeOutBack(this.visible) : this.visible;
    this.root.scale.setScalar(Math.max(0.0001, s));

    this.root.position.y = Math.sin(t * 1.6) * 0.02;
    this.jacket.scale.y = 1 + Math.sin(t * 2.1) * 0.008;

    // Parole : bouche, hochements de tête, gestes de la main libre
    this.talk = lerp(this.talk, this.talking ? 1 : 0, 1 - Math.pow(0.01, dt));
    const speech = this.talk * (0.5 + 0.5 * Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3 + 1)));
    this.mouth.scale.y = 0.25 + speech * 1.1;

    // Regard : vers l'écran ; vers le visiteur quand il parle ou de temps en temps
    const toVisitor = this.talking || Math.sin(t * 0.45) > 0.8;
    const follow = 1 - Math.pow(0.02, dt);
    this.head.rotation.y = lerp(this.head.rotation.y, toVisitor ? 0.3 : -0.5, follow);
    this.head.rotation.x = lerp(this.head.rotation.x, -0.04 + this.talk * Math.sin(t * 3.1) * 0.06, follow);

    // Clignement
    this.nextBlink -= dt;
    const blink = this.nextBlink < 0.12 ? 0.15 : 1;
    if (this.nextBlink < 0) this.nextBlink = 2.4 + ((t * 7.3) % 2.4);
    for (const eye of this.eyes) eye.scale.y = blink;

    // Pose de base : présente l'écran, main ouverte
    let sz = -1.0 + Math.sin(t * 1.3) * 0.04;
    let sx = -0.3;
    let ez = -0.5;
    let lean = 0;
    let twist = -0.08;

    if (this.swipeT >= 0) {
      this.swipeT = Math.min(1, this.swipeT + dt / 0.85);
      const p = this.swipeT;
      if (p < 0.35) {
        const k = easeInOut(p / 0.35);
        sz = lerp(sz, -0.25, k);
        sx = lerp(sx, -0.6, k);
        ez = lerp(ez, -1.55, k);
        lean = lerp(0, -0.05, k);
        twist = lerp(-0.08, 0.16, k);
      } else {
        const k = easeInOut((p - 0.35) / 0.65);
        sz = lerp(-0.25, -1.5, k);
        sx = lerp(-0.6, -0.22, k);
        ez = lerp(-1.55, -0.08, k);
        lean = lerp(-0.05, 0.08, Math.sin(k * Math.PI));
        twist = lerp(0.16, -0.22, k);
      }
      if (this.swipeT >= 1) this.swipeT = -1;
    }

    if (this.pointT >= 0) {
      this.pointT = Math.min(1, this.pointT + dt / 0.35);
      const k = easeInOut(this.pointT);
      sz = lerp(sz, -1.45, k);
      sx = lerp(sx, -0.35, k);
      ez = lerp(ez, -0.02, k);
      lean = lerp(lean, 0.05, k);
    }

    const arm = 1 - Math.pow(0.0005, dt);
    const a = this.screenArm;
    a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, sz, arm);
    a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, sx, arm);
    a.elbow.rotation.z = lerp(a.elbow.rotation.z, ez, arm);
    a.elbow.rotation.x = lerp(a.elbow.rotation.x, -0.25, arm);

    // Main libre : pend au repos, accompagne la parole par de petits gestes
    const o = this.otherArm;
    const gesture = this.talk * (0.5 + 0.5 * Math.sin(t * 2.3));
    o.shoulder.rotation.z = lerp(o.shoulder.rotation.z, 0.1 + gesture * 0.25 + (this.swipeT >= 0 ? 0.1 : 0), arm);
    o.shoulder.rotation.x = lerp(o.shoulder.rotation.x, 0.04 - gesture * 0.55, arm);
    o.elbow.rotation.z = lerp(o.elbow.rotation.z, 0.12 + gesture * 0.2, arm);
    o.elbow.rotation.x = lerp(o.elbow.rotation.x, -gesture * 0.9, arm);

    this.body.rotation.z = lerp(this.body.rotation.z, lean, arm);
    this.body.rotation.y = lerp(this.body.rotation.y, twist, arm);
  }

  dispose() {
    this.group.traverse((obj) => obj.geometry?.dispose());
    for (const mat of this.materials) mat.dispose();
  }
}
