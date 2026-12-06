import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  BookOpen, Search, Sparkles, ListChecks, ClipboardList, MessageCircle,
  Volume2, VolumeX, Loader2, X, FileText, ChevronDown, ChevronUp,
  Info, AlertTriangle, RefreshCw, Database
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getExplorerData, fetchChapterInsights, sarvamTextToSpeech, isRequestCanceled } from '../services/api';
import { getExplorerLocalization } from '../utils/explorerLocalization';
import { getUIStrings } from '../utils/uiLocalization';
import { SUPPORTED_LANGUAGES, formatAiServiceError } from '../utils/tutorLocalization';
import { normalizeMathAndMarkdown, mathTextToSpeech } from '../utils/mathTextUtils';
import { speak, stopSpeaking, playBase64Audio, isSpeechSynthesisSupported } from '../utils/speechUtils';

const SUBJECTS = ['Mathematics', 'Science', 'English', 'EVS'];

const MARKDOWN_COMPONENTS = {
  h1: ({ children }) => <h3 className="font-display font-bold text-base mt-3 mb-1.5 first:mt-0 text-gray-900">{children}</h3>,
  h2: ({ children }) => <h4 className="font-display font-bold text-sm mt-3 mb-1.5 first:mt-0 text-gray-900">{children}</h4>,
  h3: ({ children }) => <h5 className="font-display font-semibold text-sm mt-2.5 mb-1 first:mt-0 text-gray-900">{children}</h5>,
  h4: ({ children }) => <h6 className="font-semibold text-sm mt-2 mb-1 first:mt-0 text-gray-800">{children}</h6>,
  p: ({ children }) => <p className="mt-2 first:mt-0 leading-relaxed text-sm text-gray-700">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5 mt-2 space-y-1 text-sm text-gray-700">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mt-2 space-y-1 text-sm text-gray-700">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-3 border-primary-300 pl-3 my-2 text-gray-600 italic">{children}</blockquote>
  ),
  code: ({ inline, className, children }) => (
    inline
      ? <code className="bg-gray-100 text-gray-800 px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>
      : <pre className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 my-2 overflow-x-auto text-xs font-mono"><code className={className}>{children}</code></pre>
  )
};

const REHYPE_KATEX_OPTIONS = {
  strict: false,
  throwOnError: false,
  trust: false
};

