import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import { X } from "lucide-react";
import Modal from "../components/Modal";
import WellAssistant from "../components/WellAssistant";
import { wellAudio } from "../three/WellAudio";
import { wellVoice } from "../three/WellVoice";
import { GithubIcon, LinkedinIcon } from "../components/BrandIcons";
import { CAROUSELS, CHAPTERS, FILMS, SCREEN_CHAPTERS, SCREENS } from "../data/well";
import "../styles/home3d.css";

/*
 * Accueil en 3D : la scène (src/three/WellScene.js, chargée à part) occupe
 * l'écran en fond ; les chapitres en HTML apparaissent au fil du défilement.
 * Un clic sur un écran (ou sur le bouton d'un chapitre) le projette vers la
 * caméra, puis ouvre la rubrique correspondante.
 * Sans WebGL ou avec « réduire les animations », on affiche l'accueil classique.
 */

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Opacité d'un chapitre selon la progression (apparition puis disparition)
function visibility(p, [a, b]) {
  const fade = Math.min(0.03, (b - a) * 0.3);
  const enter = a <= 0 ? 1 : smooth(a, a + fade, p);
  const leave = b >= 1 ? 1 : 1 - smooth(b - fade, b, p);
  return enter * leave;
}

const screenOf = (key) => SCREENS.find((s) => s.key === key);

// Bulles de CYR-1 (l'assistant IA) pour rappeler qu'il est là
const CYR_LINES = [
  "Bonjour ! Je suis CYR-1, l'assistant IA de Cyriac. Une question ? Cliquez sur moi.",
  "Je connais tout son parcours : projets, stages, compétences. Demandez-moi !",
  "Besoin de son CV ou de ses coordonnées ? Je peux vous aider.",
  "Curieux de Dispute Agent ou de Video Assistant ? Je vous explique tout.",
  "I also speak English. Ask me anything about Cyriac!",
];


