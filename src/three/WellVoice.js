/**
 * Voix du présentateur : lit le titre puis la description de la rubrique avec
 * la synthèse vocale du navigateur (Web Speech API), en privilégiant une voix
 * d'homme française (les voix « Natural » d'Edge, sinon « Microsoft Paul »
 * sous Windows, « Thomas » sur Mac).
 *
 * Pour paraître plus humaine : débit un peu ralenti, timbre naturel, texte lu
 * phrase par phrase avec de courtes respirations entre les phrases.
 *
 * sayAfter([titre, description], délai) : attend la fin du son de transition
 * puis parle ; tout nouvel appel (ou stop) coupe la lecture en cours.
 */

const MALE = /(paul|henri|claude|thomas|antoine|mathieu|r[ée]my|alain|jean|g[ée]rard|nicolas|daniel|denis|fabrice|male|homme)/i;
const RATE = 0.9; // un peu plus lent que la normale
const PAUSE_AFTER_TITLE = 450; // ms
const PAUSE_BETWEEN_SENTENCES = 260; // ms

// Découpe en phrases (les deux-points marquent aussi une respiration)
const sentences = (text) =>
  text
    .split(/(?<=[.!?…:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

class WellVoice {
  constructor() {
    this.voice = null;
    this.isMale = false;
    this.timer = null;
    this.queue = [];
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
    this.queue = [];
    if (this.supported()) window.speechSynthesis.cancel();
    this.current = null;
    this.onTalk?.(false);
  }

  // parts : [titre, description] (ou une seule chaîne)
  sayAfter(parts, delay) {
    this.stop();
    if (!this.supported()) return;
    const list = (Array.isArray(parts) ? parts : [parts]).filter(Boolean);
    if (!list.length) return;
    // File de lecture : titre, pause, puis la description phrase par phrase
    const [title, ...rest] = list;
    this.queue = [{ text: title, pause: PAUSE_AFTER_TITLE }];
    for (const part of rest) for (const sentence of sentences(part)) this.queue.push({ text: sentence, pause: PAUSE_BETWEEN_SENTENCES });
    this.timer = setTimeout(() => this.next(), delay);
  }

  next() {
    const item = this.queue.shift();
    if (!item) {
      this.current = null;
      this.onTalk?.(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = "fr-FR";
    if (this.voice) utterance.voice = this.voice;
    utterance.rate = RATE;
    // Timbre naturel pour une voix d'homme ; voix par défaut un peu grave sinon
    utterance.pitch = this.isMale ? 1 : 0.75;
    utterance.onstart = () => this.onTalk?.(true);
    utterance.onend = () => {
      if (this.current !== utterance) return;
      // courte respiration, la bouche se referme
      this.onTalk?.(false);
      this.timer = setTimeout(() => this.next(), item.pause);
    };
    utterance.onerror = () => {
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
