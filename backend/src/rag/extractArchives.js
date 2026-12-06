const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const KNOWLEDGE_BASE_DIR = path.join(__dirname, '..', 'data', 'knowledgeBase');
const EXTRACTED_DIR = path.join(__dirname, '..', 'data', 'extracted');

function parseClassAndSubject(relativeZipPath) {
  const parts = relativeZipPath.split(path.sep);
  let classLevel = null;
  let subject = null;

  for (const part of parts) {
    const clsMatch = part.match(/^class(\d+)$/i);
    if (clsMatch) classLevel = Number(clsMatch[1]);
    if (/^english$/i.test(part)) subject = 'English';
    if (/^mathematics$/i.test(part)) subject = 'Mathematics';
    if (/^evs$/i.test(part)) subject = 'EVS';
  }
  return { classLevel, subject };
}

function walkZipFiles(dir, baseDir = dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkZipFiles(fullPath, baseDir));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.zip')) {
      results.push({
        fullPath,
        relativePath: path.relative(baseDir, fullPath),
        fileName: entry.name
      });
    }
  }
  return results;
}

/**
 * Safely extracts PDFs from all NCERT ZIP archives without deleting original ZIPs.
 */
function extractAllArchives({ skipArchives = null } = {}) {
  const zips = walkZipFiles(KNOWLEDGE_BASE_DIR);
  const extractedDocs = [];
  const archiveErrors = [];

  for (const zipInfo of zips) {
    if (skipArchives && skipArchives.has(zipInfo.fileName)) {
      continue;
    }
    const { classLevel, subject } = parseClassAndSubject(zipInfo.relativePath);
    if (!classLevel || !subject) {
      archiveErrors.push({
        archive: zipInfo.relativePath,
        error: 'Could not determine classLevel or subject from directory path'
      });
      continue;
    }

    const targetDir = path.join(EXTRACTED_DIR, `class${classLevel}`, subject.toLowerCase());
    fs.mkdirSync(targetDir, { recursive: true });

    try {
      const zip = new AdmZip(zipInfo.fullPath);
      const entries = zip.getEntries();

      for (const entry of entries) {
        if (entry.isDirectory) continue;
        const baseName = path.basename(entry.entryName);
        if (!baseName.toLowerCase().endsWith('.pdf')) continue;

        // Guard against unsafe paths
        const resolvedDest = path.resolve(targetDir, baseName);
        if (!resolvedDest.startsWith(path.resolve(targetDir) + path.sep)) {
          archiveErrors.push({
            archive: zipInfo.relativePath,
            entry: entry.entryName,
            error: 'Skipped unsafe path entry'
          });
          continue;
        }

        const pdfBuffer = entry.getData();
        fs.writeFileSync(resolvedDest, pdfBuffer);

        extractedDocs.push({
          classLevel,
          subject,
          archiveName: zipInfo.fileName,
          archiveCode: path.basename(zipInfo.fileName, '.zip'),
          sourceFile: baseName,
          filePath: resolvedDest,
          sizeBytes: pdfBuffer.length
        });
      }
    } catch (err) {
      archiveErrors.push({
        archive: zipInfo.relativePath,
        error: err.message
      });
    }
  }

  // Sort consistently by class, subject, and filename (ps first, then 01, 02...)
  extractedDocs.sort((a, b) => {
    if (a.classLevel !== b.classLevel) return a.classLevel - b.classLevel;
    if (a.subject !== b.subject) return a.subject.localeCompare(b.subject);
    return a.sourceFile.localeCompare(b.sourceFile);
  });

  return {
    knowledgeBaseDir: KNOWLEDGE_BASE_DIR,
    extractedDir: EXTRACTED_DIR,
    archivesFound: zips.length,
    extractedDocs,
    archiveErrors
  };
}

module.exports = {
  extractAllArchives,
  KNOWLEDGE_BASE_DIR,
  EXTRACTED_DIR
};
