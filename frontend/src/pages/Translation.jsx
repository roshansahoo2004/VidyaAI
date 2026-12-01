import React, { useState } from 'react';
import {
  Languages, ArrowLeftRight, Copy, Check, Trash2,
  Loader2, Sparkles, CheckCircle2, AlertCircle, Volume2, VolumeX
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { translateWithSarvam, sarvamTextToSpeech } from '../services/api';
import { playBase64Audio, speak, stopSpeaking, isSpeechSynthesisSupported } from '../utils/speechUtils';

const LANGUAGES = [
  { value: 'English', label: 'English' },
  { value: 'Hindi', label: 'Hindi (हिन्दी)' },
  { value: 'Punjabi', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { value: 'Odia', label: 'Odia (ଓଡ଼ିଆ)' },
  { value: 'Bengali', label: 'Bengali (বাংলা)' },
  { value: 'Tamil', label: 'Tamil (தமிழ்)' },
  { value: 'Telugu', label: 'Telugu (తెలుగు)' },
  { value: 'Marathi', label: 'Marathi (मराठी)' }
];

const SAMPLE_PHRASES = [
  { label: 'Plants & Water (EN)', source: 'English', target: 'Hindi', text: 'Water helps plants grow strong and healthy.' },
  { label: 'Math Fractions (HI)', source: 'Hindi', target: 'Punjabi', text: 'आधा का मतलब किसी चीज़ को दो बराबर हिस्सों में बाँटना है।' },
  { label: 'Sunlight Energy (EN)', source: 'English', target: 'Tamil', text: 'The sun gives us light and warmth every day.' }
];

export default function Translation() {
  const { language, systemStatus } = useApp();

  const [sourceLanguage, setSourceLanguage] = useState('English');
  const [targetLanguage, setTargetLanguage] = useState(language && language !== 'English' ? language : 'Hindi');
  const [inputText, setInputText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [translationMeta, setTranslationMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState('');

  const sarvamConnected = Boolean(systemStatus?.sarvam?.connected);

  const handleSourceChange = (nextSource) => {
    setError('');
    if (nextSource === targetLanguage) {
      setTargetLanguage(sourceLanguage);
    }
    setSourceLanguage(nextSource);
  };

  const handleTargetChange = (nextTarget) => {
    setError('');
    if (nextTarget === sourceLanguage) {
      setSourceLanguage(targetLanguage);
    }
    setTargetLanguage(nextTarget);
  };

  const handleSwapLanguages = () => {
    stopSpeaking();
    setIsSpeaking(false);
    setError('');
    setAudioError('');
    setTranslationMeta(null);

    const prevSource = sourceLanguage;
    const prevTarget = targetLanguage;
    setSourceLanguage(prevTarget);
    setTargetLanguage(prevSource);

    if (translatedText.trim()) {
      setInputText(translatedText);
      setTranslatedText('');
    }
  };

  const handleTranslate = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || loading) return;

    if (sourceLanguage === targetLanguage) {
      setError('Please select two different languages to translate.');
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);
    setLoading(true);
    setError('');
    setAudioError('');
    setTranslationMeta(null);

    try {
      const res = await translateWithSarvam(trimmed, sourceLanguage, targetLanguage);
      if (res.success && res.data && typeof res.data.translatedText === 'string') {
        setTranslatedText(res.data.translatedText);
        setTranslationMeta({
          model: res.data.model,
          sourceLanguageCode: res.data.sourceLanguageCode,
          targetLanguageCode: res.data.targetLanguageCode
        });
      } else {
        setError(res.error || 'Translation failed. Please try again.');
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message || 'Could not reach translation service.';
      setError(errMsg);
      setTranslatedText('');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!translatedText) return;
    navigator.clipboard.writeText(translatedText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleClear = () => {
    stopSpeaking();
    setIsSpeaking(false);
    setLoadingAudio(false);
    setInputText('');
    setTranslatedText('');
    setTranslationMeta(null);
    setError('');
    setAudioError('');
    setCopied(false);
  };

  const handleSpeakOutput = async () => {
    if (!translatedText) return;
    if (isSpeaking || loadingAudio) {
      stopSpeaking();
      setIsSpeaking(false);
      setLoadingAudio(false);
      return;
    }

    setAudioError('');
    if (sarvamConnected) {
      setLoadingAudio(true);
      try {
        const res = await sarvamTextToSpeech(translatedText, targetLanguage);
        setLoadingAudio(false);
        if (res.success && res.data?.audioBase64) {
          const played = playBase64Audio(res.data.audioBase64, res.data.mimeType, {
            onEnd: () => setIsSpeaking(false),
            onError: (msg) => {
              setAudioError(msg);
              setIsSpeaking(false);
            }
          });
          if (played.started) {
            setIsSpeaking(true);
            return;
          }
        }
      } catch {
        setLoadingAudio(false);
      }
    }

    if (!isSpeechSynthesisSupported()) {
      setAudioError('Text-to-speech is not supported in this browser.');
      return;
    }
    const res = speak(translatedText, targetLanguage, {
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setAudioError(msg);
        setIsSpeaking(false);
      }
    });
    if (res.started) {
      setIsSpeaking(true);
    } else if (res.error) {
      setAudioError(res.error);
    }
  };

  const handleSampleClick = (sample) => {
    stopSpeaking();
    setIsSpeaking(false);
    setSourceLanguage(sample.source);
    setTargetLanguage(sample.target);
    setInputText(sample.text);
    setTranslatedText('');
    setTranslationMeta(null);
    setError('');
    setAudioError('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
            <Languages size={22} className="text-primary-500" /> Translation
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Real-time mother-tongue translation across 8 Indian languages powered by Sarvam AI
          </p>
        </div>

        {systemStatus?.sarvam && (
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full self-start sm:self-auto ${
              sarvamConnected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : systemStatus.sarvam.status === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {sarvamConnected ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
            {sarvamConnected
              ? `Sarvam AI Connected (${systemStatus.sarvam.models?.translation || 'mayura:v1'})`
              : systemStatus.sarvam.status === 'error'
                ? 'Sarvam AI Error'
                : 'Sarvam AI Not Configured'}
          </span>
        )}
      </div>

      {/* Language Selectors + Swap */}
      <div className="card">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-3">
          <div>
            <label htmlFor="source-language" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
              Source Language
            </label>
            <select
              id="source-language"
              value={sourceLanguage}
              onChange={(e) => handleSourceChange(e.target.value)}
              className="input-field py-2.5 text-sm font-medium"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleSwapLanguages}
              className="p-2.5 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-100 transition-all active:scale-95"
              title="Swap source and target languages"
              aria-label="Swap source and target languages"
            >
              <ArrowLeftRight size={18} />
            </button>
          </div>

          <div>
            <label htmlFor="target-language" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
              Target Language
            </label>
            <select
              id="target-language"
              value={targetLanguage}
              onChange={(e) => handleTargetChange(e.target.value)}
              className="input-field py-2.5 text-sm font-medium"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.value} value={lang.value}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error / Success States */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 flex items-start gap-2">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {translationMeta && translatedText && !error && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-700 flex items-center gap-2 font-medium">
          <CheckCircle2 size={16} className="flex-shrink-0" />
          <span>
            Translated via Sarvam AI ({translationMeta.model}) · {translationMeta.sourceLanguageCode} → {translationMeta.targetLanguageCode}
          </span>
        </div>
      )}

      {/* Input & Output Panes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Source Text Card */}
        <div className="card flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="translation-input" className="text-sm font-semibold text-gray-700">
                Enter text in {sourceLanguage}
              </label>
              <span className="text-xs text-gray-400">{inputText.length} / 5000</span>
            </div>

            <textarea
              id="translation-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              maxLength={5000}
              rows={7}
              placeholder={`Type or paste text in ${sourceLanguage}...`}
              className="input-field resize-y min-h-[180px] text-sm leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTranslate}
              disabled={!inputText.trim() || loading}
              className="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              <span>{loading ? 'Translating...' : 'Translate'}</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={!inputText && !translatedText && !error}
              className="btn-secondary inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 size={16} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Translated Output Card */}
        <div className="card flex flex-col justify-between space-y-4 bg-gradient-to-br from-white to-primary-50/30">
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-gray-700">
                Translation in {targetLanguage}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSpeakOutput}
                  disabled={!translatedText || loading}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    isSpeaking || loadingAudio
                      ? 'bg-primary-100 text-primary-700'
                      : 'bg-gray-100 hover:bg-primary-50 text-gray-600 hover:text-primary-700'
                  }`}
                  title="Listen to translation"
                >
                  {loadingAudio ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : isSpeaking ? (
                    <VolumeX size={14} />
                  ) : (
                    <Volume2 size={14} />
                  )}
                  <span>{loadingAudio ? 'Loading...' : isSpeaking ? 'Stop' : 'Listen'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!translatedText}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 hover:bg-primary-50 text-gray-600 hover:text-primary-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Copy translation"
                >
                  {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[180px] rounded-xl border border-gray-200 bg-white p-4 text-sm leading-relaxed text-gray-800 whitespace-pre-wrap break-words">
              {loading ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-10">
                  <Loader2 size={26} className="animate-spin text-primary-500 mb-2" />
                  <span>Translating with Sarvam AI...</span>
                </div>
              ) : translatedText ? (
                translatedText
              ) : (
                <span className="text-gray-400">
                  Your {targetLanguage} translation will appear here.
                </span>
              )}
            </div>
          </div>

          {audioError && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg">
              {audioError}
            </p>
          )}
        </div>
      </div>

      {/* Quick Sample Phrases */}
      <div className="card">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2.5">
          Try a Sample Sentence
        </p>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PHRASES.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSampleClick(sample)}
              className="text-xs bg-primary-50 hover:bg-primary-100 text-primary-700 font-medium px-3 py-2 rounded-xl transition-colors text-left"
            >
              {sample.label}: “{sample.text}”
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
