const sarvamService = require('./sarvamService');

const MAX_CACHE_ENTRIES = 200;

const SCRIPT_PATTERNS = {
  Bengali: /[\u0980-\u09FF]/g,
  Punjabi: /[\u0A00-\u0A7F]/g,
  Odia: /[\u0B00-\u0B7F]/g,
  Tamil: /[\u0B80-\u0BFF]/g,
  Telugu: /[\u0C00-\u0C7F]/g,
  // Exclude shared Indic danda (U+0964, U+0965) and Devanagari digits (U+0966..U+096F)
  Devanagari: /[\u0900-\u0963\u0970-\u097F]/g,
  Latin: /[A-Za-z]/g
};

const MARATHI_WORDS = new Set([
  'आहे', 'आहेत', 'नाही', 'नाहीत', 'माझा', 'माझी', 'माझे', 'माझं',
  'तुमचा', 'तुमची', 'तुमचे', 'तुम्ही', 'आम्ही', 'आपण', 'कसे', 'कसा',
  'कशी', 'काय', 'कुठे', 'केव्हा', 'होते', 'होता', 'होती', 'असते',
  'असतो', 'असतात', 'करतात', 'करतो', 'करते', 'करण्यासाठी', 'वाढण्यासाठी',
  'शिकण्यासाठी', 'साठी', 'मध्ये', 'पासून', 'पर्यंत', 'आणि', 'किंवा',
  'पण', 'कारण', 'पुस्तक', 'चांगले', 'खूप', 'झाडांना', 'इयत्ता',
  'मराठी', 'हे', 'हा', 'ही', 'ते', 'त्या', 'त्यांना', 'आपल्या', 'तयार', 'गरज'
]);

const HINDI_WORDS = new Set([
  'है', 'हैं', 'हूँ', 'हूं', 'था', 'थी', 'थे', 'होता', 'होती', 'होते',
  'नहीं', 'मेरा', 'मेरी', 'मेरे', 'हमारा', 'हमारी', 'तुम्हारा', 'आपका',
  'आपकी', 'आपके', 'आप', 'तुम', 'मैं', 'हम', 'यह', 'वह', 'ये', 'वे',
  'कैसे', 'कैसा', 'कैसी', 'क्या', 'कब', 'कहाँ', 'कहां', 'क्यों', 'कौन',
  'और', 'लेकिन', 'क्योंकि', 'या', 'में', 'से', 'लिए', 'का', 'की', 'के',
  'को', 'पर', 'तक', 'बहुत', 'अच्छा', 'अच्छी', 'अच्छे', 'किताब', 'पौधों',
  'बच्चों', 'सीखने', 'कक्षा', 'हिन्दी', 'हिंदी', 'होंगे', 'सकता', 'सकती',
  'बताओ', 'समझाओ', 'बाँटना', 'बांटना', 'चीज़', 'ज़रूरत', 'जरूरत', 'किसी', 'हिस्सों'
]);

const ROMANIZED_INDIC_WORDS = new Set([
  'hai', 'hain', 'hoon', 'hun', 'kya', 'kaise', 'kaisi', 'kahan', 'kyun', 'kyon',
  'kab', 'kaun', 'mera', 'meri', 'mere', 'tera', 'teri', 'tum', 'tumhara',
  'aap', 'aapka', 'hum', 'hamara', 'main', 'mujhe', 'tujhe', 'humein',
  'nahi', 'nahin', 'naahi', 'haan', 'accha', 'achha', 'bahut', 'khup',
  'theek', 'thik', 'samajh', 'sikho', 'batao', 'samjhao', 'karo', 'karna',
  'hota', 'hoti', 'hote', 'pani', 'paani', 'naam', 'dost', 'ghar',
  'namaste', 'dhanyavaad', 'shukriya', 'bhai', 'behen', 'kaam', 'khana',
  'peena', 'chalo', 'abhi', 'yeh', 'woh', 'unka', 'uska', 'iska', 'aur',
  'yaar', 'aahe', 'aahet', 'mazha', 'tumcha', 'kasa', 'kay', 'kuthe',
  'jaata', 'jata', 'karta', 'karte', 'aaya', 'aayi', 'chahiye', 'padhai'
]);

const COMMON_ENGLISH_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'am', 'have', 'has',
  'had', 'do', 'does', 'did', 'can', 'will', 'would', 'should', 'could',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'and', 'or',
  'but', 'this', 'that', 'these', 'those', 'what', 'how', 'why', 'when',
  'where', 'who', 'which', 'hello', 'hi', 'please', 'thank', 'thanks',
  'water', 'sun', 'plant', 'plants', 'grow', 'strong', 'healthy', 'light',
  'warmth', 'math', 'maths', 'science', 'english', 'school', 'book',
  'fraction', 'fractions', 'addition', 'subtraction', 'explain', 'learn',
  'helps', 'give', 'gives', 'every', 'day', 'teacher', 'student', 'equal',
  'parts', 'whole', 'quarter', 'number', 'numbers', 'world', 'life', 'home'
]);

