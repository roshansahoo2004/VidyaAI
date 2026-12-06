const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { extractPdfDocument } = require('./pdfExtractor');

const PROCESSED_DIR = path.join(__dirname, '../data/processed');
const CHUNKS_FILE = path.join(PROCESSED_DIR, 'chunks.json');
const REPORT_FILE = path.join(PROCESSED_DIR, 'ingestionReport.json');

const KNOWN_NCERT_BOOK_META = {
  'class1/english': { series: 'Mridang', title: 'Mridang — Textbook of English for Class 1' },
  'class1/mathematics': { series: 'Joyful Mathematics', title: 'Joyful Mathematics — Class 1' },
  'class2/english': { series: 'Mridang', title: 'Mridang — Textbook of English for Class 2' },
  'class2/mathematics': { series: 'Joyful Mathematics', title: 'Joyful Mathematics — Class 2' },
  'class3/english': { series: 'Santoor', title: 'Santoor — Textbook of English for Class 3' },
  'class3/mathematics': { series: 'Maths Mela', title: 'Maths Mela — Textbook of Mathematics for Class 3' },
  'class4/english': { series: 'Santoor', title: 'Santoor — Textbook of English for Grade 4' },
  'class4/mathematics': { series: 'Maths Mela', title: 'Maths Mela — Textbook of Mathematics for Grade 4' },
  'class5/english': { series: 'Santoor', title: 'Santoor — Textbook of English for Grade 5' },
  'class5/mathematics': { series: 'Maths Mela', title: 'Maths Mela — Textbook of Mathematics for Grade 5' },
  'class3/evs': { series: 'Our Wondrous World', title: 'Our Wondrous World — The World Around Us (Class 3)' },
  'class4/evs': { series: 'Our Wondrous World', title: 'Our Wondrous World — The World Around Us (Grade 4)' },
  'class5/evs': { series: 'Our Wondrous World', title: 'Our Wondrous World — The World Around Us (Grade 5)' }
};

