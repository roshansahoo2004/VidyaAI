import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { getSystemStatus } from '../services/api';
import { preloadVoices } from '../utils/speechUtils';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  PREFS: 'vidyaai_preferences_v1',
  HISTORY: 'vidyaai_learning_history_v1'
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }) {
  const savedPrefs = readStorage(STORAGE_KEYS.PREFS, {});

  const [currentPage, setCurrentPage] = useState('dashboard');
  const [classLevel, setClassLevel] = useState(savedPrefs.classLevel || 3);
  const [subject, setSubject] = useState(savedPrefs.subject || 'Mathematics');
  const [language, setLanguage] = useState(savedPrefs.language || 'English');
  const [sessionId, setSessionId] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [learningHistory, setLearningHistory] = useState(() => readStorage(STORAGE_KEYS.HISTORY, []));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingTutorPrompt, setPendingTutorPrompt] = useState('');
  const [tutorChapterScope, setTutorChapterScope] = useState(null);
  const [pendingQuizConfig, setPendingQuizConfig] = useState(null);
  const [systemStatus, setSystemStatus] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.PREFS,
        JSON.stringify({ classLevel, subject, language })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [classLevel, subject, language]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(learningHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [learningHistory]);

  const refreshSystemStatus = useCallback(async () => {
    try {
      const res = await getSystemStatus();
      if (res.success) {
        setSystemStatus(res.data);
        return res.data;
      }
    } catch {
      setSystemStatus(null);
    }
    return null;
  }, []);

  useEffect(() => {
    preloadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => preloadVoices();
    }

    refreshSystemStatus();
  }, [refreshSystemStatus]);

  const recordHistoryEntry = useCallback((entry) => {
    setLearningHistory((prev) => {
      const next = [
        {
          id: Date.now() + Math.random(),
          subject,
          classLevel,
          language,
          timestamp: new Date().toISOString(),
          ...entry
        },
        ...prev
      ];
      return next.slice(0, 50);
    });
  }, [subject, classLevel, language]);

  const addChatMessage = useCallback((role, content, extra = {}) => {
    const message = {
      id: Date.now() + Math.random(),
      role,
      content,
      timestamp: new Date().toISOString(),
      ...extra
    };
    setChatHistory((prev) => [...prev, message]);

    if (role === 'assistant' && !extra.isWelcome) {
      recordHistoryEntry({
        type: 'chat',
        intent: extra.intent || 'teach',
        preview: content.substring(0, 140) + (content.length > 140 ? '...' : ''),
        fullText: content
      });
    }

    return message;
  }, [recordHistoryEntry]);

  const clearChat = useCallback(() => {
    setChatHistory([]);
    setSessionId(null);
    setTutorChapterScope(null);
  }, []);

  const launchTutorWithPrompt = useCallback((promptText) => {
    setTutorChapterScope(null);
    setPendingTutorPrompt(promptText);
    setCurrentPage('tutor');
  }, []);

  const launchTutorForChapter = useCallback(({
    classLevel: targetClass,
    subject: targetSubject,
    chapter,
    chapterNumber = null,
    prompt = ''
  }) => {
    if (targetClass) setClassLevel(Number(targetClass));
    if (targetSubject) setSubject(targetSubject);
    setTutorChapterScope(
      chapter
        ? {
            classLevel: Number(targetClass),
            subject: targetSubject,
            chapter,
            chapterNumber: chapterNumber || null
          }
        : null
    );
    setPendingTutorPrompt(prompt || '');
    setCurrentPage('tutor');
  }, []);

  const launchQuizForChapter = useCallback(({
    classLevel: targetClass,
    subject: targetSubject,
    chapter,
    chapterNumber = null,
    topic = '',
    quizMode = 'ncert'
  }) => {
    if (targetClass) setClassLevel(Number(targetClass));
    if (targetSubject) setSubject(targetSubject);
    setPendingQuizConfig({
      classLevel: Number(targetClass),
      subject: targetSubject,
      chapter: chapter || '',
      chapterNumber: chapterNumber || null,
      topic: topic || '',
      quizMode
    });
    setCurrentPage('quiz');
  }, []);

  const value = {
    currentPage, setCurrentPage,
    classLevel, setClassLevel,
    subject, setSubject,
    language, setLanguage,
    sessionId, setSessionId,
    chatHistory, setChatHistory, addChatMessage, clearChat,
    learningHistory, setLearningHistory, recordHistoryEntry,
    sidebarOpen, setSidebarOpen,
    pendingTutorPrompt, setPendingTutorPrompt, launchTutorWithPrompt,
    tutorChapterScope, setTutorChapterScope, launchTutorForChapter,
    pendingQuizConfig, setPendingQuizConfig, launchQuizForChapter,
    systemStatus, refreshSystemStatus
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