class LanguageDetectionService {
  constructor() {
    this.cache = new Map();
  }

  setCache(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) this.cache.delete(oldestKey);
    }
    this.cache.set(key, value);
  }

  /**
   * Strips LaTeX math, code spans, URLs, digits, and punctuation so tokens like \frac don't skew script analysis.
   */
  stripMathAndNoise(text) {
    return String(text || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`[^`\n]+`/g, ' ')
      .replace(/\$\$[\s\S]*?\$\$/g, ' ')
      .replace(/\\\[[\s\S]*?\\\]/g, ' ')
      .replace(/\\\([\s\S]*?\\\)/g, ' ')
      .replace(/\$(?:[^$\n\\]|\\.)+\$/g, ' ')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[0-9०-९০-৯੦-੯୦-୯௦-௯౦-౯]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  analyzeScripts(cleanedText) {
    const counts = {};
    let totalLetters = 0;

    for (const [script, regex] of Object.entries(SCRIPT_PATTERNS)) {
      const matches = cleanedText.match(regex);
      const count = matches ? matches.length : 0;
      if (count > 0) {
        counts[script] = count;
        totalLetters += count;
      }
    }

    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return { counts, totalLetters, sorted };
  }

  scoreDevanagariHindiVsMarathi(cleanedText) {
    let hiScore = 0;
    let mrScore = 0;

    // Distinctive Marathi characters ळ and ऱ
    const llaMatches = cleanedText.match(/[\u0933\u0931]/g);
    if (llaMatches) {
      mrScore += llaMatches.length * 4;
    }

    // Marathi postpositional suffixes strongly distinctive vs Hindi
    const marathiSuffixMatches = cleanedText.match(/(?:साठी|मध्ये|पासून|पर्यंत|च्या|ंना|तील)(?=$|[\s,।.!?])/g);
    if (marathiSuffixMatches) {
      mrScore += marathiSuffixMatches.length * 2;
    }

    const tokens = cleanedText
      .replace(/[।॥,.;:!?'"()[\]{}]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    for (const token of tokens) {
      if (MARATHI_WORDS.has(token)) mrScore += 2;
      if (HINDI_WORDS.has(token)) hiScore += 2;
    }

    return { hiScore, mrScore };
  }

  detectRomanizedIndic(cleanedText) {
    const words = cleanedText
      .toLowerCase()
      .replace(/[^a-z\s']/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) return false;

    let indicHits = 0;
    let englishHits = 0;
    for (const w of words) {
      if (ROMANIZED_INDIC_WORDS.has(w)) indicHits += 1;
      if (COMMON_ENGLISH_WORDS.has(w)) englishHits += 1;
    }

    if (indicHits >= 2 && indicHits >= englishHits) return true;
    if (indicHits === 1 && words.length <= 4 && englishHits === 0) return true;
    return false;
  }

  isPlausibleEnglish(cleanedText) {
    const words = cleanedText
      .toLowerCase()
      .replace(/[^a-z\s']/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

    if (words.length === 0) return false;
    if (words.length === 1 && words[0].length < 4) return false;

    const englishStopHits = words.filter((w) => COMMON_ENGLISH_WORDS.has(w)).length;
    if (englishStopHits >= 1) return true;

    // Multi-word natural Latin text with vowels in every normal word
    if (words.length >= 2 && words.every((w) => /[aeiouy]/i.test(w) && w.length >= 2)) {
      return true;
    }

    // Single substantive word >= 4 letters containing vowels (e.g., "photosynthesis", "fraction", "hello")
    if (words.length === 1 && words[0].length >= 4 && /[aeiouy]/i.test(words[0])) {
      return true;
    }

    return false;
  }

  async detectLanguage(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      return { status: 'empty', detectedLanguage: null, method: 'none' };
    }

    const cacheKey = trimmed.slice(0, 1500);
    if (this.cache.has(cacheKey)) {
      return { ...this.cache.get(cacheKey), cached: true };
    }

    const cleaned = this.stripMathAndNoise(trimmed);
    const { totalLetters, sorted } = this.analyzeScripts(cleaned);

    if (totalLetters === 0) {
      const res = { status: 'ambiguous', detectedLanguage: null, method: 'no_letters' };
      this.setCache(cacheKey, res);
      return res;
    }

    // Check mixed scripts when at least two scripts have significant letter counts
    if (sorted.length >= 2) {
      const [topScript, topCount] = sorted[0];
      const [secondScript, secondCount] = sorted[1];
      const secondRatio = secondCount / totalLetters;
      if (secondCount >= 2 && secondRatio >= 0.18 && topCount >= 2) {
        const res = {
          status: 'mixed',
          detectedLanguage: null,
          scriptsDetected: [topScript, secondScript],
          method: 'unicode_mixed'
        };
        this.setCache(cacheKey, res);
        return res;
      }
    }

    const [dominantScript, dominantCount] = sorted[0];

    // Unique 1-to-1 Indian Unicode scripts (fast local identification, zero API call needed)
    if (['Bengali', 'Punjabi', 'Odia', 'Tamil', 'Telugu'].includes(dominantScript)) {
      if (dominantCount < 2) {
        const res = { status: 'short', detectedLanguage: null, method: 'too_short' };
        this.setCache(cacheKey, res);
        return res;
      }
      const res = {
        status: 'detected',
        detectedLanguage: dominantScript,
        confidence: 'high',
        method: 'unicode_script'
      };
      this.setCache(cacheKey, res);
      return res;
    }

    // Latin script: filter short inputs, Romanized Indic, gibberish, and English
    if (dominantScript === 'Latin') {
      if (dominantCount < 3) {
        const res = { status: 'short', detectedLanguage: null, method: 'too_short' };
        this.setCache(cacheKey, res);
        return res;
      }

      if (this.detectRomanizedIndic(cleaned)) {
        const res = {
          status: 'romanized',
          detectedLanguage: null,
          method: 'romanized_heuristic'
        };
        this.setCache(cacheKey, res);
        return res;
      }

      if (this.isPlausibleEnglish(cleaned)) {
        // Optional confirmation via Sarvam /text-lid only when single borderline word or configured
        const res = {
          status: 'detected',
          detectedLanguage: 'English',
          confidence: 'high',
          method: 'latin_english'
        };
        this.setCache(cacheKey, res);
        return res;
      }

      // Ask Sarvam /text-lid for unfamiliar Latin words before marking ambiguous
      if (sarvamService.isConfigured && cleaned.length >= 5) {
        const lid = await sarvamService.identifyLanguage(cleaned);
        if (lid.success && lid.language === 'English') {
          const res = {
            status: 'detected',
            detectedLanguage: 'English',
            confidence: 'medium',
            method: 'sarvam_lid'
          };
          this.setCache(cacheKey, res);
          return res;
        }
      }

      const res = { status: 'ambiguous', detectedLanguage: null, method: 'latin_ambiguous' };
      this.setCache(cacheKey, res);
      return res;
    }

    // Devanagari script: MUST distinguish Hindi vs Marathi using lexical/morphological signals + Sarvam /text-lid
    if (dominantScript === 'Devanagari') {
      if (dominantCount < 3) {
        const res = { status: 'short', detectedLanguage: null, method: 'too_short' };
        this.setCache(cacheKey, res);
        return res;
      }

      const { hiScore, mrScore } = this.scoreDevanagariHindiVsMarathi(cleaned);
      const hasStrongMarathiOnlyChar = /[\u0933\u0931]/.test(cleaned);

      // Consult Sarvam /text-lid when configured and text isn't trivially ambiguous (< 4 chars)
      let sarvamLang = null;
      if (sarvamService.isConfigured && cleaned.length >= 5) {
        const lid = await sarvamService.identifyLanguage(cleaned);
        if (lid.success && (lid.language === 'Hindi' || lid.language === 'Marathi')) {
          sarvamLang = lid.language;
        }
      }

      let resolved = null;
      let method = 'devanagari_lexical';

      if (hasStrongMarathiOnlyChar || mrScore >= hiScore + 2) {
        resolved = 'Marathi';
        method = sarvamLang === 'Marathi' ? 'sarvam_lid+lexical' : 'devanagari_lexical';
      } else if (hiScore >= mrScore + 2) {
        resolved = 'Hindi';
        method = sarvamLang === 'Hindi' ? 'sarvam_lid+lexical' : 'devanagari_lexical';
      } else if (sarvamLang) {
        resolved = sarvamLang;
        method = 'sarvam_lid';
      } else if (mrScore > hiScore) {
        resolved = 'Marathi';
      } else if (hiScore > mrScore) {
        resolved = 'Hindi';
      }

      if (!resolved) {
        const res = {
          status: 'ambiguous',
          detectedLanguage: null,
          method: 'devanagari_ambiguous'
        };
        this.setCache(cacheKey, res);
        return res;
      }

      const res = {
        status: 'detected',
        detectedLanguage: resolved,
        confidence: (hiScore !== mrScore || sarvamLang) ? 'high' : 'medium',
        method
      };
      this.setCache(cacheKey, res);
      return res;
    }

    const res = { status: 'ambiguous', detectedLanguage: null, method: 'unknown' };
    this.setCache(cacheKey, res);
    return res;
  }
}

module.exports = new LanguageDetectionService();
