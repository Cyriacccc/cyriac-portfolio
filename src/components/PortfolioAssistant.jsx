import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X, RotateCcw } from "lucide-react";
import { ACCUEIL, MENTION, SUGGESTIONS, TexteRiche, restantsTexte, useAssistant } from "./assistantCore";
import "../styles/assistant.css";

// Assistant du portfolio (version classique) : une bulle en bas à droite qui
// répond aux questions sur Cyriac. La version 3D a sa propre interface
// (WellAssistant) ; la logique est commune (assistantCore).

/*
 * bubble  : affiche la bulle d'ouverture
 * open / onClose : ouverture pilotée de l'extérieur
 * variant : classe CSS supplémentaire (pa-global…)
 */
export default function PortfolioAssistant({ bubble = true, open, onClose, variant = "" } = {}) {
  const [ouvertInterne, setOuvertInterne] = useState(false);
  const pilote = open !== undefined;
  const ouvert = pilote ? open : ouvertInterne;
  const setOuvert = (valeur) => {
    if (pilote) {
      if (!valeur) onClose?.();
    } else {
      setOuvertInterne(valeur);
    }
  };
  const extra = variant ? ` pa-${variant}` : "";
  const { messages, saisie, setSaisie, enCours, erreur, restants, envoyer, reinitialiser } = useAssistant();

  const finRef = useRef(null);
  const champRef = useRef(null);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, enCours, ouvert]);

  useEffect(() => {
    if (ouvert) champRef.current?.focus();
  }, [ouvert]);

  // Ouverture demandée ailleurs sur la page (carte du projet « Assistant IA »)
  useEffect(() => {
    if (pilote) return undefined;
    const ouvrir = () => setOuvertInterne(true);
    window.addEventListener("portfolio-assistant:open", ouvrir);
    return () => window.removeEventListener("portfolio-assistant:open", ouvrir);
  }, [pilote]);

  if (!ouvert) {
    if (!bubble) return null;
    return (
      <button type="button" className={`pa-bulle${extra}`} onClick={() => setOuvert(true)} aria-label="Ouvrir l'assistant de Cyriac">
        <MessageCircle size={20} />
        <span>Une question ?</span>
      </button>
    );
  }

  return (
    <section className={`pa-panneau${extra}`} role="dialog" aria-label="Assistant de Cyriac">
      <header className="pa-entete">
        <div>
          <span className="pa-label">ASSISTANT IA</span>
          <strong>Posez vos questions sur Cyriac</strong>
        </div>
        <div className="pa-actions">
          {messages.length > 0 && (
            <button type="button" onClick={reinitialiser} aria-label="Nouvelle conversation" title="Nouvelle conversation">
              <RotateCcw size={16} />
            </button>
          )}
          <button type="button" onClick={() => setOuvert(false)} aria-label="Fermer l'assistant" title="Fermer">
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="pa-fil">
        <div className="pa-message pa-bot">{ACCUEIL}</div>

        {messages.length === 0 && (
          <div className="pa-suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => envoyer(s)}>{s}</button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={`pa-message ${m.role === "user" ? "pa-moi" : "pa-bot"}`}>
            {m.role === "assistant" ? <TexteRiche texte={m.content} /> : m.content}
          </div>
        ))}

        {enCours && (
          <div className="pa-message pa-bot pa-attente" aria-label="L'assistant écrit">
            <span /><span /><span />
          </div>
        )}

        {erreur && <div className="pa-erreur">{erreur}</div>}
        <div ref={finRef} />
      </div>

      <form className="pa-saisie" onSubmit={(e) => { e.preventDefault(); envoyer(saisie); }}>
        <input
          ref={champRef}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          placeholder="Votre question…"
          maxLength={1000}
          disabled={enCours}
          aria-label="Votre question"
        />
        <button type="submit" disabled={enCours || !saisie.trim()} aria-label="Envoyer">
          <Send size={17} />
        </button>
      </form>

      <p className="pa-pied">
        {MENTION}
        {restants !== null && ` · ${restantsTexte(restants)}`}
      </p>
    </section>
  );
}
