import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
});

export const chatWithAI = async (message, classLevel, subject, language, sessionId) => {
  const response = await api.post('/chat', { message, classLevel, subject, language, sessionId });
  return response.data;
};

export const generateQuiz = async (topic, classLevel, subject, language) => {
  const response = await api.post('/quiz/generate', { topic, classLevel, subject, language });
  return response.data;
};

export const evaluateAnswer = async (question, selectedAnswer, correctAnswer, explanation, language) => {
  const response = await api.post('/quiz/evaluate', { question, selectedAnswer, correctAnswer, explanation, language });
  return response.data;
};

export const getTopics = async (classLevel, subject) => {
  const response = await api.get('/topics', { params: { classLevel, subject } });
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

export const translateWithSarvam = async (text, sourceLanguage = 'auto', targetLanguage = 'Hindi') => {
  const response = await api.post('/translate', { text, sourceLanguage, targetLanguage });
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

export default api;
