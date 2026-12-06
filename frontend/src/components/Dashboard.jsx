import React, { useState, useEffect } from 'react';
import {
  BookOpen, Calculator, FlaskConical, Leaf, Languages,
  Sparkles, GraduationCap, ArrowRight, Star, Bot, Send,
  Database, ChevronDown, ChevronUp, CheckCircle2
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getTopics, getKnowledgeBaseStatus } from '../services/api';
import {
  SUPPORTED_LANGUAGES,
  NATIVE_LANGUAGE_LABELS,
  getUIStrings
} from '../utils/uiLocalization';
import { getLocalizedTopic } from '../utils/topicLocalization';

const CLASS_EMOJIS = { 1: '🌱', 2: '🌿', 3: '🌳', 4: '🌲', 5: '🏔️' };
const SUBJECT_CONFIG = {
  Mathematics: { icon: Calculator, bg: 'bg-blue-50', text: 'text-blue-700' },
  Science: { icon: FlaskConical, bg: 'bg-green-50', text: 'text-green-700' },
  English: { icon: BookOpen, bg: 'bg-orange-50', text: 'text-orange-700' },
  EVS: { icon: Leaf, bg: 'bg-emerald-50', text: 'text-emerald-700' },
};

function Dashboard() {
  const {
    classLevel, setClassLevel,
    subject, setSubject,
    language, setLanguage,
    setCurrentPage, launchTutorWithPrompt,
    systemStatus
  } = useApp();

  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [quickQuestion, setQuickQuestion] = useState('');
  const [kbStatus, setKbStatus] = useState(null);
  const [showKbBooks, setShowKbBooks] = useState(false);

  const ui = getUIStrings(language);
  const d = ui.dashboard;
  const localizedSubjectName = d.subjects[subject] || subject;
  const localizedClassText = d.classLabel(classLevel);
  const nativeLanguageLabel = NATIVE_LANGUAGE_LABELS[language] || language;
  const activeKb = kbStatus || systemStatus?.knowledgeBase || null;

  useEffect(() => {
    let cancelled = false;
    async function fetchKb() {
      try {
        const res = await getKnowledgeBaseStatus();
        if (!cancelled && res.success && res.data) {
          setKbStatus(res.data);
        }
      } catch {
        // Ignore; systemStatus.knowledgeBase remains fallback
      }
    }
    fetchKb();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    async function fetchTopics() {
      setLoading(true);
      try {
        const res = await getTopics(classLevel, subject);
        setTopics(res.data.topics);
      } catch (err) {
        console.error('Failed to fetch topics:', err);
        setTopics(['Addition', 'Subtraction', 'Shapes', 'Counting', 'Patterns']);
      }
      setLoading(false);
    }
    fetchTopics();
  }, [classLevel, subject]);

  const handleQuickAsk = (e) => {
    e.preventDefault();
    const q = quickQuestion.trim();
    if (!q) return;
    setQuickQuestion('');
    launchTutorWithPrompt(q);
  };

  const handleTopicClick = (topic) => {
    launchTutorWithPrompt(`Explain "${topic}" simply for Class ${classLevel} ${subject} with an everyday example.`);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-primary-600 via-primary-500 to-accent-500 rounded-2xl p-6 sm:p-8 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-1/2 w-32 h-32 bg-white/5 rounded-full translate-y-1/2" />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Sparkles size={18} className="text-yellow-300 flex-shrink-0" />
              <span className="text-sm font-medium text-primary-100">
                {d.heroEyebrow}
              </span>
              {systemStatus && (
                <>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                    systemStatus.aiMode === 'live'
                      ? 'bg-emerald-400/20 text-emerald-100 border border-emerald-200/30'
                      : systemStatus.aiMode === 'error'
                        ? 'bg-red-400/20 text-red-100 border border-red-200/30'
                        : 'bg-amber-400/20 text-amber-100 border border-amber-200/30'
                  }`}>
                    {systemStatus.aiMode === 'live'
                      ? d.statusBadges.liveAi
                      : systemStatus.aiMode === 'error'
                        ? d.statusBadges.groqError
                        : d.statusBadges.demoMode}
                  </span>
                  {systemStatus.sarvam && (
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                      systemStatus.sarvam.connected
                        ? 'bg-emerald-400/20 text-emerald-100 border border-emerald-200/30'
                        : systemStatus.sarvam.status === 'error'
                          ? 'bg-red-400/20 text-red-100 border border-red-200/30'
                          : 'bg-white/15 text-white border border-white/25'
                    }`}>
                      {systemStatus.sarvam.connected
                        ? d.statusBadges.sarvamConnected
                        : systemStatus.sarvam.status === 'error'
                          ? d.statusBadges.sarvamError
                          : d.statusBadges.sarvamNotConfigured}
                    </span>
                  )}
                </>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold mb-2">{d.heroWelcome} 🎓</h2>
            <p className="text-primary-100 text-base sm:text-lg max-w-xl leading-relaxed">
              {d.heroSubtitle}
            </p>
            <div className="flex flex-wrap gap-3 mt-4">
              <button
                onClick={() => setCurrentPage('tutor')}
                className="bg-white text-primary-700 font-semibold py-2.5 px-5 rounded-xl hover:bg-primary-50 transition-all inline-flex items-center gap-2 shadow-sm"
              >
                <span>{d.openTutorBtn}</span>
                <ArrowRight size={18} />
              </button>
              <button
                onClick={() => setCurrentPage('quiz')}
                className="bg-white/15 hover:bg-white/25 text-white font-semibold py-2.5 px-5 rounded-xl transition-all"
              >
                {d.takeQuizBtn}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Friendly AI Teacher Interface Card */}
      <div className="card bg-gradient-to-r from-primary-50/70 via-white to-accent-50/70 border-primary-100">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="flex items-start gap-3 flex-1">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center shadow-sm flex-shrink-0">
              <Bot className="text-white" size={24} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display font-bold text-gray-800">{d.teacherCardTitle}</h3>
                <span className="text-xs bg-primary-100 text-primary-700 px-2.5 py-0.5 rounded-full font-semibold">
                  {localizedClassText} · {localizedSubjectName} · {nativeLanguageLabel}
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                {d.teacherGreeting}
              </p>
            </div>
          </div>

          <form onSubmit={handleQuickAsk} className="flex gap-2 w-full md:w-96">
            <input
              type="text"
              value={quickQuestion}
              onChange={(e) => setQuickQuestion(e.target.value)}
              placeholder={d.askPlaceholder(localizedSubjectName)}
              className="input-field py-2.5 text-sm flex-1 min-w-0"
            />
            <button
              type="submit"
              disabled={!quickQuestion.trim()}
              className="btn-primary py-2.5 px-4 flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={16} />
              <span>{d.askButton}</span>
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Class Selection */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap size={20} className="text-primary-600 flex-shrink-0" />
            <h3 className="font-display font-bold text-gray-800">{d.selectClass}</h3>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((c) => (
              <button
                key={c}
                onClick={() => setClassLevel(c)}
                className={`
                  flex flex-col items-center justify-center py-3 px-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all text-center
                  ${classLevel === c
                    ? 'bg-primary-100 text-primary-700 ring-2 ring-primary-300 shadow-sm'
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                  }
                `}
              >
                <span className="text-lg mb-1">{CLASS_EMOJIS[c]}</span>
                <span className="leading-tight break-words">{d.classLabel(c)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Subject Selection */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen size={20} className="text-primary-600 flex-shrink-0" />
            <h3 className="font-display font-bold text-gray-800">{d.selectSubject}</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(SUBJECT_CONFIG).map(([subj, config]) => {
              const Icon = config.icon;
              const isActive = subject === subj;
              return (
                <button
                  key={subj}
                  onClick={() => setSubject(subj)}
                  className={`
                    flex items-center gap-2 py-3 px-3 rounded-xl text-sm font-semibold transition-all text-left
                    ${isActive
                      ? `${config.bg} ${config.text} ring-2 ring-current/20 shadow-sm`
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                    }
                  `}
                >
                  <Icon size={18} className="flex-shrink-0" />
                  <span className="leading-snug break-words">{d.subjects[subj] || subj}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Language Selection */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Languages size={20} className="text-primary-600 flex-shrink-0" />
            <h3 className="font-display font-bold text-gray-800">{d.selectLanguage}</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const nativeLabel = NATIVE_LANGUAGE_LABELS[lang] || lang;
              const localizedLangName = d.languageNames[lang] || lang;
              return (
                <button
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={`
                    py-2.5 px-3 rounded-xl text-sm font-medium transition-all text-left
                    ${language === lang
                      ? 'bg-primary-100 text-primary-700 ring-2 ring-primary-300 shadow-sm'
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                    }
                  `}
                >
                  <div className="font-semibold leading-snug">{nativeLabel}</div>
                  {nativeLabel !== localizedLangName && (
                    <div className="text-xs opacity-70 leading-snug">{localizedLangName}</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Topics */}
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Star size={20} className="text-yellow-500 flex-shrink-0" />
            <h3 className="font-display font-bold text-gray-800">
              {d.topicsHeading(localizedClassText, localizedSubjectName)}
            </h3>
          </div>
          <span className="text-xs bg-primary-50 text-primary-600 px-3 py-1 rounded-full font-medium">
            {nativeLanguageLabel}
          </span>
        </div>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-8 gap-2">
            <div className="w-8 h-8 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            <span className="text-xs text-gray-400">{d.loadingTopics}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {topics.map((topic, i) => (
              <button
                key={i}
                onClick={() => handleTopicClick(topic)}
                className="group bg-gradient-to-br from-gray-50 to-white border border-gray-100 rounded-xl p-4 text-left hover:shadow-md hover:border-primary-200 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="text-2xl mb-2">{['📐', '🔬', '📖', '🌍', '✏️'][i % 5]}</div>
                  <p className="text-sm font-semibold text-gray-700 group-hover:text-primary-700 transition-colors leading-snug break-words">
                    {getLocalizedTopic(topic, language)}
                  </p>
                </div>
                <p className="text-xs text-gray-400 mt-2 flex items-center gap-1">
                  <span>{d.tapToLearn}</span>
                  <ArrowRight size={12} className="flex-shrink-0" />
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* NCERT Knowledge Base (RAG) */}
      {d.knowledgeBase && (
        <div className="card">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <Database size={18} />
              </div>
              <div>
                <h3 className="font-display font-bold text-gray-800">{d.knowledgeBase.title}</h3>
                <p className="text-xs text-gray-500">{d.knowledgeBase.subtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeKb?.embeddingModel && (
                <span className="text-[11px] bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full font-mono">
                  {activeKb.embeddingModel}
                </span>
              )}
              <span
                className={`text-xs px-3 py-1 rounded-full font-semibold inline-flex items-center gap-1.5 ${
                  activeKb?.ragAvailable
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                <CheckCircle2 size={13} />
                {activeKb?.ragAvailable ? d.knowledgeBase.statusReady : d.knowledgeBase.statusNotReady}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
            <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-3">
              <p className="text-xs text-gray-500">{d.knowledgeBase.booksLabel}</p>
              <p className="text-xl font-bold text-emerald-800 mt-0.5">{activeKb?.indexedBooks ?? 0}</p>
            </div>
            <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-3">
              <p className="text-xs text-gray-500">{d.knowledgeBase.docsLabel}</p>
              <p className="text-xl font-bold text-blue-800 mt-0.5">{activeKb?.indexedDocuments ?? 0}</p>
            </div>
            <div className="bg-purple-50/60 border border-purple-100 rounded-xl p-3">
              <p className="text-xs text-gray-500">{d.knowledgeBase.chunksLabel}</p>
              <p className="text-xl font-bold text-purple-800 mt-0.5">{activeKb?.indexedChunks ?? 0}</p>
            </div>
            <div className="bg-orange-50/60 border border-orange-100 rounded-xl p-3">
              <p className="text-xs text-gray-500">{d.knowledgeBase.classesLabel}</p>
              <p className="text-sm font-bold text-orange-800 mt-1.5">
                {Array.isArray(activeKb?.supportedClasses) && activeKb.supportedClasses.length > 0
                  ? activeKb.supportedClasses.map((c) => d.classLabel(c)).join(', ')
                  : '—'}
              </p>
            </div>
            <div className="bg-teal-50/60 border border-teal-100 rounded-xl p-3 col-span-2 sm:col-span-1">
              <p className="text-xs text-gray-500">{d.knowledgeBase.subjectsLabel}</p>
              <p className="text-sm font-bold text-teal-800 mt-1.5">
                {Array.isArray(activeKb?.availableSubjects) && activeKb.availableSubjects.length > 0
                  ? activeKb.availableSubjects.map((s) => d.subjects[s] || s).join(', ')
                  : '—'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
            <p className="flex-1 min-w-[220px]">{d.knowledgeBase.coverageNote}</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage('explorer')}
                className="inline-flex items-center gap-1.5 font-semibold text-primary-700 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-xl transition-colors"
              >
                <BookOpen size={14} />
                <span>{d.knowledgeBase.openExplorerBtn || 'Explore Chapters'}</span>
              </button>
              {Array.isArray(activeKb?.books) && activeKb.books.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowKbBooks((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl transition-colors"
                >
                  <span>{showKbBooks ? d.knowledgeBase.hideBooks : d.knowledgeBase.showBooks}</span>
                  {showKbBooks ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              )}
            </div>
          </div>

          {showKbBooks && Array.isArray(activeKb?.books) && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-gray-100">
              {activeKb.books.map((bk, idx) => (
                <button
                  type="button"
                  key={`${bk.classLevel}-${bk.subject}-${idx}`}
                  onClick={() => {
                    setClassLevel(bk.classLevel);
                    setSubject(bk.subject);
                    setCurrentPage('explorer');
                  }}
                  className="bg-gray-50 hover:bg-primary-50/50 border border-gray-100 hover:border-primary-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-800 truncate">{bk.book}</p>
                    <p className="text-gray-500">
                      {d.classLabel(bk.classLevel)} · {d.subjects[bk.subject] || bk.subject}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0 text-[11px] text-gray-500">
                    <div>{bk.chapterCount} {d.knowledgeBase.chaptersWord}</div>
                    <div>{bk.chunksCreated} {d.knowledgeBase.chunksWord}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Dashboard;
