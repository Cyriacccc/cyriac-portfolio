import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import { X } from "lucide-react";
import Modal from "../components/Modal";
import { GithubIcon, LinkedinIcon } from "../components/BrandIcons";
import { CHAPTERS, FEATURE_IDS, SCREENS } from "../data/well";
import "../styles/home3d.css";

/*
 * Accueil en 3D : la scène (src/three/WellScene.js, chargée à part) occupe
 * l'écran en fond ; les chapitres en HTML apparaissent au fil du défilement.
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

function ChapterLink({ link }) {
  if (link.to) {
    return (
      <Link to={link.to} className="well-link">
        {link.label} <span aria-hidden="true">→</span>
      </Link>
    );
  }
  return (
    <a href={link.href} className="well-link" {...(link.download ? { download: "" } : {})}>
      {link.label} <span aria-hidden="true">→</span>
    </a>
  );
}

export default function Home3D({ fallback }) {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const chapterRefs = useRef([]);
  const railRef = useRef(null);
  const railItemRefs = useRef([]);
  const cursorRef = useRef(null);
  const hoverRef = useRef(null);

  const [useFallback, setUseFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [video, setVideo] = useState(null);
  const [hoverLabel, setHoverLabel] = useState("");
  const [failure, setFailure] = useState("");
  const debugRef = useRef(null);

  const openTarget = useCallback(
    (target) => {
      if (!target) return;
      if (target.type === "route") navigate(target.to);
      else if (target.type === "page") window.location.href = target.href;
      else if (target.type === "video") setVideo(target);
    },
    [navigate]
  );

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

    let scene = null;
    let frame = 0;
    let disposed = false;
    const mobile = window.matchMedia("(max-width: 760px)").matches;

    import("../three/WellScene.js").then(({ WellScene }) => {
      if (disposed || !canvasRef.current) return;
      scene = new WellScene(canvasRef.current, {
        sources: SCREENS,
        mobile,
        onHover: (source) => {
          hoverRef.current = source;
          setHoverLabel(source?.label ?? "");
        },
        onSelect: (source) => openTarget(source.target),
        onFailure: (reason) => setFailure(reason),
      });
      setReady(true);
    }).catch((error) => {
      // Échec du chargement de la scène (réseau, serveur de dev…) : on le dit
      console.error("[Puits] Chargement de la scène impossible :", error);
      if (!disposed) setFailure("chargement de la scène impossible");
    });

    const tick = () => {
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
        if (chapter.feature && o > featureMix) {
          feature = chapter.feature;
          featureMix = o;
          active = FEATURE_IDS.indexOf(chapter.id);
        }
      });
      scene?.setFeature(feature, featureMix);

      if (railRef.current) {
        const o = visibility(p, [0.34, 0.885]);
        railRef.current.style.opacity = o.toFixed(3);
        railRef.current.style.pointerEvents = o > 0.6 ? "auto" : "none";
        railItemRefs.current.forEach((item, i) => item?.classList.toggle("is-active", i === active));
      }
      if (window.scrollY > 40) setEntered(true);
      if (debugRef.current && scene) {
        const st = scene.stats;
        debugRef.current.textContent =
          `GPU : ${st.gpu}
Images/s : ${st.fps.toFixed(0)}  (images rendues : ${st.frames})
` +
          `Progression : ${(p * 100).toFixed(1)} %  · défilement : ${Math.round(window.scrollY)} px
` +
          `Contexte perdu : ${st.lost} fois${scene.lost ? " (EN COURS)" : ""}
Erreur : ${st.error || "aucune"}`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const moveCursor = (event) => {
      if (cursorRef.current) cursorRef.current.style.transform = `translate3d(${event.clientX + 18}px, ${event.clientY + 18}px, 0)`;
    };
    window.addEventListener("pointermove", moveCursor);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", moveCursor);
      scene?.dispose();
    };
  }, [openTarget]);

  if (useFallback) return fallback;

  const featureChapters = CHAPTERS.filter((c) => c.feature);
  const debug = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug");

  return (
    <div className={`well-page ${ready ? "is-ready" : ""} ${entered ? "" : "is-gated"}`}>
      <canvas ref={canvasRef} className="well-canvas" aria-hidden="true" />
      {/* Ombre en bas à gauche : lisibilité du texte sur les écrans */}
      <div className="well-shade" aria-hidden="true" />

      {/* Diagnostic : localhost:5173/?debug */}
      {debug && <pre ref={debugRef} className="well-debug">Chargement de la scène…</pre>}

      {/* Rendu 3D interrompu : message au lieu d'un écran noir */}
      {failure && (
        <div className="well-failure" role="alert">
          <p>La 3D s'est interrompue ({failure}).</p>
          <div>
            <button type="button" onClick={() => window.location.reload()}>Recharger</button>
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
          <a href="/CV-Cyriac-Dupouey.pdf" download="CV-Cyriac-Dupouey.pdf">
            CV
          </a>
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

            <div className="well-actions">
              {chapter.link && <ChapterLink link={chapter.link} />}
              {chapter.extra && (
                <a href={chapter.extra.href} target="_blank" rel="noopener noreferrer" className="well-link well-link-quiet">
                  {chapter.extra.label}
                </a>
              )}
              {chapter.videos?.map((v) => (
                <button key={v.youtubeId} type="button" className="well-link" onClick={() => setVideo(v)}>
                  {v.label} <span aria-hidden="true">▶</span>
                </button>
              ))}
            </div>

            {chapter.contact && (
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
            )}

            {chapter.hint && <span className="well-hint">{chapter.hint}</span>}
          </section>
        ))}
      </main>

      {/* Liste des projets à droite, pendant la descente */}
      <nav ref={railRef} className="well-rail" aria-label="Projets" style={{ opacity: 0 }}>
        {featureChapters.map((chapter, i) => (
          <button key={chapter.id} ref={(el) => (railItemRefs.current[i] = el)} type="button" onClick={() => goToChapter(chapter)}>
            {chapter.title}
          </button>
        ))}
      </nav>

      {/* Étiquette qui suit la souris au survol d'un écran */}
      <div ref={cursorRef} className={`well-cursor ${hoverLabel ? "is-visible" : ""}`} aria-hidden="true">
        <span>Voir</span> {hoverLabel}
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
            <span className="well-kicker">Cyriac Dupouey présente</span>
            <p className="well-gate-title">Le Puits</p>
            <p className="well-gate-text">Mes projets, tournant sur les murs d'un puits.</p>
            <div className="well-gate-actions">
              <button type="button" onClick={() => setEntered(true)}>
                Entrer
              </button>
              <a href="/classique">Version classique</a>
            </div>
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
              {CHAPTERS.filter((c) => c.id !== "intro").map((chapter) => (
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

      {/* Lecteur vidéo */}
      <AnimatePresence>
        {video && (
          <Modal
            className="well-video"
            label={video.title}
            onClose={() => setVideo(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="well-video-frame">
              <div className="well-video-head">
                <span>{video.title}</span>
                <button type="button" onClick={() => setVideo(null)} aria-label="Fermer la vidéo">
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

      {/* Hauteur de défilement : la descente */}
      <div className="well-scroll" aria-hidden="true" />
    </div>
  );
}
