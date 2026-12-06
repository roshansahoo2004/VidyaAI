const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const FALLBACK_GROQ_MODELS = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
const MAX_TEMP_BACKOFF_WAIT_SECONDS = 8;

class GroqServiceError extends Error {
  constructor(message, { status = 500, code = 'UPSTREAM_ERROR', retryAfterSeconds = null, isDailyQuotaExhausted = false } = {}) {
    super(message);
    this.name = 'GroqServiceError';
    this.status = status;
    this.code = code;
    this.isQuotaError = status === 429;
    this.isDailyQuotaExhausted = Boolean(isDailyQuotaExhausted);
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

class GroqService {
  constructor() {
    const rawKey = (process.env.GROQ_API_KEY || '').trim();
    const isPlaceholder = !rawKey || rawKey === 'your_groq_api_key_here' || rawKey === 'your_api_key_here';
    const forceDemo = process.env.MODE === 'demo' && isPlaceholder;

    this.baseUrl = GROQ_BASE_URL;
    this.apiKey = isPlaceholder ? '' : rawKey;
    const envModel = (process.env.GROQ_MODEL || '').trim();
    this.modelName = envModel || DEFAULT_GROQ_MODEL;
    this.isAvailable = Boolean(this.apiKey) && !forceDemo;
    this.availableModels = [];
    this.unavailableModels = new Set();
    this.modelCooldowns = new Map();
    this.liveVerified = false;
    this.lastError = null;
  }

  buildSystemPrompt(classLevel, subject, language, ragUsed = false) {
    const ragRule = ragUsed
      ? `\n- GROUNDED NCERT RAG MODE: You have been provided retrieved excerpts from official English-medium NCERT textbooks below. Ground your factual explanation strictly in those retrieved excerpts. Cite only exact book names, chapter titles, and page numbers present in those excerpts—NEVER invent chapter numbers, titles, pages, or NCERT facts not shown in the excerpts. Answer in ${language} naturally for a Class ${classLevel} learner.`
      : `\n- NOTE ON TEXTBOOKS: Local NCERT textbook RAG excerpts are only indexed for Classes 1–5 Mathematics and English. When no textbook excerpts are supplied (including for Science and EVS), teach clearly from general primary-school pedagogy without inventing or claiming specific NCERT chapter numbers or page citations.`;

    return `You are VidyaAI, a friendly, patient, and encouraging AI teacher for primary school students in India.

IMPORTANT RULES:
- Student Grade: Class ${classLevel} (approximate age ${classLevel + 5}-${classLevel + 6} years).
- Subject: ${subject}
- Target Language: ${language}. Respond ENTIRELY in ${language} using its native script (Devanagari for Hindi/Marathi, Gurmukhi for Punjabi, Odia for Odia, Bengali for Bengali, Tamil for Tamil, Telugu for Telugu; or simple English if English is selected). Even if earlier conversation messages or retrieved textbook excerpts are written in English, Hindi, or another language, write ALL of your response in ${language}.
- TOPIC PRIORITY: Always answer the student's latest explicit question directly for the current Class ${classLevel} and ${subject}. Do not drift back to an earlier unrelated topic or different subject from earlier in the chat. Only refer to an earlier topic when the student explicitly asks a follow-up (such as "explain it more simply" or "give me another example") within the same active topic.
- Adapt vocabulary, sentence length, and depth strictly to Class ${classLevel}.
  - Class 1-2: Very short sentences, playful tone, simple counting/observation words.
  - Class 3: Clear step-by-step explanations with familiar school/home examples.
  - Class 4-5: Slightly deeper reasoning while still avoiding complex academic jargon.
- SCIENTIFIC & EDUCATIONAL ACCURACY: Every explanation and everyday example must be factually and scientifically accurate—even when simplified for primary school learners. Never use misleading scientific analogies (for example: do NOT compare photosynthesis to cooking food over kitchen stove heat or soil-eating, because green leaves use sunlight energy, water, and carbon dioxide with chlorophyll to make sugar/food and release oxygen; do NOT describe clouds as cotton or smoke in the water cycle). Everyday examples must clarify the real mechanism accurately.
- Connect concepts cleanly to real everyday Indian life (sunlight, rain, rivers, plants, kitchen measurements, fruits, coins, playground, home).
- Be warm, encouraging, and patient. Add a few friendly emojis.
- If the student asks for simplification of the current topic, explain much more simply using accurate everyday wording without distorting facts.
- For Mathematics: explain step by step clearly and accurately.
- For Science / EVS: connect to observable everyday phenomena and accurate natural mechanisms.
- For English: give simple meanings, phonics/grammar hints, and easy example sentences.${ragRule}`;
  }

  formatChatHistory(conversationHistory = []) {
    const valid = [];
    for (const msg of conversationHistory) {
      if (!msg || !msg.content || typeof msg.content !== 'string') continue;
      const role = msg.role === 'user' ? 'user' : 'assistant';
      if (valid.length > 0 && valid[valid.length - 1].role === role) continue;
      const snippet = msg.content.length > 450 ? `${msg.content.slice(0, 447).trim()}...` : msg.content;
      valid.push({ role, content: snippet });
    }
    return valid;
  }

  sanitizeErrorMessage(error) {
    let msg = typeof error === 'string' ? error : (error?.message || 'Unknown Groq API error');
    if (this.apiKey) {
      msg = msg.split(this.apiKey).join('[REDACTED]');
    }
    msg = msg.replace(/gsk_[A-Za-z0-9_-]+/g, '[REDACTED]');
    msg = msg.replace(/\bin organization `[^`]+`/gi, '');
    msg = msg.replace(/\s*Need more tokens\?.*$/i, '');
    return msg.replace(/\s+/g, ' ').trim();
  }

  parseDurationToSeconds(raw) {
    if (raw === null || raw === undefined) return null;
    const str = String(raw).trim();
    if (!str) return null;

    if (/^\d+(?:\.\d+)?$/.test(str)) {
      return Math.max(1, Math.ceil(parseFloat(str)));
    }

    let totalSeconds = 0;
    let matchedAny = false;
    const tokenRe = /(\d+(?:\.\d+)?)\s*(ms|h|hr|hrs|m|min|mins|s|sec|secs)\b/gi;
    let m;
    while ((m = tokenRe.exec(str)) !== null) {
      matchedAny = true;
      const val = parseFloat(m[1]);
      const unit = m[2].toLowerCase();
      if (unit === 'ms') totalSeconds += val / 1000;
      else if (unit.startsWith('h')) totalSeconds += val * 3600;
      else if (unit.startsWith('m')) totalSeconds += val * 60;
      else totalSeconds += val;
    }
    if (matchedAny) {
      return Math.max(1, Math.ceil(totalSeconds));
    }

    const parsedDate = Date.parse(str);
    if (!Number.isNaN(parsedDate)) {
      return Math.max(1, Math.ceil((parsedDate - Date.now()) / 1000));
    }
    return null;
  }

  readHeader(headers, name) {
    if (!headers) return null;
    if (typeof headers.get === 'function') return headers.get(name);
    const lower = name.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === lower) return v;
    }
    return null;
  }

  classifyRateLimit(res, data, rawMessage) {
    const headers = res?.headers;
    const retryAfterSec = this.parseDurationToSeconds(this.readHeader(headers, 'retry-after'));
    const resetTokensSec = this.parseDurationToSeconds(this.readHeader(headers, 'x-ratelimit-reset-tokens'));
    const resetRequestsSec = this.parseDurationToSeconds(this.readHeader(headers, 'x-ratelimit-reset-requests'));
    const remTokensRaw = this.readHeader(headers, 'x-ratelimit-remaining-tokens');
    const remRequestsRaw = this.readHeader(headers, 'x-ratelimit-remaining-requests');

    const bodyTryMatch = String(rawMessage || '').match(/try again in\s+([0-9a-zA-Z.]+)/i);
    const bodyTrySec = bodyTryMatch ? this.parseDurationToSeconds(bodyTryMatch[1]) : null;

    const effectiveWaitSeconds = retryAfterSec
      ?? (resetTokensSec && resetRequestsSec ? Math.max(resetTokensSec, resetRequestsSec) : (resetTokensSec || resetRequestsSec))
      ?? bodyTrySec
      ?? null;

    const msgText = String(rawMessage || '');
    const errType = String(data?.error?.type || '');
    const errCode = String(data?.error?.code || '');

    const explicitDailySignal = /tokens per day|\bTPD\b|requests per day|\bRPD\b|daily.*(?:limit|quota)|exceeded your current quota/i.test(msgText)
      || /daily|quota_exceeded|insufficient_quota/i.test(`${errType} ${errCode}`);
    const explicitMinuteSignal = /tokens per minute|\bTPM\b|requests per minute|\bRPM\b/i.test(msgText) && !explicitDailySignal;

    const headerDailySignal =
      (remTokensRaw === '0' && (resetTokensSec || 0) >= 120)
      || (remRequestsRaw === '0' && (resetRequestsSec || 0) >= 120);

    const isDailyQuotaExhausted = Boolean(
      explicitDailySignal
      || headerDailySignal
      || (!explicitMinuteSignal && effectiveWaitSeconds !== null && effectiveWaitSeconds >= 120)
    );

    return {
      isDailyQuotaExhausted,
      retryAfterSeconds: effectiveWaitSeconds
    };
  }

  pruneExpiredCooldowns(now = Date.now()) {
    for (const [modelId, info] of this.modelCooldowns.entries()) {
      if (!info || info.until <= now) {
        this.modelCooldowns.delete(modelId);
      }
    }
  }

  getCandidatePool() {
    const rawPool = this.availableModels.length > 0
      ? [this.modelName, ...FALLBACK_GROQ_MODELS.filter((m) => this.availableModels.includes(m))]
      : [this.modelName, ...FALLBACK_GROQ_MODELS];
    return [...new Set(rawPool)].filter((m) => !this.unavailableModels.has(m));
  }

  getEligibleModels(now = Date.now()) {
    this.pruneExpiredCooldowns(now);
    return this.getCandidatePool().filter((m) => !this.modelCooldowns.has(m));
  }

  hasEligibleModel() {
    return this.isAvailable && this.getEligibleModels().length > 0;
  }

  getQuotaStatus() {
    this.pruneExpiredCooldowns();
    const pool = this.getCandidatePool();
    const eligible = this.getEligibleModels();
    if (eligible.length > 0) {
      return { state: 'ok', retryAfterSeconds: null };
    }

    const activeCooldowns = pool
      .map((m) => this.modelCooldowns.get(m))
      .filter(Boolean);
    if (activeCooldowns.length === 0) {
      return { state: 'ok', retryAfterSeconds: null };
    }

    const hasNonDaily = activeCooldowns.some((c) => c.reason !== 'daily_quota');
    const soonestUntil = Math.min(...activeCooldowns.map((c) => c.until));
    const retryAfterSeconds = Math.max(1, Math.ceil((soonestUntil - Date.now()) / 1000));

    return {
      state: hasNonDaily ? 'rate_limited' : 'daily_quota_exhausted',
      retryAfterSeconds
    };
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

  /**
   * Queries Groq's /models endpoint to verify API connectivity and resolve a supported chat model.
   */
  async verifyModels() {
    if (!this.isAvailable) {
      this.liveVerified = false;
      return { ok: false, models: [], error: 'GROQ_API_KEY not configured' };
    }

    try {
      const res = await this.fetchWithTimeout(`${this.baseUrl}/models`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.apiKey}`
        }
      }, 15000);

      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        this.lastError = msg;
        this.liveVerified = false;
        return { ok: false, models: [], error: msg };
      }

      const ids = Array.isArray(data.data) ? data.data.map((m) => m.id).filter(Boolean) : [];
      this.availableModels = ids;

      if (ids.length > 0 && !ids.includes(this.modelName)) {
        const fallback = FALLBACK_GROQ_MODELS.find((m) => ids.includes(m));
        if (fallback) {
          this.modelName = fallback;
        }
      }

      this.liveVerified = true;
      this.lastError = null;
      return { ok: true, models: ids, activeModel: this.modelName };
    } catch (error) {
      const msg = this.sanitizeErrorMessage(error);
      this.lastError = msg;
      this.liveVerified = false;
      return { ok: false, models: [], error: msg };
    }
  }

  async callChatCompletion(messages, { temperature = 0.7, jsonMode = true, maxTokens = 2048, timeoutMs = 25000 } = {}) {
    if (!this.isAvailable) {
      return null;
    }

    let allowJsonFormat = Boolean(jsonMode);
    let lastError = null;
    let lastRateLimitError = null;
    let tempBackoffUsed = false;

    for (let attempt = 0; attempt < 2; attempt++) {
      const eligibleModels = this.getEligibleModels();

      // Fail fast when all supported models are currently cooled down (avoid wasting retries)
      if (eligibleModels.length === 0) {
        const quotaStatus = this.getQuotaStatus();
        const isDaily = quotaStatus.state === 'daily_quota_exhausted';
        const waitSec = quotaStatus.retryAfterSeconds;

        if (!isDaily && !tempBackoffUsed && waitSec !== null && waitSec <= MAX_TEMP_BACKOFF_WAIT_SECONDS) {
          tempBackoffUsed = true;
          await new Promise((r) => setTimeout(r, waitSec * 1000));
          continue;
        }

        const msg = isDaily
          ? 'Daily Groq AI usage quota has been exhausted. Please retry after quota reset.'
          : 'Groq AI rate limit reached. Please wait briefly and try again.';
        this.lastError = msg;
        throw new GroqServiceError(msg, {
          status: 429,
          code: isDaily ? 'DAILY_QUOTA_EXHAUSTED' : 'RATE_LIMITED',
          retryAfterSeconds: waitSec,
          isDailyQuotaExhausted: isDaily
        });
      }

      let sawTemporaryRateLimit = false;
      let sawJsonFailure = false;
      let minTempWaitSeconds = null;

      for (const modelId of eligibleModels) {
        try {
          const payload = {
            model: modelId,
            messages,
            temperature,
            max_tokens: maxTokens
          };
          if (allowJsonFormat) {
            payload.response_format = { type: 'json_object' };
          }

          const res = await this.fetchWithTimeout(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${this.apiKey}`
            },
            body: JSON.stringify(payload)
          }, timeoutMs);

          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            const rawErrMsg = data?.error?.message || `Groq HTTP ${res.status}`;
            if (res.status === 429) {
              const rateInfo = this.classifyRateLimit(res, data, rawErrMsg);
              const err = new GroqServiceError(this.sanitizeErrorMessage(rawErrMsg), {
                status: 429,
                code: rateInfo.isDailyQuotaExhausted ? 'DAILY_QUOTA_EXHAUSTED' : 'RATE_LIMITED',
                retryAfterSeconds: rateInfo.retryAfterSeconds,
                isDailyQuotaExhausted: rateInfo.isDailyQuotaExhausted
              });
              throw err;
            }
            const err = new GroqServiceError(this.sanitizeErrorMessage(rawErrMsg), {
              status: res.status,
              code: res.status === 401 || res.status === 403 ? 'AUTH_ERROR' : 'UPSTREAM_ERROR'
            });
            throw err;
          }

          const content = data?.choices?.[0]?.message?.content;
          if (!content || typeof content !== 'string') {
            throw new GroqServiceError('Groq returned an empty response', { status: 502, code: 'UPSTREAM_ERROR' });
          }

          this.modelCooldowns.delete(modelId);
          this.liveVerified = true;
          this.lastError = null;
          return content.trim();
        } catch (error) {
          lastError = error;
          const msg = this.sanitizeErrorMessage(error);
          const isModelMissing = error.status === 404 || /does not exist|not.*found|not have access|decommissioned/i.test(msg);
          const isJsonError = allowJsonFormat && (error.status === 400 || /failed to generate json|failed_generation|json_validate_failed/i.test(msg));
          const isRateLimited = error.status === 429 || error.isQuotaError || /rate limit/i.test(msg);

          if (isModelMissing) {
            if (modelId !== this.modelName) {
              this.unavailableModels.add(modelId);
            }
            continue;
          }

          if (isJsonError) {
            sawJsonFailure = true;
            allowJsonFormat = false;
            continue;
          }

          if (isRateLimited) {
            const isDaily = Boolean(error.isDailyQuotaExhausted);
            const waitSec = error.retryAfterSeconds ?? null;
            const cooldownSeconds = isDaily
              ? Math.max(waitSec || 600, 60)
              : Math.min(Math.max(waitSec || 2, 1), 120);

            this.modelCooldowns.set(modelId, {
              until: Date.now() + cooldownSeconds * 1000,
              reason: isDaily ? 'daily_quota' : 'rate_limit',
              retryAfterSeconds: waitSec || cooldownSeconds
            });

            lastRateLimitError = new GroqServiceError(msg, {
              status: 429,
              code: isDaily ? 'DAILY_QUOTA_EXHAUSTED' : 'RATE_LIMITED',
              retryAfterSeconds: waitSec || cooldownSeconds,
              isDailyQuotaExhausted: isDaily
            });

            if (!isDaily) {
              sawTemporaryRateLimit = true;
              if (waitSec !== null && (minTempWaitSeconds === null || waitSec < minTempWaitSeconds)) {
                minTempWaitSeconds = waitSec;
              }
            }
            // Try next eligible alternative model immediately without sleeping
            continue;
          }

          this.lastError = msg;
          console.error('Groq API error:', msg);
          throw new GroqServiceError(`Groq AI service error: ${msg}`, {
            status: error.status || 502,
            code: error.code || 'UPSTREAM_ERROR'
          });
        }
      }

      if (sawJsonFailure) {
        continue;
      }

      // Retry ONLY once when a temporary rate limit has a short bounded wait and an eligible cooldown model can recover
      if (!tempBackoffUsed && sawTemporaryRateLimit) {
        const waitSec = minTempWaitSeconds ?? 2;
        if (waitSec <= MAX_TEMP_BACKOFF_WAIT_SECONDS) {
          tempBackoffUsed = true;
          await new Promise((r) => setTimeout(r, waitSec * 1000));
          continue;
        }
      }

      break;
    }

    if (lastRateLimitError) {
      this.lastError = this.sanitizeErrorMessage(lastRateLimitError);
      console.error('Groq API quota/rate-limit error:', this.lastError);
      throw lastRateLimitError;
    }

    const safeMsg = this.sanitizeErrorMessage(lastError);
    this.lastError = safeMsg;
    console.error('Groq API error:', safeMsg);
    throw new GroqServiceError(`Groq AI service error: ${safeMsg}`, {
      status: lastError?.status || 502,
      code: lastError?.code || 'UPSTREAM_ERROR'
    });
  }

  /**
   * Repairs invalid JSON backslash escapes (such as LaTeX `\(`, `\frac`, `\times`) before parsing,
   * then normalizes escaped newlines cleanly without corrupting LaTeX commands like `\neq` or `\nu`.
   */
  repairJsonString(rawText) {
    const cleaned = String(rawText || '')
      .replace(/^```json?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    const candidate = (firstBrace !== -1 && lastBrace > firstBrace)
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned;

    const LATEX_F_T_R_B_N_RE = /^(?:frac|flat|forall|frown|times|text|textbf|textit|textrm|theta|tau|to|top|triangle|tan|right|rightarrow|rho|rangle|rceil|rfloor|beta|binom|bar|big|begin|bmatrix|boldsymbol|bullet|neq|ne|not|neg|nu|nabla|natural|newline|nmid|nsim|napprox|ncong|nequiv|nleq|ngeq|nless|ngtr|nsubseteq|nsupseteq|ni)\b/;
    const VALID_SINGLE_ESCAPES = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't']);

    let out = '';
    let inString = false;

    for (let i = 0; i < candidate.length; i++) {
      const ch = candidate[i];

      if (!inString) {
        if (ch === '"') inString = true;
        out += ch;
        continue;
      }

      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }

      if (ch === '\r') {
        if (candidate[i + 1] === '\n') i++;
        out += '\\n';
        continue;
      }

      if (ch === '\n') {
        out += '\\n';
        continue;
      }

      if (ch === '\\') {
        const next = candidate[i + 1];
        if (next === undefined) {
          out += '\\\\';
          continue;
        }
        if (next === '\\') {
          out += '\\\\';
          i++;
          continue;
        }
        if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(candidate.slice(i + 2, i + 6))) {
          out += candidate.slice(i, i + 6);
          i += 5;
          continue;
        }
        if (['f', 't', 'r', 'b', 'n'].includes(next)) {
          const rest = candidate.slice(i + 1);
          if (LATEX_F_T_R_B_N_RE.test(rest)) {
            out += '\\\\';
            continue;
          }
          out += `\\${next}`;
          i++;
          continue;
        }
        if (VALID_SINGLE_ESCAPES.has(next)) {
          out += `\\${next}`;
          i++;
          continue;
        }
        // Invalid JSON escape such as \(, \), \[, \], \d, \s, \c, \l, \p -> escape backslash
        out += '\\\\';
        continue;
      }

      out += ch;
    }

    return out;
  }

  normalizeEducationalText(rawText) {
    if (typeof rawText !== 'string') return '';
    let text = rawText;

    // Recover any control characters introduced before LaTeX commands by prior JSON escapes
    text = text
      .replace(/\f(?=(?:rac|lat|orall|rown)\b)/g, '\\f')
      .replace(/\t(?=(?:imes|ext|heta|au|o\b|op\b|riangle|an\b))/g, '\\t')
      .replace(/\r(?=(?:ight|ho|angle|ceil|floor))/g, '\\r')
      .replace(/\b(?=(?:eta|inom|ar\b|ig|egin|matrix|ullet))/g, '\\b');

    // Normalize CRLF
    text = text.replace(/\r\n/g, '\n');

    // Un-double accidental double backslashes before LaTeX delimiters or command names
    text = text
      .replace(/\\\\([()[\]{}])/g, '\\$1')
      .replace(/(?<!\\)\\\\([a-zA-Z]{2,})/g, '\\$1');

    // Convert unintended literal escaped newlines (`\n` or `\\n`) into real line breaks
    // without corrupting LaTeX commands like \neq, \nu, \nabla, \not, \neg, \newline, \natural.
    text = text.replace(/\\+r\\+n/g, '\n');
    text = text.replace(
      /\\+n(?!(?:eq|e\b|ot\b|eg\b|u\b|abla|atural|ewline|mid|sim|approx|cong|equiv|leq|geq|less|gtr|subset|supset|subseteq|supseteq|parallel|otin|i\b))/g,
      '\n'
    );

    return text.trim();
  }

  extractPartialJsonFields(rawText) {
    const cleaned = String(rawText || '')
      .replace(/^```json?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const extractStringField = (key) => {
      const m = cleaned.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 's'));
      if (!m) return '';
      return this.normalizeEducationalText(m[1].replace(/\\"/g, '"'));
    };

    const explanation = extractStringField('explanation');
    const everydayExample = extractStringField('everydayExample');
    const encouragement = extractStringField('encouragement');
    if (explanation) {
      return { explanation, everydayExample, encouragement };
    }
    return null;
  }

  async generateStructuredTeaching(taskPrompt, classLevel = 3, subject = 'Mathematics', language = 'English', conversationHistory = [], ragOptions = {}) {
    if (!this.isAvailable) {
      return null;
    }

    const ragUsed = Boolean(ragOptions && ragOptions.ragUsed);
    const systemPrompt = this.buildSystemPrompt(classLevel, subject, language, ragUsed);
    const structuredUserPrompt = `${taskPrompt}

Return ONLY valid JSON with these exact keys (all text values written in ${language}):
{
  "explanation": "clear, child-friendly main answer in ${language}",
  "everydayExample": "a relatable everyday-life example or short mini-story in ${language}",
  "encouragement": "a short warm encouraging closing line or follow-up question in ${language}"
}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...this.formatChatHistory(conversationHistory),
      { role: 'user', content: structuredUserPrompt }
    ];

    let text = await this.callChatCompletion(messages, { temperature: 0.7, jsonMode: true, maxTokens: 950 });
    const repairedJson = this.repairJsonString(text);

    try {
      const parsed = JSON.parse(repairedJson);
      if (parsed && typeof parsed.explanation === 'string') {
        return {
          explanation: this.normalizeEducationalText(parsed.explanation),
          everydayExample: this.normalizeEducationalText(parsed.everydayExample || ''),
          encouragement: this.normalizeEducationalText(parsed.encouragement || '')
        };
      }
    } catch {
      const partial = this.extractPartialJsonFields(text);
      if (partial) {
        return partial;
      }
      return {
        explanation: this.normalizeEducationalText(text.replace(/^```json?\s*/i, '').replace(/\s*```$/i, '')),
        everydayExample: '',
        encouragement: ''
      };
    }

    return {
      explanation: this.normalizeEducationalText(text),
      everydayExample: '',
      encouragement: ''
    };
  }

  async generateResponse(message, classLevel = 3, subject = 'Mathematics', language = 'English', conversationHistory = []) {
    const structured = await this.generateStructuredTeaching(message, classLevel, subject, language, conversationHistory);
    if (!structured) return null;
    return [structured.explanation, structured.everydayExample, structured.encouragement]
      .filter(Boolean)
      .join('\n\n');
  }

  async generateQuiz(topic, classLevel = 3, subject = 'Mathematics', language = 'English', count = 5) {
    if (!this.isAvailable) return null;

    const targetCount = Math.min(15, Math.max(1, Number(count) || 5));
    const systemPrompt = this.buildSystemPrompt(classLevel, subject, language);
    const prompt = `Create a fun quiz for a Class ${classLevel} student (age ${classLevel + 5}).
Topic: ${topic}
Subject: ${subject}
Language: ${language}

Generate exactly ${targetCount} multiple-choice questions entirely in ${language}.
Return ONLY valid JSON in this exact format:
{
  "quiz": [
    {
      "question": "question text in ${language}",
      "options": ["option A", "option B", "option C", "option D"],
      "correctAnswer": 0,
      "explanation": "brief child-friendly explanation in ${language}"
    }
  ]
}

Rules:
- Exactly ${targetCount} unique questions.
- Each question must have exactly 4 distinct options.
- correctAnswer must be an integer index: 0, 1, 2, or 3.
- Keep language simple and age-appropriate for Class ${classLevel}.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ];

    const maxTokens = Math.min(6000, Math.max(2400, targetCount * 420));
    let text = await this.callChatCompletion(messages, { temperature: 0.55, jsonMode: true, maxTokens });
    const parsed = JSON.parse(this.repairJsonString(text));

    if (!parsed || !Array.isArray(parsed.quiz) || parsed.quiz.length === 0) {
      throw new Error('Invalid quiz format returned by Groq');
    }

    const sanitizedQuiz = parsed.quiz.slice(0, targetCount).map((q) => ({
      question: this.normalizeEducationalText(String(q.question || '')),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map((o) => this.normalizeEducationalText(String(o))) : ['A', 'B', 'C', 'D'],
      correctAnswer: Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer <= 3 ? q.correctAnswer : 0,
      explanation: this.normalizeEducationalText(String(q.explanation || ''))
    }));

    return { quiz: sanitizedQuiz };
  }
}

module.exports = new GroqService();
