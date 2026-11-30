import { useEffect, useRef, useState } from "react";

/*
 * Animations SVG des cartes projet de l'accueil.
 * - Animations en CSS (voir « ANIMATIONS DES CARTES PROJET » dans global.css)
 * - Mises en pause hors de l'écran, figées si « réduire les animations »
 */

// Met l'animation en pause quand la carte n'est pas visible.
function useInView() {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: "100px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, inView];
}

/* ------------------------------------------------------------------ */
/* VIDEO ASSISTANT : score de mouvement, seuil et moments forts        */
/* ------------------------------------------------------------------ */

const VA_DURATION = 6; // secondes par passage de la tête de lecture
const CHART_TOP = 92;
const CHART_BOTTOM = 232;
const THRESHOLD_Y = 150;

// Signal déterministe : bruit de fond + deux pics (les moments forts)
const peak = (x, center, width, height) => height * Math.exp(-(((x - center) / width) ** 2));
const signal = Array.from({ length: 81 }, (_, i) => {
  const x = i * 5;
  const noise = 10 * Math.sin(x * 0.11) + 6 * Math.sin(x * 0.27 + 1.3) + 4 * Math.sin(x * 0.53);
  const value = 28 + noise + peak(x, 150, 32, 95) + peak(x, 275, 16, 78);
  return [x, Math.max(CHART_TOP + 6, CHART_BOTTOM - value)];
});
const linePoints = signal.map(([x, y]) => `${x},${y.toFixed(1)}`).join(" ");
const areaPoints = `0,${CHART_BOTTOM} ${linePoints} 400,${CHART_BOTTOM}`;

const FRAMES = Array.from({ length: 8 }, (_, i) => {
  const x = 5 + i * 50;
  const center = x + 20;
  const y = signal[Math.round(center / 5)][1];
  return { x, center, highlight: y < THRESHOLD_Y };
});

