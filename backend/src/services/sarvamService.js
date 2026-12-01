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

  splitTextForTranslation(text, maxChars = 900) {
    const trimmed = String(text || '').trim();
    if (trimmed.length <= maxChars) return [trimmed];

    const chunks = [];
    let remaining = trimmed;
    while (remaining.length > maxChars) {
      let splitIdx = remaining.lastIndexOf('\n', maxChars);
      if (splitIdx < maxChars * 0.4) {
        splitIdx = remaining.lastIndexOf('. ', maxChars);
      }
      if (splitIdx < maxChars * 0.4) {
        splitIdx = remaining.lastIndexOf(' ', maxChars);
      }
      if (splitIdx <= 0) {
        splitIdx = maxChars;
      }
      chunks.push(remaining.slice(0, splitIdx + 1).trim());
      remaining = remaining.slice(splitIdx + 1).trim();
    }
    if (remaining) chunks.push(remaining);
    return chunks.filter(Boolean);
  }

  /**
   * Translates text using Sarvam POST /translate (mayura:v1).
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
    const chunks = this.splitTextForTranslation(text, 900);
    const translatedParts = [];
    let lastRequestId = null;
    let detectedSource = sourceCode;

    for (const chunk of chunks) {
      try {
        const res = await this.fetchWithTimeout(`${this.baseUrl}/translate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': this.apiKey
          },
          body: JSON.stringify({
            input: chunk,
            source_language_code: sourceCode,
            target_language_code: targetCode,
            model: this.translateModel
          })
        }, 20000);

        const data = await res.json();
        if (!res.ok) {
          const errMsg = data?.error?.message || data?.message || data?.detail || `Sarvam Translate HTTP ${res.status}`;
          throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
        }

        if (!data || typeof data.translated_text !== 'string') {
          throw new Error('Sarvam Translate returned an unexpected response format');
        }

        translatedParts.push(data.translated_text);
        lastRequestId = data.request_id || lastRequestId;
        if (data.source_language_code) {
          detectedSource = data.source_language_code;
        }
      } catch (error) {
        const safeMsg = this.sanitizeErrorMessage(error);
        this.liveVerified = false;
        this.lastError = safeMsg;
        throw new Error(`Sarvam translation error: ${safeMsg}`);
      }
    }

    this.liveVerified = true;
    this.lastError = null;
    this.lastVerifiedAt = new Date().toISOString();

    return {
      success: true,
      translatedText: translatedParts.join(' '),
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
