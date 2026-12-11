const fs = require('fs');
const path = require('path');
const { embedText, getModelInfo } = require('../rag/embeddingService');
const { LocalVectorStore, VECTOR_STORE_DIR, INDEX_FILE, VECTORS_FILE } = require('../rag/vectorStore');
const { REPORT_FILE } = require('../rag/textProcessor');
const sarvamService = require('./sarvamService');
const glossaryService = require('./glossaryService');
const groqService = require('./groqService');

const SCIENCE_KEYWORDS_RE = /\b(plant|root|stem|leaf|leaves|seed|flower|tree|animal|bird|insect|habitat|living|non[- ]?living|water|rain|river|evaporat|condensat|filter|boil|ice|steam|liquid|solid|gas|food|nutrition|vitamin|mineral|protein|digest|health|hygiene|disease|waste|compost|recycl|plastic|soil|rock|sand|earth|planet|sun|moon|star|sky|shadow|light|transparent|opaque|translucent|energy|heat|electricity|magnet|force|motion|wheel|machine|air|wind|breathe|respir|oxygen|weather|season|climate|temperature|cloud|matter|material|float|sink|dissolv|soluble|adapt|boil|melt|freeze)\b/i;
const NON_SCIENCE_CULTURAL_RE = /\b(festival|rangoli|diwali|holi|pongal|baisakhi|onam|mela|fair|dance|music|costume|dress|monument|emblem|flag|constitution)\b/i;

class RagService {
  constructor() {
    this.vectorStore = new LocalVectorStore();
    this.initialized = false;
    this.initError = null;
    this.retrievalCache = new Map();
    this.explorerCache = new Map();
    this.MAX_CACHE_SIZE = 120;
    this.loadIndex();
  }

  getIndexVersion() {
    const stats = this.vectorStore.getStats();
    return `${stats.indexedChunks || 0}:${stats.lastIndexedAt || 'init'}`;
  }

  /**
   * Resolves requested curriculum subject to actual indexed subject without duplicating EVS/Science vectors.
   * Classes 3-5 Science maps cleanly to indexed EVS ("Our Wondrous World — The World Around Us").
   * Classes 1-2 Science & EVS remain unindexed (General AI mode).
   */
  resolveIndexedSubject(classLevel, subject) {
    const cls = Number(classLevel);
    const subjLower = String(subject || '').trim().toLowerCase();
    const stats = this.vectorStore.getStats();
    if (!stats.ready || !stats.supportedClasses.includes(cls)) {
      return { hasCoverage: false, indexedSubject: null, isMappedScience: false };
    }

    if (subjLower === 'science') {
      if (cls >= 3 && cls <= 5 && stats.availableSubjects.some((s) => s.toLowerCase() === 'evs')) {
        const hasEvsForClass = this.vectorStore.chunks.some(
          (c) => Number(c.classLevel) === cls && String(c.subject).toLowerCase() === 'evs'
        );
        return {
          hasCoverage: hasEvsForClass,
          indexedSubject: hasEvsForClass ? 'EVS' : null,
          isMappedScience: hasEvsForClass
        };
      }
      return { hasCoverage: false, indexedSubject: null, isMappedScience: false };
    }

    const matchedSubj = stats.availableSubjects.find((s) => s.toLowerCase() === subjLower) || null;
    if (!matchedSubj) {
      return { hasCoverage: false, indexedSubject: null, isMappedScience: false };
    }
    const hasChunksForScope = this.vectorStore.chunks.some(
      (c) => Number(c.classLevel) === cls && String(c.subject).toLowerCase() === subjLower
    );
    return {
      hasCoverage: hasChunksForScope,
      indexedSubject: hasChunksForScope ? matchedSubj : null,
      isMappedScience: false
    };
  }

  getCachedRetrieval(key) {
    if (!this.retrievalCache.has(key)) return null;
    const val = this.retrievalCache.get(key);
    this.retrievalCache.delete(key);
    this.retrievalCache.set(key, val);
    return val;
  }

  setCachedRetrieval(key, val) {
    if (this.retrievalCache.has(key)) {
      this.retrievalCache.delete(key);
    } else if (this.retrievalCache.size >= this.MAX_CACHE_SIZE) {
      const oldest = this.retrievalCache.keys().next().value;
      if (oldest !== undefined) this.retrievalCache.delete(oldest);
    }
    this.retrievalCache.set(key, val);
  }

