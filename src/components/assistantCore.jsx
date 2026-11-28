import { useState } from "react";

/*
 * Logique commune des deux interfaces de l'assistant (version classique :
 * PortfolioAssistant ; version 3D : WellAssistant). Les réponses viennent de
 * la fonction Vercel /api/assistant (la clé API reste sur le serveur).
 */

export const SUGGESTIONS = [
  "Quels projets en IA a-t-il réalisés ?",
  "Quelle est sa formation ?",
  "Comment le contacter ?",
];

export const ACCUEIL =
  "Bonjour ! Je suis l'assistant de Cyriac. Posez-moi vos questions sur son parcours, ses projets, ses compétences ou ses disponibilités. (I also speak English.)";

export const MENTION =
  "Réponses générées par IA à partir du portfolio, du CV, de LinkedIn et de GitHub. Les questions sont enregistrées anonymement ; vos coordonnées seulement si vous les donnez.";

// Affiche un texte avec le **gras** et les liens cliquables, sans jamais injecter de HTML
export function TexteRiche({ texte }) {
  const morceaux = texte.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+|(?:github\.com|linkedin\.com)\/[^\s),]+|[\w.+-]+@[\w-]+\.[\w.]+)/g);
  return morceaux.map((morceau, i) => {
    if (/^\*\*[^*]+\*\*$/.test(morceau)) return <strong key={i}>{morceau.slice(2, -2)}</strong>;
    if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(morceau)) return <a key={i} href={`mailto:${morceau}`}>{morceau}</a>;
    if (/^(https?:\/\/|github\.com|linkedin\.com)/.test(morceau)) {
      const url = morceau.startsWith("http") ? morceau : `https://${morceau}`;
      return <a key={i} href={url} target="_blank" rel="noreferrer">{morceau}</a>;
    }
    return morceau;
  });
}

export const restantsTexte = (restants) =>
  restants === null ? "" : `${restants} question${restants > 1 ? "s" : ""} restante${restants > 1 ? "s" : ""} aujourd'hui`;

export function useAssistant() {
  const [messages, setMessages] = useState([]); // [{ role: "user" | "assistant", content }]
  const [saisie, setSaisie] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [restants, setRestants] = useState(null);

  async function envoyer(texte) {
    const question = texte.trim();
    if (!question || enCours) return;

    const nouveaux = [...messages, { role: "user", content: question }];
    setMessages(nouveaux);
    setSaisie("");
    setErreur("");
    setEnCours(true);

    try {
      // Claude ne retient rien : on envoie toute la conversation à chaque question
      const reponse = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nouveaux }),
      });
      const data = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new Error(data.error || "L'assistant ne répond pas. Réessayez plus tard.");
      setMessages([...nouveaux, { role: "assistant", content: data.reponse }]);
      if (typeof data.restants === "number") setRestants(data.restants);
    } catch (e) {
      setErreur(e.message);
      setMessages(messages); // on retire la question pour pouvoir la renvoyer
      setSaisie(question);
    }

    setEnCours(false);
  }

  const reinitialiser = () => {
    setMessages([]);
    setErreur("");
  };

  return { messages, saisie, setSaisie, enCours, erreur, restants, envoyer, reinitialiser };
}
