const fs = require('fs');
const path = require('path');

let pdfjsLibPromise = null;

async function getPdfJs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = import('pdfjs-dist/legacy/build/pdf.mjs');
  }
  return pdfjsLibPromise;
}

/**
 * Reconstructs clean line-preserving text from pdfjs text items on a single page.
 */
function buildPageText(items) {
  if (!Array.isArray(items) || items.length === 0) return '';

  const lines = [];
  let currentLine = [];
  let lastY = null;

  for (const item of items) {
    const str = typeof item.str === 'string' ? item.str : '';
    const y = Array.isArray(item.transform) ? item.transform[5] : null;

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
      if (currentLine.length > 0) {
        lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
        currentLine = [];
      }
    }

    if (str.trim().length > 0) {
      currentLine.push(str.trim());
    }

    if (item.hasEOL) {
      if (currentLine.length > 0) {
        lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
        currentLine = [];
      }
      lastY = null;
    } else if (y !== null) {
      lastY = y;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
  }

  return lines.filter(Boolean).join('\n');
}

/**
 * Cleans NCERT PDF printing artifacts while keeping math expressions and educational text intact.
 */
function cleanEducationalText(rawText) {
  if (!rawText) return '';

  const filteredLines = rawText
    .split('\n')
    .map((line) => line.replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').trim())
    .filter((line) => {
      if (!line) return false;
      if (/^Reprint\s+\d{4}[-–]\d{2,4}$/i.test(line)) return false;
      if (/^Rationalised\s+\d{4}[-–]\d{2,4}$/i.test(line)) return false;
      if (/\.indd\s+\d+/i.test(line)) return false;
      if (/^(Prelims|Chapter\s*\d+)\.indd/i.test(line)) return false;
      if (/^\d{1,3}$/.test(line)) return false; // standalone page footer number
      return true;
    });

  return filteredLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts text page-by-page from a PDF file and tracks unreadable/empty pages.
 */
async function extractPdfDocument(filePath) {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(fs.readFileSync(filePath));
  const loadingTask = pdfjs.getDocument({
    data,
    verbosity: 0,
    useSystemFonts: true,
    disableFontFace: true
  });

  const pdfDoc = await loadingTask.promise;
  let pdfTitle = '';
  try {
    const meta = await pdfDoc.getMetadata();
    pdfTitle = (meta?.info?.Title || '').trim();
  } catch {
    pdfTitle = '';
  }

  const pages = [];
  const unreadablePages = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    try {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const rawPageText = buildPageText(textContent.items);
      const cleaned = cleanEducationalText(rawPageText);

      if (cleaned.length < 15) {
        unreadablePages.push({
          page: pageNum,
          reason: cleaned.length === 0 ? 'No selectable text (image/cover page)' : 'Minimal text (<15 chars)'
        });
      }

      pages.push({
        page: pageNum,
        text: cleaned,
        readable: cleaned.length >= 15
      });
    } catch (pageErr) {
      unreadablePages.push({
        page: pageNum,
        reason: pageErr.message || 'Page read error'
      });
      pages.push({
        page: pageNum,
        text: '',
        readable: false
      });
    }
  }

  if (typeof pdfDoc.destroy === 'function') {
    await pdfDoc.destroy();
  } else if (typeof loadingTask.destroy === 'function') {
    await loadingTask.destroy();
  }

  return {
    fileName: path.basename(filePath),
    numPages: pdfDoc.numPages,
    pdfTitle,
    pages,
    unreadablePages
  };
}

module.exports = {
  extractPdfDocument,
  cleanEducationalText
};
