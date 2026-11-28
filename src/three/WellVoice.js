/**
 * Voix du présentateur : lit la description de la rubrique avec la synthèse
 * vocale du navigateur (Web Speech API), en privilégiant une voix d'homme
 * française (ex. « Microsoft Paul » sous Windows, « Thomas » sur Mac).
 *
 * sayAfter(texte, délai) : attend la fin du son de transition puis parle ;
 * tout nouvel appel (ou stop) coupe la phrase en cours.
 */

const MALE = /(paul|henri|claude|thomas|antoine|mathieu|r[ée]my|alain|jean|g[ée]rard|nicolas|daniel|denis|fabrice|male|homme)/i;

class WellVoice {
  constructor() {
    this.voice = null;
    this.isMale = false;
    this.timer = null;
    this.current = null; // garde une référence (sinon Chrome peut interrompre la lecture)
    this.onTalk = null; // (parle: boolean) => void
    this.ready = false;
  }

  supported() {
    return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  }

  init() {
    if (!this.supported() || this.ready) return;
    this.ready = true;
    this.pickVoice();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => this.pickVoice());
  }

  pickVoice() {
    const voices = window.speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
    this.voice =
      voices.find((v) => MALE.test(v.name) && /natural|online/i.test(v.name)) ||
      voices.find((v) => MALE.test(v.name) && /fr-FR/i.test(v.lang)) ||
      voices.find((v) => MALE.test(v.name)) ||
      voices.find((v) => /fr-FR/i.test(v.lang)) ||
      voices[0] ||
      null;
    this.isMale = Boolean(this.voice && MALE.test(this.voice.name));
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.supported()) window.speechSynthesis.cancel();
    this.current = null;
    this.onTalk?.(false);
  }

  sayAfter(text, delay) {
    this.stop();
    if (!this.supported() || !text) return;
    this.timer = setTimeout(() => this.say(text), delay);
  }

  say(text) {
    if (!this.supported()) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    if (this.voice) utterance.voice = this.voice;
    utterance.rate = 1;
    // Pas de voix d'homme disponible : on grave la voix par défaut
    utterance.pitch = this.isMale ? 0.95 : 0.7;
    utterance.onstart = () => this.onTalk?.(true);
    utterance.onend = utterance.onerror = () => {
      if (this.current === utterance) {
        this.current = null;
        this.onTalk?.(false);
      }
    };
    this.current = utterance;
    window.speechSynthesis.speak(utterance);
  }
}

export const wellVoice = new WellVoice();