  static hasExerciseCue(text = '') {
    return /\b(let\s+us\s+do|let['’]s\s+(?:try|do|write|find|solve|practise|practice|think)|exercise|try\s+these|fill\s+in\s+the\s+blanks?|solve\s+the\s+following|find\s+the\s+(?:sum|difference|product|answer|value|perimeter|area|fraction|total|remaining)|how\s+many|write\s+(?:true|false|the\s+number|in\s+words)|answer\s+(?:these|the\s+following)\s+questions|match\s+the\s+following|tick\s+the\s+correct|complete\s+the\s+pattern|check\s+your\s+answer)\b/i.test(String(text || ''))
      || /(?:^|\n)\s*(?:\d{1,2}\.|[a-d]\))\s+[^\n]{10,}/m.test(String(text || ''))
      || /\?\s*(?:\n|$)/.test(String(text || ''));
  }

  loadIndex(forceReload = false) {
    if (String(process.env.RAG_ENABLED || '').toLowerCase() === 'false') {
      this.initialized = false;
      this.initError = 'RAG disabled via RAG_ENABLED=false';
      this.retrievalCache.clear();
      this.explorerCache.clear();
      this.vectorStore.loaded = false;
      this.vectorStore.meta = null;
      this.vectorStore.chunks = [];
      this.vectorStore.vectors = null;
      return false;
    }
    try {
      this.initialized = this.vectorStore.load(forceReload);
      this.initError = null;
      return this.initialized;
    } catch (err) {
      this.initialized = false;
      this.initError = err.message;
      console.warn('[RagService] Failed to load persisted vector store:', err.message);
      return false;
    }
  }

  resolveTrustedHttpsHost(env = process.env) {
    const rawTrusted = (env.RAG_TRUSTED_HOST || env.SUPABASE_URL || '').trim();
    if (!rawTrusted) return null;

    const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(rawTrusted);
    const candidate = hasScheme ? rawTrusted : `https://${rawTrusted}`;
    let parsed;
    try {
      parsed = new URL(candidate);
    } catch {
      throw new Error('Invalid RAG_TRUSTED_HOST or SUPABASE_URL configuration.');
    }
    if (parsed.protocol !== 'https:') {
      throw new Error('Trusted host configuration must use HTTPS.');
    }
    return parsed.hostname.toLowerCase();
  }

  resolveValidatedRemoteUrl(rawUrl, { trustedHost = null, hasSecret = false, isSupabaseSecret = false, baseOrigin = null } = {}) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      throw new Error('Remote RAG index URL is empty.');
    }

    let parsed;
    try {
      parsed = trimmed.startsWith('/') && baseOrigin
        ? new URL(trimmed, baseOrigin)
        : new URL(trimmed);
    } catch {
      throw new Error('Invalid remote RAG index URL.');
    }

    if (hasSecret && parsed.protocol !== 'https:') {
      throw new Error('Secret-bearing RAG index requests require an HTTPS URL.');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (hasSecret && trustedHost && hostname !== trustedHost) {
      throw new Error(`Untrusted host "${hostname}" rejected for secret-bearing RAG request.`);
    }

    if (isSupabaseSecret && !trustedHost) {
      const isSupabaseDomain = /^[a-z0-9-]+\.supabase\.(co|in)$/i.test(hostname);
      if (!isSupabaseDomain) {
        throw new Error(`Supabase secret keys require a trusted HTTPS Supabase hostname (set SUPABASE_URL or RAG_TRUSTED_HOST).`);
      }
    }

    return parsed.toString();
  }

  buildRemoteFetchHeaders(token = '') {
    const cleanToken = String(token || '').trim();
    if (!cleanToken) return {};
    // Supabase new sb_secret_ keys authenticate via the `apikey` header rather than Authorization: Bearer
    if (/^sb_secret_/i.test(cleanToken)) {
      return { apikey: cleanToken };
    }
    return { Authorization: `Bearer ${cleanToken}` };
  }

  async fetchPrivateArtifact(url, { headers = {}, hasSecret = false, fetchImpl = fetch } = {}) {
    const res = await fetchImpl(url, {
      headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(45000)
    });

    const isRedirectStatus = res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400);
    if (isRedirectStatus) {
      const location = res.headers?.get?.('location') || '';
      if (hasSecret) {
        throw new Error('Unsafe redirect rejected for secret-bearing RAG index download.');
      }
      if (!location || !/^https:\/\//i.test(location)) {
        throw new Error('Unsafe non-HTTPS redirect rejected for RAG index download.');
      }
      throw new Error('Redirect rejected during RAG index download.');
    }