function cleanBookString(raw = '') {
  return String(raw)
    .replace(/Mathe\s*M\s*atics/gi, 'Mathematics')
    .replace(/EnJlish/g, 'English')
    .replace(/\*raGe/g, 'Grade')
    .replace(/\bO ur\b/g, 'Our')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts official NCERT book title from prelims PDF (`*ps.pdf`), falling back cleanly if font encoding garbles glyphs.
 */
function extractBookTitleFromPrelims(prelimsDoc, classLevel, subject) {
  const key = `class${classLevel}/${subject.toLowerCase()}`;
  const fallback = KNOWN_NCERT_BOOK_META[key]?.title || `NCERT Class ${classLevel} ${subject}`;
  if (!prelimsDoc || !Array.isArray(prelimsDoc.pages)) return fallback;

  const p1 = cleanBookString(prelimsDoc.pages[0]?.text || '');
  const p2 = cleanBookString(prelimsDoc.pages[1]?.text || '');
  const combined = `${p1}\n${p2}`;

  const seriesMatch = combined.match(/\d{4}\s*[–—-]\s*(Mridang|Joyful Mathematics|Santoor|Maths Mela)/i);
  const series = seriesMatch
    ? cleanBookString(seriesMatch[1]).replace(/MATHS MELA/i, 'Maths Mela')
    : (KNOWN_NCERT_BOOK_META[key]?.series || '');

  if (series) {
    return KNOWN_NCERT_BOOK_META[key]?.title || `${series} — Class ${classLevel} ${subject}`;
  }
  return fallback;
}

/**
 * Parses Contents pages from `*ps.pdf` to recover real NCERT chapter numbers and titles.
 */
function parseChaptersFromPrelims(prelimsDoc, expectedCount = 0) {
  if (!prelimsDoc || !Array.isArray(prelimsDoc.pages)) return [];

  const tocPages = prelimsDoc.pages.filter((p) => {
    if (!p.text) return false;
    return /(?:^|\n)\s*c\s*ontents\b/im.test(p.text);
  });

  // Fallback only if no line-anchored Contents header matched
  if (tocPages.length === 0) {
    for (const p of prelimsDoc.pages) {
      if (p.text && p.page >= prelimsDoc.numPages - 2 && /\bcontents\b/i.test(p.text)) {
        tocPages.push(p);
      }
    }
  }

  // Include immediate continuation page after Contents if TOC spans 2 pages (e.g., p.13 + p.14)
  const tocPageNums = new Set(tocPages.map((p) => p.page));
  for (const pageNum of [...tocPageNums]) {
    if (pageNum + 1 <= prelimsDoc.numPages) {
      const nextPage = prelimsDoc.pages.find((p) => p.page === pageNum + 1);
      if (nextPage && nextPage.text && /\b\d{1,3}\b/.test(nextPage.text) && !/constitution|talisman/i.test(nextPage.text)) {
        tocPageNums.add(pageNum + 1);
      }
    }
  }

  const lines = [];
  for (const p of prelimsDoc.pages) {
    if (!tocPageNums.has(p.page)) continue;
    for (const rawLine of p.text.split(/\n+/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (/^(c\s*ontents(\s+contents)*|foreword.*|about the book.*|[ivxlcdm]+)$/i.test(line)) continue;
      if (/^(self[- ]?assessment\s*\d*|puzzles|learning material sheets)\s*\d*$/i.test(line)) continue;
      lines.push(line);
    }
  }

  // Case A: Explicit numbered "Chapter N : Title Page" or "N. Title Page"
  const fullText = lines.join('\n');
  const numberedEntries = [];
  const numberedRegex = /(?:^|\n)(?:Chapter\s+)?(\d{1,2})\s*[:.]\s*([^\n]+(?:\n(?!\s*(?:Chapter\s+\d{1,2}\s*[:.]|\d{1,2}\s*[.:]|Unit\s*\d+|Foreword|About|Self|Puzzles|Learning|Contents))[^\n]+)*)/gi;
  let match;
  while ((match = numberedRegex.exec(fullText)) !== null) {
    const num = Number(match[1]);
    // Strip end-of-line page numbers before unwrapping newlines (preserves numbers inside titles like "Making 10 (Numbers 10 to 20)")
    let rawTitle = match[2].replace(/\s+\d{1,3}(?=\n|$)/g, '');
    rawTitle = cleanBookString(rawTitle.replace(/\n+/g, ' '));
    rawTitle = rawTitle.replace(/\bUnit\s+\d+.*$/i, '').trim();
    rawTitle = rawTitle.replace(/\bContents(?:\s+Contents)*$/i, '').trim();
    rawTitle = rawTitle.replace(/\s+\d{1,3}$/, '').replace(/\s+/g, ' ').trim();
    if (num >= 1 && num <= 25 && rawTitle.length >= 2) {
      numberedEntries.push({ number: num, title: rawTitle });
    }
  }

  const minExpectedForNumbered = expectedCount ? Math.max(5, Math.ceil(expectedCount * 0.75)) : 5;
  if (numberedEntries.length >= minExpectedForNumbered) {
    const byNum = new Map();
    for (const item of numberedEntries) {
      if (!byNum.has(item.number)) {
        byNum.set(item.number, item);
      }
    }
    return Array.from(byNum.values()).sort((a, b) => a.number - b.number);
  }

  // Case B: Unnumbered chapter TOC under Units (Class 1 & 2 Mridang: "<Title> <PageNum>")
  const parsedItems = [];
  for (const line of lines) {
    if (/^(?:Unit\s*\d+|\d+\.)\s*[:.]?\s*[A-Za-z]/i.test(line) && !/\d{1,3}$/.test(line)) {
      continue;
    }
    const m = line.match(/^(.+?)\s+(\d{1,3})$/);
    if (m) {
      let title = m[1].replace(/\s+/g, ' ').trim();
      const startPage = Number(m[2]);
      if (/^(Foreword|About the Book|Contents|Unit\b)/i.test(title) || title.length > 75) continue;
      parsedItems.push({ startPage, title });
    } else if (parsedItems.length > 0 && !/^\d+$/.test(line) && line.length <= 45) {
      parsedItems[parsedItems.length - 1].title = `${parsedItems[parsedItems.length - 1].title} ${line}`
        .replace(/\s+/g, ' ')
        .trim();
    }
  }

  parsedItems.sort((a, b) => a.startPage - b.startPage);
  return parsedItems.map((entry, idx) => ({
    number: idx + 1,
    title: entry.title
  }));
}

/**
 * Fallback chapter title inference from page 1 of a chapter PDF when TOC mapping isn't available.
 */
function inferChapterTitleFromPages(pages, chapterNum) {
  const firstPageText = pages.find((p) => p.readable)?.text || '';
  const candidateLines = firstPageText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && l.length < 70 && !/^(Let us|Unit\s*\d+|Chapter\s*\d*|\d+|Note to)/i.test(l));
  return candidateLines[0] || `Chapter ${chapterNum}`;
}

/**
 * Splits multi-page educational text from one chapter into coherent chunks while preserving page ranges.
 */
function chunkChapterPages(pages, meta, options = {}) {
  const targetChars = options.targetChars || 700;
  const maxChars = options.maxChars || 880;
  const overlapChars = options.overlapChars || 120;

  // Build paragraph blocks tagged with their exact PDF page number
  const units = [];
  for (const p of pages) {
    if (!p.readable || !p.text) continue;
    const rawBlocks = p.text
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    // If single page is one big newline-separated block, group cleanly by sentences/lines around 250-350 chars
    for (const block of rawBlocks) {
      if (block.length <= maxChars) {
        units.push({ page: p.page, text: block });
      } else {
        const subLines = block.split(/(?<=[.!?।])\s+|\n/);
        let acc = '';
        for (const sl of subLines) {
          const piece = sl.trim();
          if (!piece) continue;
          if (acc && acc.length + piece.length + 1 > maxChars) {
            units.push({ page: p.page, text: acc.trim() });
            acc = piece;
          } else {
            acc = acc ? `${acc} ${piece}` : piece;
          }
        }
        if (acc.trim()) {
          units.push({ page: p.page, text: acc.trim() });
        }
      }
    }
  }

  const rawChunks = [];
  let buffer = [];
  let bufferLen = 0;

  const flushBuffer = () => {
    if (buffer.length === 0) return;
    const text = buffer.map((u) => u.text).join('\n').trim();
    if (!text) return;
    const pageStart = buffer[0].page;
    const pageEnd = buffer[buffer.length - 1].page;
    rawChunks.push({ text, pageStart, pageEnd });
  };

  for (const unit of units) {
    if (bufferLen > 0 && bufferLen + unit.text.length + 1 > maxChars && bufferLen >= 220) {
      flushBuffer();
      // Keep overlap tail units/characters up to overlapChars
      const overlapUnits = [];
      let ovLen = 0;
      for (let i = buffer.length - 1; i >= 0; i--) {
        const u = buffer[i];
        if (ovLen + u.text.length <= overlapChars + 80 || overlapUnits.length === 0) {
          const slice = u.text.length > overlapChars
            ? u.text.slice(-overlapChars).replace(/^\S*\s+/, '')
            : u.text;
          overlapUnits.unshift({ page: u.page, text: slice });
          ovLen += slice.length;
        }
        if (ovLen >= overlapChars) break;
      }
      buffer = overlapUnits;
      bufferLen = ovLen;
    }

    buffer.push(unit);
    bufferLen += unit.text.length + 1;

    if (bufferLen >= targetChars) {
      flushBuffer();
      const last = buffer[buffer.length - 1];
      const ovText = last.text.length > overlapChars
        ? last.text.slice(-overlapChars).replace(/^\S*\s+/, '')
        : last.text;
      buffer = ovText ? [{ page: last.page, text: ovText }] : [];
      bufferLen = ovText.length;
    }
  }

  // Flush trailing buffer (merge small tail into previous chunk if tiny and contiguous)
  if (buffer.length > 0) {
    const tailText = buffer.map((u) => u.text).join('\n').trim();
    if (tailText.length >= 60) {
      if (rawChunks.length > 0 && tailText.length < 180 && rawChunks[rawChunks.length - 1].text.length + tailText.length < 950) {
        const prev = rawChunks[rawChunks.length - 1];
        // Avoid duplicating overlap text
        if (!prev.text.endsWith(tailText)) {
          prev.text = `${prev.text}\n${tailText}`.trim();
          prev.pageEnd = buffer[buffer.length - 1].page;
        }
      } else {
        rawChunks.push({
          text: tailText,
          pageStart: buffer[0].page,
          pageEnd: buffer[buffer.length - 1].page
        });
      }
    }
  }

  // Deduplicate exact identical consecutive chunks (can arise on very short chapters with overlap)
  const uniqueChunks = [];
  const seenHashes = new Set();

  for (let i = 0; i < rawChunks.length; i++) {
    const c = rawChunks[i];
    if (c.text.length < 40) continue;
    const contentHash = crypto
      .createHash('sha256')
      .update(`${meta.classLevel}|${meta.subject}|${meta.sourceFile}|${c.text}`)
      .digest('hex')
      .slice(0, 16);

    if (seenHashes.has(contentHash)) continue;
    seenHashes.add(contentHash);

    const chunkIndex = uniqueChunks.length + 1;
    const pageLabel = c.pageStart === c.pageEnd ? `${c.pageStart}` : `${c.pageStart}-${c.pageEnd}`;
    const id = `c${meta.classLevel}_${meta.subject.toLowerCase().slice(0, 4)}_${meta.sourceFile.replace('.pdf', '')}_k${chunkIndex}`;

    uniqueChunks.push({
      id,
      contentHash,
      classLevel: meta.classLevel,
      subject: meta.subject,
      book: meta.book,
      chapter: meta.chapter,
      chapterNumber: meta.chapterNumber,
      page: pageLabel,
      pageStart: c.pageStart,
      pageEnd: c.pageEnd,
      chunkIndex,
      sourceFile: meta.sourceFile,
      sourceArchive: meta.sourceArchive,
      text: c.text
    });
  }

  return uniqueChunks;
}

/**
 * Processes all extracted PDFs into structured chunks and generates an honest ingestion report.
 */
async function processAllDocuments(extractionResult) {
  fs.mkdirSync(PROCESSED_DIR, { recursive: true });

  const docs = extractionResult.extractedDocs || [];
  // Group PDFs by (classLevel, subject)
  const groups = new Map();
  for (const d of docs) {
    const key = `${d.classLevel}::${d.subject}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }

  const allChunks = [];
  const books = [];
  const unreadablePages = [];
  const failedDocuments = [];

  let totalPdfsProcessed = 0;
  let chapterPdfsIndexed = 0;
  let prelimPdfsRead = 0;
  let totalPagesScanned = 0;
  let readablePagesCount = 0;

  for (const [, groupDocs] of Array.from(groups.entries()).sort()) {
    groupDocs.sort((a, b) => a.sourceFile.localeCompare(b.sourceFile));
    const { classLevel, subject, archiveName } = groupDocs[0];

    const prelimDocEntry = groupDocs.find((d) => /ps\.pdf$/i.test(d.sourceFile));
    const chapterDocEntries = groupDocs.filter((d) => !/ps\.pdf$/i.test(d.sourceFile));

    let bookTitle = KNOWN_NCERT_BOOK_META[`class${classLevel}/${subject.toLowerCase()}`]?.title
      || `NCERT Class ${classLevel} ${subject}`;
    let tocChapters = [];

    if (prelimDocEntry) {
      try {
        const parsedPrelim = await extractPdfDocument(prelimDocEntry.filePath);
        totalPdfsProcessed += 1;
        prelimPdfsRead += 1;
        totalPagesScanned += parsedPrelim.numPages;
        bookTitle = extractBookTitleFromPrelims(parsedPrelim, classLevel, subject);
        tocChapters = parseChaptersFromPrelims(parsedPrelim, chapterDocEntries.length);
      } catch (err) {
        failedDocuments.push({
          classLevel,
          subject,
          sourceFile: prelimDocEntry.sourceFile,
          role: 'prelims',
          error: err.message
        });
      }
    }

    let bookChunks = 0;
    let bookPages = 0;
    const chapterTitles = [];

    for (let idx = 0; idx < chapterDocEntries.length; idx++) {
      const entry = chapterDocEntries[idx];
      const numMatch = entry.sourceFile.match(/(\d{2})\.pdf$/i);
      const chapterNumber = numMatch ? Number(numMatch[1]) : idx + 1;

      try {
        const parsed = await extractPdfDocument(entry.filePath);
        totalPdfsProcessed += 1;
        totalPagesScanned += parsed.numPages;
        bookPages += parsed.numPages;

        const tocMatch = tocChapters.find((c) => c.number === chapterNumber) || tocChapters[chapterNumber - 1];
        const chapterTitle = tocMatch
          ? `Chapter ${chapterNumber}: ${tocMatch.title}`
          : `Chapter ${chapterNumber}: ${inferChapterTitleFromPages(parsed.pages, chapterNumber)}`;

        chapterTitles.push({ chapterNumber, title: chapterTitle, sourceFile: entry.sourceFile, pages: parsed.numPages });

        for (const u of parsed.unreadablePages) {
          unreadablePages.push({
            classLevel,
            subject,
            book: bookTitle,
            chapter: chapterTitle,
            sourceFile: entry.sourceFile,
            page: u.page,
            reason: u.reason
          });
        }

        const pageReadableCount = parsed.pages.filter((p) => p.readable).length;
        readablePagesCount += pageReadableCount;

        if (pageReadableCount === 0) {
          failedDocuments.push({
            classLevel,
            subject,
            sourceFile: entry.sourceFile,
            role: 'chapter',
            error: 'No extractable text found in any page (likely scanned images only).'
          });
          continue;
        }

        const chunks = chunkChapterPages(parsed.pages, {
          classLevel,
          subject,
          book: bookTitle,
          chapter: chapterTitle,
          chapterNumber,
          sourceFile: entry.sourceFile,
          sourceArchive: archiveName
        });

        if (chunks.length > 0) {
          chapterPdfsIndexed += 1;
          bookChunks += chunks.length;
          allChunks.push(...chunks);
        } else {
          failedDocuments.push({
            classLevel,
            subject,
            sourceFile: entry.sourceFile,
            role: 'chapter',
            error: 'Extracted text fell below minimum chunk length threshold.'
          });
        }
      } catch (err) {
        failedDocuments.push({
          classLevel,
          subject,
          sourceFile: entry.sourceFile,
          role: 'chapter',
          error: err.message
        });
      }
    }

    books.push({
      classLevel,
      subject,
      book: bookTitle,
      sourceArchive: archiveName,
      chapterCount: chapterDocEntries.length,
      pagesScanned: bookPages,
      chunksCreated: bookChunks,
      chapters: chapterTitles
    });
  }

  const mergedReport = {
    generatedAt: new Date().toISOString(),
    archivesFound: extractionResult.archivesFound || 0,
    archiveErrors: extractionResult.archiveErrors || [],
    totalPdfsProcessed,
    prelimPdfsRead,
    chapterPdfsIndexed,
    totalBooksIndexed: books.length,
    totalPagesScanned,
    readableChapterPages: readablePagesCount,
    unreadablePagesCount: unreadablePages.length,
    failedDocumentsCount: failedDocuments.length,
    totalChunks: allChunks.length,
    supportedClasses: [...new Set(books.map((b) => b.classLevel))].sort((a, b) => a - b),
    availableSubjects: [...new Set(books.map((b) => b.subject))].sort(),
    books,
    unreadablePages,
    failedDocuments
  };

  fs.writeFileSync(CHUNKS_FILE, JSON.stringify({ chunks: allChunks }, null, 2), 'utf8');
  fs.writeFileSync(REPORT_FILE, JSON.stringify(mergedReport, null, 2), 'utf8');

  return { chunks: allChunks, report: mergedReport, chunksFile: CHUNKS_FILE, reportFile: REPORT_FILE };
}

/**
 * Incrementally processes only newly extracted archives and merges them with the existing chunks & report.
 */
async function processIncrementalDocuments(extractionResult, existingChunks = [], existingReport = null) {
  const newResult = await processAllDocumentsWithoutOverwrite(extractionResult);
  const oldBooks = Array.isArray(existingReport?.books) ? existingReport.books : [];
  const oldUnreadable = Array.isArray(existingReport?.unreadablePages) ? existingReport.unreadablePages : [];
  const oldFailed = Array.isArray(existingReport?.failedDocuments) ? existingReport.failedDocuments : [];

  const mergedBooksMap = new Map();
  for (const b of [...oldBooks, ...newResult.books]) {
    mergedBooksMap.set(`${b.classLevel}::${b.subject}`, b);
  }
  const mergedBooks = Array.from(mergedBooksMap.values()).sort(
    (a, b) => (a.classLevel - b.classLevel) || String(a.subject).localeCompare(String(b.subject))
  );

  const existingIds = new Set(existingChunks.map((c) => c.id));
  const newUniqueChunks = newResult.chunks.filter((c) => !existingIds.has(c.id));
  const combinedChunks = [...existingChunks, ...newUniqueChunks];
  const mergedUnreadable = [...oldUnreadable, ...newResult.unreadablePages];
  const mergedFailed = [...oldFailed, ...newResult.failedDocuments];

  const report = {
    generatedAt: new Date().toISOString(),
    archivesFound: extractionResult.archivesFound || (existingReport?.archivesFound || 0),
    archiveErrors: [...(existingReport?.archiveErrors || []), ...(extractionResult.archiveErrors || [])],
    totalPdfsProcessed: (existingReport?.totalPdfsProcessed || 0) + newResult.totalPdfsProcessed,
    prelimPdfsRead: (existingReport?.prelimPdfsRead || 0) + newResult.prelimPdfsRead,
    chapterPdfsIndexed: (existingReport?.chapterPdfsIndexed || 0) + newResult.chapterPdfsIndexed,
    totalBooksIndexed: mergedBooks.length,
    totalPagesScanned: (existingReport?.totalPagesScanned || 0) + newResult.totalPagesScanned,
    readableChapterPages: (existingReport?.readableChapterPages || 0) + newResult.readableChapterPages,
    unreadablePagesCount: mergedUnreadable.length,
    failedDocumentsCount: mergedFailed.length,
    totalChunks: combinedChunks.length,
    supportedClasses: [...new Set(mergedBooks.map((b) => b.classLevel))].sort((a, b) => a - b),
    availableSubjects: [...new Set(mergedBooks.map((b) => b.subject))].sort(),
    books: mergedBooks,
    unreadablePages: mergedUnreadable,
    failedDocuments: mergedFailed,
    lastIncrementalUpdate: {
      addedBooks: newResult.books.map((b) => ({
        classLevel: b.classLevel,
        subject: b.subject,
        book: b.book,
        sourceArchive: b.sourceArchive,
        chapterCount: b.chapterCount,
        pagesScanned: b.pagesScanned,
        chunksCreated: b.chunksCreated
      })),
      addedPdfsProcessed: newResult.totalPdfsProcessed,
      addedPagesScanned: newResult.totalPagesScanned,
      addedReadablePages: newResult.readableChapterPages,
      addedUnreadablePages: newResult.unreadablePages.length,
      addedFailedDocs: newResult.failedDocuments.length,
      addedChunks: newUniqueChunks.length
    }
  };

  fs.mkdirSync(PROCESSED_DIR, { recursive: true });
  fs.writeFileSync(CHUNKS_FILE, JSON.stringify({ chunks: combinedChunks }, null, 2), 'utf8');
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2), 'utf8');

  return {
    newChunks: newUniqueChunks,
    allChunks: combinedChunks,
    newBooks: newResult.books,
    report,
    chunksFile: CHUNKS_FILE,
    reportFile: REPORT_FILE
  };
}

async function processAllDocumentsWithoutOverwrite(extractionResult) {
  const prevChunksRaw = fs.existsSync(CHUNKS_FILE) ? fs.readFileSync(CHUNKS_FILE, 'utf8') : null;
  const prevReportRaw = fs.existsSync(REPORT_FILE) ? fs.readFileSync(REPORT_FILE, 'utf8') : null;
  const res = await processAllDocuments(extractionResult);
  if (prevChunksRaw) fs.writeFileSync(CHUNKS_FILE, prevChunksRaw, 'utf8');
  if (prevReportRaw) fs.writeFileSync(REPORT_FILE, prevReportRaw, 'utf8');
  return {
    chunks: res.chunks,
    books: res.report.books,
    unreadablePages: res.report.unreadablePages,
    failedDocuments: res.report.failedDocuments,
    totalPdfsProcessed: res.report.totalPdfsProcessed,
    prelimPdfsRead: res.report.prelimPdfsRead,
    chapterPdfsIndexed: res.report.chapterPdfsIndexed,
    totalPagesScanned: res.report.totalPagesScanned,
    readableChapterPages: res.report.readableChapterPages
  };
}

module.exports = {
  processAllDocuments,
  processIncrementalDocuments,
  chunkChapterPages,
  parseChaptersFromPrelims,
  extractBookTitleFromPrelims,
  PROCESSED_DIR,
  CHUNKS_FILE,
  REPORT_FILE
};
