/**
 * Contenu de l'accueil 3D (src/pages/Home3D.jsx) : les écrans du puits et les
 * chapitres qui apparaissent pendant la descente, dans l'ordre du défilement.
 *
 * Chaque rubrique a son propre écran. Au clic, l'écran se projette vers la
 * caméra (animation 3D) puis l'action se déclenche :
 *   - { type: "external", href }  ouvre un nouvel onglet (GitHub, LinkedIn, CV)
 *   - { type: "route", to }       page du site (projets)
 *   - { type: "videos" }          choix des films
 *   - { type: "contact" }         coordonnées
 *   - { type: "chat" }            ouvre l'assistant IA (CYR-1)
 *   - { type: "info", ... }       fiche d'un projet (titre, texte, technologies)
 */

// Fiche de l'agent IA (pas de page ni de dépôt public)
const AGENT_INFO = {
  type: "info",
  kicker: "Projet personnel · 2026",
  title: "Agent IA de rangement",
  text: "Un agent IA qui gère et organise les documents d'un ordinateur. Il explore un dossier, crée les sous-dossiers utiles et y range les fichiers grâce à ses outils (lister, créer un dossier, déplacer), en demandant une confirmation avant chaque déplacement et sans jamais rien supprimer.",
  tags: ["Python", "SDK Anthropic", "Agents IA", "Tool use"],
};

export const SCREENS = [
  { key: "github", type: "video", src: "/well/github.webm", label: "GitHub", color: "#e6edf3", target: { type: "external", href: "https://github.com/Cyriacccc" } },
  { key: "linkedin", type: "image", src: "/well/linkedin.jpg", label: "LinkedIn", color: "#3b8fe0", target: { type: "external", href: "https://www.linkedin.com/in/cyriac-dupouey-341751336/" } },
  { key: "cv", type: "video", src: "/well/cv.webm", label: "Mon CV", color: "#f1ece4", target: { type: "external", href: "/CV-Cyriac-Dupouey.pdf" } },
  { key: "va", type: "video", src: "/well/va.webm", label: "Video Assistant", color: "#ffb36b", target: { type: "route", to: "/projects/video-assistant" } },
  { key: "da", type: "video", src: "/well/da.webm", label: "Dispute Agent", color: "#ff7a45", target: { type: "route", to: "/projects/dispute-agent" } },
  { key: "ai-assistant", type: "video", src: "/well/ai-assistant.webm", label: "Assistant IA", color: "#4ff0ff", target: { type: "chat" } },
  { key: "ai-agent", type: "video", src: "/well/ai-agent.webm", label: "Agent IA", color: "#ffd27f", target: AGENT_INFO },
  { key: "videos", type: "video", src: "/well/videos.webm", label: "Mes vidéos", color: "#7fd6ff", target: { type: "videos" } },
  { key: "contact", type: "image", src: "/well/contact.jpg", label: "Me contacter", color: "#8fb3ff", target: { type: "contact" } },
];

/*
 * Films du carrousel « Mes vidéos » (dans l'ordre, de gauche à droite).
 * poster : image affichée sur l'écran ; clip : extrait vidéo avec le son
 * (fichier local, ex. "/well/films/cancun.webm") joué au centre du carrousel.
 * Un clic sur le film du centre ouvre le film complet (YouTube).
 */
export const FILMS = [
  { youtubeId: "Wjgg3IM3MlQ", title: "Cancun", subtitle: "Film de voyage, pendant la coupe du monde.", poster: "/well/films/cancun.jpg", clip: "/well/films/cancun.webm" },
  { youtubeId: "so7wb61BT94", title: "New York", subtitle: "Montage créatif sur la vie rapide de New York.", poster: "/well/films/newyork.jpg", clip: "/well/films/newyork.webm" },
];

/*
 * Carrousel « Projets IA perso » : présenté comme « Mes vidéos » (écrans côte à
 * côte), chaque écran montre l'animation du projet.
 */
export const AI_PROJECTS = [
  {
    title: "Assistant IA",
    subtitle: "Un assistant intégré à des sites web et à des applications, comme celui de ce portfolio.",
    clip: "/well/ai-assistant.webm",
    color: "#4ff0ff",
    target: { type: "chat" },
  },
  {
    title: "Agent IA de rangement",
    subtitle: "Un agent qui organise les documents d'un ordinateur, avec une confirmation avant chaque déplacement.",
    clip: "/well/ai-agent.webm",
    color: "#ffd27f",
    target: AGENT_INFO,
  },
];

// Carrousels du puits : rubrique → écrans
export const CAROUSELS = { ai: AI_PROJECTS, videos: FILMS };

