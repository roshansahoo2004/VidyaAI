const fs = require('fs');
const path = require('path');

const VECTOR_STORE_DIR = process.env.VECTOR_STORE_DIR
  ? path.resolve(process.env.VECTOR_STORE_DIR)
  : path.join(__dirname, '../data/vectorStore');
const INDEX_FILE = process.env.RAG_INDEX_PATH
  ? path.resolve(process.env.RAG_INDEX_PATH)
  : path.join(VECTOR_STORE_DIR, 'index.json');
const VECTORS_FILE = process.env.RAG_VECTORS_PATH
  ? path.resolve(process.env.RAG_VECTORS_PATH)
  : path.join(VECTOR_STORE_DIR, 'vectors.f32');

class LocalVectorStore {
  constructor() {
    this.loaded = false;
    this.meta = null;
    this.chunks = [];
    this.vectors = null; // Flat Float32Array of length chunks.length * dimensions
    this.dimensions = 384;
  }

  hasPersistedIndex() {
    return fs.existsSync(INDEX_FILE) && fs.existsSync(VECTORS_FILE);
  }

  /**
   * Builds and persists a deduplicated vector store from chunks and parallel Float32Array vectors.
   */
  saveIndex({ chunks, vectors, modelId, dimensions = 384, books = [], sourceReportSummary = {} }) {
    fs.mkdirSync(VECTOR_STORE_DIR, { recursive: true });

    if (!Array.isArray(chunks) || !Array.isArray(vectors) || chunks.length !== vectors.length) {
      throw new Error('Vector store save failed: chunks and vectors length mismatch.');
    }

    const seenIds = new Set();
    const seenHashes = new Set();
    const dedupedChunks = [];
    const dedupedVectors = [];
    let duplicatesSkipped = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const hashKey = chunk.contentHash || `${chunk.classLevel}|${chunk.subject}|${chunk.sourceFile}|${chunk.text}`;
      if (seenIds.has(chunk.id) || seenHashes.has(hashKey)) {
        duplicatesSkipped += 1;
        continue;
      }
      seenIds.add(chunk.id);
      seenHashes.add(hashKey);
      dedupedChunks.push(chunk);
      dedupedVectors.push(vectors[i]);
    }

    const flatVectors = new Float32Array(dedupedChunks.length * dimensions);
    for (let i = 0; i < dedupedVectors.length; i++) {
      flatVectors.set(dedupedVectors[i], i * dimensions);
    }

    const supportedClasses = [...new Set(dedupedChunks.map((c) => c.classLevel))].sort((a, b) => a - b);
    const availableSubjects = [...new Set(dedupedChunks.map((c) => c.subject))].sort();
    const indexedDocuments = new Set(dedupedChunks.map((c) => `${c.classLevel}:${c.subject}:${c.sourceFile}`)).size;

    const now = new Date().toISOString();
    const manifest = {
      version: 1,
      modelId,
      dimensions,
      createdAt: now,
      updatedAt: now,
      stats: {
        indexedBooks: books.length || new Set(dedupedChunks.map((c) => `${c.classLevel}:${c.book}`)).size,
        indexedDocuments,
        indexedChunks: dedupedChunks.length,
        indexedEmbeddings: dedupedChunks.length,
        duplicatesSkipped,
        supportedClasses,
        availableSubjects,
        books,
        sourceReportSummary
      },
      chunks: dedupedChunks
    };

    const buffer = Buffer.from(flatVectors.buffer, flatVectors.byteOffset, flatVectors.byteLength);
    fs.writeFileSync(VECTORS_FILE, buffer);
    fs.writeFileSync(INDEX_FILE, JSON.stringify(manifest), 'utf8');

    this.meta = {
      version: manifest.version,
      modelId: manifest.modelId,
      dimensions: manifest.dimensions,
      createdAt: manifest.createdAt,
      updatedAt: manifest.updatedAt,
      stats: manifest.stats
    };
    this.chunks = dedupedChunks;
    this.vectors = flatVectors;
    this.dimensions = dimensions;
    this.loaded = true;