export function VideoAssistantVisual() {
  const [ref, inView] = useInView();

  return (
    <div ref={ref} className={`pv pv-va ${inView ? "" : "is-paused"}`} aria-hidden="true">
      <svg viewBox="0 0 400 250" role="presentation">
        <defs>
          <clipPath id="va-above-threshold">
            <rect x="0" y="0" width="400" height={THRESHOLD_Y} />
          </clipPath>
          <linearGradient id="va-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff5c20" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff5c20" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Bande d'images de la vidéo */}
        {FRAMES.map((frame) => (
          <g key={frame.x}>
            <rect className="pv-frame" x={frame.x} y="14" width="40" height="28" rx="3" />
            {frame.highlight && (
              <rect
                className="pv-frame-hit"
                x={frame.x}
                y="14"
                width="40"
                height="28"
                rx="3"
                style={{ animationDelay: `${(frame.center / 400) * VA_DURATION}s` }}
              />
            )}
          </g>
        ))}
        <text className="pv-mono" x="0" y="62">IMAGES</text>
        <text className="pv-mono pv-accent" x="400" y="62" textAnchor="end">MOMENTS FORTS</text>

        {/* Courbe du score de mouvement */}
        <line className="pv-axis" x1="0" y1={CHART_BOTTOM} x2="400" y2={CHART_BOTTOM} />
        <polygon className="pv-area" points={areaPoints} clipPath="url(#va-above-threshold)" />
        <polyline className="pv-line" points={linePoints} />
        <line className="pv-threshold" x1="0" y1={THRESHOLD_Y} x2="400" y2={THRESHOLD_Y} />
        <text className="pv-mono" x="0" y={THRESHOLD_Y - 6}>SEUIL</text>
        <text className="pv-mono" x="0" y="248">SCORE DE MOUVEMENT</text>

        {/* Tête de lecture */}
        <g className="pv-playhead" style={{ animationDuration: `${VA_DURATION}s` }}>
          <line x1="0" y1="8" x2="0" y2={CHART_BOTTOM} />
          <circle cx="0" cy={CHART_BOTTOM} r="3.5" />
        </g>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DISPUTE AGENT : négociation entre agents, accord puis jury          */
/* ------------------------------------------------------------------ */

const NODES = {
  a: { x: 70, y: 140, label: "PARTIE A" },
  b: { x: 330, y: 140, label: "PARTIE B" },
  m: { x: 200, y: 48, label: "MÉDIATEUR" },
};

// Messages échangés (départ, arrivée, moment du départ en secondes sur 8 s)
const MESSAGES = [
  ["a", "b", 0],
  ["b", "a", 1.1],
  ["m", "a", 2.2],
  ["m", "b", 2.2],
  ["a", "b", 3.3],
  ["b", "a", 4.4],
];

export function DisputeAgentVisual() {
  const [ref, inView] = useInView();

  return (
    <div ref={ref} className={`pv pv-da ${inView ? "" : "is-paused"}`} aria-hidden="true">
      <svg viewBox="0 0 400 250" role="presentation">
        {/* Liens entre agents */}
        <line className="pv-edge pv-edge-main" x1={NODES.a.x} y1={NODES.a.y} x2={NODES.b.x} y2={NODES.b.y} />
        <line className="pv-edge" x1={NODES.m.x} y1={NODES.m.y} x2={NODES.a.x} y2={NODES.a.y} />
        <line className="pv-edge" x1={NODES.m.x} y1={NODES.m.y} x2={NODES.b.x} y2={NODES.b.y} />
        <path className="pv-edge pv-edge-jury" d="M70 166 Q 90 222 168 222 M330 166 Q 310 222 232 222" />

        {/* Messages */}
        {MESSAGES.map(([from, to, delay], i) => (
          <circle
            key={i}
            className={`pv-msg ${from === "m" ? "pv-msg-mediator" : ""}`}
            cx={NODES[from].x}
            cy={NODES[from].y}
            r="4.5"
            style={{
              "--dx": `${NODES[to].x - NODES[from].x}px`,
              "--dy": `${NODES[to].y - NODES[from].y}px`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}

        {/* Agents */}
        {Object.entries(NODES).map(([key, node]) => (
          <g key={key}>
            <circle className={`pv-node ${key === "m" ? "pv-node-mediator" : "pv-node-party"}`} cx={node.x} cy={node.y} r={key === "m" ? 20 : 25} />
            <text className="pv-node-letter" x={node.x} y={node.y + 4.5} textAnchor="middle">
              {key.toUpperCase()}
            </text>
            <text className="pv-mono" x={node.x} y={key === "m" ? node.y - 28 : node.y + 42} textAnchor="middle">
              {node.label}
            </text>
          </g>
        ))}

        {/* Accord */}
        <g className="pv-agreement">
          <rect x="156" y="124" width="88" height="24" rx="12" />
          <text className="pv-mono" x="200" y="140" textAnchor="middle">✓ ACCORD</text>
        </g>

        {/* Jury de trois LLM */}
        {[180, 200, 220].map((x, i) => (
          <circle key={x} className="pv-judge" cx={x} cy="222" r="6.5" style={{ animationDelay: `${i * 0.25}s` }} />
        ))}
        <text className="pv-mono" x="200" y="246" textAnchor="middle">JURY DE LLM</text>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ASSISTANT IA : un site web avec son assistant qui répond            */
/* ------------------------------------------------------------------ */

const AI_LINES = [118, 104, 122, 72]; // largeurs des lignes de la réponse

export function AssistantVisual() {
  const [ref, inView] = useInView();

  return (
    <div ref={ref} className={`pv pv-ai ${inView ? "" : "is-paused"}`} aria-hidden="true">
      <svg viewBox="0 0 400 250" role="presentation">
        {/* Fenêtre du site */}
        <rect className="pv-window" x="10" y="8" width="380" height="234" rx="10" />
        {[24, 36, 48].map((x) => (
          <circle key={x} className="pv-window-dot" cx={x} cy="22" r="3.2" />
        ))}
        <rect className="pv-url" x="66" y="15" width="170" height="14" rx="7" />
        <text className="pv-mono" x="78" y="25">cyriac-portfolio</text>

        {/* Contenu de la page (squelette) */}
        <rect className="pv-skel pv-skel-title" x="24" y="46" width="140" height="12" rx="3" />
        {[68, 80, 92, 104].map((y, i) => (
          <rect key={y} className="pv-skel" x="24" y={y} width={[150, 132, 146, 96][i]} height="6" rx="3" />
        ))}
        <rect className="pv-skel pv-skel-img" x="24" y="122" width="150" height="80" rx="6" />
        <text className="pv-mono" x="24" y="226">SITE WEB</text>

        {/* Widget de l'assistant */}
        <rect className="pv-chat" x="196" y="40" width="182" height="190" rx="10" />
        <circle className="pv-chat-avatar" cx="212" cy="56" r="6" />
        <text className="pv-mono pv-accent" x="224" y="59">ASSISTANT IA</text>
        <line className="pv-chat-sep" x1="196" y1="70" x2="378" y2="70" />

        {/* Question du visiteur */}
        <g className="pv-ai-user">
          <rect x="246" y="80" width="124" height="22" rx="9" />
          <text x="308" y="94" textAnchor="middle">Quels sont ses projets ?</text>
        </g>

        {/* L'assistant écrit… */}
        <g className="pv-ai-typing">
          <rect x="208" y="112" width="40" height="18" rx="9" />
          {[220, 228, 236].map((x, i) => (
            <circle key={x} cx={x} cy="121" r="2.4" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </g>

        {/* Réponse, ligne par ligne */}
        <g className="pv-ai-answer">
          <rect className="pv-ai-bubble" x="208" y="112" width="146" height="66" rx="9" />
          {AI_LINES.map((w, i) => (
            <rect key={i} className="pv-ai-line" x="218" y={124 + i * 12} width={w} height="5" rx="2.5" style={{ animationDelay: `${i * 0.22}s` }} />
          ))}
        </g>
        <path className="pv-ai-spark" d="M362 112 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />

        {/* Zone de saisie */}
        <rect className="pv-chat-input" x="208" y="198" width="158" height="22" rx="11" />
        <text className="pv-mono" x="220" y="212">Votre question…</text>
        <circle className="pv-chat-send" cx="355" cy="209" r="7" />
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* AGENT IA : il range les fichiers d'un bureau dans les bons dossiers */
/* ------------------------------------------------------------------ */

const FOLDERS = [
  { name: "Documents", x: 70 },
  { name: "Images", x: 200 },
  { name: "Factures", x: 330 },
];
const FILES = [
  { type: "DOC", x: 52, y: 48, folder: 0 },
  { type: "IMG", x: 150, y: 34, folder: 1 },
  { type: "PDF", x: 262, y: 56, folder: 2 },
  { type: "IMG", x: 336, y: 36, folder: 1 },
  { type: "DOC", x: 104, y: 100, folder: 0 },
  { type: "PDF", x: 296, y: 104, folder: 2 },
];
const FOLDER_Y = 186;
const AGENT_PERIOD = 9; // secondes par cycle complet

// Fenêtre (en % du cycle) pendant laquelle le fichier i est rangé
const fileWindow = (i) => {
  const start = 8 + i * 10.5;
  return { start, end: start + 6.5 };
};

// Keyframes propres à chaque fichier, à l'agent et aux dossiers
function agentKeyframes() {
  let css = "";
  FILES.forEach((file, i) => {
    const { start, end } = fileWindow(i);
    const dx = FOLDERS[file.folder].x - (file.x + 13);
    const dy = FOLDER_Y + 2 - (file.y + 16);
    css += `@keyframes pv-ag-f${i} {
      0%, ${start}% { transform: translate(0, 0) scale(1); opacity: 1; }
      ${end}% { transform: translate(${dx}px, ${dy}px) scale(0.45); opacity: 1; }
      ${end + 2}%, 95% { transform: translate(${dx}px, ${dy}px) scale(0.45); opacity: 0; }
      96% { transform: translate(0, 0) scale(1); opacity: 0; }
      100% { transform: translate(0, 0) scale(1); opacity: 1; }
    }\n`;
  });
  // L'agent : va chercher chaque fichier puis l'accompagne jusqu'à son dossier
  const steps = ["0% { transform: translate(200px, 112px); }"];
  FILES.forEach((file, i) => {
    const { start, end } = fileWindow(i);
    steps.push(`${start - 2}% { transform: translate(${file.x + 13}px, ${file.y + 16}px); }`);
    steps.push(`${start}% { transform: translate(${file.x + 13}px, ${file.y + 16}px); }`);
    steps.push(`${end}% { transform: translate(${FOLDERS[file.folder].x}px, ${FOLDER_Y - 6}px); }`);
  });
  steps.push("78%, 100% { transform: translate(200px, 112px); }");
  css += `@keyframes pv-ag-orb { ${steps.join(" ")} }\n`;
  // Les dossiers s'illuminent quand un fichier y arrive
  FOLDERS.forEach((_, f) => {
    const hits = FILES.map((file, i) => (file.folder === f ? fileWindow(i).end : null)).filter((v) => v !== null);
    const frames = ["0%, 100% { opacity: 0; }"];
    for (const h of hits) frames.push(`${h - 0.5}% { opacity: 0; } ${h + 1}% { opacity: 1; } ${h + 5}% { opacity: 0; }`);
    css += `@keyframes pv-ag-d${f} { ${frames.join(" ")} }\n`;
  });
  return css;
}
const AGENT_CSS = agentKeyframes();

export function AgentVisual() {
  const [ref, inView] = useInView();

  return (
    <div ref={ref} className={`pv pv-ag ${inView ? "" : "is-paused"}`} aria-hidden="true">
      <svg viewBox="0 0 400 250" role="presentation">
        <style>{AGENT_CSS}</style>
        <text className="pv-mono" x="0" y="14">BUREAU</text>
        <text className="pv-mono pv-accent" x="400" y="14" textAnchor="end">AGENT IA</text>

        {/* Dossiers */}
        {FOLDERS.map((folder, f) => (
          <g key={folder.name} transform={`translate(${folder.x - 34}, ${FOLDER_Y - 20})`}>
            <path className="pv-folder" d="M0 8 h22 l6 -8 h40 v52 h-68z" />
            <path className="pv-folder-glow" d="M0 8 h22 l6 -8 h40 v52 h-68z" style={{ animation: `pv-ag-d${f} ${AGENT_PERIOD}s infinite` }} />
            <text className="pv-mono" x="34" y="66" textAnchor="middle">{folder.name.toUpperCase()}</text>
          </g>
        ))}

        {/* Fichiers en vrac */}
        {FILES.map((file, i) => (
          <g key={i} className="pv-file-wrap" style={{ animation: `pv-ag-f${i} ${AGENT_PERIOD}s infinite` }}>
            <g transform={`translate(${file.x}, ${file.y})`}>
              <path className="pv-file" d="M0 0 h18 l8 8 v24 h-26z" />
              <rect className={`pv-file-band pv-file-${file.type.toLowerCase()}`} x="0" y="20" width="26" height="8" />
              <text className="pv-file-label" x="13" y="26.5" textAnchor="middle">{file.type}</text>
            </g>
          </g>
        ))}

        {/* L'agent */}
        <g className="pv-ag-orb" style={{ animation: `pv-ag-orb ${AGENT_PERIOD}s ease-in-out infinite` }}>
          <circle r="11" className="pv-ag-orb-halo" />
          <circle r="5" className="pv-ag-orb-core" />
        </g>

        <text className="pv-mono pv-ag-done" x="200" y="146" textAnchor="middle">✓ RANGÉ</text>
      </svg>
    </div>
  );
}
