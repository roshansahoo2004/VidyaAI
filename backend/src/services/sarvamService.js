const SARVAM_BASE_URL = 'https://api.sarvam.ai';

const SARVAM_LANGUAGE_CODES = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Punjabi: 'pa-IN',
  Odia: 'od-IN',
  Bengali: 'bn-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Marathi: 'mr-IN'
};

const DEFAULT_TRANSLATE_MODEL = 'mayura:v1';
const DEFAULT_TTS_MODEL = 'bulbul:v3';
const DEFAULT_TTS_SPEAKER = 'shubh';
const DEFAULT_STT_MODEL = 'saaras:v4';

const EXTENSION_BY_MIME = {
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'mp4',
  'audio/aac': 'aac',
  'audio/flac': 'flac'
};

class SarvamService {
  constructor() {
    const rawKey = (process.env.SARVAM_API_KEY || '').trim();
    const isPlaceholder = !rawKey || rawKey === 'your_sarvam_api_key_here' || rawKey === 'your_api_key_here';

    this.baseUrl = SARVAM_BASE_URL;
    this.apiKey = isPlaceholder ? '' : rawKey;
    this.isConfigured = Boolean(this.apiKey);

    this.translateModel = (process.env.SARVAM_TRANSLATE_MODEL || '').trim() || DEFAULT_TRANSLATE_MODEL;
    this.ttsModel = (process.env.SARVAM_TTS_MODEL || '').trim() || DEFAULT_TTS_MODEL;
    this.ttsSpeaker = (process.env.SARVAM_TTS_SPEAKER || '').trim() || DEFAULT_TTS_SPEAKER;
    this.sttModel = (process.env.SARVAM_STT_MODEL || '').trim() || DEFAULT_STT_MODEL;

    this.liveVerified = false;
    this.lastError = null;
    this.lastVerifiedAt = null;
  }

  getLanguageCode(language) {
    return SARVAM_LANGUAGE_CODES[language] || 'en-IN';
  }

  getLanguageFromCode(code) {
    if (!code) return null;
    const normalized = String(code).trim().toLowerCase();
    for (const [langName, langCode] of Object.entries(SARVAM_LANGUAGE_CODES)) {
      if (langCode.toLowerCase() === normalized) {
        return langName;
      }
    }
    // Map generic short ISO prefix if ever returned
    const prefixMap = {
      en: 'English',
      hi: 'Hindi',
      pa: 'Punjabi',
      or: 'Odia',
      od: 'Odia',
      bn: 'Bengali',
      ta: 'Tamil',
      te: 'Telugu',
      mr: 'Marathi'
    };
    return prefixMap[normalized.split('-')[0]] || null;
  }