export default function ChapterExplorer() {
  const {
    classLevel, setClassLevel,
    subject, setSubject,
    language, setLanguage,
    systemStatus,
    launchTutorForChapter,
    launchQuizForChapter,
    setCurrentPage
  } = useApp();

  const t = getExplorerLocalization(language);
  const ui = getUIStrings(language);
  const localizedSubjects = ui.dashboard?.subjects || {};

  const [searchQuery, setSearchQuery] = useState('');
  const [explorerData, setExplorerData] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  // On-demand chapter insights (Summary or Key Concepts)
  const [activeInsight, setActiveInsight] = useState(null); // { chapterObj, mode, data, error }
  const [loadingInsight, setLoadingInsight] = useState(false);
  const [showSources, setShowSources] = useState(false);

  // Voice playback for the active insight
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  const insightCacheRef = useRef(new Map());
  const insightAbortRef = useRef(null);

  useEffect(() => () => {
    stopSpeaking();
    insightAbortRef.current?.abort();
  }, []);

  const loadExplorer = useCallback(async () => {
    setLoadingList(true);
    setListError('');
    try {
      const res = await getExplorerData(classLevel, subject);
      if (res.success && res.data) {
        setExplorerData(res.data);
      } else {
        setListError(res.error || 'Failed to load chapters.');
      }
    } catch (err) {
      setListError(err.response?.data?.error || err.message || 'Failed to load chapters.');
    } finally {
      setLoadingList(false);
    }
  }, [classLevel, subject]);

  useEffect(() => {
    stopSpeaking();
    setIsSpeaking(false);
    setActiveInsight(null);
    setShowSources(false);
    setSearchQuery('');
    loadExplorer();
  }, [loadExplorer]);

  const filteredChapters = useMemo(() => {
    const list = explorerData?.chapters || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((ch) => (
      (ch.chapter || '').toLowerCase().includes(q) ||
      (ch.preview || '').toLowerCase().includes(q) ||
      (ch.sourceFile || '').toLowerCase().includes(q) ||
      String(ch.chapterNumber || '').includes(q)
    ));
  }, [explorerData, searchQuery]);

  const handleFetchInsight = async (chapterObj, mode) => {
    if (!chapterObj) return;

    stopSpeaking();
    setIsSpeaking(false);
    setVoiceError('');
    setShowSources(false);

    const cacheKey = `${classLevel}::${subject}::${chapterObj.chapter}::${language}::${mode}`;
    const cached = insightCacheRef.current.get(cacheKey);
    if (cached) {
      setLoadingInsight(false);
      setActiveInsight({ chapterObj, mode, data: cached, error: null });
      return;
    }

    insightAbortRef.current?.abort();
    const controller = new AbortController();
    insightAbortRef.current = controller;

    setLoadingInsight(true);
    setActiveInsight({ chapterObj, mode, data: null, error: null });

    try {
      const res = await fetchChapterInsights(
        {
          classLevel,
          subject,
          chapter: chapterObj.chapter,
          chapterNumber: chapterObj.chapterNumber || null,
          language,
          mode
        },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      if (res.success && res.data) {
        insightCacheRef.current.set(cacheKey, res.data);
        setActiveInsight({ chapterObj, mode, data: res.data, error: null });
      } else {
        setActiveInsight({
          chapterObj,
          mode,
          data: null,
          error: { response: { data: res } }
        });
      }
    } catch (err) {
      if (isRequestCanceled(err)) return;
      setActiveInsight({ chapterObj, mode, data: null, error: err });
    } finally {
      if (!controller.signal.aborted) {
        setLoadingInsight(false);
      }
    }
  };

  // Refresh active insight in newly selected language if open
  useEffect(() => {
    if (activeInsight?.chapterObj && activeInsight?.mode && activeInsight.data?.language !== language && !loadingInsight) {
      handleFetchInsight(activeInsight.chapterObj, activeInsight.mode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const speakBrowserFallback = (cleanText) => {
    if (!isSpeechSynthesisSupported()) {
      setVoiceError('Text-to-speech is not supported in this browser.');
      setIsSpeaking(false);
      return;
    }
    const res = speak(cleanText, language, {
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => {
        setVoiceError(msg);
        setIsSpeaking(false);
      }
    });
    if (res.started) setIsSpeaking(true);
    else if (res.error) setVoiceError(res.error);
  };

  const handleListenInsight = async () => {
    if (isSpeaking || loadingAudio) {
      stopSpeaking();
      setIsSpeaking(false);
      setLoadingAudio(false);
      return;
    }

    const rawText = activeInsight?.data?.content;
    if (!rawText) return;

    setVoiceError('');
    const cleanText = mathTextToSpeech(rawText, language);

    if (systemStatus?.sarvam?.connected) {
      setLoadingAudio(true);
      try {
        const res = await sarvamTextToSpeech(cleanText, language);
        setLoadingAudio(false);
        if (res.success && res.data?.audioBase64) {
          const playRes = playBase64Audio(res.data.audioBase64, res.data.mimeType, {
            onEnd: () => setIsSpeaking(false),
            onError: (msg) => {
              setVoiceError(msg);
              setIsSpeaking(false);
            }
          });
          if (playRes.started) {
            setIsSpeaking(true);
            return;
          }
        }
      } catch (err) {
        setLoadingAudio(false);
        if (isSpeechSynthesisSupported()) {
          speakBrowserFallback(cleanText);
          return;
        }
        setVoiceError(err.response?.data?.error || 'Sarvam TTS unavailable.');
        return;
      }
    }

    speakBrowserFallback(cleanText);
  };

  const renderedInsightMarkdown = useMemo(
    () => (activeInsight?.data?.content ? normalizeMathAndMarkdown(activeInsight.data.content) : ''),
    [activeInsight?.data?.content]
  );

  const formattedInsightError = activeInsight?.error
    ? formatAiServiceError(activeInsight.error, language)
    : null;

  const stats = explorerData?.stats;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-2xl text-gray-800 flex items-center gap-2.5">
            <BookOpen size={24} className="text-primary-600" />
            <span>{t.title}</span>
          </h2>
          <p className="text-sm text-gray-500 mt-1">{t.subtitle}</p>
        </div>

        {stats && (
          <div className="inline-flex items-center gap-2 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium self-start">
            <Database size={14} className="flex-shrink-0" />
            <span>{t.statsSummary(stats.indexedBooks, stats.indexedDocuments, stats.indexedChunks)}</span>
          </div>
        )}
      </div>

      {/* Filters Bar */}
      <div className="card space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">{t.classLabel}</label>
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(Number(e.target.value))}
              className="w-full text-sm font-medium bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 outline-none focus:border-primary-400 focus:bg-white transition-colors"
            >
              {[1, 2, 3, 4, 5].map((c) => (
                <option key={c} value={c}>
                  {ui.dashboard?.classLabel ? ui.dashboard.classLabel(c) : `Class ${c}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">{t.subjectLabel}</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full text-sm font-medium bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 outline-none focus:border-primary-400 focus:bg-white transition-colors"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>{localizedSubjects[s] || s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">{t.languageLabel}</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full text-sm font-medium bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 outline-none focus:border-primary-400 focus:bg-white transition-colors"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-primary-400 focus:bg-white transition-colors"
            />
          </div>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="btn-secondary text-xs py-2.5 px-3"
            >
              {t.clearSearch}
            </button>
          )}
        </div>

        {/* Book Header / Science Mapped Disclosure */}
        {explorerData?.hasNcertCoverage && explorerData?.book && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-gray-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-gray-800">{explorerData.book}</span>
              {explorerData.isMappedScience && (
                <span className="text-xs bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-0.5 rounded-full font-semibold">
                  {t.scienceMappedBadge}
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-primary-700 bg-primary-50 px-2.5 py-1 rounded-full self-start sm:self-auto">
              {t.chaptersFound(filteredChapters.length)}
            </span>
          </div>
        )}

        {explorerData?.isMappedScience && (
          <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-3 text-xs text-teal-900 flex items-start gap-2">
            <Info size={16} className="text-teal-600 flex-shrink-0 mt-0.5" />
            <p className="leading-relaxed">{t.scienceMappedNote(explorerData.book)}</p>
          </div>
        )}
      </div>

      {/* On-Demand Insight Drawer (Summary or Key Concepts) */}
      {activeInsight && (
        <div className="card border-2 border-primary-200 bg-gradient-to-br from-white to-primary-50/20 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold bg-primary-100 text-primary-700 px-2.5 py-0.5 rounded-full">
                  {activeInsight.mode === 'concepts' ? t.conceptsPanelTitle : t.summaryPanelTitle}
                </span>
                {activeInsight.data && !activeInsight.data.isDemo && activeInsight.data.ragUsed && (
                  <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg font-medium">
                    {t.groundedBadge}
                  </span>
                )}
                {activeInsight.data?.isDemo && (
                  <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-lg font-medium">
                    {t.demoBadge}
                  </span>
                )}
                {activeInsight.data?.cached && (
                  <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-lg">
                    {t.cachedBadge}
                  </span>
                )}
              </div>
              <h3 className="font-display font-bold text-lg text-gray-900 mt-1.5">
                {activeInsight.chapterObj?.chapter}
              </h3>
              {explorerData?.book && (
                <p className="text-xs text-gray-500">
                  {explorerData.book} · {ui.dashboard?.classLabel ? ui.dashboard.classLabel(classLevel) : `Class ${classLevel}`} · {language}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {activeInsight.data?.content && (
                <button
                  type="button"
                  onClick={handleListenInsight}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    isSpeaking || loadingAudio
                      ? 'bg-primary-100 text-primary-700 border-primary-300'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {loadingAudio ? <Loader2 size={14} className="animate-spin" /> : (isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />)}
                  <span>{isSpeaking ? t.stopBtn : t.listenBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  insightAbortRef.current?.abort();
                  setActiveInsight(null);
                }}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                aria-label={t.closePanel}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {voiceError && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {voiceError}
            </p>
          )}

          {loadingInsight && (
            <div className="flex items-center gap-3 py-6 justify-center text-sm text-primary-700">
              <Loader2 size={20} className="animate-spin" />
              <span>{t.loadingInsights(activeInsight.mode)}</span>
            </div>
          )}

          {!loadingInsight && formattedInsightError && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-amber-900">
                <AlertTriangle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">{formattedInsightError.message}</p>
                  {formattedInsightError.waitHint && (
                    <p className="text-xs opacity-80 mt-0.5">{formattedInsightError.waitHint}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleFetchInsight(activeInsight.chapterObj, activeInsight.mode)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700"
              >
                <RefreshCw size={13} />
                <span>{formattedInsightError.retryLabel || t.retryBtn}</span>
              </button>
            </div>
          )}

          {!loadingInsight && activeInsight.data?.content && (
            <>
              <div className="vidya-markdown break-words">
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]}
                  components={MARKDOWN_COMPONENTS}
                  skipHtml={true}
                >
                  {renderedInsightMarkdown}
                </ReactMarkdown>
              </div>

              {Array.isArray(activeInsight.data.sources) && activeInsight.data.sources.length > 0 && (
                <div className="pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowSources((prev) => !prev)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-emerald-700 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <FileText size={14} />
                      {t.sourcesLabel} ({activeInsight.data.sources.length})
                    </span>
                    {showSources ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {showSources && (
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeInsight.data.sources.map((src, idx) => (
                        <div key={src.id || idx} className="text-xs bg-emerald-50/40 border border-emerald-100 rounded-xl p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-gray-800 truncate">{src.book}</span>
                            <span className="text-[11px] bg-white text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-md font-medium flex-shrink-0">
                              Class {src.classLevel} · {src.subject} · Page {src.page}
                            </span>
                          </div>
                          {src.excerpt && (
                            <p className="text-[11px] text-gray-600 leading-relaxed bg-white/80 rounded-lg p-2 border border-gray-100">
                              “{src.excerpt}”
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Main Content */}
      {loadingList ? (
        <div className="card flex flex-col items-center justify-center py-12 gap-3 text-gray-500">
          <Loader2 size={28} className="animate-spin text-primary-600" />
          <p className="text-sm">{t.loadingExplorer}</p>
        </div>
      ) : listError ? (
        <div className="card bg-red-50 border border-red-200 text-red-800 flex items-center justify-between gap-3">
          <span className="text-sm">{listError}</span>
          <button type="button" onClick={loadExplorer} className="btn-secondary text-xs py-1.5 px-3">
            {t.retryBtn}
          </button>
        </div>
      ) : !explorerData?.hasNcertCoverage ? (
        <div className="card bg-gradient-to-br from-slate-50 to-white border border-slate-200 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
              <Info size={20} />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-gray-800">{t.noCoverageTitle}</h3>
              <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                {t.noCoverageBody(classLevel, localizedSubjects[subject] || subject)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCurrentPage('tutor')}
              className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5"
            >
              <MessageCircle size={14} />
              <span>{t.openGeneralTutor}</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage('quiz')}
              className="btn-secondary text-xs py-2 px-4 inline-flex items-center gap-1.5"
            >
              <ClipboardList size={14} />
              <span>{t.openGeneralQuiz}</span>
            </button>
          </div>
        </div>
      ) : filteredChapters.length === 0 ? (
        <div className="card text-center py-10 text-sm text-gray-500">
          {t.noSearchMatches}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredChapters.map((ch) => (
            <div
              key={`${ch.book}-${ch.chapter}-${ch.sourceFile}`}
              className="card border border-gray-100 hover:border-primary-200 transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold bg-primary-50 text-primary-700 px-2.5 py-0.5 rounded-full">
                    {t.chapterBadge(ch.chapterNumber)}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <span>{t.pagesLabel(ch.pageCount || ch.indexedPages?.length || 0, ch.pageRange)}</span>
                    <span>·</span>
                    <span>{t.chunksLabel(ch.chunkCount)}</span>
                  </div>
                </div>

                <h3 className="font-display font-bold text-base text-gray-900 leading-snug">
                  {ch.chapter}
                </h3>

                {ch.preview && (
                  <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                    {ch.preview}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-gray-50">
                <button
                  type="button"
                  onClick={() => launchTutorForChapter({
                    classLevel,
                    subject,
                    chapter: ch.chapter,
                    chapterNumber: ch.chapterNumber,
                    prompt: t.explainPrompt(explorerData.book, ch.chapter, classLevel, localizedSubjects[subject] || subject)
                  })}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-primary-600 text-white hover:bg-primary-700 px-2.5 py-1.5 rounded-xl transition-colors"
                >
                  <Sparkles size={12} />
                  <span>{t.explainBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFetchInsight(ch, 'summary')}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 rounded-xl transition-colors"
                >
                  <BookOpen size={12} />
                  <span>{t.summaryBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFetchInsight(ch, 'concepts')}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-xl transition-colors"
                >
                  <ListChecks size={12} />
                  <span>{t.conceptsBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => launchQuizForChapter({
                    classLevel,
                    subject,
                    chapter: ch.chapter,
                    chapterNumber: ch.chapterNumber,
                    topic: ch.chapter.replace(/^Chapter\s+\d+\s*:\s*/i, '').trim(),
                    quizMode: 'ncert'
                  })}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 px-2.5 py-1.5 rounded-xl transition-colors"
                >
                  <ClipboardList size={12} />
                  <span>{t.quizBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => launchTutorForChapter({
                    classLevel,
                    subject,
                    chapter: ch.chapter,
                    chapterNumber: ch.chapterNumber,
                    prompt: ''
                  })}
                  className="inline-flex items-center gap-1 text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 px-2.5 py-1.5 rounded-xl transition-colors"
                >
                  <MessageCircle size={12} />
                  <span>{t.askQuestionBtn}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
