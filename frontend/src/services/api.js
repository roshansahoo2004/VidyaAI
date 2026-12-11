import axios from 'axios';

export function resolveApiBaseUrl(rawUrl = import.meta.env?.VITE_API_BASE_URL) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return '/api';
  }
  return /\/api$/i.test(trimmed) ? trimmed : `${trimmed}/api`;
}

export const API_BASE = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE,
  timeout: 65000,
  headers: { 'Content-Type': 'application/json' }
});

export const chatWithAI = async (message, classLevel, subject, language, sessionId, extra = {}) => {
  const response = await api.post('/chat', { message, classLevel, subject, language, sessionId, ...extra });
  return response.data;
};

export const generateQuiz = async (topicOrConfig, classLevel, subject, language, options = {}) => {
  const payload =
    typeof topicOrConfig === 'object' && topicOrConfig !== null
      ? topicOrConfig
      : { topic: topicOrConfig, classLevel, subject, language };
  const response = await api.post(
    '/quiz/generate',
    payload,
    options?.signal ? { signal: options.signal } : undefined
  );
  return response.data;
};

export const generateQuizStream = async (payload, { onProgress, signal } = {}) => {
  const response = await fetch(`${API_BASE}/quiz/generate-stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal
  });

  // Fallback to non-streaming endpoint if proxy/server returned 404 or plain JSON
  if (response.status === 404) {
    return generateQuiz(payload, undefined, undefined, undefined, { signal });
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream')) {
    const json = await response.json().catch(() => ({}));
    if (!response.ok || json.success === false) {
      const err = new Error(json.error || `HTTP ${response.status}`);
      err.response = { status: response.status, data: json };
      throw err;
    }
    return json;
  }

  if (!response.body) {
    return generateQuiz(payload, undefined, undefined, undefined, { signal });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let completedResult = null;

  const processEventBlock = (block) => {
    const lines = block.split(/\r?\n/);
    let eventName = 'message';
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) return;
    const rawData = dataLines.join('\n');
    let parsed;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }

    if (eventName === 'progress' && typeof onProgress === 'function') {
      onProgress(parsed);
    } else if (eventName === 'complete') {
      completedResult = parsed;
    } else if (eventName === 'quiz_error') {
      const err = new Error(parsed.error || 'Quiz generation failed.');
      err.response = { status: parsed.status || 500, data: parsed };
      throw err;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || '';
    for (const part of parts) {
      if (part.trim()) processEventBlock(part);
    }
  }
  if (buffer.trim()) {
    processEventBlock(buffer);
  }

  if (!completedResult) {
    const err = new Error('Quiz stream ended unexpectedly.');
    err.response = { status: 500, data: { success: false, errorCode: 'AI_SERVICE_ERROR' } };
    throw err;
  }
  return completedResult;
};

export const evaluateAnswer = async (question, selectedAnswer, correctAnswer, explanation, language, extra = {}) => {
  const response = await api.post('/quiz/evaluate', {
    question,
    selectedAnswer,
    correctAnswer,
    explanation,
    language,
    ...extra
  });
  return response.data;
};

export const getChapters = async (classLevel, subject) => {
  const response = await api.get('/chapters', { params: { classLevel, subject } });
  return response.data;
};

export const getTopics = async (classLevel, subject, chapter = '') => {
  const response = await api.get('/topics', {
    params: chapter ? { classLevel, subject, chapter } : { classLevel, subject }
  });
  return response.data;
};

export const getConfig = async () => {
  const response = await api.get('/config');
  return response.data;
};

export const getSarvamStatus = async (refresh = false) => {
  const response = await api.get('/sarvam/status', { params: refresh ? { refresh: 'true' } : undefined });
  return response.data;
};

export const isRequestCanceled = (error) => (
  Boolean(axios.isCancel?.(error)) ||
  error?.code === 'ERR_CANCELED' ||
  error?.name === 'CanceledError' ||
  error?.name === 'AbortError'
);

export const translateWithSarvam = async (text, sourceLanguage = 'auto', targetLanguage = 'Hindi', options = {}) => {
  const response = await api.post(
    '/translate',
    { text, sourceLanguage, targetLanguage },
    options?.signal ? { signal: options.signal } : undefined
  );
  return response.data;
};

export const detectTextLanguage = async (text, options = {}) => {
  const response = await api.post(
    '/detect-language',
    { text },
    options?.signal ? { signal: options.signal } : undefined
  );
  return response.data;
};

export const sarvamTextToSpeech = async (text, language = 'English') => {
  const response = await api.post('/tts', { text, language });
  return response.data;
};

export const sarvamSpeechToText = async (audioBase64, mimeType, language = 'English') => {
  const response = await api.post('/stt', { audioBase64, mimeType, language });
  return response.data;
};

export const getSystemStatus = async () => {
  const response = await api.get('/status');
  return response.data;
};

export const getKnowledgeBaseStatus = async () => {
  const response = await api.get('/knowledge-base/status');
  return response.data;
};

export const getExplorerData = async (classLevel, subject, q = '') => {
  const params = { classLevel, subject };
  if (q && q.trim()) params.q = q.trim();
  const response = await api.get('/knowledge-base/explorer', { params });
  return response.data;
};

export const fetchChapterInsights = async (payload, options = {}) => {
  const response = await api.post(
    '/knowledge-base/chapter-insights',
    payload,
    options?.signal ? { signal: options.signal } : undefined
  );
  return response.data;
};

export default api;
