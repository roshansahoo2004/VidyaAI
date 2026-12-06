/**
 * Normalizes escaped newlines and LaTeX math delimiters for react-markdown + remark-math + rehype-katex
 * without corrupting LaTeX commands (e.g., \neq, \nu, \nabla, \times, \frac, \sqrt) or code blocks.
 */

const LATEX_N_COMMAND_RE =
  /^(?:eq|e\b|ot\b|eg\b|u\b|abla|atural|ewline|mid|sim|approx|cong|equiv|leq|geq|less|gtr|subset|supset|subseteq|supseteq|parallel|otin|i\b)/;

function normalizeNonCodeSegment(segment) {
  let out = String(segment || '');

  // Recover control chars if JSON parsing stripped a single backslash before LaTeX commands
  out = out
    .replace(/\f(?=(?:rac|lat|orall|rown)\b)/g, '\\f')
    .replace(/\t(?=(?:imes|ext|heta|au|o\b|op\b|riangle|an\b))/g, '\\t')
    .replace(/\r(?=(?:ight|ho|angle|ceil|floor))/g, '\\r')
    .replace(/\b(?=(?:eta|inom|ar\b|ig|egin|matrix|ullet))/g, '\\b');

  // Normalize CRLF
  out = out.replace(/\r\n/g, '\n');

  // Un-double accidental double backslashes before delimiters or LaTeX command names
  out = out
    .replace(/\\\\([()[\]{}])/g, '\\$1')
    .replace(/(?<!\\)\\\\([a-zA-Z]{2,})/g, '\\$1');

  // Convert literal escaped newlines (`\r\n`, `\n`, `\\n`) into real newlines while protecting LaTeX `\n...` commands
  out = out.replace(/\\+r\\+n/g, '\n');
  out = out.replace(/\\+n/g, (match, offset, str) => {
    const after = str.slice(offset + match.length);
    return LATEX_N_COMMAND_RE.test(after) ? match : '\n';
  });

  // Convert \[ ... \] display math delimiters into fenced $$ ... $$ blocks for remark-math
  out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `\n\n$$\n${inner.trim()}\n$$\n\n`);

  // Convert \( ... \) inline math delimiters into trimmed $...$ for remark-math
  out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`);

  // Tighten accidental spaces immediately inside single-dollar math expressions containing math tokens
  out = out.replace(/(?<!\$)\$(?!\$)\s+([^\n$]+?)\s+(?<!\$)\$(?!\$)/g, (full, inner) => {
    const looksLikeMath = /\\(?:frac|times|div|sqrt|pm|cdot|neq|leq|geq|approx|left|right|text)|[=^_+\-*/×÷]/.test(inner);
    return looksLikeMath ? `$${inner.trim()}$` : full;
  });

  return out;
}

export function normalizeMathAndMarkdown(rawText) {
  if (!rawText) return '';
  const text = String(rawText);

  // Split by fenced code blocks and inline code spans so code examples stay untouched
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return parts
    .map((part, idx) => (idx % 2 === 1 ? part : normalizeNonCodeSegment(part)))
    .join('');
}

const SPOKEN_MATH_WORDS = {
  English: {
    by: 'by',
    plus: 'plus',
    minus: 'minus',
    times: 'times',
    dividedBy: 'divided by',
    equals: 'equals',
    notEquals: 'is not equal to',
    lessEq: 'is less than or equal to',
    greaterEq: 'is greater than or equal to',
    approx: 'is approximately equal to',
    sqrtPrefix: 'square root of',
    squared: 'squared',
    cubed: 'cubed',
    power: 'to the power of'
  },
  Hindi: {
    by: 'बटा',
    plus: 'जोड़',
    minus: 'घटाव',
    times: 'गुणा',
    dividedBy: 'भाग',
    equals: 'बराबर',
    notEquals: 'बराबर नहीं है',
    lessEq: 'से छोटा या बराबर है',
    greaterEq: 'से बड़ा या बराबर है',
    approx: 'लगभग बराबर है',
    sqrtPrefix: 'का वर्गमूल',
    squared: 'का वर्ग',
    cubed: 'का घन',
    power: 'की घात'
  },
  Bengali: {
    by: 'ভাগ',
    plus: 'যোগ',
    minus: 'বিয়োগ',
    times: 'গুণ',
    dividedBy: 'ভাগ',
    equals: 'সমান',
    notEquals: 'সমান নয়',
    lessEq: 'এর চেয়ে ছোট বা সমান',
    greaterEq: 'এর চেয়ে বড় বা সমান',
    approx: 'প্রায় সমান',
    sqrtPrefix: 'বর্গমূল',
    squared: 'বর্গ',
    cubed: 'ঘন',
    power: 'এর ঘাত'
  }
};

function convertLatexFragmentToSpoken(expr, language) {
  const words = SPOKEN_MATH_WORDS[language] || SPOKEN_MATH_WORDS.English;
  let spoken = String(expr || '');

  // Unwrap \text{...} / \mathrm{...} / \mathbf{...}
  spoken = spoken.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, '$1');
  spoken = spoken.replace(/\\(?:left|right|big|Big)\b/g, ' ');

  // Convert nested/simple \frac{a}{b} and \dfrac{a}{b} iteratively
  for (let pass = 0; pass < 3; pass++) {
    spoken = spoken.replace(
      /\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g,
      (_, num, den) => ` ${num.trim()} ${words.by} ${den.trim()} `
    );
  }

  // Convert \sqrt{x}
  spoken = spoken.replace(/\\sqrt(?:\[([^\]]+)\])?\{([^{}]+)\}/g, (_, root, inner) => {
    if (root) return ` ${root} root of ${inner.trim()} `;
    return language === 'Hindi'
      ? ` ${inner.trim()} ${words.sqrtPrefix} `
      : ` ${words.sqrtPrefix} ${inner.trim()} `;
  });

  // Exponents like x^2, x^3, x^{10}
  spoken = spoken
    .replace(/\^2\b|\^\{2\}/g, ` ${words.squared} `)
    .replace(/\^3\b|\^\{3\}/g, ` ${words.cubed} `)
    .replace(/\^\{([^{}]+)\}/g, ` ${words.power} $1 `)
    .replace(/\^([a-zA-Z0-9])/g, ` ${words.power} $1 `);

  // Operators & relations
  spoken = spoken
    .replace(/\\times|\\cdot|\*/g, ` ${words.times} `)
    .replace(/\\div|÷/g, ` ${words.dividedBy} `)
    .replace(/×/g, ` ${words.times} `)
    .replace(/\\pm/g, ' plus or minus ')
    .replace(/\\neq/g, ` ${words.notEquals} `)
    .replace(/\\leq|\\le\b/g, ` ${words.lessEq} `)
    .replace(/\\geq|\\ge\b/g, ` ${words.greaterEq} `)
    .replace(/\\approx/g, ` ${words.approx} `)
    .replace(/=/g, ` ${words.equals} `)
    .replace(/\+/g, ` ${words.plus} `)
    .replace(/(^|\s)-(\s|$)/g, ` ${words.minus} `)
    .replace(/\\pi\b/g, ' pi ')
    .replace(/\\%/g, ' percent ');

  // Remove remaining LaTeX commands & braces cleanly
  spoken = spoken
    .replace(/\\[a-zA-Z]+\s*/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return spoken;
}

/**
 * Converts Markdown and LaTeX math expressions into clean, natural spoken text for TTS.
 */
export function mathTextToSpeech(rawText, language = 'English') {
  if (!rawText) return '';
  let text = normalizeMathAndMarkdown(rawText);

  // Convert math spans first (display $$...$$ and inline $...$)
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, inner) => ` ${convertLatexFragmentToSpoken(inner, language)} `);
  text = text.replace(/(?<!\$)\$(?!\$)([^$\n]+?)(?<!\$)\$(?!\$)/g, (_, inner) => ` ${convertLatexFragmentToSpoken(inner, language)} `);

  // Also clean any stray raw LaTeX command outside delimiters just in case
  if (/\\(?:d?frac|sqrt|times|div|neq|leq|geq|approx)/.test(text)) {
    text = convertLatexFragmentToSpoken(text, language);
  }

  // Strip Markdown formatting cleanly while keeping sentence pauses
  text = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_~>#|]/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}
