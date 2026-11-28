/**
 * Voix de la version 3D (synthèse vocale du navigateur, Web Speech API).
 *
 *   - wellVoice  : le présentateur en costume, voix d'homme française
 *                  (voix « Natural » d'Edge, sinon « Microsoft Paul »…) ;
 *   - robotVoice : CYR-1, l'assistant IA, voix de femme française un peu plus
 *                  aiguë et synthétique (« Hortense », « Julie », « Denise »…).
 *
 * Pour paraître plus humaine : débit légèrement ralenti, texte lu phrase par
 * phrase avec de courtes respirations.
 *
 * Les deux voix ne se chevauchent jamais : une seule parle à la fois. Une voix
 * « prioritaire » coupe l'autre ; une voix non prioritaire se tait si l'autre
 * parle déjà.
 */

const MALE = /(paul|henri|claude|thomas|antoine|mathieu|r[ée]my|alain|jean|g[ée]rard|nicolas|daniel|denis|fabrice|male|homme)/i;
const FEMALE = /(hortense|julie|denise|am[ée]lie|audrey|marie|virginie|elsa|c[ée]line|eloise|[ée]lo[iï]se|vivienne|brigitte|female|femme)/i;

// Découpe en phrases (les deux-points marquent aussi une respiration)
const sentences = (text) =>
  text
    .replace(/\*\*/g, "")
    .split(/(?<=[.!?…:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

let owner = null; // voix en train de parler

class Voice {
  constructor({ gender, rate, pitch, fallbackPitch, titlePause = 450, sentencePause = 260 }) {
    this.gender = gender;
    this.rate = rate;
    this.pitch = pitch;
    this.fallbackPitch = fallbackPitch; // si aucune voix du bon genre n'existe
    this.titlePause = titlePause;
    this.sentencePause = sentencePause;
    this.voice = null;
    this.matches = false;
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
    const wanted = this.gender === "male" ? MALE : FEMALE;
    this.voice =
      voices.find((v) => wanted.test(v.name) && /natural|online/i.test(v.name)) ||
      voices.find((v) => wanted.test(v.name) && /fr-FR/i.test(v.lang)) ||
      voices.find((v) => wanted.test(v.name)) ||
      voices.find((v) => /fr-FR/i.test(v.lang)) ||
      voices[0] ||
      null;
    this.matches = Boolean(this.voice && wanted.test(this.voice.name));
  }

  get speaking() {
    return owner === this;
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
    this.queue = [];
    if (owner === this) {
      window.speechSynthesis.cancel();
      owner = null;
    }
    this.current = null;
    this.onTalk?.(false);
  }

  /**
   * parts : [titre, texte…] ; delay : attente avant de parler (ms)
   * interrupt : coupe l'autre voix si elle parle (sinon, ne dit rien)
   */
  sayAfter(parts, delay = 0, { interrupt = true } = {}) {
    this.stop();
    if (!this.supported()) return;
    const list = (Array.isArray(parts) ? parts : [parts]).filter(Boolean);
    if (!list.length) return;
    const [first, ...rest] = list;
    this.queue = [{ text: first, pause: rest.length ? this.titlePause : this.sentencePause }];
    for (const part of rest) for (const sentence of sentences(part)) this.queue.push({ text: sentence, pause: this.sentencePause });
    // Une seule chaîne : on la découpe aussi en phrases
    if (!rest.length) this.queue = sentences(first).map((text) => ({ text, pause: this.sentencePause }));
    this.interrupt = interrupt;
    this.timer = setTimeout(() => this.next(), delay);
  }

  next() {
    const item = this.queue.shift();
    if (!item) {
      if (owner === this) owner = null;
      this.current = null;
      this.onTalk?.(false);
      return;
    }
    if (owner && owner !== this) {
      if (!this.interrupt) {
        this.queue = [];
        return;
      }
      owner.stop();
    }
    owner = this;
    const utterance = new SpeechSynthesisUtterance(item.text);
    utterance.lang = "fr-FR";
    if (this.voice) utterance.voice = this.voice;
    utterance.rate = this.rate;
    utterance.pitch = this.matches ? this.pitch : this.fallbackPitch;
    utterance.onstart = () => this.onTalk?.(true);
    utterance.onend = () => {
      if (this.current !== utterance) return;
      this.onTalk?.(false); // courte respiration, la bouche se referme
      this.timer = setTimeout(() => this.next(), item.pause);
    };
    utterance.onerror = () => {
      if (this.current === utterance) {
        this.current = null;
        if (owner === this) owner = null;
        this.onTalk?.(false);
      }
    };
    this.current = utterance;
    window.speechSynthesis.speak(utterance);
  }
}

// Le présentateur en costume : voix d'homme, posée
export const wellVoice = new Voice({ gender: "male", rate: 0.9, pitch: 1, fallbackPitch: 0.75 });

// CYR-1 : voix de femme, plus vive et un peu « synthétique »
export const robotVoice = new Voice({ gender: "female", rate: 1.02, pitch: 1.18, fallbackPitch: 1.35, titlePause: 300, sentencePause: 200 });
