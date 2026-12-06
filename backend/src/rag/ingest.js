const fs = require('fs');
const path = require('path');
const { extractAllArchives } = require('./extractArchives');
const {
  processAllDocuments,
  processIncrementalDocuments,
  REPORT_FILE
} = require('./textProcessor');
const { embedBatch, formatChunkForEmbedding, getModelInfo, MODEL_ID, EMBEDDING_DIM } = require('./embeddingService');
const { LocalVectorStore } = require('./vectorStore');

async function runIngestion({ full = false } = {}) {
  const startedAt = Date.now();
  const vectorStore = new LocalVectorStore();

  console.log('============================================================');
  console.log('VidyaAI NCERT Knowledge Base Ingestion Pipeline');
  console.log('============================================================');

  // Incremental path when existing vector store is already persisted and --full is not requested
  if (!full && vectorStore.hasPersistedIndex() && vectorStore.load()) {
    const existingStats = vectorStore.getStats();
    const existingArchives = new Set(
      vectorStore.chunks.map((c) => c.sourceArchive).filter(Boolean)
    );
    const existingReport = fs.existsSync(REPORT_FILE)
      ? JSON.parse(fs.readFileSync(REPORT_FILE, 'utf8'))
      : null;

    console.log(`\n[Incremental Mode] Preserving existing ${existingStats.indexedChunks} vectors across ${existingStats.indexedBooks} books.`);
    console.log('[1/4] Checking for newly added NCERT ZIP archives...');
    const extractionResult = extractAllArchives({ skipArchives: existingArchives });
    console.log(
      `  -> Total archives found: ${extractionResult.archivesFound}, New PDFs extracted: ${extractionResult.extractedDocs.length}, Errors: ${extractionResult.archiveErrors.length}`
    );

    if (extractionResult.extractedDocs.length === 0) {
      console.log('  -> No new unindexed archives found. Existing index stays untouched.');
      return { report: existingReport, savedStats: existingStats, incremental: true, addedChunks: 0 };
    }

    console.log('\n[2/4] Extracting text, metadata, and chunks for newly added books...');
    const { newChunks, newBooks, report } = await processIncrementalDocuments(
      extractionResult,
      vectorStore.chunks,
      existingReport
    );
    const incSummary = report.lastIncrementalUpdate || {};
    console.log(`  -> New books: ${newBooks.map((b) => `${b.book} (${b.chapterCount} chapters, ${b.pagesScanned} pages)`).join(' | ')}`);
    console.log(`  -> New PDFs scanned: ${incSummary.addedPdfsProcessed || 0} | Pages scanned: ${incSummary.addedPagesScanned || 0}`);
    console.log(`  -> New readable pages: ${incSummary.addedReadablePages || 0} | New unreadable/sparse pages: ${incSummary.addedUnreadablePages || 0}`);
    console.log(`  -> New unique chunks created: ${newChunks.length}`);

    console.log(`\n[3/4] Generating embeddings ONLY for ${newChunks.length} new chunks (${MODEL_ID}, ${EMBEDDING_DIM}d)...`);
    const textsForEmbedding = newChunks.map(formatChunkForEmbedding);
    let lastLoggedPct = -1;
    const newVectors = await embedBatch(textsForEmbedding, 24, (done, total) => {
      const pct = Math.floor((done / total) * 100);
      if (pct >= lastLoggedPct + 20 || done === total) {
        lastLoggedPct = pct;
        console.log(`  -> Embedded ${done}/${total} new chunks (${pct}%)`);
      }
    });

    console.log('\n[4/4] Appending incrementally to persisted vector store...');
    const savedStats = vectorStore.appendIncremental({
      newChunks,
      newVectors,
      books: newBooks,
      sourceReportSummary: {
        archivesFound: report.archivesFound,
        totalPdfsProcessed: report.totalPdfsProcessed,
        chapterPdfsIndexed: report.chapterPdfsIndexed,
        totalPagesScanned: report.totalPagesScanned,
        readableChapterPages: report.readableChapterPages,
        unreadablePagesCount: report.unreadablePagesCount,
        failedDocumentsCount: report.failedDocumentsCount
      }
    });

    const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
    console.log('============================================================');
    console.log(`Incremental ingestion completed in ${elapsedSec}s`);
    console.log(`  Previous Vectors Preserved: ${savedStats.previousVectors}`);
    console.log(`  New Vectors Added: ${savedStats.addedVectors}`);
    console.log(`  Total Indexed Books: ${savedStats.indexedBooks}`);
    console.log(`  Total Indexed Chapters (PDFs): ${savedStats.indexedDocuments}`);
    console.log(`  Total Indexed Chunks/Embeddings: ${savedStats.indexedEmbeddings}`);
    console.log(`  Duplicates Skipped This Run: ${savedStats.duplicatesSkippedThisRun}`);
    console.log(`  Supported Classes: ${savedStats.supportedClasses.join(', ')}`);
    console.log(`  Available Subjects: ${savedStats.availableSubjects.join(', ')}`);
    console.log('============================================================');

    return { report, savedStats, incremental: true };
  }

  console.log('\n[1/4] Extracting NCERT ZIP archives safely...');
  const extractionResult = extractAllArchives();
  console.log(
    `  -> Archives found: ${extractionResult.archivesFound}, PDFs extracted: ${extractionResult.extractedDocs.length}, Archive errors: ${extractionResult.archiveErrors.length}`
  );
  if (extractionResult.archiveErrors.length > 0) {
    console.warn('  -> Archive warnings:', extractionResult.archiveErrors);
  }

  console.log('\n[2/4] Extracting text, metadata, and textbook chunks from PDFs...');
  const { chunks, report, chunksFile, reportFile } = await processAllDocuments(extractionResult);
  console.log(`  -> PDFs scanned: ${report.totalPdfsProcessed} (${report.prelimPdfsRead} prelims, ${report.chapterPdfsIndexed} chapter PDFs indexed)`);
  console.log(`  -> Books indexed: ${report.totalBooksIndexed} | Total pages scanned: ${report.totalPagesScanned}`);
  console.log(`  -> Readable chapter pages: ${report.readableChapterPages} | Unreadable/sparse pages: ${report.unreadablePagesCount}`);
  console.log(`  -> Failed documents: ${report.failedDocumentsCount}`);
  console.log(`  -> Meaningful chunks created: ${chunks.length}`);
  console.log(`  -> Saved chunks to ${path.relative(process.cwd(), chunksFile)}`);
  console.log(`  -> Saved report to ${path.relative(process.cwd(), reportFile)}`);

  console.log(`\n[3/4] Generating local embeddings (${MODEL_ID}, ${EMBEDDING_DIM}d)...`);
  const textsForEmbedding = chunks.map(formatChunkForEmbedding);
  let lastLoggedPct = -1;
  const vectors = await embedBatch(textsForEmbedding, 24, (done, total) => {
    const pct = Math.floor((done / total) * 100);
    if (pct >= lastLoggedPct + 20 || done === total) {
      lastLoggedPct = pct;
      console.log(`  -> Embedded ${done}/${total} chunks (${pct}%)`);
    }
  });

  console.log('\n[4/4] Persisting local vector store to disk...');
  const savedStats = vectorStore.saveIndex({
    chunks,
    vectors,
    modelId: MODEL_ID,
    dimensions: EMBEDDING_DIM,
    books: report.books,
    sourceReportSummary: {
      archivesFound: report.archivesFound,
      totalPdfsProcessed: report.totalPdfsProcessed,
      chapterPdfsIndexed: report.chapterPdfsIndexed,
      totalPagesScanned: report.totalPagesScanned,
      readableChapterPages: report.readableChapterPages,
      unreadablePagesCount: report.unreadablePagesCount,
      failedDocumentsCount: report.failedDocumentsCount
    }
  });

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log('============================================================');
  console.log(`Ingestion completed in ${elapsedSec}s`);
  console.log(`  Model: ${MODEL_ID} (${getModelInfo().cachedOnDisk ? 'cached locally' : 'loaded'})`);
  console.log(`  Indexed Books: ${savedStats.indexedBooks}`);
  console.log(`  Indexed Documents (chapters): ${savedStats.indexedDocuments}`);
  console.log(`  Indexed Chunks: ${savedStats.indexedChunks}`);
  console.log(`  Indexed Embeddings: ${savedStats.indexedEmbeddings}`);
  console.log(`  Duplicates Skipped: ${savedStats.duplicatesSkipped}`);
  console.log(`  Supported Classes: ${savedStats.supportedClasses.join(', ')}`);
  console.log(`  Available Subjects: ${savedStats.availableSubjects.join(', ')}`);
  console.log('============================================================');

  return { report, savedStats, incremental: false };
}

if (require.main === module) {
  const full = process.argv.includes('--full');
  runIngestion({ full }).catch((err) => {
    console.error('Fatal ingestion error:', err);
    process.exit(1);
  });
}

module.exports = { runIngestion };
