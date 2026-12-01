import React, { useState } from 'react';
import { ClipboardList, Sparkles, Loader2, BookOpen } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { generateQuiz } from '../services/api';
import QuizCard from '../components/QuizCard';

const LANGUAGES = ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi'];
const SUBJECTS = ['Mathematics', 'Science', 'English', 'EVS'];

const QUICK_TOPICS = {
  Mathematics: ['Addition', 'Subtraction', 'Multiplication', 'Shapes', 'Fractions'],
  Science: ['Plants', 'Animals', 'Water', 'Human Body', 'Solar System'],
  English: ['Nouns', 'Verbs', 'Opposites', 'Tenses', 'Sentences'],
  EVS: ['Family', 'Seasons', 'Transport', 'Festivals', 'Pollution'],
};

export default function PracticeQuiz() {
  const {
    classLevel, setClassLevel,
    subject, setSubject,
    language, setLanguage,
    recordHistoryEntry
  } = useApp();

  const [topic, setTopic] = useState('');
  const [activeTopic, setActiveTopic] = useState('');
  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isDemo, setIsDemo] = useState(false);

  const handleGenerate = async (overrideTopic) => {
    const t = (overrideTopic || topic).trim();
    if (!t || loading) return;

    setLoading(true);
    setError('');
    setQuiz(null);
    setActiveTopic(t);

    try {
      const res = await generateQuiz(t, classLevel, subject, language);
      if (res.success) {
        setQuiz(res.data.quiz);
        setIsDemo(res.data.isDemo);
      } else {
        setError(res.error || 'Failed to generate quiz');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Network error. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
            <ClipboardList size={22} className="text-primary-500" /> Practice Quiz
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            3 multiple-choice questions tailored for Class {classLevel} · {subject} · {language}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classLevel}
            onChange={(e) => setClassLevel(Number(e.target.value))}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none"
            aria-label="Select class"
          >
            {[1, 2, 3, 4, 5].map((c) => <option key={c} value={c}>Class {c}</option>)}
          </select>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none"
            aria-label="Select subject"
          >
            {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none"
            aria-label="Select language"
          >
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="card">
        <label className="text-sm font-semibold text-gray-700 mb-2 block">Choose a topic:</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            placeholder={language === 'Hindi' ? 'विषय लिखें...' : 'Enter a topic...'}
            className="input-field flex-1"
          />
          <button
            onClick={() => handleGenerate()}
            disabled={!topic.trim() || loading}
            className="btn-primary flex items-center gap-2 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            Generate
          </button>
        </div>

        <div className="mt-3">
          <p className="text-xs text-gray-400 mb-2">Quick topics:</p>
          <div className="flex flex-wrap gap-2">
            {(QUICK_TOPICS[subject] || QUICK_TOPICS.Mathematics).map((t) => (
              <button
                key={t}
                onClick={() => { setTopic(t); handleGenerate(t); }}
                className="text-xs bg-gray-50 text-gray-600 px-3 py-1.5 rounded-full hover:bg-primary-50 hover:text-primary-600 transition-colors border border-gray-200"
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {loading && (
        <div className="card flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 size={32} className="animate-spin text-primary-500 mx-auto mb-3" />
            <p className="text-sm text-gray-500">Generating quiz questions...</p>
          </div>
        </div>
      )}

      {quiz && !loading && (
        <QuizCard
          questions={quiz}
          language={language}
          isDemo={isDemo}
          onQuizComplete={(score, total) => {
            recordHistoryEntry({
              type: 'quiz',
              preview: `Quiz on "${activeTopic}": Scored ${score}/${total}`
            });
          }}
        />
      )}

      {!quiz && !loading && !error && (
        <div className="card flex flex-col items-center justify-center py-12 text-center">
          <BookOpen size={48} className="text-gray-200 mb-4" />
          <p className="text-gray-400 text-sm">Select a topic above to generate a practice quiz</p>
        </div>
      )}
    </div>
  );
}
