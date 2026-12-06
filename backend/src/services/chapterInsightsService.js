const groqService = require('./groqService');
const ragService = require('./ragService');
const { VALID_CLASSES, VALID_SUBJECTS, VALID_LANGUAGES } = require('../middleware/validation');

class ChapterInsightsService {
  constructor() {
    this.cache = new Map();
    this.MAX_CACHE = 80;
  }

  getCached(key) {
    if (!this.cache.has(key)) return null;
    const val = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }

  setCached(key, val) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.MAX_CACHE) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, val);
  }

  async generateInsights({
    classLevel = 3,
    subject = 'EVS',
    chapter = '',
    chapterNumber = null,
    language = 'English',
    mode = 'summary'
  } = {}) {
    const cls = VALID_CLASSES.includes(Number(classLevel)) ? Number(classLevel) : 3;
    const subj = VALID_SUBJECTS.includes(subject) ? subject : 'EVS';
    const lang = VALID_LANGUAGES.includes(language) ? language : 'English';
    const taskMode = mode === 'concepts' ? 'concepts' : 'summary';

    const chapterCtx = ragService.getChapterWideContext({
      classLevel: cls,
      subject: subj,
      chapter,
      chapterNumber
    });

    if (!chapterCtx.hasCoverage || chapterCtx.chunks.length === 0) {
      const err = new Error(`No indexed NCERT textbook content found for Class ${cls} ${subj} (${chapter || 'selected chapter'}).`);
      err.status = 404;
      err.code = 'CHAPTER_NOT_INDEXED';
      throw err;
    }

    const indexVersion = ragService.getIndexVersion();
    const cacheKey = `${cls}::${chapterCtx.indexedSubject}::${chapterCtx.chapter}::${lang}::${taskMode}::v${indexVersion}`;
    const cached = this.getCached(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const scienceNote = chapterCtx.isMappedScience
      ? `Note: For Class ${cls} Science, content is retrieved from the integrated NCERT "The World Around Us" (${chapterCtx.book}) textbook.`
      : '';

    if (!groqService.isAvailable) {
      const demoBullets = chapterCtx.sources
        .slice(0, 4)
        .map((s) => `- **Page ${s.page}**: ${s.excerpt}`)
        .join('\n');

      return {
        title: chapterCtx.chapter,
        book: chapterCtx.book,
        chapter: chapterCtx.chapter,
        chapterNumber: chapterCtx.chapterNumber,
        classLevel: cls,
        subject: subj,
        indexedSubject: chapterCtx.indexedSubject,
        isMappedScience: chapterCtx.isMappedScience,
        language: lang,
        mode: taskMode,
        content: `### ${chapterCtx.chapter}\n${scienceNote ? `${scienceNote}\n\n` : ''}*(Demo Mode — set GROQ_API_KEY for full ${lang} AI ${taskMode === 'concepts' ? 'key concepts' : 'summary'})*\n\n**Indexed Excerpts from ${chapterCtx.book}:**\n${demoBullets}`,
        sources: chapterCtx.sources,
        ragUsed: true,
        isDemo: true,
        cached: false
      };
    }

    const systemPrompt = groqService.buildSystemPrompt(cls, subj, lang, true);
    const taskInstruction = taskMode === 'concepts'
      ? `Create a clear, structured **Key Concepts** guide for "${chapterCtx.chapter}" for a Class ${cls} student in ${lang}.
Highlight 4 to 6 key concepts taught across the beginning, middle, and end of this chapter. For each concept, give a bold heading, a simple child-friendly explanation, and one everyday-life example grounded accurately in the excerpts.`
      : `Create an engaging, age-appropriate **Chapter Summary** of "${chapterCtx.chapter}" for a Class ${cls} student in ${lang}.
Cover the main flow of the entire chapter from start to finish in short clear paragraphs and bullet points, preserving scientific and educational accuracy.`;

    const prompt = `${taskInstruction}
${scienceNote ? `${scienceNote}\n` : ''}Book: ${chapterCtx.book} | Class ${cls} ${subj} | Language: ${lang}

Return ONLY valid JSON matching:
{
  "content": "well-formatted Markdown response written strictly in ${lang} (using headings/bullets/bold; preserve LaTeX math inside $...$ if applicable)"
}

CHAPTER-WIDE VERIFIED NCERT EXCERPTS (from ${chapterCtx.sources.length} sections spanning pages of ${chapterCtx.chapter}):
${chapterCtx.contextBlock}`;

    const rawText = await groqService.callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      { temperature: 0.45, jsonMode: true, maxTokens: 1600, timeoutMs: 28000 }
    );

    let formattedContent = '';
    try {
      const parsed = JSON.parse(groqService.repairJsonString(rawText));
      formattedContent = groqService.normalizeEducationalText(parsed?.content || '');
    } catch {
      formattedContent = groqService.normalizeEducationalText(
        String(rawText || '').replace(/^```json?\s*/i, '').replace(/\s*```$/i, '')
      );
    }

    if (!formattedContent) {
      throw new Error('Failed to format chapter summary content.');
    }

    const result = {
      title: chapterCtx.chapter,
      book: chapterCtx.book,
      chapter: chapterCtx.chapter,
      chapterNumber: chapterCtx.chapterNumber,
      classLevel: cls,
      subject: subj,
      indexedSubject: chapterCtx.indexedSubject,
      isMappedScience: chapterCtx.isMappedScience,
      language: lang,
      mode: taskMode,
      content: formattedContent,
      sources: chapterCtx.sources,
      ragUsed: true,
      isDemo: false,
      cached: false
    };
    this.setCached(cacheKey, result);
    return result;
  }
}

module.exports = new ChapterInsightsService();
