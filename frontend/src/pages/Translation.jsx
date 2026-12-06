import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  Languages, ArrowLeftRight, Copy, Check, Trash2,
  Loader2, CheckCircle2, AlertCircle, Volume2, VolumeX, ScanSearch, RotateCw
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  translateWithSarvam,
  detectTextLanguage,
  sarvamTextToSpeech,
  isRequestCanceled
} from '../services/api';
import { playBase64Audio, speak, stopSpeaking, isSpeechSynthesisSupported } from '../utils/speechUtils';
import { normalizeMathAndMarkdown, mathTextToSpeech } from '../utils/mathTextUtils';
import { getTranslationStrings } from '../utils/translationLocalization';

const LANGUAGES = [
  { value: 'English', native: 'English' },
  { value: 'Hindi', native: 'हिन्दी' },
  { value: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { value: 'Odia', native: 'ଓଡ଼ିଆ' },
  { value: 'Bengali', native: 'বাংলা' },
  { value: 'Tamil', native: 'தமிழ்' },
  { value: 'Telugu', native: 'తెలుగు' },
  { value: 'Marathi', native: 'मराठी' }
];

const SAMPLE_PHRASES = [
  { label: 'Plants & Water (EN)', target: 'Hindi', text: 'Water helps plants grow strong and healthy.' },
  { label: 'Math Fractions (HI)', target: 'Punjabi', text: 'आधा का मतलब किसी चीज़ को दो बराबर हिस्सों में बाँटना है।' },
  { label: 'Sunlight Energy (EN)', target: 'Tamil', text: 'The sun gives us light and warmth every day.' }
];

const DETECT_DEBOUNCE_MS = 600;
const LIVE_TRANSLATE_DEBOUNCE_MS = 800;
const CONTROL_CHANGE_DELAY_MS = 40;
const MAX_DETECT_CACHE = 60;
const MAX_TRANSLATE_CACHE = 80;

const REHYPE_KATEX_OPTIONS = {
  strict: false,
  throwOnError: false,
  trust: false
};

function setBoundedCache(cacheMap, key, value, maxSize) {
  if (cacheMap.has(key)) {
    cacheMap.delete(key);
  } else if (cacheMap.size >= maxSize) {
    const oldest = cacheMap.keys().next().value;
    if (oldest !== undefined) cacheMap.delete(oldest);
  }
  cacheMap.set(key, value);
}

export default function Translation() {
  const { language, systemStatus } = useApp();
  const tr = getTranslationStrings(language);

  const [sourceLanguage, setSourceLanguage] = useState('auto');
  const [targetLanguage, setTargetLanguage] = useState(language && language !== 'English' ? language : 'Hindi');
  const [inputText, setInputText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [translationMeta, setTranslationMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState('');

  // Auto-detection state, cache, AbortControllers, and sequence guards
  const [detecting, setDetecting] = useState(false);
  const [detectionState, setDetectionState] = useState({ status: 'empty', detectedLanguage: null, method: null });

  const detectionCacheRef = useRef(new Map());
  const translationCacheRef = useRef(new Map());
  const inFlightDetectRef = useRef(null);
  const detectAbortRef = useRef(null);
  const translateAbortRef = useRef(null);
  const detectSeqRef = useRef(0);
  const translateSeqRef = useRef(0);
  const prevTriggerRef = useRef({
    trimmed: '',
    sourceLanguage: 'auto',
    targetLanguage: language && language !== 'English' ? language : 'Hindi',
    retryTick: 0
  });

  const latestInputRef = useRef(inputText);
  const latestSourceRef = useRef(sourceLanguage);
  latestInputRef.current = inputText;
  latestSourceRef.current = sourceLanguage;

  const sarvamConnected = Boolean(systemStatus?.sarvam?.connected);
  const getLocalizedLangLabel = (langKey) => tr.languageNames?.[langKey] || langKey;

  // Cleanup any active network requests or speech on unmount
  useEffect(() => () => {
    detectAbortRef.current?.abort();
    translateAbortRef.current?.abort();
    stopSpeaking();
  }, []);

  // Coordinate source language detection (600ms debounce) & immediate reset when input cleared
  useEffect(() => {
    const trimmed = inputText.trim();

    if (!trimmed) {
      detectAbortRef.current?.abort();
      translateAbortRef.current?.abort();
      inFlightDetectRef.current = null;
      detectSeqRef.current += 1;
      translateSeqRef.current += 1;
      prevTriggerRef.current = { trimmed: '', sourceLanguage, targetLanguage, retryTick };
      stopSpeaking();
      setIsSpeaking(false);
      setDetecting(false);
      setLoading(false);
      setDetectionState({ status: 'empty', detectedLanguage: null, method: null });
      setTranslatedText('');
      setTranslationMeta(null);
      setError('');
      setAudioError('');
      return undefined;
    }

    if (sourceLanguage !== 'auto') {
      detectAbortRef.current?.abort();
      inFlightDetectRef.current = null;
      detectSeqRef.current += 1;
      setDetecting(false);
      setDetectionState({ status: 'manual', detectedLanguage: null, method: null });
      return undefined;
    }

    const cacheKey = trimmed.slice(0, 1500);
    if (detectionCacheRef.current.has(cacheKey)) {
      detectAbortRef.current?.abort();
      detectSeqRef.current += 1;
      const cached = detectionCacheRef.current.get(cacheKey);
      setBoundedCache(detectionCacheRef.current, cacheKey, cached, MAX_DETECT_CACHE);
      setDetecting(false);
      setDetectionState(cached);
      return undefined;
    }

    setDetecting(true);
    const seq = ++detectSeqRef.current;

    const timer = setTimeout(() => {
      if (detectionCacheRef.current.has(cacheKey)) {
        const cached = detectionCacheRef.current.get(cacheKey);
        setDetecting(false);
        setDetectionState(cached);
        return;
      }

      detectAbortRef.current?.abort();
      const controller = new AbortController();
      detectAbortRef.current = controller;

      const detectPromise = (async () => {
        try {
          const res = await detectTextLanguage(trimmed, { signal: controller.signal });
          if (
            controller.signal.aborted ||
            seq !== detectSeqRef.current ||
            latestSourceRef.current !== 'auto' ||
            latestInputRef.current.trim() !== trimmed
          ) {
            return null;
          }

          if (res.success && res.data) {
            const nextState = {
              status: res.data.status || 'ambiguous',
              detectedLanguage: res.data.detectedLanguage || null,
              method: res.data.method || null
            };
            setBoundedCache(detectionCacheRef.current, cacheKey, nextState, MAX_DETECT_CACHE);
            setDetectionState(nextState);
            return nextState;
          }
          setDetectionState({ status: 'error', detectedLanguage: null, method: null });
          return null;
        } catch (err) {
          if (isRequestCanceled(err) || controller.signal.aborted) {
            return null;
          }
          if (seq === detectSeqRef.current && latestSourceRef.current === 'auto') {
            setDetectionState({ status: 'error', detectedLanguage: null, method: null });
          }
          return null;
        } finally {
          if (inFlightDetectRef.current?.key === cacheKey) {
            inFlightDetectRef.current = null;
          }
          if (seq === detectSeqRef.current && !controller.signal.aborted) {
            setDetecting(false);
          }
        }
      })();

      inFlightDetectRef.current = { key: cacheKey, promise: detectPromise };
    }, DETECT_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      detectAbortRef.current?.abort();
    };
  }, [inputText, sourceLanguage]);

  // Real-time automatic translation (800ms debounce after typing stops; coordinated with detection & cache)
  useEffect(() => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      return undefined;
    }

    const inputChanged = prevTriggerRef.current.trimmed !== trimmed;
    const isRetry = prevTriggerRef.current.retryTick !== retryTick;
    prevTriggerRef.current = { trimmed, sourceLanguage, targetLanguage, retryTick };

    const delayMs = inputChanged && !isRetry ? LIVE_TRANSLATE_DEBOUNCE_MS : CONTROL_CHANGE_DELAY_MS;
    const mySeq = ++translateSeqRef.current;

    // Cancel any previously running Sarvam call cleanly when input/languages change
    translateAbortRef.current?.abort();
    const transController = new AbortController();
    translateAbortRef.current = transController;

    const timer = setTimeout(async () => {
      if (mySeq !== translateSeqRef.current || transController.signal.aborted) return;

      setError('');
      setAudioError('');

      // 1. Resolve source language cleanly without duplicating in-flight detection API calls
      let effectiveSource = sourceLanguage;
      if (sourceLanguage === 'auto') {
        const detKey = trimmed.slice(0, 1500);
        if (detectionCacheRef.current.has(detKey)) {
          const cachedDet = detectionCacheRef.current.get(detKey);
          if (cachedDet?.detectedLanguage) {
            effectiveSource = cachedDet.detectedLanguage;
          }
        } else if (inFlightDetectRef.current?.key === detKey) {
          const joinedDet = await inFlightDetectRef.current.promise;
          if (mySeq !== translateSeqRef.current || transController.signal.aborted) return;
          if (joinedDet?.detectedLanguage) {
            effectiveSource = joinedDet.detectedLanguage;
          }
        } else {
          try {
            const detRes = await detectTextLanguage(trimmed, { signal: transController.signal });
            if (mySeq !== translateSeqRef.current || transController.signal.aborted) return;
            if (detRes.success && detRes.data) {
              const detObj = {
                status: detRes.data.status || 'ambiguous',
                detectedLanguage: detRes.data.detectedLanguage || null,
                method: detRes.data.method || null
              };
              setBoundedCache(detectionCacheRef.current, detKey, detObj, MAX_DETECT_CACHE);
              setDetectionState(detObj);
              setDetecting(false);
              if (detObj.detectedLanguage) {
                effectiveSource = detObj.detectedLanguage;
              }
            }
          } catch (err) {
            if (isRequestCanceled(err) || transController.signal.aborted) return;
            effectiveSource = 'auto';
          }
        }
      }

      if (mySeq !== translateSeqRef.current || transController.signal.aborted) return;

      // 2. Directly show original text without API call if detected/selected source matches target
      if (effectiveSource !== 'auto' && effectiveSource === targetLanguage) {
        stopSpeaking();
        setIsSpeaking(false);
        setLoading(false);
        setError('');
        setTranslatedText(inputText);
        setTranslationMeta({
          sameLanguage: true,
          language: effectiveSource
        });
        return;
      }

      // 3. Return cached translation immediately (keyed by text + resolved source + target)
      const cacheKey = `${effectiveSource}::${targetLanguage}::${trimmed}`;
      if (translationCacheRef.current.has(cacheKey)) {
        const cached = translationCacheRef.current.get(cacheKey);
        setBoundedCache(translationCacheRef.current, cacheKey, cached, MAX_TRANSLATE_CACHE);
        setLoading(false);
        setError('');
        setTranslatedText(cached.translatedText);
        setTranslationMeta(cached.meta);
        return;
      }

      // 4. Perform real-time Sarvam AI translation
      stopSpeaking();
      setIsSpeaking(false);
      setLoading(true);

      try {
        const res = await translateWithSarvam(trimmed, effectiveSource, targetLanguage, {
          signal: transController.signal
        });

        if (mySeq !== translateSeqRef.current || transController.signal.aborted) {
          return;
        }

        if (res.success && res.data && typeof res.data.translatedText === 'string') {
          const meta = {
            model: res.data.model,
            sourceLanguageCode: res.data.sourceLanguageCode,
            targetLanguageCode: res.data.targetLanguageCode,
            sameLanguage: false
          };
          setBoundedCache(
            translationCacheRef.current,
            cacheKey,
            { translatedText: res.data.translatedText, meta },
            MAX_TRANSLATE_CACHE
          );
          setTranslatedText(res.data.translatedText);
          setTranslationMeta(meta);
          setError('');
        } else {
          setError(res.error || tr.errors.translationFailed);
        }
      } catch (err) {
        if (isRequestCanceled(err) || transController.signal.aborted || mySeq !== translateSeqRef.current) {
          return;
        }
        const status = err?.response?.status;
        const errCode = err?.response?.data?.code;
        if (status === 429 || errCode === 'SARVAM_RATE_LIMITED') {
          setError(tr.errors.rateLimited);
        } else {
          setError(err?.response?.data?.error || err?.message || tr.errors.networkError);
        }
      } finally {
        if (mySeq === translateSeqRef.current && !transController.signal.aborted) {
          setLoading(false);
        }
      }
    }, delayMs);

    return () => {
      clearTimeout(timer);
      transController.abort();
    };
  }, [inputText, sourceLanguage, targetLanguage, retryTick]);

  const handleSourceChange = (nextSource) => {
    setError('');
    setSourceLanguage(nextSource);
  };

  const handleTargetChange = (nextTarget) => {
    setError('');
    setTargetLanguage(nextTarget);
  };

  const effectiveDetectedForSwap =
    sourceLanguage === 'auto' ? detectionState.detectedLanguage : sourceLanguage;
  const canSwap = Boolean(effectiveDetectedForSwap) && effectiveDetectedForSwap !== targetLanguage;

  const handleSwapLanguages = () => {
    if (!canSwap) return;
    stopSpeaking();
    setIsSpeaking(false);
    setError('');
    setAudioError('');
    setTranslationMeta(null);

    const prevSource = effectiveDetectedForSwap;
    const prevTarget = targetLanguage;
    setSourceLanguage(prevTarget);
    setTargetLanguage(prevSource);

    if (translatedText.trim() && !translationMeta?.sameLanguage) {
      setInputText(translatedText);
      setTranslatedText('');
    }
  };

  const handleRetry = () => {
    if (!inputText.trim() || loading) return;
    setError('');
    setRetryTick((prev) => prev + 1);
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
    detectAbortRef.current?.abort();
    translateAbortRef.current?.abort();
    inFlightDetectRef.current = null;
    detectSeqRef.current += 1;
    translateSeqRef.current += 1;
    setIsSpeaking(false);
    setLoadingAudio(false);
    setDetecting(false);
    setLoading(false);
    setInputText('');
    setTranslatedText('');
    setTranslationMeta(null);
    setDetectionState({ status: 'empty', detectedLanguage: null, method: null });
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
    const spokenOutput = mathTextToSpeech(translatedText, targetLanguage);
    if (sarvamConnected) {
      setLoadingAudio(true);
      try {
        const res = await sarvamTextToSpeech(spokenOutput, targetLanguage);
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
      setAudioError(tr.errors.ttsUnsupported);
      return;
    }
    const res = speak(spokenOutput, targetLanguage, {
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
    setSourceLanguage('auto');
    setTargetLanguage(sample.target);
    setInputText(sample.text);
    setTranslatedText('');
    setTranslationMeta(null);
    setError('');
    setAudioError('');
  };

  const localizedSourceLabel = sourceLanguage === 'auto' ? tr.autoDetectOption : getLocalizedLangLabel(sourceLanguage);
  const localizedTargetLabel = getLocalizedLangLabel(targetLanguage);
  const hasInput = inputText.trim().length > 0;
  const formattedOutputMarkdown = translatedText ? normalizeMathAndMarkdown(translatedText) : '';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header with Live Translation indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
              <Languages size={22} className="text-primary-500" /> {tr.title}
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 border border-primary-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{tr.liveBadge}</span>
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-1">{tr.subtitle}</p>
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
              ? tr.sarvamConnected(systemStatus.sarvam.models?.translation)
              : systemStatus.sarvam.status === 'error'
                ? tr.sarvamError
                : tr.sarvamNotConfigured}
          </span>
        )}
      </div>

      {/* Language Selectors + Swap */}
      <div className="card">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-3">
          <div>
            <label htmlFor="source-language" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
              {tr.sourceLanguageLabel}
            </label>
            <select
              id="source-language"
              value={sourceLanguage}
              onChange={(e) => handleSourceChange(e.target.value)}
              className="input-field py-2.5 text-sm font-medium"
            >
              <option value="auto">{tr.autoDetectOption}</option>
              {LANGUAGES.map((lang) => {
                const loc = getLocalizedLangLabel(lang.value);
                const optLabel = loc === lang.native ? loc : `${loc} (${lang.native})`;
                return (
                  <option key={lang.value} value={lang.value}>
                    {optLabel}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleSwapLanguages}
              disabled={!canSwap}
              className="p-2.5 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-100 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              title={tr.swapTooltip}
              aria-label={tr.swapTooltip}
            >
              <ArrowLeftRight size={18} />
            </button>
          </div>

          <div>
            <label htmlFor="target-language" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
              {tr.targetLanguageLabel}
            </label>
            <select
              id="target-language"
              value={targetLanguage}
              onChange={(e) => handleTargetChange(e.target.value)}
              className="input-field py-2.5 text-sm font-medium"
            >
              {LANGUAGES.map((lang) => {
                const loc = getLocalizedLangLabel(lang.value);
                const optLabel = loc === lang.native ? loc : `${loc} (${lang.native})`;
                return (
                  <option key={lang.value} value={lang.value}>
                    {optLabel}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Error + Optional Manual Retry / Translation Info Banners */}
      {error && (
        <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {hasInput && (
            <button
              type="button"
              onClick={handleRetry}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-300 text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50"
            >
              <RotateCw size={14} />
              <span>{tr.retryButton}</span>
            </button>
          )}
        </div>
      )}

      {translationMeta && translatedText && !error && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs text-emerald-700 flex items-center gap-2 font-medium">
          <CheckCircle2 size={16} className="flex-shrink-0" />
          <span>
            {translationMeta.sameLanguage
              ? tr.sameLanguageDirect(getLocalizedLangLabel(translationMeta.language))
              : tr.translatedViaLabel(translationMeta.model, translationMeta.sourceLanguageCode, translationMeta.targetLanguageCode)}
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
                {sourceLanguage === 'auto' ? tr.inputLabelAuto : tr.inputLabelLang(localizedSourceLabel)}
              </label>
              <span className="text-xs text-gray-400">{inputText.length} / 5000</span>
            </div>

            <textarea
              id="translation-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              maxLength={5000}
              rows={7}
              placeholder={sourceLanguage === 'auto' ? tr.inputPlaceholderAuto : tr.inputPlaceholderLang(localizedSourceLabel)}
              className="input-field resize-y min-h-[180px] text-sm leading-relaxed"
            />

            {/* Auto-Detected Language Status Below Textbox */}
            {sourceLanguage === 'auto' && hasInput && (
              <div className="min-h-[1.75rem] flex items-center">
                {detecting ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-primary-600 bg-primary-50 border border-primary-100 px-2.5 py-1 rounded-lg font-medium">
                    <Loader2 size={13} className="animate-spin" />
                    <span>{tr.detectingStatus}</span>
                  </span>
                ) : detectionState.status === 'detected' && detectionState.detectedLanguage ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg font-semibold">
                    <ScanSearch size={13} />
                    <span>{tr.detectedLabel(getLocalizedLangLabel(detectionState.detectedLanguage))}</span>
                  </span>
                ) : tr.detectionStates?.[detectionState.status] ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-medium">
                    <AlertCircle size={13} className="flex-shrink-0" />
                    <span>{tr.detectionStates[detectionState.status]}</span>
                  </span>
                ) : null}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-gray-400">
              {tr.liveAutoHint}
            </span>

            <div className="flex items-center gap-2">
              {error && hasInput && (
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={loading}
                  className="btn-primary inline-flex items-center gap-1.5 py-2 px-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RotateCw size={15} />
                  <span>{tr.retryButton}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClear}
                disabled={!inputText && !translatedText && !error}
                className="btn-secondary inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 size={16} />
                <span>{tr.clearButton}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Translated Output Card */}
        <div className="card flex flex-col justify-between space-y-4 bg-gradient-to-br from-white to-primary-50/30">
          <div className="space-y-2 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-700">
                  {tr.outputLabel(localizedTargetLabel)}
                </span>
                {loading && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 bg-primary-50 border border-primary-100 px-2 py-0.5 rounded-full animate-pulse">
                    <Loader2 size={12} className="animate-spin" />
                    <span>{tr.translatingStatus}</span>
                  </span>
                )}
              </div>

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
                  title={tr.listenButton}
                >
                  {loadingAudio ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : isSpeaking ? (
                    <VolumeX size={14} />
                  ) : (
                    <Volume2 size={14} />
                  )}
                  <span>{loadingAudio ? tr.loadingAudio : isSpeaking ? tr.stopButton : tr.listenButton}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!translatedText}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 hover:bg-primary-50 text-gray-600 hover:text-primary-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  title={tr.copyButton}
                >
                  {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                  <span>{copied ? tr.copiedButton : tr.copyButton}</span>
                </button>
              </div>
            </div>

            <div className="relative flex-1 min-h-[180px] rounded-xl border border-gray-200 bg-white p-4 text-sm leading-relaxed text-gray-800 break-words">
              {loading && !translatedText ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-10">
                  <Loader2 size={26} className="animate-spin text-primary-500 mb-2" />
                  <span>{tr.translatingStatus}</span>
                </div>
              ) : translatedText ? (
                <div className={`vidya-markdown whitespace-pre-wrap break-words [&_p+p]:mt-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 transition-opacity duration-150 ${loading ? 'opacity-60' : 'opacity-100'}`}>
                  <ReactMarkdown
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]}
                    skipHtml={true}
                  >
                    {formattedOutputMarkdown}
                  </ReactMarkdown>
                </div>
              ) : (
                <span className="text-gray-400">{tr.outputPlaceholder(localizedTargetLabel)}</span>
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
          {tr.sampleHeading}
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
