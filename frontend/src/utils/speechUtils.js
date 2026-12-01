// Language to BCP-47 locale mapping (Sarvam AI uses od-IN for Odia; browser Speech API often uses or-IN)
const LANGUAGE_LOCALES = {
  English: 'en-IN',
  Hindi: 'hi-IN',
  Bengali: 'bn-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Marathi: 'mr-IN',
  Odia: 'or-IN',
  Punjabi: 'pa-IN'
};

let activeAudioElement = null;
let activeAudioUrl = null;

export function getLocaleForLanguage(language) {
  return LANGUAGE_LOCALES[language] || 'en-IN';
}

export function isSpeechRecognitionSupported() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isAudioRecordingSupported() {
  return typeof window !== 'undefined' &&
    Boolean(navigator?.mediaDevices?.getUserMedia) &&
    typeof window.MediaRecorder !== 'undefined';
}

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function preloadVoices() {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices();
}

export function createSpeechRecognition(language) {
  if (!isSpeechRecognitionSupported()) return null;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  const recognition = new SpeechRecognition();
  recognition.lang = getLocaleForLanguage(language);
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  return recognition;
}

export function getAvailableVoicesForLanguage(language) {
  if (!isSpeechSynthesisSupported()) return [];
  const locale = getLocaleForLanguage(language).toLowerCase();
  const langCode = locale.split('-')[0];
  const voices = window.speechSynthesis.getVoices();

  return voices.filter((v) => {
    const vLang = (v.lang || '').toLowerCase();
    return vLang === locale || vLang.startsWith(`${langCode}-`) || vLang === langCode;
  });
}

export function getVoiceMatchInfo(language) {
  if (!isSpeechSynthesisSupported()) {
    return {
      supported: false,
      locale: getLocaleForLanguage(language),
      matchingVoices: [],
      matchedVoice: null,
      totalVoicesCount: 0
    };
  }

  const locale = getLocaleForLanguage(language);
  const allVoices = window.speechSynthesis.getVoices();
  const matchingVoices = getAvailableVoicesForLanguage(language);
  const exactVoice = matchingVoices.find((v) => v.lang.toLowerCase() === locale.toLowerCase());
  const matchedVoice = exactVoice || matchingVoices[0] || null;

  return {
    supported: true,
    locale,
    matchingVoices,
    matchedVoice,
    totalVoicesCount: allVoices.length
  };
}

export function stopActiveAudio() {
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    activeAudioElement = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
}

export function playBase64Audio(base64Data, mimeType = 'audio/wav', { onEnd, onError } = {}) {
  try {
    stopSpeaking();
    const binaryStr = atob(base64Data);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);

    activeAudioElement = audio;
    activeAudioUrl = url;

    audio.onended = () => {
      stopActiveAudio();
      if (onEnd) onEnd();
    };

    audio.onerror = () => {
      stopActiveAudio();
      if (onError) onError('Failed to play Sarvam TTS audio.');
      if (onEnd) onEnd();
    };

    audio.play().catch((err) => {
      stopActiveAudio();
      if (onError) onError(err?.message || 'Audio playback blocked by browser.');
      if (onEnd) onEnd();
    });

    return { started: true };
  } catch (err) {
    if (onError) onError(err?.message || 'Could not decode Sarvam audio.');
    return { started: false, error: err?.message || 'Audio decode error' };
  }
}

export function speak(text, language, { onEnd, onError } = {}) {
  if (!isSpeechSynthesisSupported()) {
    const msg = 'Text-to-speech is not supported in this browser.';
    if (onError) onError(msg);
    return { started: false, error: msg };
  }

  const { locale, matchingVoices, matchedVoice, totalVoicesCount } = getVoiceMatchInfo(language);

  if (matchingVoices.length === 0) {
    const msg =
      totalVoicesCount === 0
        ? `No speech voices are currently available in this browser for ${language} (${locale}).`
        : `No matching voice found for ${language} (${locale}) on this device. Please install a ${language} voice or configure Sarvam AI.`;
    if (onError) onError(msg);
    return { started: false, error: msg };
  }

  stopActiveAudio();
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = matchedVoice;
  utterance.lang = matchedVoice.lang || locale;
  utterance.rate = 0.92;
  utterance.pitch = 1.0;

  utterance.onend = () => {
    if (onEnd) onEnd();
  };

  utterance.onerror = (e) => {
    console.error('Speech synthesis error:', e);
    const errMsg = e.error === 'interrupted' || e.error === 'canceled'
      ? ''
      : `Could not play audio (${e.error || 'speech error'}).`;
    if (errMsg && onError) onError(errMsg);
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
  return { started: true, voiceName: matchedVoice.name };
}

export function stopSpeaking() {
  stopActiveAudio();
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result || '';
      const base64 = String(result).split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}