    return {
      indexFile: INDEX_FILE,
      vectorsFile: VECTORS_FILE,
      duplicatesSkipped,
      ...manifest.stats
    };
  }

  /**
   * Incrementally appends new chunks + vectors onto the existing persisted index WITHOUT regenerating existing vectors.
   */
  appendIncremental({ newChunks, newVectors, books = [], sourceReportSummary = {} }) {
    if (!this.loaded && !this.load()) {
      throw new Error('Cannot append incrementally: no persisted vector store found on disk.');
    }
    if (!Array.isArray(newChunks) || !Array.isArray(newVectors) || newChunks.length !== newVectors.length) {
      throw new Error('Incremental vector append failed: newChunks and newVectors length mismatch.');
    }

    const existingCount = this.chunks.length;
    const seenIds = new Set(this.chunks.map((c) => c.id));
    const seenHashes = new Set(
      this.chunks.map((c) => c.contentHash || `${c.classLevel}|${c.subject}|${c.sourceFile}|${c.text}`)
    );

    const acceptedChunks = [];
    const acceptedVectors = [];
    let duplicatesSkipped = 0;

    for (let i = 0; i < newChunks.length; i++) {
      const chunk = newChunks[i];
      const hashKey = chunk.contentHash || `${chunk.classLevel}|${chunk.subject}|${chunk.sourceFile}|${chunk.text}`;
      if (seenIds.has(chunk.id) || seenHashes.has(hashKey)) {
        duplicatesSkipped += 1;
        continue;
      }
      seenIds.add(chunk.id);
      seenHashes.add(hashKey);
      acceptedChunks.push(chunk);
      acceptedVectors.push(newVectors[i]);
    }

    const combinedChunks = [...this.chunks, ...acceptedChunks];
    const combinedVectors = new Float32Array(combinedChunks.length * this.dimensions);
    combinedVectors.set(this.vectors, 0);
    for (let i = 0; i < acceptedVectors.length; i++) {
      combinedVectors.set(acceptedVectors[i], (existingCount + i) * this.dimensions);
    }

    const supportedClasses = [...new Set(combinedChunks.map((c) => c.classLevel))].sort((a, b) => a - b);
    const availableSubjects = [...new Set(combinedChunks.map((c) => c.subject))].sort();
    const indexedDocuments = new Set(
      combinedChunks.map((c) => `${c.classLevel}:${c.subject}:${c.sourceFile}`)
    ).size;

    const existingBooks = Array.isArray(this.meta?.stats?.books) ? this.meta.stats.books : [];
    const booksMap = new Map();
    for (const b of [...existingBooks, ...books]) {
      booksMap.set(`${b.classLevel}:${b.subject}`, b);
    }
    const mergedBooks = Array.from(booksMap.values()).sort(
      (a, b) => (a.classLevel - b.classLevel) || String(a.subject).localeCompare(String(b.subject))
    );

    const now = new Date().toISOString();
    const manifest = {
      version: (this.meta?.version || 1) + 1,
      modelId: this.meta.modelId,
      dimensions: this.dimensions,
      createdAt: this.meta.createdAt || now,
      updatedAt: now,
      stats: {
        indexedBooks: mergedBooks.length,
        indexedDocuments,
        indexedChunks: combinedChunks.length,
        indexedEmbeddings: combinedChunks.length,
        duplicatesSkipped: (this.meta?.stats?.duplicatesSkipped || 0) + duplicatesSkipped,
        supportedClasses,
        availableSubjects,
        books: mergedBooks,
        sourceReportSummary
      },
      chunks: combinedChunks
    };

    const buffer = Buffer.from(combinedVectors.buffer, combinedVectors.byteOffset, combinedVectors.byteLength);
    fs.writeFileSync(VECTORS_FILE, buffer);
    fs.writeFileSync(INDEX_FILE, JSON.stringify(manifest), 'utf8');

    this.meta = {
      version: manifest.version,
      modelId: manifest.modelId,
      dimensions: this.dimensions,
      createdAt: manifest.createdAt,
      updatedAt: manifest.updatedAt,
      stats: manifest.stats
    };
    this.chunks = combinedChunks;
    this.vectors = combinedVectors;
    this.loaded = true;

    return {
      previousVectors: existingCount,
      addedVectors: acceptedChunks.length,
      duplicatesSkippedThisRun: duplicatesSkipped,
      ...manifest.stats
    };
  }

  /**
   * Loads persisted index and Float32 vectors from disk without recomputing embeddings.
   */
  load(forceReload = false) {
    if (this.loaded && !forceReload) {
      return true;
    }

    if (!this.hasPersistedIndex()) {
      this.loaded = false;
      this.meta = null;
      this.chunks = [];
      this.vectors = null;
      return false;
    }

    const rawJson = fs.readFileSync(INDEX_FILE, 'utf8');
    const parsed = JSON.parse(rawJson);
    const buf = fs.readFileSync(VECTORS_FILE);

    const dimensions = parsed.dimensions || 384;
    const chunks = Array.isArray(parsed.chunks) ? parsed.chunks : [];
    const expectedBytes = chunks.length * dimensions * Float32Array.BYTES_PER_ELEMENT;

    if (buf.byteLength !== expectedBytes) {
      throw new Error(
        `Corrupted vector store: expected ${expectedBytes} bytes for ${chunks.length}x${dimensions}, got ${buf.byteLength}`
      );
    }

    // Copy into aligned ArrayBuffer for Float32Array
    const alignedBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    this.vectors = new Float32Array(alignedBuffer);
    this.chunks = chunks;
    this.dimensions = dimensions;
    this.meta = {
      version: parsed.version,
      modelId: parsed.modelId,
      dimensions,
      createdAt: parsed.createdAt,
      updatedAt: parsed.updatedAt,
      stats: parsed.stats || {}
    };
    this.loaded = true;
    return true;
  }

  /**
   * Cosine similarity search with strict metadata filtering by classLevel and subject.
   */
  search(queryVector, options = {}) {
    if (!this.loaded) {
      const ok = this.load();
      if (!ok) return [];
    }

    const {
      classLevel = null,
      subject = null,
      chapter = null,
      chapterNumber = null,
      topK = 5,
      minScore = 0.22
    } = options;

    if (!queryVector || queryVector.length !== this.dimensions) {
      return [];
    }

    let queryNormSq = 0;
    for (let d = 0; d < this.dimensions; d++) {
      queryNormSq += queryVector[d] * queryVector[d];
    }
    const queryNorm = Math.sqrt(queryNormSq);
    if (queryNorm === 0) return [];

    const normalizedSubject = subject ? String(subject).trim().toLowerCase() : null;
    const targetClass = classLevel !== null && classLevel !== undefined ? Number(classLevel) : null;
    const normalizedChapter = chapter ? String(chapter).trim().toLowerCase() : null;
    const targetChapterNum =
      chapterNumber !== null && chapterNumber !== undefined && chapterNumber !== ''
        ? Number(chapterNumber)
        : null;

    const scored = [];
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];

      if (targetClass !== null && Number(chunk.classLevel) !== targetClass) {
        continue;
      }
      if (normalizedSubject && String(chunk.subject).trim().toLowerCase() !== normalizedSubject) {
        continue;
      }
      if (targetChapterNum !== null && Number.isFinite(targetChapterNum) && Number(chunk.chapterNumber) !== targetChapterNum) {
        continue;
      }
      if (normalizedChapter && normalizedChapter !== 'all') {
        const chunkChap = String(chunk.chapter || '').trim().toLowerCase();
        if (chunkChap !== normalizedChapter && !chunkChap.includes(normalizedChapter)) {
          continue;
        }
      }

      const offset = i * this.dimensions;
      let dot = 0;
      let vecNormSq = 0;
      for (let d = 0; d < this.dimensions; d++) {
        const v = this.vectors[offset + d];
        dot += queryVector[d] * v;
        vecNormSq += v * v;
      }

      const denom = queryNorm * (Math.sqrt(vecNormSq) || 1);
      const similarity = dot / denom;

      if (similarity >= minScore) {
        scored.push({
          ...chunk,
          score: Number(similarity.toFixed(4))
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  /**
   * Lists distinct NCERT chapters for a given classLevel and subject from loaded vector metadata.
   */
  getChapters(classLevel, subject) {
    if (!this.loaded) {
      const ok = this.load();
      if (!ok) return [];
    }

    const targetClass = Number(classLevel);
    const normalizedSubject = String(subject || '').trim().toLowerCase();
    const map = new Map();

    for (const chunk of this.chunks) {
      if (Number(chunk.classLevel) !== targetClass) continue;
      if (String(chunk.subject || '').trim().toLowerCase() !== normalizedSubject) continue;

      const key = `${chunk.chapterNumber || ''}::${chunk.chapter}`;
      if (!map.has(key)) {
        map.set(key, {
          chapter: chunk.chapter,
          chapterNumber: Number(chunk.chapterNumber) || 0,
          book: chunk.book,
          sourceFile: chunk.sourceFile,
          chunkCount: 0
        });
      }
      map.get(key).chunkCount += 1;
    }

    return [...map.values()].sort((a, b) => (a.chapterNumber - b.chapterNumber) || a.chapter.localeCompare(b.chapter));
  }

  /**
   * Returns all chunks strictly within the given class, subject, and optional chapter filter.
   */
  getChunksByScope({ classLevel, subject, chapter = null, chapterNumber = null } = {}) {
    if (!this.loaded) {
      const ok = this.load();
      if (!ok) return [];
    }

    const targetClass = Number(classLevel);
    const normalizedSubject = String(subject || '').trim().toLowerCase();
    const normalizedChapter = chapter ? String(chapter).trim().toLowerCase() : null;
    const targetChapterNum =
      chapterNumber !== null && chapterNumber !== undefined && chapterNumber !== ''
        ? Number(chapterNumber)
        : null;

    return this.chunks.filter((chunk) => {
      if (Number(chunk.classLevel) !== targetClass) return false;
      if (String(chunk.subject || '').trim().toLowerCase() !== normalizedSubject) return false;
      if (targetChapterNum !== null && Number.isFinite(targetChapterNum) && Number(chunk.chapterNumber) !== targetChapterNum) {
        return false;
      }
      if (normalizedChapter && normalizedChapter !== 'all') {
        const chunkChap = String(chunk.chapter || '').trim().toLowerCase();
        if (chunkChap !== normalizedChapter && !chunkChap.includes(normalizedChapter)) return false;
      }
      return true;
    });
  }

  getStats() {
    if (!this.loaded && this.hasPersistedIndex()) {
      try {
        this.load();
      } catch {
        // Ignore load failure in status query, report not ready
      }
    }

    if (!this.loaded || !this.meta) {
      return {
        ready: false,
        persisted: this.hasPersistedIndex(),
        modelId: null,
        dimensions: 384,
        indexedBooks: 0,
        indexedDocuments: 0,
        indexedChunks: 0,
        indexedEmbeddings: 0,
        supportedClasses: [],
        availableSubjects: [],
        books: [],
        lastIndexedAt: null
      };
    }

    const stats = this.meta.stats || {};
    return {
      ready: this.chunks.length > 0,
      persisted: this.hasPersistedIndex(),
      modelId: this.meta.modelId,
      dimensions: this.dimensions,
      indexedBooks: stats.indexedBooks || 0,
      indexedDocuments: stats.indexedDocuments || 0,
      indexedChunks: this.chunks.length,
      indexedEmbeddings: this.chunks.length,
      supportedClasses: stats.supportedClasses || [],
      availableSubjects: stats.availableSubjects || [],
      books: (stats.books || []).map((b) => ({
        classLevel: b.classLevel,
        subject: b.subject,
        book: b.book,
        chapterCount: b.chapterCount,
        chunksCreated: b.chunksCreated
      })),
      lastIndexedAt: this.meta.updatedAt || this.meta.createdAt || null
    };
  }
}

module.exports = {
  LocalVectorStore,
  VECTOR_STORE_DIR,
  INDEX_FILE,
  VECTORS_FILE
};
