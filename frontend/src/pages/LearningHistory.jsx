import React from 'react';
import { History, BookOpen, Clock, Trash2, Award, ArrowUpRight } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export default function LearningHistory() {
  const { learningHistory, setLearningHistory, setClassLevel, setSubject, setLanguage, launchTutorWithPrompt } = useApp();

  const handleRevisit = (entry) => {
    setClassLevel(entry.classLevel);
    setSubject(entry.subject);
    setLanguage(entry.language);
    launchTutorWithPrompt(`Let's review: ${entry.preview}`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
            <History size={22} className="text-primary-500" /> Learning History
          </h2>
          <p className="text-sm text-gray-500 mt-1">Your saved lessons and quiz results</p>
        </div>
        {learningHistory.length > 0 && (
          <button
            onClick={() => setLearningHistory([])}
            className="btn-secondary text-sm py-2 px-3 flex items-center gap-1.5 text-red-600 bg-red-50 hover:bg-red-100"
          >
            <Trash2 size={14} /> Clear All
          </button>
        )}
      </div>

      {learningHistory.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <Clock size={48} className="text-gray-200 mb-4" />
          <p className="text-gray-400 text-sm">No learning history yet</p>
          <p className="text-gray-300 text-xs mt-1">Ask your AI tutor a question or complete a quiz to build your history</p>
        </div>
      ) : (
        <div className="space-y-3">
          {learningHistory.map((entry) => (
            <div key={entry.id} className="card flex items-start gap-4 py-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                entry.type === 'quiz' ? 'bg-amber-50' : 'bg-primary-50'
              }`}>
                {entry.type === 'quiz'
                  ? <Award size={18} className="text-amber-600" />
                  : <BookOpen size={18} className="text-primary-500" />
                }
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-xs bg-primary-50 text-primary-600 px-2 py-0.5 rounded-full font-medium">
                    Class {entry.classLevel}
                  </span>
                  <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full font-medium">
                    {entry.subject}
                  </span>
                  <span className="text-xs bg-green-50 text-green-600 px-2 py-0.5 rounded-full font-medium">
                    {entry.language}
                  </span>
                  {entry.type === 'quiz' && (
                    <span className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                      Quiz{Number.isFinite(entry.percentage) ? ` · ${entry.percentage}%` : ''}
                    </span>
                  )}
                  {entry.difficulty && (
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
                      {entry.difficulty}
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 line-clamp-2">{entry.preview}</p>
                {Array.isArray(entry.weakTopics) && entry.weakTopics.length > 0 && (
                  <p className="text-xs text-amber-700 mt-1">
                    Weak topics: {entry.weakTopics.join(', ')}
                  </p>
                )}
                <div className="flex items-center justify-between mt-2">
                  <p className="text-xs text-gray-400">
                    {new Date(entry.timestamp).toLocaleString()}
                  </p>
                  <button
                    onClick={() => handleRevisit(entry)}
                    className="text-xs text-primary-600 hover:text-primary-700 font-medium inline-flex items-center gap-1"
                  >
                    Ask again <ArrowUpRight size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