/*
 * Chapitres : [début, fin] en progression de défilement (0 → 1).
 * screen : rubrique dont l'écran est mis en avant pendant le chapitre.
 * carousel : la rubrique est présentée en carrousel (CAROUSELS[carousel]).
 */
export const CHAPTERS = [
  {
    id: "intro",
    range: [0, 0.1],
    kicker: "Portfolio · 2026",
    title: "Cyriac Dupouey",
    text: "Élève ingénieur IA à l'ENSC Bordeaux INP. Mon portfolio tourne sur les murs d'un puits : descendez pour le parcourir.",
    hint: "Défiler pour descendre",
  },
  {
    id: "doors",
    range: [0.12, 0.22],
    kicker: "Mode d'emploi",
    title: "Huit écrans, huit portes.",
    text: "Chaque écran mène quelque part : mon GitHub, mon LinkedIn, mon CV, mes projets, mes projets IA perso, mes films et un moyen de me joindre. Cliquez sur un écran pour y entrer.",
  },
  {
    id: "github",
    range: [0.27, 0.34],
    screen: "github",
    kicker: "01 — Code",
    title: "GitHub",
    text: "Mes dépôts et mon code : projets personnels et travaux d'école, en Python, C#, Java et JavaScript.",
    action: "Ouvrir GitHub ↗",
    ask: "Quels langages et outils utilise-t-il ?",
  },
  {
    id: "linkedin",
    range: [0.3525, 0.4225],
    screen: "linkedin",
    kicker: "02 — Réseau",
    title: "LinkedIn",
    text: "Mon parcours professionnel et mes expériences, du Laboratoire de Cyberjustice de Montréal à DB Alternative.",
    action: "Voir le profil ↗",
    ask: "Quelles sont ses expériences professionnelles ?",
  },
  {
    id: "cv",
    range: [0.435, 0.505],
    screen: "cv",
    kicker: "03 — Parcours",
    title: "Mon CV",
    text: "Élève ingénieur IA en dernière année à l'ENSC (Bordeaux INP), stage de recherche au Laboratoire de Cyberjustice. Tout mon parcours sur une page.",
    action: "Ouvrir le CV ↗",
    ask: "Quelle est sa formation ?",
    download: true,
  },
  {
    id: "va",
    range: [0.5175, 0.5875],
    screen: "va",
    kicker: "04 — Projet personnel",
    title: "Video Assistant",
    ask: "Comment fonctionne Video Assistant ?",
    quote: "« Moins de rushes, plus de moments. »",
    text: "Un outil basé sur Python et la vision par ordinateur, conçu pour analyser une vidéo et sélectionner automatiquement des séquences potentiellement intéressantes afin de générer un Best Of.",
    action: "Découvrir le projet →",
  },
  {
    id: "da",
    range: [0.6, 0.67],
    screen: "da",
    kicker: "05 — Stage de recherche",
    title: "Dispute Agent",
    ask: "Quels résultats pour Dispute Agent ?",
    quote: "« La médiation fait la différence. »",
    text: "Des agents LLM négocient un litige, avec ou sans médiateur IA, puis un jury de trois LLM évalue la médiation. Développé au Laboratoire de Cyberjustice de Montréal.",
    action: "Découvrir le projet →",
  },
  {
    id: "ai",
    range: [0.6825, 0.7525],
    screen: "ai",
    carousel: "ai",
    kicker: "06 — Projets IA perso",
    title: "Projets IA perso",
    text: "Deux projets personnels autour des agents et des assistants IA : un assistant intégré à des sites web et à des applications, et un agent qui range les documents d'un ordinateur.",
    action: "Découvrir le projet →",
    ask: "Comment a-t-il conçu son assistant IA ?",
  },
  {
    id: "videos",
    range: [0.765, 0.835],
    screen: "videos",
    carousel: "videos",
    kicker: "07 — Créatif",
    title: "Mes vidéos",
    text: "Films de voyage montés et étalonnés sous DaVinci Resolve : Cancun pendant la coupe du monde, et la vie rapide de New York.",
    action: "Voir mes vidéos ▶",
    ask: "Avec quels logiciels monte-t-il ses vidéos ?",
  },
  {
    id: "contact",
    range: [0.8475, 1.01],
    screen: "contact",
    kicker: "08 — Contact",
    title: "Me contacter",
    text: "Je recherche un stage de fin d'études de 6 mois en IA / machine learning à partir de février 2027.",
    action: "Me contacter →",
    ask: "Comment le contacter ?",
  },
];

export const SCREEN_CHAPTERS = CHAPTERS.filter((c) => c.screen);
