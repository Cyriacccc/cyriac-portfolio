/**
 * Contenu de l'accueil 3D (src/pages/Home3D.jsx) : les écrans du puits et les
 * chapitres qui apparaissent pendant la descente.
 *
 * target : ce qui se passe au clic sur un écran
 *   - { type: "route", to }   page du site
 *   - { type: "page", href }  page de la version classique (rechargement)
 *   - { type: "video", youtubeId, title }  lecture dans une fenêtre
 */

export const SCREENS = [
  { key: "da", type: "video", src: "/well/da.webm", label: "Dispute Agent", color: "#ff7a45", target: { type: "route", to: "/projects/dispute-agent" } },
  { key: "va", type: "video", src: "/well/va.webm", label: "Video Assistant", color: "#ffb36b", target: { type: "route", to: "/projects/video-assistant" } },
  { key: "skills", type: "video", src: "/well/skills.webm", label: "Compétences", color: "#8fb3ff", target: { type: "page", href: "/classique#skills" } },
  { key: "home", type: "video", src: "/well/home.webm", label: "Portfolio", color: "#f1ece4", target: { type: "page", href: "/classique" } },
  { key: "davinci", type: "video", src: "/hero-background.webm", label: "Montage vidéo", color: "#9fe3c9", target: { type: "page", href: "/classique#creative" } },
  { key: "cancun", type: "image", src: "/well/cancun.jpg", label: "Cancun", color: "#7fd6ff", target: { type: "video", youtubeId: "Wjgg3IM3MlQ", title: "Cancun — film de voyage" } },
  { key: "newyork", type: "image", src: "/well/newyork.jpg", label: "New York", color: "#ffd27f", target: { type: "video", youtubeId: "so7wb61BT94", title: "New York — montage créatif" } },
  { key: "va-tech", type: "image", src: "/well/va-tech.jpg", label: "Démo technique", color: "#ffb36b", target: { type: "video", youtubeId: "hjRIYyV7yec", title: "Video Assistant — démonstration technique" } },
  { key: "va-app", type: "image", src: "/well/va-app.jpg", label: "Démo de l'application", color: "#ffb36b", target: { type: "video", youtubeId: "6OVDWAtihKY", title: "Video Assistant — démonstration de l'application" } },
  { key: "og", type: "image", src: "/og-image.jpg", label: "Cyriac Dupouey", color: "#ff5c20", target: { type: "page", href: "/classique" } },
];

/*
 * Chapitres : [début, fin] en progression de défilement (0 → 1).
 * feature : écran mis en avant devant la caméra pendant le chapitre.
 */
export const CHAPTERS = [
  {
    id: "intro",
    range: [0, 0.1],
    kicker: "Portfolio · 2026",
    title: "Cyriac Dupouey",
    name: true,
    text: "Élève ingénieur IA à l'ENSC Bordeaux INP. Mes projets, en machine learning, LLM et vidéo, défilent sur les murs d'un puits.",
    hint: "Défiler pour descendre",
  },
  {
    id: "screens",
    range: [0.12, 0.22],
    kicker: "01",
    title: "Chaque écran est un vrai projet.",
    text: "Ils diffusent mes propres pages et mes films, enregistrés de haut en bas. Dix sources, qui tournent sans fin.",
  },
  {
    id: "speed",
    range: [0.24, 0.33],
    kicker: "02",
    title: "Défilez, ils tournent avec vous.",
    text: "Plongez plus vite et les images accélèrent. Remontez, et le tambour tourne dans l'autre sens. Cliquez sur un écran pour l'ouvrir.",
  },
  {
    id: "dispute-agent",
    range: [0.36, 0.46],
    feature: "da",
    kicker: "Stage de recherche · Cyberjustice",
    title: "Dispute Agent",
    text: "Des agents LLM négocient un litige, avec ou sans médiateur IA, puis un jury de trois LLM évalue la médiation. Sur 90 négociations pilotes, la médiation améliore nettement la qualité des accords.",
    quote: "« La médiation fait la différence. »",
    link: { label: "Découvrir le projet", to: "/projects/dispute-agent" },
  },
  {
    id: "video-assistant",
    range: [0.48, 0.58],
    feature: "va",
    kicker: "Projet personnel · Vision par ordinateur",
    title: "Video Assistant",
    text: "Un outil Python qui analyse une vidéo image par image, repère les moments forts grâce à un score de mouvement et génère automatiquement un best-of.",
    quote: "« Moins de rushes, plus de moments. »",
    link: { label: "Découvrir le projet", to: "/projects/video-assistant" },
    extra: { label: "Tester l'application ↗", href: "https://video-assistant-qtsm.onrender.com" },
  },
  {
    id: "skills",
    range: [0.6, 0.68],
    feature: "skills",
    kicker: "Compétences",
    title: "LLM, agents & machine learning",
    text: "LLM, agents IA et systèmes multi-agents, LangChain, LlamaIndex · PyTorch, scikit-learn, NumPy, Pandas, OpenCV · Python, SQL, C#, Java, JavaScript.",
    link: { label: "Toutes les compétences", href: "/classique#skills" },
  },
  {
    id: "films",
    range: [0.7, 0.78],
    feature: "cancun",
    kicker: "Créatif · Montage vidéo",
    title: "Au-delà du code",
    text: "Films de voyage montés et étalonnés sous DaVinci Resolve : Cancun pendant la coupe du monde, et la vie rapide de New York.",
    videos: [
      { label: "Voir Cancun", youtubeId: "Wjgg3IM3MlQ", title: "Cancun — film de voyage" },
      { label: "Voir New York", youtubeId: "so7wb61BT94", title: "New York — montage créatif" },
    ],
  },
  {
    id: "about",
    range: [0.8, 0.87],
    feature: "home",
    kicker: "Parcours",
    title: "Laboratoire de Cyberjustice, Montréal",
    text: "Stage de recherche en 2026 : agent IA de prise de décision et dynamiques des systèmes multi-agents. Avant cela, DB Alternative (données aéronautiques géoréférencées) et des cours particuliers du collège à la prépa.",
    link: { label: "Télécharger mon CV", href: "/CV-Cyriac-Dupouey.pdf", download: true },
  },
  {
    id: "outro",
    range: [0.9, 1.01],
    kicker: "Contact",
    title: "Votre projet, prochain sur le mur.",
    text: "Je recherche un stage de fin d'études de 6 mois en IA / machine learning à partir de février 2027.",
    contact: true,
  },
];

export const FEATURE_IDS = CHAPTERS.filter((c) => c.feature).map((c) => c.id);