    return res;
  }

  /**
   * Optional private runtime hydration for stateless cloud hosts (e.g., Render free tier)
   * supporting Supabase authenticated Storage (sb_secret_ via apikey header) or generic Bearer auth.
   */
  async hydrateRemoteIndexIfNeeded(options = {}) {
    const env = options.env || process.env;
    const fetchImpl = options.fetchImpl || fetch;

    if (String(env.RAG_ENABLED || '').toLowerCase() === 'false') {
      return { hydrated: false, reason: 'rag_disabled' };
    }
    if (!options.force && this.vectorStore.hasPersistedIndex()) {
      return { hydrated: false, reason: 'already_present' };
    }
    const rawIndexUrl = (env.RAG_INDEX_URL || '').trim();
    const rawVectorsUrl = (env.RAG_VECTORS_URL || '').trim();
    if (!rawIndexUrl || !rawVectorsUrl) {
      return { hydrated: false, reason: 'remote_urls_not_configured' };
    }

    const token = (env.RAG_FETCH_TOKEN || '').trim();
    const hasSecret = Boolean(token);
    const isSupabaseSecret = /^sb_secret_/i.test(token);

    try {
      const trustedHost = this.resolveTrustedHttpsHost(env);
      const baseOrigin = trustedHost ? `https://${trustedHost}` : null;
      const indexUrl = this.resolveValidatedRemoteUrl(rawIndexUrl, {
        trustedHost,
        hasSecret,
        isSupabaseSecret,
        baseOrigin
      });
      const vectorsUrl = this.resolveValidatedRemoteUrl(rawVectorsUrl, {
        trustedHost,
        hasSecret,
        isSupabaseSecret,
        baseOrigin
      });

      if (isSupabaseSecret && new URL(indexUrl).hostname.toLowerCase() !== new URL(vectorsUrl).hostname.toLowerCase()) {
        throw new Error('Supabase index and vectors URLs must share the same trusted HTTPS hostname.');
      }

      const headers = this.buildRemoteFetchHeaders(token);

      fs.mkdirSync(VECTOR_STORE_DIR, { recursive: true });
      const [idxRes, vecRes] = await Promise.all([
        this.fetchPrivateArtifact(indexUrl, { headers, hasSecret, fetchImpl }),
        this.fetchPrivateArtifact(vectorsUrl, { headers, hasSecret, fetchImpl })
      ]);

      if (!idxRes.ok || !vecRes.ok) {
        throw new Error(`Remote index fetch failed (${idxRes.status}/${vecRes.status})`);
      }

      const idxText = await idxRes.text();
      const vecBuf = Buffer.from(await vecRes.arrayBuffer());
      const parsed = JSON.parse(idxText);
      const dims = parsed.dimensions || 384;
      const chunksLen = Array.isArray(parsed.chunks) ? parsed.chunks.length : 0;
      const expectedBytes = chunksLen * dims * Float32Array.BYTES_PER_ELEMENT;
      if (chunksLen === 0 || vecBuf.byteLength !== expectedBytes) {
        throw new Error(`Downloaded index mismatch: chunks=${chunksLen}, bytes=${vecBuf.byteLength}`);
      }

      fs.writeFileSync(INDEX_FILE, idxText, 'utf8');
      fs.writeFileSync(VECTORS_FILE, vecBuf);
      this.explorerCache.clear();
      this.retrievalCache.clear();
      const ok = this.loadIndex(true);
      console.log(`[RagService] Hydrated remote vector index: ${chunksLen} chunks loaded=${ok}`);
      return { hydrated: ok, chunks: chunksLen };
    } catch (err) {
      let safeErr = String(err?.message || 'Remote index hydration error');
      if (token) {
        safeErr = safeErr.split(token).join('[REDACTED]');
      }
      safeErr = safeErr.replace(/sb_secret_[A-Za-z0-9_-]+/g, '[REDACTED]');
      this.initError = safeErr;
      console.warn('[RagService] Remote index hydration skipped:', safeErr);
      return { hydrated: false, reason: safeErr };
    }
  }

  readIngestionReportSummary() {
    try {
      if (!fs.existsSync(REPORT_FILE)) return null;
      const report = JSON.parse(fs.readFileSync(REPORT_FILE, 'utf8'));
      return {
        generatedAt: report.generatedAt,
        archivesFound: report.archivesFound,
        totalPdfsProcessed: report.totalPdfsProcessed,
        prelimPdfsRead: report.prelimPdfsRead,
        chapterPdfsIndexed: report.chapterPdfsIndexed,
        totalBooksIndexed: report.totalBooksIndexed,
        totalPagesScanned: report.totalPagesScanned,
        readableChapterPages: report.readableChapterPages,
        unreadablePagesCount: report.unreadablePagesCount,
        failedDocumentsCount: report.failedDocumentsCount,
        totalChunks: report.totalChunks
      };
    } catch {
      return null;
    }
  }

  getStats() {
    if (String(process.env.RAG_ENABLED || '').toLowerCase() === 'false') {
      return {
        ragAvailable: false,
        persisted: false,
        initError: this.initError || 'RAG disabled via RAG_ENABLED=false',
        indexVersion: 'disabled',
        embeddingModel: getModelInfo().modelId,
        embeddingCachedOnDisk: false,
        dimensions: 384,
        indexedBooks: 0,
        indexedDocuments: 0,
        indexedChunks: 0,
        indexedEmbeddings: 0,
        supportedClasses: [],
        availableSubjects: [],
        scienceMappedClasses: [],
        books: [],
        lastIndexedAt: null,
        ingestionReport: null
      };
    }

    const storeStats = this.vectorStore.getStats();
    const modelInfo = getModelInfo();
    const reportSummary = this.readIngestionReportSummary();
    const books = storeStats.books || [];

    return {
      ragAvailable: storeStats.ready,
      persisted: storeStats.persisted,
      initError: this.initError,
      indexVersion: this.getIndexVersion(),
      embeddingModel: storeStats.modelId || modelInfo.modelId,
      embeddingCachedOnDisk: modelInfo.cachedOnDisk,
      dimensions: storeStats.dimensions,
      indexedBooks: storeStats.indexedBooks,
      indexedDocuments: storeStats.indexedDocuments,
      indexedChunks: storeStats.indexedChunks,
      indexedEmbeddings: storeStats.indexedEmbeddings,
      supportedClasses: storeStats.supportedClasses,
      availableSubjects: storeStats.availableSubjects,
      scienceMappedClasses: [3, 4, 5].filter((cls) =>
        books.some((b) => Number(b.classLevel) === cls && String(b.subject).toLowerCase() === 'evs')
      ),
      books,
      lastIndexedAt: storeStats.lastIndexedAt,
      ingestionReport: reportSummary
    };
  }

  hasCoverageFor(classLevel, subject) {
    return this.resolveIndexedSubject(classLevel, subject).hasCoverage;
  }

  /**
   * Prepares an English semantic search query from potentially multilingual or follow-up student input.
   */
  async prepareRetrievalQuery(message, { language = 'English', subject = 'Mathematics', previousTopic = '', isFollowUp = false } = {}) {
    let baseText = String(message || '').trim();

    if (isFollowUp && previousTopic && previousTopic.toLowerCase() !== String(subject).toLowerCase()) {
      baseText = `${previousTopic} ${baseText}`.trim();
    }

    const hasNonAscii = /[^\u0000-\u007F]/.test(baseText);
    const needsTranslation = hasNonAscii;

    if (!needsTranslation) {
      return { searchQuery: baseText, queryLanguage: 'English', translationMethod: 'direct' };
    }

    // Extract matched bilingual glossary terms as guaranteed offline domain hints
    let glossaryHints = [];
    try {
      const matched = glossaryService.getRelevantTerms(baseText, language, subject);
      glossaryHints = matched.map((t) => t.en).filter(Boolean);
    } catch {
      glossaryHints = [];
    }

    // Try Sarvam AI translation first (if configured) to bridge non-English queries into English KB
    if (sarvamService.isConfigured) {
      try {
        const sourceLang = hasNonAscii ? language : 'auto';
        const translated = await sarvamService.translate(baseText, sourceLang, 'English');
        if (translated.success && translated.translatedText && !/[^\u0000-\u007F]/.test(translated.translatedText)) {
          const combined = glossaryHints.length > 0
            ? `${translated.translatedText} ${glossaryHints.join(' ')}`
            : translated.translatedText;
          return {
            searchQuery: combined.trim(),
            queryLanguage: language,
            translationMethod: 'sarvam'
          };
        }
      } catch (err) {
        console.warn('[RagService] Sarvam query translation fallback:', sarvamService.sanitizeErrorMessage(err));
      }
    }

    // Secondary fallback: fast Groq query translation when Sarvam is unavailable
    if (hasNonAscii && groqService.isAvailable) {
      try {
        const translated = await groqService.callChatCompletion(
          [
            {
              role: 'system',
              content: 'Translate the student question into concise English search keywords/question for querying a school textbook. Return only plain English text.'
            },
            {
              role: 'user',
              content: `Subject: ${subject}\nLanguage: ${language}\nQuestion: ${baseText}`
            }
          ],
          { temperature: 0.1, maxTokens: 80, timeoutMs: 8000 }
        );
        const cleaned = String(translated || '').trim();
        if (cleaned) {
          const combined = glossaryHints.length > 0 ? `${cleaned} ${glossaryHints.join(' ')}` : cleaned;
          return {
            searchQuery: combined.trim(),
            queryLanguage: language,
            translationMethod: 'groq'
          };
        }
      } catch {
        // Fall through to glossary + original text
      }
    }

    const fallbackQuery = glossaryHints.length > 0
      ? `${glossaryHints.join(' ')} ${baseText}`.trim()
      : baseText;

    return {
      searchQuery: fallbackQuery,
      queryLanguage: language,
      translationMethod: glossaryHints.length > 0 ? 'glossary' : 'raw'
    };
  }

  /**
   * Retrieves grounded NCERT textbook chunks strictly scoped to classLevel and subject.
   */
  async retrieveContext(query, options = {}) {
    const {
      classLevel = 3,
      subject = 'Mathematics',
      language = 'English',
      previousTopic = '',
      intent = 'teach',
      isFollowUp = false,
      chapter = null,
      chapterNumber = null,
      topK = 3,
      minScore = 0.27
    } = options;

    if (intent === 'greeting' || !query || String(query).trim().length < 2) {
      return {
        ragUsed: false,
        answerType: 'general_ai',
        reason: 'non_content_query',
        retrievalQuery: null,
        sources: [],
        contextBlock: ''
      };
    }

    if (!this.vectorStore.loaded && !this.loadIndex()) {
      return {
        ragUsed: false,
        answerType: 'general_ai',
        reason: 'vector_store_not_ready',
        retrievalQuery: null,
        sources: [],
        contextBlock: ''
      };
    }

    const { hasCoverage, indexedSubject, isMappedScience } = this.resolveIndexedSubject(classLevel, subject);
    if (!hasCoverage || !indexedSubject) {
      return {
        ragUsed: false,
        answerType: 'general_ai',
        reason: 'no_ncert_books_for_subject',
        retrievalQuery: null,
        sources: [],
        contextBlock: ''
      };
    }

    const { searchQuery, translationMethod } = await this.prepareRetrievalQuery(query, {
      language,
      subject,
      previousTopic,
      isFollowUp
    });

    const queryVector = await embedText(searchQuery);
    const hasExplicitChapter = Boolean(chapter && chapter !== 'all') || (chapterNumber !== null && chapterNumber !== undefined && chapterNumber !== '');
    const effectiveMinScore = isMappedScience && !hasExplicitChapter
      ? Math.max(minScore, 0.25)
      : hasExplicitChapter
        ? 0.14
        : minScore;

    let rawMatches = this.vectorStore.search(queryVector, {
      classLevel: Number(classLevel),
      subject: indexedSubject,
      chapter: chapter && chapter !== 'all' ? chapter : null,
      chapterNumber,
      topK: Math.max(topK * 3, 12),
      minScore: effectiveMinScore
    });

    // When querying Science via integrated EVS textbook, filter to scientific passages unless explicitly scoped to a chapter
    if (isMappedScience && !hasExplicitChapter && rawMatches.length > 0) {
      rawMatches = rawMatches.filter((m) => {
        const hasSciTerm = SCIENCE_KEYWORDS_RE.test(m.text) || SCIENCE_KEYWORDS_RE.test(m.chapter);
        const isCultural = NON_SCIENCE_CULTURAL_RE.test(m.text) && !hasSciTerm;
        if (isCultural) return false;
        return hasSciTerm || m.score >= 0.34;
      });
    }

    if (!rawMatches || rawMatches.length === 0) {
      return {
        ragUsed: false,
        answerType: 'general_ai',
        reason: isMappedScience ? 'no_relevant_science_passages' : 'no_matching_chunks_above_threshold',
        retrievalQuery: searchQuery,
        translationMethod,
        sources: [],
        contextBlock: ''
      };
    }

    // Select diverse top-K chunks (avoid repeating the exact same chapter+page slice)
    const selected = [];
    const seenKeys = new Set();
    for (const match of rawMatches) {
      const key = `${match.sourceFile}:${match.page}`;
      if (seenKeys.has(key) && selected.length < rawMatches.length) {
        continue;
      }
      seenKeys.add(key);
      selected.push(match);
      if (selected.length >= topK) break;
    }

    const sources = selected.map((chunk, idx) => ({
      index: idx + 1,
      id: chunk.id,
      classLevel: chunk.classLevel,
      subject: chunk.subject,
      requestedSubject: subject,
      mappedFromSubject: isMappedScience ? 'EVS' : undefined,
      book: chunk.book,
      chapter: chunk.chapter,
      chapterNumber: chunk.chapterNumber,
      page: chunk.page,
      sourceFile: chunk.sourceFile,
      score: chunk.score,
      excerpt: chunk.text.length > 260 ? `${chunk.text.slice(0, 257).trim()}...` : chunk.text
    }));

    const contextBlock = selected
      .map((c, idx) => {
        const snippet = c.text.length > 500 ? `${c.text.slice(0, 497).trim()}...` : c.text;
        const subjectTag = isMappedScience ? `${subject} (via NCERT EVS: The World Around Us)` : c.subject;
        return `[Source ${idx + 1}] Book: ${c.book} | Class ${c.classLevel} ${subjectTag} | ${c.chapter} | Page ${c.page} (${c.sourceFile})\n${snippet}`;
      })
      .join('\n\n---\n\n');

    return {
      ragUsed: true,
      answerType: 'rag_grounded',
      reason: isMappedScience ? 'retrieved_integrated_evs_science_context' : 'retrieved_ncert_context',
      retrievalQuery: searchQuery,
      translationMethod,
      mappedFromSubject: isMappedScience ? 'EVS' : null,
      sources,
      contextBlock
    };
  }

  /**
   * Lists available NCERT chapters and page coverage for a class + subject from the loaded vector index (cached).
   */
  getChapters(classLevel, subject) {
    if (!this.vectorStore.loaded && !this.loadIndex()) {
      return { hasNcertCoverage: false, book: null, chapters: [], isMappedScience: false, indexedSubject: null };
    }

    const cacheKey = `${Number(classLevel)}::${String(subject || '').toLowerCase()}::v${this.getIndexVersion()}`;
    if (this.explorerCache.has(cacheKey)) {
      return this.explorerCache.get(cacheKey);
    }

    const { hasCoverage, indexedSubject, isMappedScience } = this.resolveIndexedSubject(classLevel, subject);
    if (!hasCoverage || !indexedSubject) {
      const empty = {
        hasNcertCoverage: false,
        book: null,
        chapters: [],
        isMappedScience: false,
        indexedSubject: null
      };
      this.explorerCache.set(cacheKey, empty);
      return empty;
    }

    const rawChapters = this.vectorStore.getChapters(classLevel, indexedSubject);
    const enriched = rawChapters.map((ch) => {
      const scoped = this.vectorStore.getChunksByScope({
        classLevel: Number(classLevel),
        subject: indexedSubject,
        chapter: ch.chapter,
        chapterNumber: ch.chapterNumber
      });
      const pageSet = new Set();
      let minPage = Infinity;
      let maxPage = 0;
      for (const item of scoped) {
        const pStart = Number(item.pageStart) || Number(String(item.page || '').split('-')[0]) || 0;
        const pEnd = Number(item.pageEnd) || pStart;
        if (pStart > 0) {
          minPage = Math.min(minPage, pStart);
          maxPage = Math.max(maxPage, pEnd);
          for (let p = pStart; p <= pEnd; p++) pageSet.add(p);
        }
      }
      const indexedPages = [...pageSet].sort((a, b) => a - b);
      const cleanPreview = scoped[0]?.text ? scoped[0].text.replace(/\s+/g, ' ').slice(0, 160).trim() : '';
      return {
        ...ch,
        indexedSubject,
        isMappedScience,
        indexedPages,
        pageCount: indexedPages.length,
        pageRange: indexedPages.length > 0 ? `${minPage}-${maxPage}` : 'N/A',
        preview: cleanPreview ? `${cleanPreview}...` : ''
      };
    });

    const result = {
      hasNcertCoverage: enriched.length > 0,
      book: enriched[0]?.book || null,
      chapters: enriched,
      isMappedScience,
      indexedSubject
    };
    this.explorerCache.set(cacheKey, result);
    return result;
  }

  /**
   * Retrieves chronological chapter-wide excerpts for holistic Chapter Summaries and Key Concepts.
   */
  getChapterWideContext({ classLevel, subject, chapter, chapterNumber = null, maxChars = 5800 } = {}) {
    if (!this.vectorStore.loaded && !this.loadIndex()) {
      return { hasCoverage: false, chunks: [], sources: [], contextBlock: '' };
    }
    const { hasCoverage, indexedSubject, isMappedScience } = this.resolveIndexedSubject(classLevel, subject);
    if (!hasCoverage || !indexedSubject) {
      return { hasCoverage: false, chunks: [], sources: [], contextBlock: '' };
    }

    const scoped = this.vectorStore.getChunksByScope({
      classLevel: Number(classLevel),
      subject: indexedSubject,
      chapter,
      chapterNumber
    }).sort((a, b) => ((a.pageStart || 0) - (b.pageStart || 0)) || ((a.chunkIndex || 0) - (b.chunkIndex || 0)));

    if (scoped.length === 0) {
      return { hasCoverage: true, indexedSubject, isMappedScience, chunks: [], sources: [], contextBlock: '' };
    }

    // Evenly sample across entire chapter (beginning, middle sections, activities, end) if chapter has many chunks
    let selected = scoped;
    if (scoped.length > 10) {
      const targetCount = 10;
      const picked = [];
      const seen = new Set();
      for (let i = 0; i < targetCount; i++) {
        const idx = Math.min(scoped.length - 1, Math.round((i * (scoped.length - 1)) / (targetCount - 1)));
        if (!seen.has(idx)) {
          seen.add(idx);
          picked.push(scoped[idx]);
        }
      }
      selected = picked;
    }

    let accChars = 0;
    const contextParts = [];
    const sources = [];
    for (let i = 0; i < selected.length; i++) {
      const c = selected[i];
      const maxPerChunk = Math.min(620, Math.floor(maxChars / Math.max(1, selected.length)) + 140);
      const snippet = c.text.length > maxPerChunk ? `${c.text.slice(0, maxPerChunk - 3).trim()}...` : c.text;
      if (accChars + snippet.length > maxChars && contextParts.length >= 3) break;
      accChars += snippet.length;
      sources.push({
        index: sources.length + 1,
        id: c.id,
        classLevel: c.classLevel,
        subject: c.subject,
        mappedFromSubject: isMappedScience ? 'EVS' : undefined,
        book: c.book,
        chapter: c.chapter,
        chapterNumber: c.chapterNumber,
        page: c.page,
        sourceFile: c.sourceFile,
        excerpt: c.text.length > 260 ? `${c.text.slice(0, 257).trim()}...` : c.text
      });
      contextParts.push(
        `[Source ${sources.length}] Book: ${c.book} | Class ${c.classLevel} ${c.subject} | ${c.chapter} | Page ${c.page} (${c.sourceFile})\n${snippet}`
      );
    }

    return {
      hasCoverage: true,
      indexedSubject,
      isMappedScience,
      book: selected[0]?.book || null,
      chapter: selected[0]?.chapter || chapter,
      chapterNumber: selected[0]?.chapterNumber ?? chapterNumber,
      totalChapterChunks: scoped.length,
      chunks: selected,
      sources,
      contextBlock: contextParts.join('\n\n---\n\n')
    };
  }

  /**
   * Retrieves grounded NCERT excerpts + exercise signals strictly scoped for Quiz generation,
   * supporting Mathematics, English, EVS, and Class 3-5 Science (via shared EVS index).
   */
  async retrieveQuizContext(options = {}) {
    const {
      topic = '',
      classLevel = 3,
      subject = 'Mathematics',
      chapter = '',
      chapterNumber = null,
      language = 'English',
      topK = 6,
      minScore = 0.21
    } = options;

    if (!this.vectorStore.loaded && !this.loadIndex()) {
      return {
        ragUsed: false,
        ncertCoverageAvailable: false,
        reason: 'vector_store_not_ready',
        retrievalQuery: null,
        sources: [],
        contextBlock: ''
      };
    }

    const { hasCoverage, indexedSubject, isMappedScience } = this.resolveIndexedSubject(classLevel, subject);
    if (!hasCoverage || !indexedSubject) {
      return {
        ragUsed: false,
        ncertCoverageAvailable: false,
        reason: 'no_ncert_books_for_subject',
        retrievalQuery: null,
        sources: [],
        contextBlock: ''
      };
    }

    const queryText = [chapter && chapter !== 'all' ? chapter : '', topic].filter(Boolean).join(' ').trim() || subject;
    const cacheKey = `${Number(classLevel)}::${subject}->${indexedSubject}::${chapter || 'ALL'}::${chapterNumber ?? ''}::${topK}::${queryText.toLowerCase()}::${language}::v${this.getIndexVersion()}`;
    const cached = this.getCachedRetrieval(cacheKey);
    if (cached) {
      return cached;
    }

    const { searchQuery, translationMethod } = await this.prepareRetrievalQuery(queryText, {
      language,
      subject
    });

    const queryVector = await embedText(searchQuery);
    let matches = this.vectorStore.search(queryVector, {
      classLevel: Number(classLevel),
      subject: indexedSubject,
      chapter: chapter && chapter !== 'all' ? chapter : null,
      chapterNumber,
      topK: Math.max(topK * 3, 12),
      minScore: isMappedScience && !(chapter && chapter !== 'all') ? Math.max(minScore, 0.23) : minScore
    });

    if (isMappedScience && !(chapter && chapter !== 'all') && matches.length > 0) {
      matches = matches.filter((m) => {
        const hasSci = SCIENCE_KEYWORDS_RE.test(m.text) || SCIENCE_KEYWORDS_RE.test(m.chapter);
        const isCultural = NON_SCIENCE_CULTURAL_RE.test(m.text) && !hasSci;
        if (isCultural) return false;
        return hasSci || m.score >= 0.32;
      });
    }

    // When a specific chapter is chosen and semantic score threshold is strict, supplement strictly from that chapter
    if (chapter && chapter !== 'all' && matches.length < Math.min(4, topK)) {
      const scoped = this.vectorStore.getChunksByScope({
        classLevel: Number(classLevel),
        subject: indexedSubject,
        chapter,
        chapterNumber
      });
      const existingIds = new Set(matches.map((m) => m.id));
      for (const ch of scoped) {
        if (existingIds.has(ch.id)) continue;
        const cueBonus = RagService.hasExerciseCue(ch.text) ? 0.32 : 0.24;
        matches.push({ ...ch, score: cueBonus });
        existingIds.add(ch.id);
      }
    }

    if (!matches || matches.length === 0) {
      const emptyResult = {
        ragUsed: false,
        ncertCoverageAvailable: true,
        reason: isMappedScience ? 'no_relevant_science_passages' : 'no_matching_chunks_above_threshold',
        retrievalQuery: searchQuery,
        translationMethod,
        sources: [],
        contextBlock: ''
      };
      this.setCachedRetrieval(cacheKey, emptyResult);
      return emptyResult;
    }

    // Prioritize diverse chapter/page slices and surface exercise-rich chunks when available
    const ranked = [...matches].sort((a, b) => {
      const scoreDiff = (b.score || 0) - (a.score || 0);
      const aEx = RagService.hasExerciseCue(a.text) ? 0.05 : 0;
      const bEx = RagService.hasExerciseCue(b.text) ? 0.05 : 0;
      return (b.score + bEx) - (a.score + aEx) || scoreDiff;
    });

    const selected = [];
    const seenKeys = new Set();
    for (const match of ranked) {
      const key = `${match.sourceFile}:${match.page}`;
      if (seenKeys.has(key) && selected.length < ranked.length && selected.length < topK) {
        continue;
      }
      seenKeys.add(key);
      selected.push(match);
      if (selected.length >= topK) break;
    }

    const sources = selected.map((chunk, idx) => ({
      index: idx + 1,
      id: chunk.id,
      classLevel: chunk.classLevel,
      subject: chunk.subject,
      mappedFromSubject: isMappedScience ? 'EVS' : undefined,
      book: chunk.book,
      chapter: chunk.chapter,
      chapterNumber: chunk.chapterNumber,
      page: chunk.page,
      sourceFile: chunk.sourceFile,
      score: chunk.score,
      hasExerciseCue: RagService.hasExerciseCue(chunk.text),
      excerpt: chunk.text.length > 320 ? `${chunk.text.slice(0, 317).trim()}...` : chunk.text
    }));

    const contextBlock = selected
      .map((c, idx) => {
        const snippet = c.text.length > 650 ? `${c.text.slice(0, 647).trim()}...` : c.text;
        const exTag = RagService.hasExerciseCue(c.text) ? ' | Contains Exercise/Activity Cues' : '';
        return `[Source ${idx + 1}] Book: ${c.book} | Class ${c.classLevel} ${c.subject} | ${c.chapter} | Page ${c.page} (${c.sourceFile})${exTag}\n${snippet}`;
      })
      .join('\n\n---\n\n');

    const result = {
      ragUsed: true,
      ncertCoverageAvailable: true,
      reason: isMappedScience ? 'retrieved_integrated_evs_science_context' : 'retrieved_ncert_context',
      mappedFromSubject: isMappedScience ? 'EVS' : null,
      retrievalQuery: searchQuery,
      translationMethod,
      sources,
      contextBlock
    };
    this.setCachedRetrieval(cacheKey, result);
    return result;
  }
}

module.exports = new RagService();
