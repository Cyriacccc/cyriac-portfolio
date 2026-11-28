import { useEffect, useRef } from "react";
import { AnimatePresence, m } from "framer-motion";
import { RotateCcw, Send, X } from "lucide-react";
import { ACCUEIL, MENTION, SUGGESTIONS, TexteRiche, restantsTexte, useAssistant } from "./assistantCore";
import "../styles/wellAssistant.css";

/*
 * Interface de l'assistant pour la version 3D : un « canal de transmission »
 * spatial (verre sombre étoilé, coins façon viseur, balayage holographique).
 * Impression de 3D : le panneau est incliné en perspective, pivote en suivant
 * la souris, et ses couches (en-tête, messages, saisie) sont à des profondeurs
 * différentes. Il jaillit depuis le robot à l'ouverture.
 * Même logique que la version classique (assistantCore).
 */
export default function WellAssistant({ open, onClose }) {
  const { messages, saisie, setSaisie, enCours, erreur, restants, envoyer, reinitialiser } = useAssistant();
  const cardRef = useRef(null);
  const finRef = useRef(null);
  const champRef = useRef(null);

  // Suit la conversation (pas à l'ouverture : le message d'accueil reste visible en entier)
  useEffect(() => {
    if (messages.length || enCours) finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, enCours, open]);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => champRef.current?.focus(), 450);
    const onKey = (event) => event.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  // Le panneau pivote légèrement vers la souris (sans re-rendu React)
  const tilt = (event) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty("--ry", `${(-10 + x * 10).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${(4 - y * 8).toFixed(2)}deg`);
  };
  const resetTilt = () => {
    cardRef.current?.style.removeProperty("--ry");
    cardRef.current?.style.removeProperty("--rx");
  };

  return (
    <AnimatePresence>
      {open && (
        <m.div
          className="wa-stage"
          initial={{ opacity: 0, scale: 0.35, rotateX: 40, rotateY: -35, y: 120, x: 40 }}
          animate={{ opacity: 1, scale: 1, rotateX: 0, rotateY: 0, y: 0, x: 0 }}
          exit={{ opacity: 0, scale: 0.35, rotateX: 40, rotateY: -35, y: 120, x: 40 }}
          transition={{ type: "spring", stiffness: 170, damping: 22 }}
          style={{ transformOrigin: "100% 100%" }}
        >
          <section ref={cardRef} className="wa-card" role="dialog" aria-label="Assistant de Cyriac" onPointerMove={tilt} onPointerLeave={resetTilt}>
            {/* Décor découpé à part : le panneau garde la profondeur de ses couches */}
            <span className="wa-bg" aria-hidden="true">
              <span className="wa-stars" />
              <span className="wa-scan" />
            </span>
            <span className="wa-corner wa-corner-tl" aria-hidden="true" />
            <span className="wa-corner wa-corner-tr" aria-hidden="true" />
            <span className="wa-corner wa-corner-bl" aria-hidden="true" />
            <span className="wa-corner wa-corner-br" aria-hidden="true" />

            <header className="wa-head">
              <span className="wa-orbit" aria-hidden="true">
                <span />
              </span>
              <div className="wa-head-text">
                <span className="wa-kicker">
                  <i aria-hidden="true" /> Canal ouvert · Assistant IA
                </span>
                <strong className="wa-title">Une question sur Cyriac ?</strong>
              </div>
              <div className="wa-head-actions">
                {messages.length > 0 && (
                  <button type="button" onClick={reinitialiser} aria-label="Nouvelle conversation" title="Nouvelle conversation">
                    <RotateCcw size={15} />
                  </button>
                )}
                <button type="button" onClick={onClose} aria-label="Fermer l'assistant" title="Fermer">
                  <X size={17} />
                </button>
              </div>
            </header>

            <div className="wa-feed">
              <div className="wa-msg wa-bot">
                <span className="wa-from">Transmission</span>
                {ACCUEIL}
              </div>

              {messages.length === 0 && (
                <div className="wa-chips">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => envoyer(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((msg, i) => (
                <div key={i} className={`wa-msg ${msg.role === "user" ? "wa-me" : "wa-bot"}`}>
                  {msg.role === "assistant" && <span className="wa-from">Transmission</span>}
                  {msg.role === "assistant" ? <TexteRiche texte={msg.content} /> : msg.content}
                </div>
              ))}

              {enCours && (
                <div className="wa-msg wa-bot wa-wait" aria-label="L'assistant écrit">
                  <span className="wa-from">Réception du signal</span>
                  <span className="wa-dots">
                    <i /> <i /> <i />
                  </span>
                </div>
              )}

              {erreur && <div className="wa-error">{erreur}</div>}
              <div ref={finRef} />
            </div>

            <form
              className="wa-input"
              onSubmit={(e) => {
                e.preventDefault();
                envoyer(saisie);
              }}
            >
              <input
                ref={champRef}
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                placeholder="Écrivez votre message…"
                maxLength={1000}
                disabled={enCours}
                aria-label="Votre question"
              />
              <button type="submit" disabled={enCours || !saisie.trim()} aria-label="Transmettre">
                <Send size={16} />
              </button>
            </form>

            <p className="wa-foot">
              {MENTION}
              {restants !== null && ` · ${restantsTexte(restants)}`}
            </p>
          </section>
        </m.div>
      )}
    </AnimatePresence>
  );
}
