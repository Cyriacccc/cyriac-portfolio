/**
 * Le « puits » : un cylindre d'écrans qui diffusent les pages et les films du
 * portfolio. Le défilement de la page fait descendre la caméra ; plus on
 * défile vite, plus le tambour tourne et plus les vidéos accélèrent.
 *
 * three.js pur (pas de React) : la page Home3D crée la scène, lui transmet la
 * progression du défilement et reçoit les survols / clics sur les écrans.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Presenter } from "./Presenter.js";
import { Robot } from "./Robot.js";

const BG = "#07060a";
const PANEL_ASPECT = 1.6;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const segment = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

// Générateur pseudo-aléatoire déterministe : même disposition à chaque visite
function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Matériau des écrans : coins arrondis, cadre, survol, brouillard      */
/* ------------------------------------------------------------------ */

const panelVertex = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const panelFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  uniform float uHover;
  uniform float uDim;
  uniform float uOpacity;
  uniform vec3 uFog;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform vec3 uBorder;
  uniform float uBorderMix;
  varying vec2 vUv;
  varying float vDepth;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(${PANEL_ASPECT.toFixed(2)}, 1.0);
    float d = sdRoundBox(p, vec2(${(PANEL_ASPECT / 2).toFixed(2)}, 0.5), 0.05);
    float aa = fwidth(d) * 1.5;
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    if (alpha < 0.01) discard;

    vec3 tex = texture2D(map, vUv * uUvScale + uUvOffset).rgb;
    float frame = smoothstep(-0.028 - aa, -0.028 + aa, d);
    vec3 col = mix(tex, vec3(0.025), frame * 0.92);
    col = mix(col, uBorder, frame * uBorderMix);
    col *= mix(0.74, 1.12, uHover) * uDim;

    float fog = smoothstep(uFogNear, uFogFar, vDepth);
    col = mix(col, uFog, fog);
    gl_FragColor = vec4(col, alpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

function panelMaterial(texture, fogColor) {
  return new THREE.ShaderMaterial({
    vertexShader: panelVertex,
    fragmentShader: panelFragment,
    transparent: true,
    uniforms: {
      map: { value: texture },
      uUvScale: { value: new THREE.Vector2(1, 1) },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uDim: { value: 1 },
      uOpacity: { value: 1 },
      uFog: { value: fogColor },
      uFogNear: { value: 7 },
      uFogFar: { value: 34 },
      uBorder: { value: new THREE.Color("#ffffff") },
      uBorderMix: { value: 0 },
    },
  });
}

// Écran courbé qui épouse la paroi du cylindre (face tournée vers le centre)
function curvedPanel(radius, width, height) {
  const geometry = new THREE.PlaneGeometry(width, height, 24, 1);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const angle = pos.getX(i) / radius;
    pos.setX(i, Math.sin(angle) * radius);
    pos.setZ(i, -Math.cos(angle) * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/* ------------------------------------------------------------------ */
/* Post-traitement : flou radial de vitesse, vignette, grain            */
/* ------------------------------------------------------------------ */

const SpeedBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - 0.5;
      vec4 color = vec4(0.0);
      for (int i = 0; i < 10; i++) {
        float t = float(i) / 9.0;
        color += texture2D(tDiffuse, vUv - dir * uStrength * t);
      }
      color /= 10.0;
      float vignette = smoothstep(0.9, 0.2, length(dir));
      color.rgb *= mix(0.45, 1.0, vignette);
      float n = fract(sin(dot(vUv * vec2(1931.7, 1087.3) + uTime, vec2(12.9898, 78.233))) * 43758.5453);
      color.rgb += (n - 0.5) * 0.035 * (0.35 + color.rgb);
      gl_FragColor = color;
    }
  `,
};

/* ------------------------------------------------------------------ */
/* La scène                                                             */
/* ------------------------------------------------------------------ */

export class WellScene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} options
   * @param {Array} options.sources  écrans : { key, type: "video"|"image", src, label, target }
   * @param {Function} options.onHover  (source | null) => void
   * @param {Function} options.onLaunched (source) => void, après l'animation de clic
   * @param {boolean} options.mobile
   */
  constructor(canvas, { sources, carousels = {}, onHover, onPanelHover, onLaunched, onLaunchStart, onRobot, onCarouselPick, onFailure, mobile = false, options = {} }) {
    this.canvas = canvas;
    this.sources = sources;
    this.onHover = onHover;
    this.onLaunched = onLaunched; // (source) => void : l'écran a fini de se projeter
    this.launch = null; // animation de projection en cours
    this.onLaunchStart = onLaunchStart; // (source) => void : début de la projection (son)
    this.intro = 1; // plongée d'entrée dans le tube (0 → 1), 1 = terminée
    this.carouselData = carousels; // rubrique → écrans présentés en carrousel
    this.filmSound = false;
    this.filmVolume = 0.28;
    this.onRobot = onRobot; // () => void : clic sur le robot (chatbot)
    this.onCarouselPick = onCarouselPick; // (rubrique, index) => void : clic sur un écran voisin
    this.robotActive = false;
    this.onPanelHover = onPanelHover; // (écran) => void : nouvel écran survolé (petit son)
    this.lastPanel = null;
    this.hoveredMesh = null;
    this.onFailure = onFailure; // (raison) => void : rendu 3D interrompu
    this.stats = { fps: 0, frames: 0, lost: 0, error: "", gpu: "", luminance: -1, mode: "complet" };
    // Surveillance de l'image noire : mesure toutes les 2 s, mode allégé si besoin
    this.watch = { t: 0, black: 0, step: 0 };
    this.mobile = mobile;
    // Interrupteurs de diagnostic (adresse ?noblur, ?nohover)
    this.options = { blur: !options.noBlur, hover: !options.noHover };

    this.radius = 7.5;
    this.rings = mobile ? 10 : 14;
    this.perRing = mobile ? 10 : 12;
    this.gap = 2.45;
    this.topY = 2;
    this.bottomY = this.topY - (this.rings - 1) * this.gap;

    // État piloté par la page
    this.target = 0; // progression demandée (0 → 1)
    this.progress = 0; // progression lissée
    this.velocity = 0;
    this.feature = null; // écran mis en avant
    this.featureMix = 0;
    this.pointer = new THREE.Vector2(9, 9);
    this.mouse = new THREE.Vector2(0, 0);
    this.hovered = null;
    this.spin = 0;

    this.initRenderer();
    this.initTextures();
    this.initWell();
    this.initFloor();
    this.initDust();
    this.initShowcase();
    this.initLights();
    this.initPresenter();
    this.initRobot();
    this.initCarousel();
    this.initEvents();

    this.clock = new THREE.Clock();
    this.running = true;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  initRenderer() {
    const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.mobile, powerPreference: "high-performance" });
    // Résolution plafonnée à la taille réelle de l'écran (moins de charge GPU)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(BG);
    this.renderer = renderer;

    const gl = renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    this.stats.gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "inconnu";

    // Le navigateur peut couper le rendu WebGL (carte graphique saturée) :
    // on le signale au lieu de laisser un écran noir.
    this.handleLost = (event) => {
      event.preventDefault();
      this.lost = true;
      this.stats.lost += 1;
      console.error("[Puits] Contexte WebGL perdu");
      clearTimeout(this.lostTimer);
      this.lostTimer = setTimeout(() => this.lost && this.onFailure?.("contexte WebGL perdu"), 2500);
    };
    this.handleRestored = () => {
      this.lost = false;
      console.warn("[Puits] Contexte WebGL rétabli");
    };
    this.canvas.addEventListener("webglcontextlost", this.handleLost);
    this.canvas.addEventListener("webglcontextrestored", this.handleRestored);

    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color(BG);
    this.camera = new THREE.PerspectiveCamera(this.mobile ? 78 : 62, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);

    if (!this.mobile && this.options.blur) {
      this.composer = new EffectComposer(renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // Conversion des couleurs d'abord, puis flou / vignette / grain sur
      // l'image finale (sinon le grain éclaircit fortement les noirs).
      this.composer.addPass(new OutputPass());
      this.blurPass = new ShaderPass(SpeedBlurShader);
      this.composer.addPass(this.blurPass);
    }
  }

  initTextures() {
    this.videos = [];
    this.videoByKey = new Map();
    this.textures = new Map();
    this.pending = this.sources.length; // écrans pas encore chargés
    this.readySince = -1; // instant où tout est chargé (pour la surveillance)
    const loaded = () => {
      this.pending -= 1;
    };
    const loader = new THREE.TextureLoader();

    for (const source of this.sources) {
      let texture;
      if (source.type === "video") {
        const video = document.createElement("video");
        Object.assign(video, { src: source.src, muted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous" });
        video.setAttribute("muted", "");
        video.setAttribute("playsinline", "");
        video.play().catch(() => {});
        this.videos.push(video);
        this.videoByKey.set(source.key, video);
        texture = new THREE.VideoTexture(video);
        video.addEventListener("loadedmetadata", () => this.fitTexture(source.key, video.videoWidth, video.videoHeight));
        video.addEventListener("loadeddata", loaded, { once: true });
        // dès que la vidéo peut jouer, on s'assure qu'elle joue
        video.addEventListener("canplay", () => video.paused && video.play().catch(() => {}));
      } else {
        texture = loader.load(
          source.src,
          (t) => {
            this.fitTexture(source.key, t.image.width, t.image.height);
            loaded();
          },
          undefined,
          loaded
        );
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      this.textures.set(source.key, { texture, scale: new THREE.Vector2(1, 1), offset: new THREE.Vector2(0, 0) });
    }
  }

  // Recadrage « cover » : l'image remplit l'écran 16:10 sans être déformée
  fitTexture(key, width, height) {
    const entry = this.textures.get(key);
    if (!entry || !width || !height) return;
    const ratio = width / height / PANEL_ASPECT;
    if (ratio > 1) {
      entry.scale.set(1 / ratio, 1);
      entry.offset.set((1 - 1 / ratio) / 2, 0);
    } else {
      entry.scale.set(1, ratio);
      entry.offset.set(0, (1 - ratio) / 2);
    }
  }

  initWell() {
    const width = ((Math.PI * 2 * this.radius) / this.perRing) * 0.86;
    const height = width / PANEL_ASPECT;
    this.panelHeight = height;
    const geometry = curvedPanel(this.radius, width, height);
    this.panelGeometry = geometry;

    const rand = random(7);
    this.drum = new THREE.Group();
    this.panels = [];

    for (let r = 0; r < this.rings; r++) {
      const ring = new THREE.Group();
      ring.position.y = this.topY - r * this.gap;
      ring.rotation.y = (r % 2) * (Math.PI / this.perRing) + rand() * 0.2;
      let previous = -1;
      for (let i = 0; i < this.perRing; i++) {
        let index = Math.floor(rand() * this.sources.length);
        if (index === previous) index = (index + 1) % this.sources.length;
        previous = index;
        const source = this.sources[index];
        const entry = this.textures.get(source.key);
        const material = panelMaterial(entry.texture, this.fogColor);
        material.uniforms.uUvScale.value = entry.scale; // partagé : suit le recadrage
        material.uniforms.uUvOffset.value = entry.offset;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.y = (i / this.perRing) * Math.PI * 2;
        // direction vers le centre du puits : sert à avancer l'écran au survol
        mesh.userData.inward = new THREE.Vector3(Math.sin(mesh.rotation.y), 0, Math.cos(mesh.rotation.y));
        mesh.userData.source = source;
        mesh.userData.hover = 0;
        ring.add(mesh);
        this.panels.push(mesh);
      }
      this.drum.add(ring);
    }
    this.scene.add(this.drum);
  }

  initFloor() {
    const floorY = this.bottomY - 1.8;
    const blue = new THREE.Color("#2f6dff");
    const deep = new THREE.Color("#050b24");

    // Sol lumineux bleu
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(this.radius * 1.02, 72),
      new THREE.ShaderMaterial({
        uniforms: { uBlue: { value: blue }, uDeep: { value: deep } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uBlue; uniform vec3 uDeep; varying vec2 vUv;
          void main(){
            float r = length(vUv - 0.5) * 2.0;
            vec3 col = mix(uBlue * 1.35, uDeep, smoothstep(0.0, 1.0, r));
            col += uBlue * 0.35 * (1.0 - smoothstep(0.85, 1.0, r)) * smoothstep(0.7, 0.95, r);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    this.scene.add(floor);

    // Halo de lumière qui remonte le long du puits
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(this.radius * 0.97, this.radius * 0.97, 16, 64, 1, true),
      new THREE.ShaderMaterial({
        uniforms: { uBlue: { value: blue } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uBlue; varying vec2 vUv;
          void main(){ float a = pow(1.0 - vUv.y, 6.0) * 0.16; gl_FragColor = vec4(uBlue * a, a); }`,
      })
    );
    glow.position.y = floorY + 8;
    this.scene.add(glow);
  }

  initDust() {
    const count = this.mobile ? 250 : 700;
    const positions = new Float32Array(count * 3);
    const rand = random(42);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * this.radius * 0.9;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = lerp(this.bottomY - 2, this.topY + 4, rand());
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.dust = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: "#a9c0ff", size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.scene.add(this.dust);
  }

  // Écran mis en avant devant la caméra (projets, films…)
  initShowcase() {
    const material = panelMaterial(this.textures.values().next().value.texture, this.fogColor);
    material.uniforms.uBorderMix.value = 1;
    material.uniforms.uFogFar.value = 999;
    material.uniforms.uOpacity.value = 0;
    material.depthTest = false;
    this.showcase = new THREE.Mesh(new THREE.PlaneGeometry(PANEL_ASPECT, 1), material);
    this.showcase.renderOrder = 10;
    this.showcase.visible = false;
    this.camera.add(this.showcase);
  }

  // Le petit bonhomme à côté de l'écran mis en avant (pas sur mobile : trop petit)
  initPresenter() {
    if (this.mobile) return;
    // À gauche de l'écran (entre le texte et l'écran), tourné vers lui
    this.presenter = new Presenter({ screenSide: "right" });
    const g = this.presenter.group;
    g.position.set(-0.6, -0.95, -4.4);
    g.rotation.y = 0.42;
    g.scale.setScalar(0.93);
    this.camera.add(g);
  }

  // Éclairage du bonhomme et du robot, attaché à la caméra (suit la descente)
  initLights() {
    const target = new THREE.Object3D();
    target.position.set(0, -0.6, -4.4);
    this.camera.add(target);
    this.camera.add(new THREE.HemisphereLight("#ffe6cc", "#1d3d99", 1.6));
    const key = new THREE.DirectionalLight("#fff4e8", 2.6);
    key.position.set(-1.6, 2.2, 1.8);
    key.target = target;
    this.camera.add(key);
    const rim = new THREE.DirectionalLight("#4f86ff", 3.2);
    rim.position.set(-4.5, 0.6, -7);
    rim.target = target;
    this.camera.add(rim);
  }

  // Robot assistant (chatbot) dans le coin bas droit
  initRobot() {
    this.robot = new Robot();
    this.robot.group.scale.setScalar(this.mobile ? 0.88 : 1.05);
    this.camera.add(this.robot.group);
    this.robotSource = { key: "robot", label: "Assistant IA" };
  }

  // Carrousels (« Projets IA perso », « Mes vidéos ») : écrans côte à côte.
  // Films : seul celui du centre joue, avec le son ; animations : toutes jouent.
  initCarousel() {
    this.carousels = new Map();
    this.carouselMeshes = [];
    const loader = new THREE.TextureLoader();
    const geometry = new THREE.PlaneGeometry(PANEL_ASPECT, 1);
    for (const [name, list] of Object.entries(this.carouselData)) {
      const group = new THREE.Group();
      this.camera.add(group);
      const carousel = { name, group, meshes: [], videos: [], index: 0, pos: 0, on: false, sound: list.some((item) => item.youtubeId) };
      list.forEach((item, i) => {
        const key = `${name}-${i}`;
        let texture;
        let video = null;
        if (item.clip) {
          video = document.createElement("video");
          // Chargé seulement en arrivant sur la rubrique : ne prend pas de
          // connexion aux vidéos des écrans pendant le chargement du puits
          Object.assign(video, { src: item.clip, loop: true, playsInline: true, preload: "none", crossOrigin: "anonymous", muted: true });
          video.setAttribute("muted", "");
          video.addEventListener("loadedmetadata", () => this.fitTexture(key, video.videoWidth, video.videoHeight));
          texture = new THREE.VideoTexture(video);
        } else {
          texture = loader.load(item.poster, (t) => this.fitTexture(key, t.image.width, t.image.height));
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        this.textures.set(key, { texture, scale: new THREE.Vector2(1, 1), offset: new THREE.Vector2(0, 0) });
        carousel.videos.push(video);

        const color = item.color ?? "#7fd6ff";
        const entry = this.textures.get(key);
        const material = panelMaterial(texture, this.fogColor);
        material.uniforms.uUvScale.value = entry.scale;
        material.uniforms.uUvOffset.value = entry.offset;
        material.uniforms.uBorder.value.set(color);
        material.uniforms.uBorderMix.value = 1;
        material.uniforms.uFogFar.value = 999;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.renderOrder = 9;
        mesh.visible = false;
        mesh.userData = {
          flat: true,
          carousel: name,
          itemIndex: i,
          hover: 0,
          source: { key, label: item.title, color, target: item.target ?? { type: "film", ...item } },
        };
        group.add(mesh);
        carousel.meshes.push(mesh);
        this.carouselMeshes.push(mesh);
      });
      this.carousels.set(name, carousel);
    }
  }

  initEvents() {
    this.handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.composer?.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    this.handleMove = (event) => {
      this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
      this.mouse.copy(this.pointer);
    };
    this.handleLeave = () => this.pointer.set(9, 9);
    this.handleClick = () => {
      if (!this.hovered || this.launch) return;
      const target = this.hoveredMesh;
      if (this.robot && target === this.robot.hitbox) this.onRobot?.();
      else if (target?.userData.flat && target.userData.itemIndex !== this.carousels.get(target.userData.carousel)?.index)
        this.onCarouselPick?.(target.userData.carousel, target.userData.itemIndex);
      else this.startLaunch(this.hovered, target);
    };
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("pointermove", this.handleMove);
    this.canvas.addEventListener("pointerleave", this.handleLeave);
    this.canvas.addEventListener("click", this.handleClick);
    // Certains navigateurs refusent la lecture automatique avant un geste :
    // on relance les vidéos au premier clic, toucher, défilement ou touche.
    this.handleGesture = () => this.ensurePlaying();
    for (const type of ["pointerdown", "touchstart", "wheel", "keydown"]) window.addEventListener(type, this.handleGesture, { passive: true });
    this.raycaster = new THREE.Raycaster();
  }

  /* ---------------------------------------------------------------- */
  /* API appelée par la page                                            */
  /* ---------------------------------------------------------------- */

  setProgress(value) {
    this.target = clamp(value, 0, 1);
  }

  // key = écran à mettre en avant (ou null), mix = 0 → 1 (apparition)
  setFeature(key, mix) {
    if (this.launch) return;
    if (key && key !== this.feature) {
      const entry = this.textures.get(key);
      const u = this.showcase.material.uniforms;
      // (une rubrique en carrousel n'a pas forcément d'écran propre)
      if (entry) {
        u.map.value = entry.texture;
        u.uUvScale.value = entry.scale;
        u.uUvOffset.value = entry.offset;
      }
      u.uBorder.value.set(this.sources.find((s) => s.key === key)?.color ?? "#ffffff");
      this.feature = key;
      // Le CV défile depuis le haut dès que son écran apparaît
      const video = this.videoByKey.get(key);
      if (key === "cv" && video) {
        video.currentTime = 0;
        video.play().catch(() => {});
      }
    }
    this.featureMix = key ? mix : 0;
  }

  // Les vidéos des écrans doivent toujours jouer (jamais figées)
  ensurePlaying() {
    for (const video of this.videos) {
      if (video.paused && video.readyState >= 2) video.play().catch(() => {});
    }
  }

  // Écran affiché au centre d'un carrousel
  setCarouselIndex(name, index) {
    const carousel = this.carousels.get(name);
    if (!carousel) return;
    carousel.index = clamp(index, 0, Math.max(0, carousel.meshes.length - 1));
    this.applyCarouselMedia();
  }

  // Son des films : activé ou non, volume (baissé quand le bonhomme parle)
  setFilmAudio(enabled, volume) {
    this.filmSound = enabled;
    this.filmVolume = volume;
    this.applyCarouselMedia();
  }

  applyCarouselMedia() {
    for (const carousel of this.carousels.values()) {
      carousel.videos.forEach((video, i) => {
        if (!video) return;
        const play = carousel.on && (carousel.sound ? i === carousel.index : true);
        if (play) {
          video.muted = !(carousel.sound && this.filmSound);
          if (carousel.sound) video.volume = this.filmVolume;
          if (video.paused) video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
        } else if (!video.paused) {
          video.pause();
        }
      });
    }
  }

  // Projection de l'écran au centre d'un carrousel (bouton du chapitre)
  launchCarousel(name) {
    const carousel = this.carousels.get(name);
    if (!carousel || this.launch) return;
    const mesh = carousel.meshes[carousel.index];
    this.startLaunch(mesh.userData.source, mesh);
  }

  setRobotActive(on) {
    this.robotActive = on;
  }

  // CYR-1 prépare une réponse (anneau de données)
  setRobotThinking(on) {
    this.robot?.setThinking(on);
  }

  // Le bonhomme parle (bouche, gestes) pendant la lecture de la description
  setTalking(on) {
    this.presenter?.setTalking(on);
  }

  // Changement de rubrique : le bonhomme fait glisser l'écran
  swipe() {
    this.presenter?.swipe();
  }

  // Plongée d'entrée dans le tube (au choix « Entrer »)
  playIntro() {
    this.intro = 0;
  }

  // Projection déclenchée depuis le texte (bouton d'un chapitre)
  launchKey(key) {
    const source = this.sources.find((s) => s.key === key);
    if (source && !this.launch) this.startLaunch(source, null);
  }

  // L'écran sélectionné vole vers la caméra jusqu'à remplir la vue
  startLaunch(source, mesh) {
    const sc = this.showcase;
    const entry = this.textures.get(source.key);
    const u = sc.material.uniforms;
    u.map.value = entry.texture;
    u.uUvScale.value = entry.scale;
    u.uUvOffset.value = entry.offset;
    u.uBorder.value.set(source.color ?? "#ffffff");

    let position;
    let quaternion;
    let scale;
    let opacity = 1;
    if (mesh && mesh.userData.flat) {
      position = this.camera.worldToLocal(mesh.getWorldPosition(new THREE.Vector3()));
      const itemQ = mesh.getWorldQuaternion(new THREE.Quaternion());
      quaternion = this.camera.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(itemQ);
      scale = mesh.scale.x;
    } else if (mesh && mesh !== sc) {
      // Depuis un écran du mur : on part de sa position exacte, vue de la caméra
      position = mesh.localToWorld(new THREE.Vector3(0, 0, -this.radius));
      this.camera.worldToLocal(position);
      const panelQ = mesh.getWorldQuaternion(new THREE.Quaternion());
      quaternion = this.camera.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(panelQ);
      scale = this.panelHeight;
    } else if (sc.visible && this.featureMix > 0.3 && this.feature === source.key) {
      // Depuis l'écran déjà mis en avant
      position = sc.position.clone();
      quaternion = sc.quaternion.clone();
      scale = sc.scale.x;
    } else {
      // Depuis le fond du puits
      position = new THREE.Vector3(0, 0, -14);
      quaternion = new THREE.Quaternion();
      scale = 1.2;
      opacity = 0;
    }
    this.feature = source.key;
    this.presenter?.point();
    this.onLaunchStart?.(source);
    this.launch = { source, t: 0, phase: "in", fired: false, position, quaternion, scale, opacity };
    this.canvas.style.cursor = "";
    this.onHover?.(null);
  }

  // Après l'action (onglet ouvert, fenêtre fermée…) : l'écran retourne au mur
  release() {
    if (this.launch) this.launch.phase = "out";
    this.presenter?.stopPointing();
  }

  updateLaunch(dt) {
    const L = this.launch;
    const sc = this.showcase;
    const u = sc.material.uniforms;
    if (L.phase === "in") {
      L.t = Math.min(1, L.t + dt / 0.95);
      const e = ease(L.t);
      // Taille qui recouvre tout l'écran à 1,6 unité de la caméra
      const distance = 1.6;
      const fill = 2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const cover = Math.max(fill, (fill * this.camera.aspect) / PANEL_ASPECT) * 1.05;
      sc.position.lerpVectors(L.position, new THREE.Vector3(0, 0, -distance), e);
      sc.quaternion.slerpQuaternions(L.quaternion, new THREE.Quaternion(), e);
      sc.scale.setScalar(lerp(L.scale, cover, e));
      u.uOpacity.value = Math.min(1, L.opacity + L.t * 3);
      u.uHover.value = 1;
      u.uBorderMix.value = 1 - e * 0.85;
      sc.visible = true;
      this.spin += e * 2.2 * dt; // le tambour s'emballe pendant la projection
      if (L.t >= 1 && !L.fired) {
        L.fired = true;
        this.onLaunched?.(L.source);
      }
    } else {
      u.uOpacity.value = Math.max(0, u.uOpacity.value - dt / 0.45);
      if (u.uOpacity.value <= 0) {
        u.uBorderMix.value = 1;
        this.launch = null;
        this.featureMix = 0;
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* Animation                                                          */
  /* ---------------------------------------------------------------- */

  cameraPose(p) {
    const top = this.topY + 4.5;
    const low = this.bottomY + 3.2;
    const down = -Math.PI / 2 + 0.0001;
    const level = -0.06;
    if (p < 0.08) return { y: top, pitch: down };
    if (p < 0.25) {
      const t = ease(segment(p, 0.08, 0.25));
      return { y: lerp(top, this.topY - 7, t), pitch: lerp(down, level, t) };
    }
    if (p < 0.9) return { y: lerp(this.topY - 7, low, segment(p, 0.25, 0.9)), pitch: level };
    const t = ease(segment(p, 0.9, 1));
    return { y: low - t * 1.2, pitch: lerp(level, 1.15, t) };
  }

  loop() {
    if (!this.running) return;
    requestAnimationFrame(this.loop);
    if (this.lost) return;
    try {
      this.frame();
    } catch (error) {
      this.running = false;
      this.stats.error = String(error?.message ?? error);
      console.error("[Puits] Erreur de rendu :", error);
      this.onFailure?.(this.stats.error);
    }
  }

  frame() {
    const realDt = this.clock.getDelta();
    this.stats.frames += 1;
    this.stats.fps += (1 / Math.max(realDt, 0.001) - this.stats.fps) * 0.05;
    const dt = Math.min(realDt, 0.05);
    const time = this.clock.elapsedTime;

    // Défilement lissé (inertie) et vitesse
    const previous = this.progress;
    this.progress += (this.target - this.progress) * (1 - Math.pow(0.0015, dt));
    const instant = (this.progress - previous) / Math.max(realDt, 0.001);
    this.velocity += (instant - this.velocity) * 0.15;

    // Caméra
    const pose = this.cameraPose(this.progress);
    this.camera.position.set(0, pose.y, 0);
    if (this.intro < 1) {
      // Plongée : la caméra arrive de bien plus haut dans le tube
      this.intro = Math.min(1, this.intro + dt / 3.2);
      const k = 1 - ease(this.intro);
      this.camera.position.y += k * 18;
      this.spin += k * 2.4 * dt;
    }
    const look = 1 - segment(this.progress, 0.08, 0.2); // vue de dessus : légère rotation
    this.camera.rotation.x = pose.pitch + this.mouse.y * 0.05 * (1 - look);
    this.camera.rotation.y = -this.mouse.x * 0.12 * (1 - look) + look * time * 0.04;

    // Tambour : tourne en continu, plus vite (et dans l'autre sens) selon le défilement
    this.spin += (0.045 + clamp(this.velocity, -0.6, 0.6) * 3.2) * dt;
    this.drum.rotation.y = this.spin;
    this.dust.rotation.y = this.spin * 0.3;

    // (La vitesse de lecture des vidéos n'est plus modulée : les changements
    // incessants pendant le défilement à la molette pouvaient faire renvoyer
    // des images noires au décodeur vidéo de certaines puces graphiques.)

    if (this.launch) {
      this.updateLaunch(dt);
    } else {
    // Écran mis en avant
    const mix = ease(this.featureMix);
    const sc = this.showcase;
    sc.visible = mix > 0.001;
    sc.material.uniforms.uOpacity.value = mix;
    sc.material.uniforms.uHover.value = 0.75 + (sc.userData.hover ?? 0) * 0.3;
    const size = this.mobile ? 1.55 : 1.95;
    sc.scale.setScalar(size * (0.86 + 0.14 * mix));
    sc.position.set(this.mobile ? 0 : 1.45, this.mobile ? 0.55 : 0.32, lerp(-7.5, -4.6, mix));
    sc.rotation.set(0, (1 - mix) * -0.35 + this.mouse.x * 0.05, 0);

    // Rubriques en carrousel : le carrousel remplace l'écran mis en avant
    const active = this.carousels.get(this.feature);
    if (active) sc.visible = false;
    const base = { x: this.mobile ? 0 : 1.45, y: this.mobile ? 0.55 : 0.32 };
    for (const carousel of this.carousels.values()) {
      const carouselMix = carousel === active ? mix : 0;
      const on = carouselMix > 0.05;
      if (on !== carousel.on) {
        carousel.on = on;
        this.applyCarouselMedia();
      }
      carousel.pos += (carousel.index - carousel.pos) * (1 - Math.pow(0.002, dt));
      carousel.meshes.forEach((item, i) => {
        const d = i - carousel.pos;
        const ad = Math.abs(d);
        const opacity = carouselMix * clamp(1 - ad * 0.55, 0, 1);
        item.visible = opacity > 0.01;
        if (!item.visible) return;
        item.scale.setScalar(size * (0.86 + 0.14 * carouselMix) * (1 - Math.min(ad, 1) * 0.28));
        item.position.set(base.x + d * size * 1.45, base.y, lerp(-7.5, -4.6, carouselMix) - Math.min(ad, 1.5) * 1.3);
        item.rotation.set(0, -clamp(d, -1, 1) * 0.62, 0);
        const u = item.material.uniforms;
        u.uOpacity.value = opacity;
        u.uHover.value = (ad < 0.5 ? 0.8 : 0.55) + item.userData.hover * 0.3;
      });
    }
    }

    if (this.robot) {
      // Coin bas droit, quelle que soit la taille de la fenêtre
      const depth = 4.2;
      const halfH = depth * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      const halfW = halfH * this.camera.aspect;
      this.robot.group.position.set(halfW - (this.mobile ? 0.42 : 0.62), -halfH + (this.mobile ? 0.27 : 0.35), -depth);
      // CYR-1 regarde le présentateur quand celui-ci est à l'écran
      let target = null;
      if (this.presenter?.group.visible && this.presenter.visible > 0.5) {
        const from = this.robot.group.position;
        const to = this.presenter.group.position;
        const dx = to.x - from.x;
        const dy = to.y + 1.3 - (from.y + 0.55); // de la tête du robot à celle du présentateur
        const dz = to.z - from.z;
        target = { yaw: Math.atan2(dx, Math.max(0.6, -dz + 1.2)), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
      }
      this.robot.update(dt, { hover: this.hoveredMesh === this.robot.hitbox, active: this.robotActive, look: this.pointer.x <= 1 ? this.pointer : { x: 0, y: 0 }, target });
    }

    if (this.presenter) {
      const L = this.launch;
      this.presenter.show(L ? L.phase === "in" && !L.fired : this.featureMix > 0.45);
      this.presenter.update(dt);
    }

    this.updateHover(dt);

    this.render(time);
    this.playCheck = (this.playCheck ?? 0) + dt;
    if (this.playCheck > 1.5) {
      this.playCheck = 0;
      this.ensurePlaying();
    }
    if (this.pending <= 0 && this.readySince < 0) this.readySince = time;
    this.watchFrame(dt, time);
  }

  render(time) {
    if (this.composer) {
      this.blurPass.uniforms.uStrength.value = clamp(Math.abs(this.velocity) * 0.3, 0, 0.07);
      this.blurPass.uniforms.uTime.value = time;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // Luminosité moyenne de quelques zones de l'image qui vient d'être rendue
  sampleFrame() {
    const gl = this.renderer.getContext();
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const size = 12;
    const pixels = new Uint8Array(size * size * 4);
    let sum = 0;
    let count = 0;
    for (const [fx, fy] of [[0.3, 0.5], [0.5, 0.65], [0.7, 0.5], [0.5, 0.35], [0.85, 0.75]]) {
      gl.readPixels(Math.floor(w * fx), Math.floor(h * fy), size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
      count += size * size * 3;
    }
    return sum / count;
  }

  watchFrame(dt, time) {
    const W = this.watch;
    W.t += dt;
    if (W.t < 2 || this.intro < 1 || this.launch) return;
    // Pas pendant le chargement (écrans encore noirs) : 4 s après que tout est chargé
    if (this.readySince < 0 || time - this.readySince < 4) return;
    W.t = 0;
    const luminance = this.sampleFrame();
    this.stats.luminance = luminance;
    // Fond du puits seul ≈ 7 : en dessous de 9, plus rien ne s'affiche
    if (luminance >= 9) {
      W.black = 0;
      return;
    }
    // Image entièrement noire deux fois de suite : on allège le rendu
    W.black += 1;
    if (W.black < 2) return;
    W.black = 0;
    W.step += 1;
    console.warn(`[Puits] Image noire détectée, passage en mode allégé (étape ${W.step})`);
    if (W.step === 1 && this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.stats.mode = "sans effets";
    } else if (W.step <= 2) {
      this.renderer.setPixelRatio(0.75);
      this.handleResize();
      this.stats.mode = "allégé (résolution réduite)";
    } else {
      this.stats.mode = "abandon";
      this.onFailure?.("l'image 3D reste noire sur cet ordinateur");
      this.running = false;
    }
  }

  updateHover(dt) {
    let hit = null;
    if (this.options.hover && Math.abs(this.pointer.x) <= 1 && !this.launch) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const front = [];
      if (this.robot) front.push(this.robot.hitbox);
      const shown = this.carousels.get(this.feature);
      if (shown?.on && this.featureMix > 0.6) front.push(...shown.meshes.filter((m) => m.visible));
      else if (this.showcase.visible && this.featureMix > 0.6) front.push(this.showcase);
      // Robot, films et écran mis en avant passent devant les écrans du mur
      hit = this.raycaster.intersectObjects(front, false)[0]?.object ?? null;
      if (!hit) hit = this.raycaster.intersectObjects(this.panels, false).find((h) => h.distance < 26)?.object ?? null;
    }
    let source = hit?.userData.source ?? null;
    if (hit === this.showcase) source = this.sources.find((s) => s.key === this.feature);
    else if (this.robot && hit === this.robot.hitbox) source = this.robotSource;
    this.hoveredMesh = hit;
    // Nouvel écran du mur survolé : petit son (géré par la page)
    const panelHit = hit && hit.userData.inward ? hit : null;
    if (panelHit !== this.lastPanel) {
      this.lastPanel = panelHit;
      if (panelHit) this.onPanelHover?.(panelHit);
    }
    if (source !== this.hovered) {
      this.hovered = source;
      this.canvas.style.cursor = source ? "pointer" : "";
      this.onHover?.(source);
    }
    const k = 1 - Math.pow(0.001, dt);
    for (const mesh of this.panels) {
      const goal = mesh === hit ? 1 : 0;
      if (mesh.userData.hover !== goal || mesh.userData.hover > 0.001) {
        mesh.userData.hover += (goal - mesh.userData.hover) * k;
        mesh.material.uniforms.uHover.value = mesh.userData.hover;
        // L'écran survolé s'avance vers le visiteur et grossit légèrement
        const h = mesh.userData.hover;
        mesh.position.copy(mesh.userData.inward).multiplyScalar(h * 0.9);
        mesh.scale.setScalar(1 + h * 0.06);
      }
    }
    this.showcase.userData.hover = (this.showcase.userData.hover ?? 0) + ((hit === this.showcase ? 1 : 0) - (this.showcase.userData.hover ?? 0)) * k;
    for (const item of this.carouselMeshes) item.userData.hover += ((item === hit ? 1 : 0) - item.userData.hover) * k;
  }

  dispose() {
    this.running = false;
    window.removeEventListener("resize", this.handleResize);
    this.canvas.removeEventListener("pointermove", this.handleMove);
    this.canvas.removeEventListener("pointerleave", this.handleLeave);
    this.canvas.removeEventListener("click", this.handleClick);
    for (const type of ["pointerdown", "touchstart", "wheel", "keydown"]) window.removeEventListener(type, this.handleGesture);
    this.canvas.removeEventListener("webglcontextlost", this.handleLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleRestored);
    clearTimeout(this.lostTimer);
    for (const video of this.videos) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.scene.traverse((object) => {
      object.geometry?.dispose();
      if (object.material) object.material.dispose();
    });
    for (const { texture } of this.textures.values()) texture.dispose();
    this.presenter?.dispose();
    this.robot?.dispose();
    for (const video of [...this.carousels.values()].flatMap((c) => c.videos)) {
      if (!video) continue;
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
