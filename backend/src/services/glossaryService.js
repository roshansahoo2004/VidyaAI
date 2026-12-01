const fs = require('fs');
const path = require('path');

const LANGUAGE_KEYS = {
  Hindi: 'hi',
  Punjabi: 'pa',
  Marathi: 'mr'
};

let cachedTerms = [];
try {
  const glossaryPath = path.join(__dirname, '..', 'data', 'glossary.json');
  const raw = fs.readFileSync(glossaryPath, 'utf8');
  const parsed = JSON.parse(raw);
  if (parsed && Array.isArray(parsed.terms)) {
    cachedTerms = parsed.terms;
  }
} catch {
  cachedTerms = [];
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesMessage(entry, msgLower, rawMessage, langKey) {
  if (entry.en) {
    const enRx = new RegExp(`\\b${escapeRegExp(entry.en.toLowerCase())}\\b`, 'i');
    if (enRx.test(msgLower)) return true;
  }
  const targetWord = entry[langKey];
  if (targetWord && rawMessage.includes(targetWord)) {
    return true;
  }
  return false;
}

function getRelevantTerms(message, language, subject, limit = 8) {
  try {
    const langKey = LANGUAGE_KEYS[language];
    if (!langKey || cachedTerms.length === 0) {
      return [];
    }

    const rawMessage = String(message || '');
    const msgLower = rawMessage.toLowerCase();

    const directMatches = [];
    const subjectMatches = [];

    for (const entry of cachedTerms) {
      if (!entry || !entry[langKey]) continue;
      if (matchesMessage(entry, msgLower, rawMessage, langKey)) {
        directMatches.push(entry);
      } else if (subject && entry.subject === subject) {
        subjectMatches.push(entry);
      }
    }

    return [...directMatches, ...subjectMatches].slice(0, limit);
  } catch {
    return [];
  }
}

function formatForPrompt(terms, language) {
  try {
    const langKey = LANGUAGE_KEYS[language];
    if (!langKey || !Array.isArray(terms) || terms.length === 0) {
      return '';
    }

    const pairs = terms
      .filter((t) => t && t.en && t[langKey])
      .map((t) => `${t.en} = ${t[langKey]}`);

    if (pairs.length === 0) {
      return '';
    }

    return `Preferred school vocabulary for ${language}: ${pairs.join('; ')}`;
  } catch {
    return '';
  }
}

module.exports = {
  getRelevantTerms,
  formatForPrompt
};