export default function Home3D({ fallback }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const chapterRefs = useRef([]);
  const railRef = useRef(null);
  const railItemRefs = useRef([]);
  const cursorRef = useRef(null);
  const debugRef = useRef(null);

  const [useFallback, setUseFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [filmsOpen, setFilmsOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [video, setVideo] = useState(null);
  const [hoverLabel, setHoverLabel] = useState("");
  const [failure, setFailure] = useState("");
  const [soundOn, setSoundOn] = useState(false);
  const lastScreenRef = useRef(-1);
  const activeRef = useRef(-1); // rubrique affichée (index dans SCREEN_CHAPTERS)
  const carouselRef = useRef({ ai: 0, videos: 0 }); // écran au centre de chaque carrousel
  const [chatOpen, setChatOpen] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState({ ai: 0, videos: 0 });
  const [info, setInfo] = useState(null); // fiche d'un projet (agent IA)
  const [bubble, setBubble] = useState(""); // texte de la bulle de CYR-1
  const lastSwipeRef = useRef(0);

  const FILM_VOLUME = 0.28;
  const FILM_VOLUME_UNDER_VOICE = 0.08;

  // Changement d'écran dans un carrousel : glissement + le bonhomme l'annonce
  const changeCarousel = useCallback((name, index) => {
    const items = CAROUSELS[name];
    if (!items) return;
    const next = Math.max(0, Math.min(items.length - 1, index));
    if (next === carouselRef.current[name]) return;
    carouselRef.current = { ...carouselRef.current, [name]: next };
    setCarouselIndex(carouselRef.current);
    sceneRef.current?.setCarouselIndex(name, next);
    wellAudio.playTransition(next + 2);
    if (wellAudio.enabled) wellVoice.sayAfter([items[next].title, items[next].subtitle], 900);
  }, []);

  // Entrée dans le puits, avec ou sans le son (choix de l'écran d'entrée)
  const enter = (withSound) => {
    setEntered(true);
    wellAudio.preferred = withSound;
    wellAudio.setEnabled(withSound);
    setSoundOn(withSound);
    if (withSound) wellAudio.playEntry();
    sceneRef.current?.playIntro();
    sceneRef.current?.setFilmAudio(withSound, FILM_VOLUME);
  };

  const toggleSound = () => {
    const next = !wellAudio.enabled;
    wellAudio.preferred = next;
    wellAudio.setEnabled(next);
    setSoundOn(next);
    if (!next) wellVoice.stop();
    sceneRef.current?.setFilmAudio(next, FILM_VOLUME);
  };

  // Action d'une rubrique, une fois l'écran projeté
  const runTarget = useCallback(
    (target) => {
      const scene = sceneRef.current;
      if (target.type === "route") {
        // Au retour, on reprendra la descente à cet endroit
        sessionStorage.setItem("well-scroll", String(Math.round(window.scrollY)));
        navigate(target.to);
      } else if (target.type === "external") {
        window.open(target.href, "_blank", "noopener");
        setTimeout(() => scene?.release(), 350);
      } else if (target.type === "videos") {
        setFilmsOpen(true);
      } else if (target.type === "film") {
        setVideo(target);
      } else if (target.type === "contact") {
        setContactOpen(true);
      } else if (target.type === "chat") {
        // l'Assistant IA, c'est CYR-1 : on ouvre la discussion
        setChatOpen(true);
        setTimeout(() => scene?.release(), 300);
      } else if (target.type === "info") {
        setInfo(target);
      }
    },
    [navigate]
  );

  // Bouton d'un chapitre : animation 3D si la scène est là, sinon action directe.
  // Rubrique en carrousel (sauf « Mes vidéos », qui ouvre le choix des films) :
  // c'est l'écran au centre qui se projette.
  const openScreen = (chapter) => {
    const key = chapter.screen;
    if (chapter.carousel && chapter.carousel !== "videos") {
      const item = CAROUSELS[chapter.carousel][carouselRef.current[chapter.carousel]];
      if (sceneRef.current) sceneRef.current.launchCarousel(chapter.carousel);
      else runTarget(item.target);
      return;
    }
    const screen = screenOf(key);
    if (sceneRef.current) sceneRef.current.launchKey(key);
    else runTarget(screen.target);
  };

  const closeInfo = () => {
    setInfo(null);
    sceneRef.current?.release();
  };

  const closeFilms = () => {
    setFilmsOpen(false);
    sceneRef.current?.release();
  };
  const closeChat = useCallback(() => setChatOpen(false), []);
  const cyrThinking = useCallback((thinking) => sceneRef.current?.setRobotThinking(thinking), []);

  // Où en est le visiteur dans le puits (affiché par CYR-1, le chatbot)
  const chatContext = useCallback(() => {
    const p = sceneRef.current?.progress ?? 0;
    const chapter = [...CHAPTERS].reverse().find((c) => c.range[0] <= p + 0.001) ?? CHAPTERS[0];
    const index = SCREEN_CHAPTERS.indexOf(chapter);
    return {
      level: index >= 0 ? `Niveau ${String(index + 1).padStart(2, "0")}` : "Surface",
      title: chapter.title,
      depth: Math.round(p * 120),
      ask: chapter.ask ?? null,
    };
  }, []);

  const closeVideo = () => {
    setVideo(null);
    sceneRef.current?.release();
  };

  const closeContact = () => {
    setContactOpen(false);
    sceneRef.current?.release();
  };

  // Version 3D affichée : masque l'assistant classique (le robot le remplace)
  useEffect(() => {
    if (useFallback) return undefined;
    document.body.classList.add("well-active");
    return () => document.body.classList.remove("well-active");
  }, [useFallback]);

  useEffect(() => {
    sceneRef.current?.setRobotActive(chatOpen);
  }, [chatOpen]);

  // Bulle de CYR-1 : rappelle sa présence
  useEffect(() => {
    if (!entered || chatOpen) {
      setBubble("");
      return undefined;
    }
    let line = 0;
    let hideTimer = null;
    const show = () => {
      const text = CYR_LINES[line % CYR_LINES.length];
      line += 1;
      setBubble(text);
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setBubble(""), 7500);
    };
    const first = setTimeout(show, 6000);
    const every = setInterval(show, 30000);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      clearTimeout(hideTimer);
    };
  }, [entered, chatOpen]);

  // Fait défiler jusqu'au début d'un chapitre
  const goToChapter = (chapter) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const goal = chapter.range[0] <= 0 ? 0 : chapter.range[0] + Math.min(0.03, (chapter.range[1] - chapter.range[0]) * 0.3);
    window.scrollTo({ top: goal * max, behavior: "smooth" });
    setIndexOpen(false);
    setEntered(true);
  };

  useEffect(() => {
    const webgl = (() => {
      try {
        return Boolean(document.createElement("canvas").getContext("webgl2"));
      } catch {
        return false;
      }
    })();
    if (!webgl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setUseFallback(true);
      return undefined;
    }

    // Retour d'une page projet : reprise de la descente, sans écran d'entrée
    const savedScroll = sessionStorage.getItem("well-scroll");
    if (savedScroll !== null) {
      sessionStorage.removeItem("well-scroll");
      window.scrollTo({ top: Number(savedScroll), behavior: "instant" });
    }
    if (savedScroll !== null) {
      setEntered(true);
      // le son reprend s'il était activé avant d'ouvrir la page projet
      if (wellAudio.preferred) {
        wellAudio.setEnabled(true);
        setSoundOn(true);
      }
    }

    wellVoice.init();
    wellVoice.onTalk = (talking) => {
      sceneRef.current?.setTalking(talking);
      sceneRef.current?.setFilmAudio(wellAudio.enabled, talking ? FILM_VOLUME_UNDER_VOICE : FILM_VOLUME);
    };

    let frame = 0;
    let disposed = false;
    const mobile = window.matchMedia("(max-width: 760px)").matches;

    import("../three/WellScene.js")
      .then(({ WellScene }) => {
        if (disposed || !canvasRef.current) return;
        const params = new URLSearchParams(window.location.search);
        sceneRef.current = new WellScene(canvasRef.current, {
          sources: SCREENS,
          mobile,
          // Diagnostic : ?noblur (sans flou de vitesse), ?nohover (sans survol)
          options: { noBlur: params.has("noblur"), noHover: params.has("nohover") },
          onHover: (source) => setHoverLabel(source?.label ?? ""),
          // petit son à chaque nouvel écran survolé (note qui varie d'un écran à l'autre)
          onPanelHover: (panel) => wellAudio.playHover(panel.id),
          onLaunched: (source) => runTarget(source.target),
          onLaunchStart: () => {
            wellVoice.stop();
            wellAudio.playLaunch();
          },
          onFailure: (reason) => setFailure(reason),
          carousels: CAROUSELS,
          onRobot: () => {
            setBubble("");
            setChatOpen((open) => !open);
          },
          onCarouselPick: (name, index) => changeCarousel(name, index),
        });
        if (params.has("debug")) window.__well = sceneRef.current;
        setReady(true);
      })
      .catch((error) => {
        // Échec du chargement de la scène (réseau, serveur de dev…) : on le dit
        console.error("[Puits] Chargement de la scène impossible :", error);
        if (!disposed) setFailure("chargement de la scène impossible");
      });

    const tick = () => {
      const scene = sceneRef.current;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const raw = max > 0 ? window.scrollY / max : 0;
      scene?.setProgress(raw);
      const p = scene ? scene.progress : raw;

      let feature = null;
      let featureMix = 0;
      let active = -1;
      CHAPTERS.forEach((chapter, i) => {
        const el = chapterRefs.current[i];
        if (!el) return;
        const o = visibility(p, chapter.range);
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - o) * 26).toFixed(1)}px, 0)`;
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
        el.style.pointerEvents = o > 0.6 ? "auto" : "none";
        if (chapter.screen && o > featureMix) {
          feature = chapter.screen;
          featureMix = o;
          active = SCREEN_CHAPTERS.indexOf(chapter);
        }
      });
      scene?.setFeature(feature, featureMix);
      activeRef.current = featureMix > 0.35 ? active : -1;

      // Nouvelle rubrique à l'écran : son de transition + glissement par le bonhomme
      if (active >= 0 && active !== lastScreenRef.current && featureMix > 0.35) {
        const now = performance.now();
        if (now - lastSwipeRef.current > 350) {
          wellAudio.playTransition(active);
          scene?.swipe();
          // Le bonhomme lit la description une fois le son de transition terminé
          if (wellAudio.enabled) wellVoice.sayAfter([SCREEN_CHAPTERS[active].title, SCREEN_CHAPTERS[active].text], 1500);
          else wellVoice.stop();
          lastSwipeRef.current = now;
          // (mis à jour seulement si la transition a été jouée : sinon elle est
          // rejouée dès la fin du délai, et la dernière rubrique atteinte est annoncée)
          lastScreenRef.current = active;
        }
      } else if (active < 0 && featureMix === 0) {
        if (lastScreenRef.current !== -1) wellVoice.stop();
        lastScreenRef.current = -1;
      }
      if (scene) wellAudio.setVelocity(scene.velocity);

      if (railRef.current) {
        const o = visibility(p, [0.25, 1]);
        railRef.current.style.opacity = o.toFixed(3);
        railRef.current.style.pointerEvents = o > 0.6 ? "auto" : "none";
        railItemRefs.current.forEach((item, i) => item?.classList.toggle("is-active", i === active));
      }
      if (window.scrollY > 40) setEntered(true);

      if (debugRef.current && scene) {
        const st = scene.stats;
        debugRef.current.textContent = [
          `GPU : ${st.gpu}`,
          `Images/s : ${st.fps.toFixed(0)}  (images rendues : ${st.frames})`,
          `Progression : ${(p * 100).toFixed(1)} %  · défilement : ${Math.round(window.scrollY)} px`,
          `Contexte perdu : ${st.lost} fois${scene.lost ? " (EN COURS)" : ""}`,
          `Luminosité mesurée : ${st.luminance < 0 ? "—" : st.luminance.toFixed(1)}  · mode : ${st.mode}`,
          `Erreur : ${st.error || "aucune"}`,
        ].join("\n");
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Carrousel des films : flèches du clavier, défilement horizontal (pavé tactile)
    const shownCarousel = () => SCREEN_CHAPTERS[activeRef.current]?.carousel;
    const onKey = (event) => {
      const name = shownCarousel();
      if (!name) return;
      if (event.key === "ArrowRight") changeCarousel(name, carouselRef.current[name] + 1);
      if (event.key === "ArrowLeft") changeCarousel(name, carouselRef.current[name] - 1);
    };
    let lastWheel = 0;
    const onWheel = (event) => {
      const name = shownCarousel();
      if (!name || Math.abs(event.deltaX) < 25 || Math.abs(event.deltaX) < Math.abs(event.deltaY)) return;
      const now = performance.now();
      if (now - lastWheel < 600) return;
      lastWheel = now;
      changeCarousel(name, carouselRef.current[name] + (event.deltaX > 0 ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });

    const moveCursor = (event) => {
      if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${event.clientX + 18}px, ${event.clientY + 18}px, 0)`;
    };
    window.addEventListener("pointermove", moveCursor);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", moveCursor);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      wellAudio.setEnabled(false);
      wellVoice.stop();
      wellVoice.onTalk = null;
    };
  }, [runTarget, changeCarousel]);

  if (useFallback) return fallback;

  const debug = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug");

  return (
    <div className={`well-page ${ready ? "is-ready" : ""} ${entered ? "" : "is-gated"}`} translate="no">
      <canvas ref={canvasRef} className="well-canvas" aria-hidden="true" />
      {/* Ombre en bas à gauche : lisibilité du texte sur les écrans */}
      <div className="well-shade" aria-hidden="true" />

      {/* Diagnostic : adresse/?debug */}
      {debug && <pre ref={debugRef} className="well-debug">Chargement de la scène…</pre>}

      {/* Rendu 3D interrompu : message au lieu d'un écran noir */}
      {failure && (
        <div className="well-failure" role="alert">
          <p>La 3D s'est interrompue ({failure}).</p>
          <div>
            <button type="button" onClick={() => window.location.reload()}>
              Recharger
            </button>
            <a href="/classique">Version classique</a>
          </div>
        </div>
      )}

      {/* Barre du haut */}
      <header className="well-bar">
        <Link to="/" className="well-logo" translate="no">
          Cyriac
        </Link>
        <nav className="well-bar-links">
          <button type="button" onClick={() => setIndexOpen(true)}>
            Index
          </button>
          <button type="button" onClick={toggleSound} aria-pressed={soundOn}>
            {soundOn ? "Son activé" : "Son coupé"}
          </button>
          <a href="/classique">Version classique</a>
        </nav>
      </header>

      {/* Chapitres */}
      <main className="well-chapters">
        {CHAPTERS.map((chapter, i) => (
          <section
            key={chapter.id}
            ref={(el) => (chapterRefs.current[i] = el)}
            className={`well-chapter well-chapter-${chapter.id}`}
            style={i === 0 ? undefined : { opacity: 0, visibility: "hidden" }}
          >
            <span className="well-kicker">{chapter.kicker}</span>
            {i === 0 ? (
              <h1 className="well-title" translate="no">
                {chapter.title}
              </h1>
            ) : (
              <h2 className="well-title">{chapter.title}</h2>
            )}
            {chapter.quote && <p className="well-quote">{chapter.quote}</p>}
            <p className="well-text">{chapter.text}</p>

            {chapter.screen && (
              <div className="well-actions">
                <button type="button" className="well-link" onClick={() => openScreen(chapter)}>
                  {chapter.action}
                </button>
                {chapter.carousel && (() => {
                  const name = chapter.carousel;
                  const items = CAROUSELS[name];
                  const index = carouselIndex[name];
                  return (
                    <span className="well-films-nav" role="group" aria-label={name === "videos" ? "Choisir un film" : "Choisir un projet"}>
                      <button type="button" onClick={() => changeCarousel(name, index - 1)} disabled={index === 0} aria-label="Précédent">
                        ←
                      </button>
                      <span>
                        {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")} · {items[index].title}
                      </span>
                      <button type="button" onClick={() => changeCarousel(name, index + 1)} disabled={index === items.length - 1} aria-label="Suivant">
                        →
                      </button>
                    </span>
                  );
                })()}
                {chapter.download && (
                  <a href="/CV-Cyriac-Dupouey.pdf" download="CV-Cyriac-Dupouey.pdf" className="well-link well-link-quiet">
                    Télécharger
                  </a>
                )}
              </div>
            )}

            {chapter.hint && <span className="well-hint">{chapter.hint}</span>}
          </section>
        ))}
      </main>

      {/* Les sept rubriques, à droite pendant la descente */}
      <nav ref={railRef} className="well-rail" aria-label="Rubriques" style={{ opacity: 0 }}>
        {SCREEN_CHAPTERS.map((chapter, i) => (
          <button key={chapter.id} ref={(el) => (railItemRefs.current[i] = el)} type="button" onClick={() => goToChapter(chapter)}>
            {chapter.title}
          </button>
        ))}
      </nav>

      {/* Étiquette qui suit la souris au survol d'un écran */}
      <div ref={cursorRef} className={`well-cursor ${hoverLabel ? "is-visible" : ""}`} aria-hidden="true">
        <span>Ouvrir</span> {hoverLabel}
      </div>

      {/* Écran d'entrée */}
      <AnimatePresence>
        {!entered && (
          <m.div
            className="well-gate"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="well-kicker">Portfolio · Cyriac Dupouey</span>
            <p className="well-gate-title" translate="no">Cyriac Dupouey</p>
            <p className="well-gate-text">Élève ingénieur IA · Machine Learning &amp; LLM · Stage de fin d'études dès février 2027</p>
            <a href="/classique" className="well-gate-main">
              Voir le portfolio <span aria-hidden="true">→</span>
            </a>
            <p className="well-gate-alt">
              ou essayer la version 3D, expérimentale :{" "}
              <button type="button" onClick={() => enter(true)}>
                avec le son
              </button>{" "}
              ·{" "}
              <button type="button" onClick={() => enter(false)}>
                sans le son
              </button>
            </p>
          </m.div>
        )}
      </AnimatePresence>

      {/* Index plein écran */}
      <AnimatePresence>
        {indexOpen && (
          <Modal
            className="well-index"
            label="Index du portfolio"
            onClose={() => setIndexOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <button type="button" className="well-index-close" onClick={() => setIndexOpen(false)} aria-label="Fermer l'index">
              <X size={22} />
            </button>
            <span className="well-kicker">Index</span>
            <ol>
              {SCREEN_CHAPTERS.map((chapter) => (
                <li key={chapter.id}>
                  <button type="button" onClick={() => goToChapter(chapter)}>
                    <span>{chapter.kicker}</span>
                    {chapter.title}
                  </button>
                </li>
              ))}
              <li>
                <a href="/classique">
                  <span>Tout le contenu</span>
                  Version classique
                </a>
              </li>
            </ol>
          </Modal>
        )}
      </AnimatePresence>

      {/* Mes vidéos : choix du film */}
      <AnimatePresence>
        {filmsOpen && (
          <Modal
            className="well-panel"
            label="Mes vidéos"
            onClose={closeFilms}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="well-panel-inner">
              <div className="well-panel-head">
                <div>
                  <span className="well-kicker">07 — Créatif</span>
                  <p className="well-panel-title">Mes vidéos</p>
                </div>
                <button type="button" onClick={closeFilms} aria-label="Fermer">
                  <X size={22} />
                </button>
              </div>
              <div className="well-films">
                {FILMS.map((film) => (
                  <button key={film.youtubeId} type="button" className="well-film" onClick={() => setVideo(film)}>
                    <img src={`https://i.ytimg.com/vi/${film.youtubeId}/hqdefault.jpg`} alt="" loading="lazy" />
                    <span className="well-film-title">{film.title} ▶</span>
                    <span className="well-film-sub">{film.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Fiche d'un projet (agent IA) */}
      <AnimatePresence>
        {info && (
          <Modal
            className="well-panel"
            label={info.title}
            onClose={closeInfo}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="well-panel-inner">
              <div className="well-panel-head">
                <div>
                  <span className="well-kicker">{info.kicker}</span>
                  <p className="well-panel-title">{info.title}</p>
                </div>
                <button type="button" onClick={closeInfo} aria-label="Fermer">
                  <X size={22} />
                </button>
              </div>
              <p className="well-text">{info.text}</p>
              <div className="well-info-tags">
                {info.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <div className="well-actions">
                <a href="/classique#ai-projects" className="well-link">
                  Voir dans la version classique <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Me contacter */}
      <AnimatePresence>
        {contactOpen && (
          <Modal
            className="well-panel"
            label="Me contacter"
            onClose={closeContact}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="well-panel-inner">
              <div className="well-panel-head">
                <div>
                  <span className="well-kicker">08 — Contact</span>
                  <p className="well-panel-title">Me contacter</p>
                </div>
                <button type="button" onClick={closeContact} aria-label="Fermer">
                  <X size={22} />
                </button>
              </div>
              <p className="well-text">
                Stage de fin d'études de 6 mois en IA / machine learning, à partir de février 2027.
              </p>
              <div className="well-contact">
                <a href="mailto:cyriacd35@gmail.com">cyriacd35@gmail.com</a>
                <a href="tel:+33783939893">07 83 93 98 93</a>
                <a href="https://www.linkedin.com/in/cyriac-dupouey-341751336/" target="_blank" rel="noopener noreferrer">
                  <LinkedinIcon size={15} /> LinkedIn
                </a>
                <a href="https://github.com/Cyriacccc" target="_blank" rel="noopener noreferrer">
                  <GithubIcon size={15} /> GitHub
                </a>
                <a href="/CV-Cyriac-Dupouey.pdf" download="CV-Cyriac-Dupouey.pdf">
                  Télécharger mon CV
                </a>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Lecteur vidéo */}
      <AnimatePresence>
        {video && (
          <Modal
            className="well-video"
            label={video.title}
            onClose={closeVideo}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="well-video-frame">
              <div className="well-video-head">
                <span>{video.title}</span>
                <button type="button" onClick={closeVideo} aria-label="Fermer la vidéo">
                  <X size={20} />
                </button>
              </div>
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`}
                title={video.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Bulle de CYR-1, au-dessus de lui (coin bas droit) */}
      <div className={`well-cyr-bubble ${bubble ? "is-visible" : ""}`} aria-live="polite">
        <span className="well-cyr-name">CYR-1 · assistant IA</span>
        {bubble}
      </div>

      {/* Chatbot du portfolio (interface spatiale propre à la 3D), ouvert par le robot */}
      <WellAssistant
        open={chatOpen}
        onClose={closeChat}
        getContext={chatContext}
        onThinking={cyrThinking}
      />

      {/* Hauteur de défilement : la descente */}
      <div className="well-scroll" aria-hidden="true" />
    </div>
  );
}
