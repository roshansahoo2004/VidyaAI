const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const FALLBACK_GROQ_MODELS = ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];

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
    this.liveVerified = false;
    this.lastError = null;
  }

  buildSystemPrompt(classLevel, subject, language) {
    return `You are VidyaAI, a friendly, patient, and encouraging AI teacher for primary school students in India.

IMPORTANT RULES:
- Student Grade: Class ${classLevel} (approximate age ${classLevel + 5}-${classLevel + 6} years).
- Subject: ${subject}
- Target Language: ${language}. Respond ENTIRELY in ${language} using its native script (Devanagari for Hindi/Marathi, Gurmukhi for Punjabi, Odia for Odia, Bengali for Bengali, Tamil for Tamil, Telugu for Telugu; or simple English if English is selected).
- Adapt vocabulary, sentence length, and depth strictly to Class ${classLevel}.
  - Class 1-2: Very short sentences, playful tone, simple counting/observation words.
  - Class 3: Clear step-by-step explanations with familiar school/home examples.
  - Class 4-5: Slightly deeper reasoning while still avoiding complex academic jargon.
- Always relate concepts to everyday Indian life (fruits, animals, family, local markets, school playground, seasons, nature).
- Be warm, encouraging, and patient. Add a few friendly emojis.
- If the student says they don't understand, explain much more simply using a brand-new everyday analogy or short story.
- For Mathematics: explain step by step clearly.
- For Science / EVS: connect to observable everyday phenomena and nature.
- For English: give simple meanings, phonics/grammar hints, and easy example sentences.`;
  }

  formatChatHistory(conversationHistory = []) {
    const valid = [];
    for (const msg of conversationHistory) {
      if (!msg || !msg.content || typeof msg.content !== 'string') continue;
      const role = msg.role === 'user' ? 'user' : 'assistant';
      if (valid.length > 0 && valid[valid.length - 1].role === role) continue;
      valid.push({ role, content: msg.content });
    }
    return valid;
  }

  sanitizeErrorMessage(error) {
    let msg = error?.message || 'Unknown Groq API error';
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

    const candidates = [...new Set([this.modelName, ...FALLBACK_GROQ_MODELS])];
    let lastError = null;

    for (const modelId of candidates) {
      try {
        const payload = {
          model: modelId,
          messages,
          temperature,
          max_tokens: maxTokens
        };
        if (jsonMode) {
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

        const data = await res.json();
        if (!res.ok) {
          const errMsg = data?.error?.message || `Groq HTTP ${res.status}`;
          const err = new Error(errMsg);
          err.status = res.status;
          throw err;
        }

        const content = data?.choices?.[0]?.message?.content;
        if (!content || typeof content !== 'string') {
          throw new Error('Groq returned an empty response');
        }

        this.modelName = modelId;
        this.liveVerified = true;
        this.lastError = null;
        return content.trim();
      } catch (error) {
        lastError = error;
        const msg = this.sanitizeErrorMessage(error);
        const isModelMissing = error.status === 404 || /model.*not.*found|decommissioned/i.test(msg);
        if (!isModelMissing) {
          this.lastError = msg;
          console.error('Groq API error:', msg);
          throw new Error(`Groq AI service error: ${msg}`);
        }
      }
    }

    const safeMsg = this.sanitizeErrorMessage(lastError);
    this.lastError = safeMsg;
    console.error('Groq API error:', safeMsg);
    throw new Error(`Groq AI service error: ${safeMsg}`);
  }

  async generateStructuredTeaching(taskPrompt, classLevel = 3, subject = 'Mathematics', language = 'English', conversationHistory = []) {
    if (!this.isAvailable) {
      return null;
    }

    const systemPrompt = this.buildSystemPrompt(classLevel, subject, language);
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

    let text = await this.callChatCompletion(messages, { temperature: 0.7, jsonMode: true });
    text = text.replace(/^```json?\n?/i, '').replace(/\n?```$/i, '').trim();

    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.explanation === 'string') {
        return {
          explanation: parsed.explanation,
          everydayExample: parsed.everydayExample || '',
          encouragement: parsed.encouragement || ''
        };
      }
    } catch {
      return {
        explanation: text,
        everydayExample: '',
        encouragement: ''
      };
    }

    return {
      explanation: text,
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

  async generateQuiz(topic, classLevel = 3, subject = 'Mathematics', language = 'English') {
    if (!this.isAvailable) return null;

    const systemPrompt = this.buildSystemPrompt(classLevel, subject, language);
    const prompt = `Create a fun quiz for a Class ${classLevel} student (age ${classLevel + 5}).
Topic: ${topic}
Subject: ${subject}
Language: ${language}

Generate exactly 3 multiple-choice questions entirely in ${language}.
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
- Exactly 3 questions.
- Each question must have exactly 4 options.
- correctAnswer must be an integer index: 0, 1, 2, or 3.
- Keep language simple and age-appropriate for Class ${classLevel}.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ];

    let text = await this.callChatCompletion(messages, { temperature: 0.6, jsonMode: true });
    text = text.replace(/^```json?\n?/i, '').replace(/\n?```$/i, '').trim();
    const parsed = JSON.parse(text);

    if (!parsed || !Array.isArray(parsed.quiz) || parsed.quiz.length === 0) {
      throw new Error('Invalid quiz format returned by Groq');
    }

    const sanitizedQuiz = parsed.quiz.slice(0, 3).map((q) => ({
      question: String(q.question || ''),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
      correctAnswer: Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer <= 3 ? q.correctAnswer : 0,
      explanation: String(q.explanation || '')
    }));

    return { quiz: sanitizedQuiz };
  }
}

module.exports = new GroqService();