  /**
   * Identifies language and script via Sarvam POST /text-lid (free/included text utility endpoint, max 1000 chars).
   */
  async identifyLanguage(text) {
    if (!this.isConfigured) {
      return { success: false, language: null, reason: 'not_configured' };
    }

    const input = String(text || '').trim().slice(0, 950);
    if (!input) {
      return { success: false, language: null, reason: 'empty' };
    }

    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/text-lid`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': this.apiKey
        },
        body: JSON.stringify({ input })
      }, 10000);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          success: false,
          language: null,
          reason: `http_${res.status}`
        };
      }

      const detected = this.getLanguageFromCode(data.language_code);
      return {
        success: Boolean(detected),
        language: detected,
        languageCode: data.language_code || null,
        scriptCode: data.script_code || null,
        requestId: data.request_id || null
      };
    } catch (error) {
      return {
        success: false,
        language: null,
        reason: this.sanitizeErrorMessage(error)
      };
    }
  }

  sanitizeErrorMessage(error) {
    let msg = typeof error === 'string' ? error : (error?.message || 'Unknown Sarvam AI error');
    if (this.apiKey) {
      msg = msg.split(this.apiKey).join('[REDACTED]');
    }
    return msg;
  }

  async fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  getStatus() {
    const connected = this.isConfigured && this.liveVerified;
    const status = !this.isConfigured
      ? 'not_configured'
      : connected
        ? 'connected'
        : 'error';

    let message;
    if (!this.isConfigured) {
      message = 'Sarvam AI is not configured. Set SARVAM_API_KEY in backend/.env. Browser Web Speech APIs and Groq multilingual fallback remain active.';
    } else if (connected) {
      message = `Sarvam AI connected (${this.translateModel}, ${this.ttsModel}, ${this.sttModel}).`;
    } else {
      message = `Sarvam AI key configured, connection not verified${this.lastError ? `: ${this.lastError}` : '.'}`;
    }

    return {
      provider: 'sarvam',
      configured: this.isConfigured,
      connected,
      status,
      message,
      endpoint: this.baseUrl,
      models: {
        translation: this.translateModel,
        tts: this.ttsModel,
        ttsSpeaker: this.ttsSpeaker,
        stt: this.sttModel
      },
      capabilities: {
        translation: connected,
        stt: connected,
        tts: connected
      },
      lastError: this.lastError,
      lastVerifiedAt: this.lastVerifiedAt
    };
  }

  /**
   * Executes a real minimal Sarvam /translate request to verify API credentials and quota.
   */
  async verifyConnection() {
    if (!this.isConfigured) {
      this.liveVerified = false;
      this.lastError = null;
      return this.getStatus();
    }

    try {
      await this.translate('Hello', 'English', 'Hindi');
      return this.getStatus();
    } catch (error) {
      this.liveVerified = false;
      this.lastError = this.sanitizeErrorMessage(error);
      return this.getStatus();
    }
  }

  maskMathExpressions(text) {
    const mathTokens = [];
    const masked = String(text || '').replace(
      /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:[^$\n\\]|\\.)+\$)/g,
      (match) => {
        const idx = mathTokens.length;
        mathTokens.push(match);
        return `<<MATH_${idx}>>`;
      }
    );
    return { masked, mathTokens };
  }

  restoreMathExpressions(text, mathTokens) {
    if (!mathTokens || mathTokens.length === 0) return text;
    return String(text || '').replace(
      /<<\s*MATH[_\s-]*(\d+)\s*>>|\[\s*\[\s*MATH[_\s-]*(\d+)\s*\]\s*\]/gi,
      (full, g1, g2) => {
        const idx = Number(g1 ?? g2);
        return Number.isInteger(idx) && idx >= 0 && idx < mathTokens.length ? mathTokens[idx] : full;
      }
    );
  }

  splitTextForTranslation(text, maxChars = 900) {
    const trimmed = String(text || '').trim();
    if (trimmed.length <= maxChars) return [{ text: trimmed, joiner: '' }];

    const chunks = [];
    let remaining = trimmed;
    while (remaining.length > maxChars) {
      let splitIdx = remaining.lastIndexOf('\n', maxChars);
      let joiner = '\n';
      if (splitIdx < maxChars * 0.4) {
        splitIdx = remaining.lastIndexOf('. ', maxChars);
        joiner = ' ';
      }
      if (splitIdx < maxChars * 0.4) {
        splitIdx = remaining.lastIndexOf(' ', maxChars);
        joiner = ' ';
      }
      if (splitIdx <= 0) {
        splitIdx = maxChars;
        joiner = ' ';
      }
      chunks.push({ text: remaining.slice(0, splitIdx + 1).trim(), joiner });
      remaining = remaining.slice(splitIdx + 1).trim();
    }
    if (remaining) chunks.push({ text: remaining, joiner: '' });
    return chunks.filter((c) => Boolean(c.text));
  }

  /**
   * Translates text using Sarvam POST /translate (mayura:v1), preserving LaTeX expressions and newlines.
   */
  async translate(text, sourceLanguage = 'auto', targetLanguage = 'Hindi') {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'Sarvam AI is not configured. Set SARVAM_API_KEY in backend/.env.',
        fallback: 'Using Groq API for multilingual translation'
      };
    }

    const sourceCode = sourceLanguage === 'auto' ? 'auto' : this.getLanguageCode(sourceLanguage);
    const targetCode = this.getLanguageCode(targetLanguage);
    const { masked, mathTokens } = this.maskMathExpressions(text);

    // Split on explicit newlines (or paragraph breaks for very long multi-line text) so Sarvam preserves line & paragraph breaks
    const lineSegments = String(masked || '').split(/(\r?\n+)/);
    const nonEmptyLineCount = lineSegments.filter((s) => s && !/^\r?\n+$/.test(s) && s.trim()).length;
    const segments = nonEmptyLineCount <= 15
      ? lineSegments
      : String(masked || '').split(/(\r?\n[ \t]*\r?\n+)/);
    const chunks = [];
    if (segments.length > 1) {
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (!seg) continue;
        if (/^\r?\n(?:[ \t]*\r?\n+)*$/.test(seg)) {
          if (chunks.length > 0) {
            chunks[chunks.length - 1].joiner += seg;
          } else {
            chunks.push({ text: '', joiner: seg, passthrough: true });
          }
          continue;
        }
        if (!seg.trim()) {
          chunks.push({ text: seg, joiner: '', passthrough: true });
          continue;
        }
        const subChunks = this.splitTextForTranslation(seg, 900);
        for (let j = 0; j < subChunks.length; j++) {
          chunks.push({ text: subChunks[j].text, joiner: subChunks[j].joiner, passthrough: false });
        }
      }
    } else {
      for (const c of this.splitTextForTranslation(masked, 900)) {
        chunks.push({ text: c.text, joiner: c.joiner, passthrough: false });
      }
    }

    const translatedParts = [];
    let lastRequestId = null;
    let detectedSource = sourceCode;

    for (let idx = 0; idx < chunks.length; idx++) {
      const chunkObj = chunks[idx];
      if (chunkObj.passthrough) {
        translatedParts.push({ text: chunkObj.text, joiner: chunkObj.joiner });
        continue;
      }
      try {
        const res = await this.fetchWithTimeout(`${this.baseUrl}/translate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': this.apiKey
          },
          body: JSON.stringify({
            input: chunkObj.text,
            source_language_code: sourceCode,
            target_language_code: targetCode,
            model: this.translateModel
          })
        }, 20000);

        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const errMsg = data?.error?.message || data?.message || data?.detail || `Sarvam Translate HTTP ${res.status}`;
          const httpErr = new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
          httpErr.statusCode = res.status;
          const retryAfterHdr = res.headers?.get?.('retry-after');
          const retryParsed = retryAfterHdr ? Number.parseInt(retryAfterHdr, 10) : NaN;
          if (Number.isFinite(retryParsed) && retryParsed > 0) {
            httpErr.retryAfterSeconds = retryParsed;
          }
          throw httpErr;
        }

        if (!data || typeof data.translated_text !== 'string') {
          throw new Error('Sarvam Translate returned an unexpected response format');
        }

        translatedParts.push({ text: data.translated_text, joiner: chunkObj.joiner });
        lastRequestId = data.request_id || lastRequestId;
        if (data.source_language_code) {
          detectedSource = data.source_language_code;
        }
      } catch (error) {
        const safeMsg = this.sanitizeErrorMessage(error);
        this.liveVerified = false;
        this.lastError = safeMsg;
        const wrapped = new Error(`Sarvam translation error: ${safeMsg}`);
        if (error.statusCode) wrapped.statusCode = error.statusCode;
        if (error.retryAfterSeconds) wrapped.retryAfterSeconds = error.retryAfterSeconds;
        throw wrapped;
      }
    }

    let combined = '';
    for (let idx = 0; idx < translatedParts.length; idx++) {
      combined += translatedParts[idx].text;
      if (idx < translatedParts.length - 1 || translatedParts[idx].joiner) {
        combined += translatedParts[idx].joiner ?? ' ';
      }
    }
    const restoredText = this.restoreMathExpressions(combined, mathTokens)
      .replace(/\\n(?![a-zA-Z])/g, '\n');

    this.liveVerified = true;
    this.lastError = null;
    this.lastVerifiedAt = new Date().toISOString();

    return {
      success: true,
      translatedText: restoredText,
      sourceLanguageCode: detectedSource,
      targetLanguageCode: targetCode,
      model: this.translateModel,
      requestId: lastRequestId
    };
  }

  /**
   * Converts speech audio to text using Sarvam POST /speech-to-text (saaras:v4).
   */
  async speechToText(audioBuffer, { mimeType = 'audio/webm', language = 'English' } = {}) {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'Sarvam AI is not configured. Set SARVAM_API_KEY in backend/.env.',
        fallback: 'Using browser Web Speech API for speech recognition'
      };
    }

    if (!audioBuffer || audioBuffer.length === 0) {
      throw new Error('Audio payload is empty');
    }

    const baseMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const ext = EXTENSION_BY_MIME[baseMime] || 'webm';
    const langCode = language === 'auto' ? 'unknown' : this.getLanguageCode(language);

    try {
      const formData = new FormData();
      const blob = new Blob([audioBuffer], { type: baseMime });
      formData.append('file', blob, `recording.${ext}`);
      formData.append('model', this.sttModel);
      formData.append('mode', 'transcribe');
      if (langCode && langCode !== 'unknown') {
        formData.append('language_code', langCode);
      }

      const res = await this.fetchWithTimeout(`${this.baseUrl}/speech-to-text`, {
        method: 'POST',
        headers: {
          'api-subscription-key': this.apiKey
        },
        body: formData
      }, 30000);

      const data = await res.json();
      if (!res.ok) {
        const errMsg = data?.error?.message || data?.message || data?.detail || `Sarvam STT HTTP ${res.status}`;
        throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
      }

      if (!data || typeof data.transcript !== 'string') {
        throw new Error('Sarvam STT returned an unexpected response format');
      }

      this.liveVerified = true;
      this.lastError = null;
      this.lastVerifiedAt = new Date().toISOString();

      return {
        success: true,
        transcript: data.transcript,
        languageCode: data.language_code || langCode,
        model: this.sttModel,
        requestId: data.request_id || null
      };
    } catch (error) {
      const safeMsg = this.sanitizeErrorMessage(error);
      this.lastError = safeMsg;
      if (/401|403|forbidden|unauthorized|invalid.*key/i.test(safeMsg)) {
        this.liveVerified = false;
      }
      throw new Error(`Sarvam STT error: ${safeMsg}`);
    }
  }

  /**
   * Converts text to speech using Sarvam POST /text-to-speech (bulbul:v3).
   */
  async textToSpeech(text, language = 'English') {
    if (!this.isConfigured) {
      return {
        success: false,
        error: 'Sarvam AI is not configured. Set SARVAM_API_KEY in backend/.env.',
        fallback: 'Using browser speechSynthesis API for text-to-speech'
      };
    }

    const cleanText = String(text || '')
      .replace(/[*#_~`]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2400);

    if (!cleanText) {
      throw new Error('Text for speech synthesis cannot be empty');
    }

    const targetCode = this.getLanguageCode(language);

    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/text-to-speech`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': this.apiKey
        },
        body: JSON.stringify({
          text: cleanText,
          target_language_code: targetCode,
          speaker: this.ttsSpeaker,
          model: this.ttsModel,
          output_audio_codec: 'wav',
          pace: 0.95
        })
      }, 25000);

      const data = await res.json();
      if (!res.ok) {
        const errMsg = data?.error?.message || data?.message || data?.detail || `Sarvam TTS HTTP ${res.status}`;
        throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
      }

      if (!data || !Array.isArray(data.audios) || !data.audios[0]) {
        throw new Error('Sarvam TTS did not return audio data');
      }

      this.liveVerified = true;
      this.lastError = null;
      this.lastVerifiedAt = new Date().toISOString();

      return {
        success: true,
        audioBase64: data.audios[0],
        mimeType: 'audio/wav',
        languageCode: targetCode,
        model: this.ttsModel,
        speaker: this.ttsSpeaker,
        requestId: data.request_id || null
      };
    } catch (error) {
      const safeMsg = this.sanitizeErrorMessage(error);
      this.lastError = safeMsg;
      if (/401|403|forbidden|unauthorized|invalid.*key/i.test(safeMsg)) {
        this.liveVerified = false;
      }
      throw new Error(`Sarvam TTS error: ${safeMsg}`);
    }
  }
}

module.exports = new SarvamService();
