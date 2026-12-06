const groqService = require('./groqService');
const sarvamService = require('./sarvamService');
const glossaryService = require('./glossaryService');
const ragService = require('./ragService');

const LANGUAGE_GREETINGS = {
  English: (subject, classLevel) =>
    `Hello! 🌟 Welcome! I am VidyaAI, your friendly teacher for Class ${classLevel}. Ask me anything about ${subject}!`,
  Hindi: (subject, classLevel) =>
    `नमस्ते! 🌟 स्वागत है! मैं VidyaAI हूँ, Class ${classLevel} के ${subject} के लिए तुम्हारा दोस्त टीचर। जो पूछना है पूछो!`,
  Punjabi: (subject, classLevel) =>
    `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! 🌟 ਜੀ ਆਇਆਂ ਨੂੰ! ਮੈਂ VidyaAI ਹਾਂ, Class ${classLevel} ਦੇ ${subject} ਲਈ ਤੁਹਾਡਾ ਅਧਿਆਪਕ। ਕੋਈ ਵੀ ਸਵਾਲ ਪੁੱਛੋ!`,
  Odia: (subject, classLevel) =>
    `ନମସ୍କାର! 🌟 ସ୍ୱାଗତ! ମୁଁ VidyaAI, Class ${classLevel} ର ${subject} ପାଇଁ ତୁମର ଶିକ୍ଷକ। ଯାହା ଜାଣିବାକୁ ଚାହୁଁଛ ପଚାର!`,
  Bengali: (subject, classLevel) =>
    `নমস্কার! 🌟 স্বাগতম! আমি VidyaAI, Class ${classLevel}-এর ${subject} বিষয়ে তোমার শিক্ষক। যা খুশি প্রশ্ন করো!`,
  Tamil: (subject, classLevel) =>
    `வணக்கம்! 🌟 வரவேற்கிறேன்! நான் VidyaAI, Class ${classLevel} ${subject} பாடத்திற்கான உங்கள் ஆசிரியர். எதை வேண்டுமானாலும் கேளுங்கள்!`,
  Telugu: (subject, classLevel) =>
    `నమస్కారం! 🌟 స్వాగతం! నేను VidyaAI, Class ${classLevel} ${subject} కోసం మీ టీచర్‌ని. ఏదైనా ప్రశ్న అడగండి!`,
  Marathi: (subject, classLevel) =>
    `नमस्कार! 🌟 स्वागत आहे! मी VidyaAI आहे, Class ${classLevel} च्या ${subject} साठी तुमचा शिक्षक. काहीही विचारा!`
};

const DEMO_DISCLOSURE = {
  English: '⚠️ Demo Mode: Set GROQ_API_KEY in backend/.env for live personalized Groq AI responses.',
  Hindi: '⚠️ Demo Mode: लाइव Groq AI उत्तर के लिए backend/.env में GROQ_API_KEY जोड़ें।',
  Punjabi: '⚠️ Demo Mode: ਲਾਈਵ Groq AI ਜਵਾਬਾਂ ਲਈ backend/.env ਵਿੱਚ GROQ_API_KEY ਸੈੱਟ ਕਰੋ।',
  Odia: '⚠️ Demo Mode: ଲାଇଭ୍ Groq AI ଉତ୍ତର ପାଇଁ backend/.env ରେ GROQ_API_KEY ଦିଅନ୍ତୁ।',
  Bengali: '⚠️ Demo Mode: লাইভ Groq AI উত্তরের জন্য backend/.env ফাইলে GROQ_API_KEY যোগ করুন।',
  Tamil: '⚠️ Demo Mode: நேரடி Groq AI பதில்களுக்கு backend/.env இல் GROQ_API_KEY அமைக்கவும்.',
  Telugu: '⚠️ Demo Mode: లైవ్ Groq AI సమాధానాల కోసం backend/.env లో GROQ_API_KEY సెట్ చేయండి.',
  Marathi: '⚠️ Demo Mode: थेट Groq AI उत्तरांसाठी backend/.env मध्ये GROQ_API_KEY टाका.'
};

class AgenticWorkflow {
  constructor() {
    this.sessions = new Map();
  }

  getSession(sessionId) {
    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, {
        history: [],
        activeTopicHistory: [],
        activeTopic: null,
        context: {}
      });
    }
    return this.sessions.get(sessionId);
  }

  normalizeTopicKey(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  isDifferentTopic(prevTopic, nextTopic) {
    const a = this.normalizeTopicKey(prevTopic);
    const b = this.normalizeTopicKey(nextTopic);
    if (!a || !b) return true;
    return a !== b && !a.includes(b) && !b.includes(a);
  }

  /**
   * Distinguishes genuine anaphoric follow-ups (no new topic named) from new explicit topic questions,
   * so prompts containing "simple", "explain", or "example" alongside a real topic stay standalone `teach` queries.
   */
  analyzeMessage(message) {
    const raw = String(message || '').trim();
    const lower = raw.toLowerCase();
    const PRONOUN_OR_EMPTY_RE = /^(?:|it|this|that|the topic|topic|the concept|concept|above|the above|same|same thing|this topic|that topic|this concept|that concept)$/i;

    // 1. Standalone greeting
    if (/^(hello|hi|hey|good morning|good afternoon|namaste|namaskar|नमस्ते|নমস্কার|வணக்கம்|నమస్కారం|नमस्कार|ਸਤ ਸ੍ਰੀ ਅਕਾਲ)[\s!.,]*$/i.test(lower)) {
      return { intent: 'greeting', isFollowUp: false, hasExplicitTopic: false, explicitTopic: null };
    }

    // 2. Assessment / Quiz requests
    if (/\b(?:quiz|quizzes|mcq|mcqs|assess|assessment)\b|\bpractice\s+(?:quiz|test|questions?)\b|\btest\s+me\b|\bcreate\s+(?:a\s+)?test\b|क्विज़|कুইজ|প্রশ্নোত্তর/i.test(lower)) {
      const cleanedTopic = raw
        .replace(/^(?:please\s+)?(?:can\s+you\s+)?(?:give\s+me|give|create|make|generate|start|take)\s+(?:a\s+)?(?:practice\s+)?(?:quiz|test|mcqs?|questions?)\s*(?:on|about|for)?/i, '')
        .replace(/क्विज़|दो|सवाल|बनाओ|कুইজ|দাও/gi, '')
        .replace(/[?.!]+$/, '')
        .trim();
      const hasTopic = Boolean(cleanedTopic) && !PRONOUN_OR_EMPTY_RE.test(cleanedTopic);
      return {
        intent: 'assessment',
        isFollowUp: !hasTopic,
        hasExplicitTopic: hasTopic,
        explicitTopic: hasTopic ? cleanedTopic : null
      };
    }

    // 3. Explicit language translation questions
    if (/\b(?:translate|how to say|how do you say)\b|\b(?:what is|meaning of|say)\s+.+\s+in\s+(?:english|hindi|punjabi|odia|bengali|tamil|telugu|marathi)\b|अनुवाद|অনুবাদ|மொழிபெயர்/i.test(lower)) {
      return { intent: 'translate', isFollowUp: false, hasExplicitTopic: true, explicitTopic: raw };
    }

    // 4. Non-English explicit follow-up checks (short/anaphoric phrasing without introducing new topic keywords)
    const isIndicConfusionFollowUp = /^(?:मुझे\s+)?समझ\s+नहीं\s+आया(?:[\s,।!]+(?:कृपया\s+)?(?:और\s+)?(?:आसान|सरल)(?:\s+शब्दों\s+में)?(?:\s+उदाहरण\s+देकर)?\s*(?:समझाओ|बताओ)?)?[\s।.!?]*$/i.test(raw)
      || /^(?:और\s+)?(?:आसान|सरल)\s+(?:शब्दों\s+में\s+)?(?:करके\s+)?(?:समझाओ|बताओ)[\s।.!?]*$/i.test(raw)
      || /^मैं\s+समझ\s+नहीं\s+पाया[\s।.!?]*$/i.test(raw)
      || /^(?:আমি\s+)?বুঝতে\s+পারছি\s+না(?:[\s,।!]+(?:দয়া\s+করে\s+)?(?:আরও\s+)?সহজ\s+করে\s+(?:বোঝাও|বলো))?[\s।.!?]*$/i.test(raw)
      || /^(?:এটা\s+)?আরও\s+সহজ\s+করে\s+(?:বোঝাও|বলো)[\s।.!?]*$/i.test(raw)
      || /^(?:मੈਨੂੰ\s+)?ਸਮਝ\s+ਨਹੀਂ\s+ਆਇਆ[\s।.!?]*$/i.test(raw)
      || /^(?:ମୁଁ\s+)?ବୁଝିପାରୁନି[\s।.!?]*$/i.test(raw)
      || /^(?:எனக்குப்\s+)?புரியவில்லை[\s।.!?]*$/i.test(raw)
      || /^(?:నాకు\s+)?అర్థం\s+కాలేదు[\s।.!?]*$/i.test(raw)
      || /^(?:मला\s+)?समजले\s+नाही[\s।.!?]*$/i.test(raw);
    if (isIndicConfusionFollowUp) {
      return { intent: 'simplify', isFollowUp: true, hasExplicitTopic: false, explicitTopic: null };
    }

    const isIndicExampleFollowUp = /^(?:कृपया\s+)?(?:मुझे\s+)?(?:एक\s+(?:और\s+)?|कोई\s+(?:और\s+)?|और\s+(?:आसान\s+)?|नया\s+)?(?:उदाहरण|मिसाल)\s*(?:दो|दीजिए|बताओ|देकर\s+समझाओ)?[\s।.!?]*$/i.test(raw)
      || /^(?:দয়া\s+করে\s+)?(?:আমাকে\s+)?(?:একটা|একটি|আরেকটা|আরও\s+একটা|নতুন)\s+উদাহরণ\s*(?:দাও|দিন|বলো)?[\s।.!?]*$/i.test(raw)
      || /^(?:ਇੱਕ\s+(?:ਹੋਰ\s+)?ਉਦਾਹਰਨ\s*ਦਿਓ|ଗୋଟିଏ\s+ଉଦାହରଣ\s+ଦିଅ|ஒரு\s+உதாரணம்\s+கொடுங்கள்|ఒక\s+ఉదాహరణ\s+ఇవ్వండి|एक\s+(?:आणखी\s+)?उदाहरण\s+द्या)[\s।.!?]*$/i.test(raw);
    if (isIndicExampleFollowUp) {
      return { intent: 'example', isFollowUp: true, hasExplicitTopic: false, explicitTopic: null };
    }

    const isIndicStoryFollowUp = /^(?:(?:एक|একটা|একটি|ਇੱਕ|ଗୋଟିଏ|ஒரு|ఒక|एक)\s+)?(?:छोटी\s+)?(?:कहानी|গল্প|ਕਹਾਣੀ|ଗପ|கதை|కథ|गोष्ट)(?:\s+(?:सुनाओ|বলো|সুਣਾਓ|କୁହ|சொல்லுங்கள்|చెప్పండి|सांगा))?[\s।.!?]*$/i.test(raw);
    if (isIndicStoryFollowUp) {
      return { intent: 'story', isFollowUp: true, hasExplicitTopic: false, explicitTopic: null };
    }

    // 5. English intent & explicit-topic structure analysis
    const hasConfusion = /\b(?:don'?t|do\s+not|didn'?t|did\s+not|can'?t|cannot)\s+understand\b|\b(?:confused|not clear|hard to understand|too hard|too difficult)\b/i.test(lower);
    const hasSimplifyStyle = /\b(?:simpler|more simply|even more simply|simply|in simple words|in simple terms|easy words|explain again|simplify)\b/i.test(lower);
    const hasExampleCue = /\b(?:another example|one more example|everyday example|real[- ]?life example|daily[- ]?life example|an example|examples?)\b/i.test(lower);
    const hasStoryCue = /\b(?:a story|short story|another story|tell me a story)\b/i.test(lower);

    // Strip polite wrapper + request phrasing + style modifiers to see whether a concrete noun topic remains
    let remainder = raw
      .replace(/[.!?]+$/, '')
      .replace(/^(?:please\s+|can you\s+|could you\s+|would you\s+|kindly\s+)+/i, '')
      .replace(/^(?:i\s+(?:don'?t|do\s+not|didn'?t|did\s+not|can'?t|cannot)\s+understand|i\s+am\s+confused(?:\s+about)?)\s*[,:-]?\s*/i, '')
      .replace(/^(?:please\s+|can you\s+|could you\s+)+/i, '')
      .replace(/^(?:please\s+)?(?:explain|teach me about|teach me|teach|tell me about|tell me|what is|what are|what does|define|simplify|describe)\s+/i, '')
      .replace(/^(?:(?:give me|give|show me|show|share|tell me)\s+)?(?:an?\s+|another\s+|one more\s+|some\s+)?(?:(?:very\s+|real[- ]?life\s+|daily[- ]?life\s+|everyday\s+|simple\s+|short\s+|easy\s+|new\s+|fresh\s+)*(?:examples?|explanations?|story|stories))\s*(?:of|about|for|on)?\s*/i, '')
      .replace(/\b(?:with|using)\s+(?:a\s+|an\s+|some\s+)?(?:simple\s+|easy\s+|clear\s+|good\s+|new\s+|everyday\s+|real[- ]?life\s+|daily[- ]?life\s+)*examples?\b.*$/i, '')
      .replace(/\b(?:in|with)\s+(?:very\s+)?(?:simple|simpler|easy|easier|plain)\s+(?:words|terms|language|way)\b/gi, '')
      .replace(/\b(?:even\s+)?(?:more\s+)?(?:simply|simpler|clearly)\b/gi, '')
      .replace(/\b(?:for me|to me|please|again)\b/gi, '')
      .replace(/^[,:;\s-]+|[,:;\s-]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const isPronounOrEmpty = PRONOUN_OR_EMPTY_RE.test(remainder);

    // If no concrete noun topic remains, resolve genuine follow-up intent
    if (isPronounOrEmpty) {
      if (hasConfusion || hasSimplifyStyle) {
        return { intent: 'simplify', isFollowUp: true, hasExplicitTopic: false, explicitTopic: null };
      }
      if (hasExampleCue) {
        return { intent: 'example', isFollowUp: true, hasExplicitTopic: false, explicitTopic: null };
      }
      if (hasStoryCue) {
        return { intent: 'story', isFollowUp: true, hasExplicitTopic: false, explicitTopic: null };
      }
    }

    // Explicit topic present in remainder! Never let "simple" or "example" hijack a new topic.
    if (remainder && !isPronounOrEmpty) {
      const explicitIntent = hasConfusion ? 'simplify' : 'teach';
      return {
        intent: explicitIntent,
        isFollowUp: false,
        hasExplicitTopic: true,
        explicitTopic: remainder
      };
    }

    return {
      intent: 'teach',
      isFollowUp: false,
      hasExplicitTopic: true,
      explicitTopic: raw
    };
  }

  /**
   * Task 1: Intent Detection (backward-compatible helper)
   */
  detectIntent(message) {
    return this.analyzeMessage(message).intent;
  }

  hasExplicitRuleMatch(message, detectedIntent) {
    if (detectedIntent !== 'teach') return true;
    const analysis = this.analyzeMessage(message);
    if (analysis.hasExplicitTopic) return true;
    const lower = String(message || '').toLowerCase().trim();
    return /\b(what is|what are|define|meaning|explain|tell me about|how does|why does|who is|when did)\b|क्या है|क्या होते|समझाओ/i.test(lower);
  }

  async classifyIntentWithLLM(message, historyForScope = []) {
    const allowedIntents = ['greeting', 'teach', 'simplify', 'example', 'story', 'translate', 'assessment'];
    if (!groqService.isAvailable) return null;

    try {
      const prior = Array.isArray(historyForScope) && historyForScope.length > 0
        ? historyForScope[historyForScope.length - 1].content.slice(0, 120)
        : '';

      const messages = [
        {
          role: 'system',
          content: 'Classify the student message intent. Return ONLY JSON: {"intent":"greeting|teach|simplify|example|story|translate|assessment","confidence":0.0}'
        },
        {
          role: 'user',
          content: prior
            ? `Previous turn: "${prior}"\nStudent message: "${message}"`
            : `Student message: "${message}"`
        }
      ];

      const raw = await groqService.callChatCompletion(messages, {
        temperature: 0,
        jsonMode: true,
        maxTokens: 256,
        timeoutMs: 4000
      });

      if (!raw) return null;
      const cleaned = raw.replace(/^```json?\n?/i, '').replace(/\n?```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      const intent = parsed?.intent;
      const confidence = Number(parsed?.confidence);

      if (allowedIntents.includes(intent) && !Number.isNaN(confidence) && confidence >= 0.5) {
        return { intent, confidence };
      }
      return null;
    } catch {
      return null;
    }
  }

  getLastAssistantMessage(session) {
    const scoped = Array.isArray(session?.activeTopicHistory) ? session.activeTopicHistory : [];
    for (let i = scoped.length - 1; i >= 0; i--) {
      if (scoped[i].role === 'assistant') {
        return scoped[i].content;
      }
    }
    return '';
  }

  getLastUserTopic(session, fallbackSubject) {
    if (session?.activeTopic) {
      return session.activeTopic;
    }
    const scoped = Array.isArray(session?.activeTopicHistory) ? session.activeTopicHistory : [];
    for (let i = scoped.length - 1; i >= 0; i--) {
      if (scoped[i].role === 'user') {
        return scoped[i].content;
      }
    }
    return fallbackSubject;
  }

  /**
   * Selects which agentic workflow tasks run for the detected intent.
   */
  planWorkflowTasks(intent, ragActive = false) {
    let tasks;
    switch (intent) {
      case 'greeting':
        tasks = ['intent_detection', 'greeting_task', 'translation_task'];
        break;
      case 'simplify':
        tasks = ['intent_detection', 'simplification_task', 'example_task', 'translation_task'];
        break;
      case 'example':
        tasks = ['intent_detection', 'example_task', 'translation_task'];
        break;
      case 'story':
        tasks = ['intent_detection', 'storytelling_task', 'teaching_task', 'translation_task'];
        break;
      case 'translate':
        tasks = ['intent_detection', 'translation_task', 'example_task'];
        break;
      case 'assessment':
        tasks = ['intent_detection', 'assessment_task', 'translation_task'];
        break;
      case 'teach':
      default:
        tasks = ['intent_detection', 'teaching_task', 'example_task', 'translation_task'];
        break;
    }

    if (ragActive && intent !== 'greeting' && intent !== 'assessment') {
      return [tasks[0], 'rag_retrieval', ...tasks.slice(1)];
    }
    return tasks;
  }

  /**
   * Builds tailored prompt for Teaching, Simplification, Story, Example, and Translation tasks.
   */
  buildTaskPrompt(intent, message, classLevel, subject, language, session, glossaryBlock = '', ragContextBlock = '', contextMeta = {}) {
    const classDepth = classLevel <= 2
      ? 'Class 1-2 beginner level (very simple words, short sentences, playful analogy)'
      : classLevel === 3
        ? 'Class 3 intermediate level (clear steps, relatable everyday examples)'
        : 'Class 4-5 upper-primary level (clear reasoning, practical examples, gentle challenge)';

    const currentTopic = contextMeta.activeTopic || this.getLastUserTopic(session, subject);
    const languageSwitchNote = contextMeta.languageSwitched && currentTopic
      ? `\nLanguage Update: The student switched response language to ${language}. Continue teaching the active topic "${currentTopic}" for Class ${classLevel} ${subject}, and write your ENTIRE answer strictly in ${language}.`
      : '';
    const accuracyInstruction = 'Keep explanations and everyday examples factually and scientifically accurate for primary students—never use misleading analogies that distort how science or math works.';

    const baseContext = `Student Level: ${classDepth} | Subject: ${subject} | Target Language: ${language}${languageSwitchNote}`;
    const glossarySuffix = glossaryBlock
      ? `\n${glossaryBlock}\nUse the preferred vocabulary above where natural.`
      : '';
    const ragSuffix = ragContextBlock
      ? `\n\nRetrieved NCERT Textbook Excerpts (Ground your explanation in these excerpts and cite only exact book/chapter/page info shown here):\n${ragContextBlock}`
      : '';

    let prompt;
    switch (intent) {
      case 'greeting':
        prompt = `Task: Greeting & Onboarding.
The student said: "${message}".
Greet them warmly in ${language}, introduce yourself as VidyaAI, and invite them to pick a topic in ${subject}.
${baseContext}`;
        break;

      case 'teach':
        prompt = `Task: Teaching + Everyday Example + Explanation in ${language}.
The student asks: "${message}".
Current Topic Focus: "${currentTopic}".
Explain this exact concept step by step for a Class ${classLevel} student in ${language}. Focus strictly on "${message}" without drifting to unrelated earlier topics.
Include one clear, factually accurate everyday-life example from an Indian child's world. ${accuracyInstruction}
Avoid complex jargon.
${baseContext}`;
        break;

      case 'simplify': {
        const previousExplanation = this.getLastAssistantMessage(session);
        const hasTopicContext = Boolean(currentTopic) && currentTopic.toLowerCase() !== String(subject).toLowerCase();
        prompt = `Task: Adaptive Simplification + Clear Accurate Example in ${language}.
The student said: "${message}"${hasTopicContext ? ` (continuing topic: "${currentTopic}")` : ''}.
${previousExplanation ? `Previous explanation to simplify: "${previousExplanation.substring(0, 500)}"` : ''}
Re-explain this concept MUCH more simply for a Class ${classLevel} child in ${language}:
- Use very short, clear sentences.
- Give a fresh, concrete, scientifically/mathematically accurate everyday example appropriate to ${subject}. ${accuracyInstruction}
- Reassure the child kindly.
${baseContext}`;
        break;
      }

      case 'story': {
        const hasTopicContext = Boolean(currentTopic) && currentTopic.toLowerCase() !== String(subject).toLowerCase();
        prompt = `Task: Storytelling Pedagogy in ${language}.
The student asked for a story: "${message}"${hasTopicContext ? ` (active topic context: "${currentTopic}")` : ''}.
Tell a short, memorable 4-5 sentence story about a curious child (like Aarav, Meera, or a friendly animal) that accurately teaches the concept for Class ${classLevel}. ${accuracyInstruction}
${baseContext}`;
        break;
      }

      case 'example': {
        const hasTopicContext = Boolean(currentTopic) && currentTopic.toLowerCase() !== String(subject).toLowerCase();
        prompt = `Task: Everyday-Life Example Generation in ${language}.
The student asked: "${message}"${hasTopicContext ? ` (continuing active topic: "${currentTopic}")` : ''}.
Give a fresh, vivid, factually accurate everyday example from home, school, nature, garden, or playground so a Class ${classLevel} child immediately understands ${hasTopicContext ? `"${currentTopic}"` : subject}. Do not repeat examples just used if an earlier explanation is in history. ${accuracyInstruction}
${baseContext}`;
        break;
      }

      case 'translate':
        prompt = `Task: Real-Time Translation & Mother-Tongue Explanation into ${language}.
The student asked: "${message}".
Translate clearly into ${language}, explain the meaning simply for a Class ${classLevel} child, and show one short everyday sentence using it.
${baseContext}`;
        break;

      case 'assessment':
        return null;

      default:
        prompt = `Respond helpfully in ${language} for a Class ${classLevel} student studying ${subject}. Question: "${message}".`;
        break;
    }

    return `${prompt}${glossarySuffix}${ragSuffix}`;
  }

  async processMessage(sessionId, message, classLevel, subject, language, options = {}) {
    const session = this.getSession(sessionId);

    // 1. Check whether academic scope (classLevel or subject) changed vs language-only switch
    const prevClass = session.context?.classLevel;
    const prevSubject = session.context?.subject;
    const prevLanguage = session.context?.language;
    const scopeChanged =
      (prevClass !== null && prevClass !== undefined && Number(prevClass) !== Number(classLevel)) ||
      (prevSubject && String(prevSubject).toLowerCase() !== String(subject).toLowerCase());
    const languageSwitched = Boolean(!scopeChanged && prevLanguage && String(prevLanguage) !== String(language));

    if (scopeChanged) {
      session.activeTopic = null;
      session.activeTopicHistory = [];
      session.activeChapter = null;
      console.log(`[AgenticWorkflow] Scope switched (${prevClass} ${prevSubject} -> ${classLevel} ${subject}); reset active context.`);
    }

    // Maintain chapter-scoped retrieval context until student explicitly exits or changes class/subject
    if (options.clearChapter === true || options.chapter === '') {
      session.activeChapter = null;
    } else if (options.chapter && typeof options.chapter === 'string') {
      const nextChap = options.chapter.trim();
      if (!session.activeChapter || session.activeChapter.chapter !== nextChap) {
        session.activeTopicHistory = [];
      }
      session.activeChapter = {
        chapter: nextChap,
        chapterNumber: options.chapterNumber ?? null
      };
    }

    // 2. Analyze intent and distinguish follow-up vs explicit new topic
    const analysis = this.analyzeMessage(message);
    let intent = analysis.intent;
    let isFollowUp = analysis.isFollowUp;
    let intentSource = 'rules';

    if (!this.hasExplicitRuleMatch(message, intent) && !isFollowUp && groqService.isAvailable && groqService.hasEligibleModel()) {
      const llmClassified = await this.classifyIntentWithLLM(message, session.activeTopicHistory);
      if (llmClassified) {
        intent = llmClassified.intent;
        intentSource = 'llm';
        if (['simplify', 'example', 'story'].includes(intent) && !analysis.hasExplicitTopic) {
          isFollowUp = true;
        }
      }
    }

    // 3. Maintain scoped activeTopic and isolate topic boundaries
    if (analysis.hasExplicitTopic && intent !== 'greeting') {
      const nextTopic = analysis.explicitTopic || message;
      if (!session.activeTopic || this.isDifferentTopic(session.activeTopic, nextTopic)) {
        session.activeTopicHistory = [];
      }
      session.activeTopic = nextTopic;
    }

    const isDemo = !groqService.isAvailable;

    // Pass ONLY activeTopicHistory so stale cross-subject/cross-topic turns never leak
    const priorHistory = session.activeTopicHistory.slice(-6);
    const activeTopicLabel = session.activeTopic || subject;
    const glossaryQuery = isFollowUp && session.activeTopic ? `${session.activeTopic} ${message}` : message;

    let relevantTerms = [];
    let glossaryBlock = '';
    let glossaryTermsUsed = [];
    try {
      relevantTerms = glossaryService.getRelevantTerms(glossaryQuery, language, subject);
      glossaryBlock = glossaryService.formatForPrompt(relevantTerms, language);
      glossaryTermsUsed = relevantTerms.map((t) => t.id);
    } catch {
      relevantTerms = [];
      glossaryBlock = '';
      glossaryTermsUsed = [];
    }

    // Retrieve grounded NCERT textbook context ONLY for current class & subject
    let ragResult = {
      ragUsed: false,
      answerType: 'general_ai',
      reason: 'not_requested',
      retrievalQuery: null,
      sources: [],
      contextBlock: ''
    };
    if (!isDemo && intent !== 'greeting' && intent !== 'assessment') {
      try {
        ragResult = await ragService.retrieveContext(message, {
          classLevel,
          subject,
          language,
          previousTopic: isFollowUp ? (session.activeTopic || '') : '',
          isFollowUp,
          intent,
          chapter: session.activeChapter?.chapter || null,
          chapterNumber: session.activeChapter?.chapterNumber ?? null,
          topK: session.activeChapter ? 4 : 3
        });
      } catch (err) {
        console.warn('[AgenticWorkflow] RAG retrieval fallback to general AI:', err.message);
        ragResult = {
          ragUsed: false,
          answerType: 'general_ai',
          reason: 'retrieval_error',
          retrievalQuery: null,
          sources: [],
          contextBlock: ''
        };
      }
    }

    const tasksExecuted = this.planWorkflowTasks(intent, ragResult.ragUsed);
    if (intentSource === 'llm' && !tasksExecuted.includes('llm_intent_classification')) {
      tasksExecuted.unshift('llm_intent_classification');
    }

    console.log(
      `[AgenticWorkflow] class=${classLevel} subject=${subject} lang=${language} intent=${intent} followUp=${isFollowUp} activeTopic="${session.activeTopic || ''}" scopeChanged=${scopeChanged} ragUsed=${ragResult.ragUsed} sources=${ragResult.sources.length}`
    );

    let response;
    let structured = null;
    let quizData = null;

    if (intent === 'assessment') {
      const cleanedTopic = message
        .replace(/give|me|a|quiz|test|on|about|please|generate|create|make|क्विज़|दो|सवाल|बनाओ|कুইজ|দাও/gi, '')
        .trim();
      const topic = analysis.explicitTopic || cleanedTopic || (activeTopicLabel !== subject ? activeTopicLabel : subject);

      if (!isDemo) {
        quizData = await groqService.generateQuiz(topic, classLevel, subject, language, 3);
        const qLen = quizData?.quiz?.length || 3;
        response = language === 'Hindi'
          ? `बहुत बढ़िया! चलो "${topic}" पर एक मज़ेदार क्विज़ खेलते हैं! 🎯 नीचे ${qLen} सवाल हैं:`
          : `Awesome! Let's practice "${topic}" with a quick quiz for Class ${classLevel}! 🎯 Answer these ${qLen} questions:`;
      } else {
        quizData = this.getDemoQuiz(topic, classLevel, subject, language, 3);
        response = `Here is a practice quiz on "${topic}" for Class ${classLevel} (${subject})! 🎯\n\n${DEMO_DISCLOSURE[language] || DEMO_DISCLOSURE.English}`;
      }

      structured = {
        explanation: response,
        everydayExample: '',
        story: '',
        adaptedClass: classLevel,
        targetLanguage: language,
        activeTopic: topic,
        glossaryTermsUsed,
        ragUsed: false,
        answerType: isDemo ? 'demo' : 'general_ai',
        sources: []
      };
    } else {
      const ragContextBlock = ragResult.ragUsed ? ragResult.contextBlock : '';
      const taskPrompt = this.buildTaskPrompt(
        intent,
        message,
        classLevel,
        subject,
        language,
        session,
        glossaryBlock,
        ragContextBlock,
        { activeTopic: session.activeTopic, languageSwitched }
      );
      const sarvamStatus = sarvamService.getStatus();

      let sarvamTranslatedNote = '';
      if (intent === 'translate' && sarvamService.isConfigured) {
        try {
          const translated = await sarvamService.translate(message, 'auto', language);
          if (translated.success && translated.translatedText) {
            sarvamTranslatedNote = translated.translatedText;
          }
        } catch (err) {
          console.warn('Sarvam translation fallback to Groq/Demo:', sarvamService.sanitizeErrorMessage(err));
        }
      }

      if (!isDemo && taskPrompt) {
        const enrichedPrompt = sarvamTranslatedNote
          ? `${taskPrompt}\nReference Sarvam AI translation into ${language}: "${sarvamTranslatedNote}". Present this clearly and add a simple child-friendly example.`
          : taskPrompt;

        const aiResult = await groqService.generateStructuredTeaching(
          enrichedPrompt,
          classLevel,
          subject,
          language,
          priorHistory,
          { ragUsed: ragResult.ragUsed }
        );

        structured = {
          explanation: aiResult.explanation,
          everydayExample: aiResult.everydayExample,
          story: intent === 'story' ? aiResult.explanation : '',
          encouragement: aiResult.encouragement,
          adaptedClass: classLevel,
          targetLanguage: language,
          activeTopic: session.activeTopic || subject,
          sarvamTranslation: sarvamTranslatedNote || undefined,
          translationEngine: sarvamService.liveVerified ? 'Sarvam AI + Groq' : 'Groq Multilingual (Sarvam unconfigured/unverified)',
          glossaryTermsUsed,
          ragUsed: ragResult.ragUsed,
          answerType: ragResult.answerType,
          retrievalQuery: ragResult.retrievalQuery || undefined,
          sources: ragResult.sources
        };

        response = [aiResult.explanation, aiResult.everydayExample, aiResult.encouragement]
          .filter(Boolean)
          .join('\n\n');
      } else {
        const demoResult = this.getDemoStructuredResponse(intent, message, classLevel, subject, language, activeTopicLabel);
        const explanationText = sarvamTranslatedNote
          ? `🌍 Sarvam AI Translation (${language}): ${sarvamTranslatedNote}`
          : demoResult.explanation;

        structured = {
          ...demoResult,
          explanation: explanationText,
          adaptedClass: classLevel,
          targetLanguage: language,
          activeTopic: session.activeTopic || subject,
          sarvamTranslation: sarvamTranslatedNote || undefined,
          translationEngine: sarvamTranslatedNote
            ? 'Sarvam AI Translation + Demo Templates'
            : `Demo Templates (${sarvamStatus.configured ? 'Sarvam error fallback' : 'No live AI key'})`,
          glossaryTermsUsed,
          ragUsed: false,
          answerType: 'demo',
          sources: []
        };
        response = [
          explanationText,
          demoResult.everydayExample,
          demoResult.encouragement,
          sarvamTranslatedNote ? '' : (DEMO_DISCLOSURE[language] || DEMO_DISCLOSURE.English)
        ]
          .filter(Boolean)
          .join('\n\n');
      }
    }

    // Save conversation turns in audit log and scoped activeTopicHistory
    session.history.push({ role: 'user', content: message });
    session.history.push({ role: 'assistant', content: response });
    if (session.history.length > 24) {
      session.history = session.history.slice(-16);
    }

    if (intent !== 'greeting') {
      session.activeTopicHistory.push({ role: 'user', content: message });
      session.activeTopicHistory.push({ role: 'assistant', content: response });
      if (session.activeTopicHistory.length > 10) {
        session.activeTopicHistory = session.activeTopicHistory.slice(-8);
      }
    }

    session.context = { classLevel, subject, language, lastIntent: intent };

    return {
      response,
      intent,
      intentSource,
      tasksExecuted,
      structured,
      quizData,
      isDemo,
      ragUsed: Boolean(!isDemo && ragResult.ragUsed),
      answerType: isDemo ? 'demo' : (ragResult.ragUsed ? 'rag_grounded' : 'general_ai'),
      retrievalQuery: (!isDemo && ragResult.retrievalQuery) ? ragResult.retrievalQuery : null,
      activeChapter: session.activeChapter || null,
      sources: (!isDemo && ragResult.ragUsed) ? ragResult.sources : [],
      sessionId
    };
  }

  getDemoStructuredResponse(intent, message, classLevel, subject, language, previousTopic) {
    const topicLabel = previousTopic || subject;

    if (intent === 'greeting') {
      const greetFn = LANGUAGE_GREETINGS[language] || LANGUAGE_GREETINGS.English;
      return {
        explanation: greetFn(subject, classLevel),
        everydayExample: '',
        encouragement: ''
      };
    }

    if (intent === 'simplify') {
      const subjectSimpleExampleEn = (subject === 'Science' || subject === 'EVS')
        ? `🏠 Everyday Example: Watch a green plant on a sunny balcony or windowsill 🌱 — with sunlight, water, and air it stays green and grows naturally!`
        : `🏠 Everyday Example: Imagine counting 4 mangoes 🥭 on a plate. Take away 1 mango, and 3 mangoes remain. Breaking big ideas into clear small steps makes everything easier!`;
      const simplifiedByLang = {
        English: {
          explanation: `Let's make "${topicLabel}" super simple for Class ${classLevel} (${subject})! 🌈\nLet's focus on one clear, accurate step at a time.`,
          everydayExample: subjectSimpleExampleEn,
          encouragement: `Did that feel easier? Tell me which part you want me to clarify! 😊`
        },
        Hindi: {
          explanation: `चलो "${topicLabel}" को Class ${classLevel} के लिए बहुत आसान बनाते हैं! 🌈\nइसे ऐसे समझो जैसे दोस्तों के साथ लड्डू बाँटना — एक बार में एक छोटा कदम!`,
          everydayExample: `🏠 रोज़मर्रा का उदाहरण: सोचो थाली में 4 आम 🥭 रखे हैं। तुमने 1 आम खाया, तो 3 बचे। हर बड़ी बात ऐसे ही छोटे-छोटे कदमों से आसान हो जाती है!`,
          encouragement: `क्या अब थोड़ा आसान लगा? चाहो तो एक और कहानी सुनाऊँ! 😊`
        },
        Punjabi: {
          explanation: `ਆਓ "${topicLabel}" ਨੂੰ Class ${classLevel} ਲਈ ਬਿਲਕੁਲ ਸੌਖਾ ਬਣਾਈਏ! 🌈\nਇਸਨੂੰ ਛੋਟੇ-ਛੋਟੇ ਕਦਮਾਂ ਵਿੱਚ ਸਮਝਦੇ ਹਾਂ।`,
          everydayExample: `🏠 ਰੋਜ਼ਾਨਾ ਉਦਾਹਰਨ: ਸੋਚੋ ਪਲੇਟ ਵਿੱਚ 4 ਅੰਬ 🥭 ਹਨ। 1 ਖਾਣ ਤੋਂ ਬਾਅਦ 3 ਬਚਦੇ ਹਨ — ਬਸ ਇੰਨਾ ਹੀ ਸੌਖਾ ਹੈ!`,
          encouragement: `ਕੀ ਹੁਣ ਸੌਖਾ ਲੱਗਿਆ? 😊`
        },
        Odia: {
          explanation: `ଆସ "${topicLabel}" କୁ Class ${classLevel} ପାଇଁ ବହୁତ ସହଜ କରିବା! 🌈\nଆମେ ଧୀରେ ଧୀରେ ଗୋଟିଏ ପରେ ଗୋଟିଏ ପଦକ୍ଷେପ ଶିଖିବା।`,
          everydayExample: `🏠 ଦୈନନ୍ଦିନ ଉଦାହରଣ: ମନେକର ଥାଳିରେ 4ଟି ଆମ୍ବ 🥭 ଅଛି। 1ଟି ଖାଇଲେ 3ଟି ରହିଲା — ଠିକ୍ ସେହିପରି ଏହା ବହୁତ ସହଜ!`,
          encouragement: `ଏବେ ସହଜ ଲାଗିଲା କି? 😊`
        },
        Bengali: {
          explanation: `চলো "${topicLabel}"-কে Class ${classLevel}-এর জন্য একদম সহজ করে বুঝি! 🌈\nধাপে ধাপে ছোট্ট করে শিখলে সব সহজ হয়ে যায়।`,
          everydayExample: `🏠 প্রতিদিনের উদাহরণ: ধরো থালায় 4টি আম 🥭 আছে। 1টি খেলে 3টি থাকে — ঠিক এভাবেই ছোট ছোট ধাপে বিষয়টি বোঝা যায়!`,
          encouragement: `এখন কি একটু সহজ লাগছে? 😊`
        },
        Tamil: {
          explanation: `"${topicLabel}" பாடத்தை Class ${classLevel} மாணவருக்கு மிகவும் எளிமையாகப் பார்ப்போம்! 🌈\nஒவ்வொரு சிறிய படியாகக் கற்றுக்கொள்ளலாம்.`,
          everydayExample: `🏠 அன்றாட உதாரணம்: தட்டில் 4 மாம்பழங்கள் 🥭 உள்ளன. 1 பழம் சாப்பிட்டால் 3 பழங்கள் மீதம் இருக்கும். இது போலவே கணிதமும் அறிவியலும் எளிமையானவை!`,
          encouragement: `இப்போது எளிதாகப் புரிந்ததா? 😊`
        },
        Telugu: {
          explanation: `"${topicLabel}" అంశాన్ని Class ${classLevel} కోసం చాలా సులభంగా నేర్చుకుందాం! 🌈\nచిన్న చిన్న అడుగులతో నేర్చుకుంటే అంతా సులభమే.`,
          everydayExample: `🏠 రోజువారీ ఉదాహరణ: పళ్లెంలో 4 మామిడి పండ్లు 🥭 ఉన్నాయి. 1 తింటే 3 మిగులుతాయి — అలాగే ఇది కూడా చాలా సులభం!`,
          encouragement: `ఇప్పుడు సులభంగా అర్థమైందా? 😊`
        },
        Marathi: {
          explanation: `चला "${topicLabel}" हा विषय Class ${classLevel} साठी खूप सोपा करूया! 🌈\nएक-एक लहान पाऊल पुढे टाकत समजून घेऊया.`,
          everydayExample: `🏠 रोजचे उदाहरण: समजा ताटात 4 आंबे 🥭 आहेत. तुम्ही 1 खाल्ला, तर 3 उरले. मोठ्या गोष्टीही अशाच लहान पायऱ्यांनी सोप्या होतात!`,
          encouragement: `आता थोडे सोपे वाटले का? 😊`
        }
      };
      return simplifiedByLang[language] || simplifiedByLang.English;
    }

    if (intent === 'story') {
      const storyByLang = {
        English: {
          explanation: `📖 Here is a short story for Class ${classLevel} (${subject})!`,
          everydayExample: `One sunny morning, Meera took 6 bananas 🍌 to school to share with her 2 best friends. She gave 2 bananas to each friend and kept 2 for herself — everyone smiled because sharing equally is fair and fun!`,
          encouragement: `What did Meera teach us in this story? Want a 3-question quiz on it? 🌟`
        },
        Hindi: {
          explanation: `📖 Class ${classLevel} (${subject}) के लिए एक प्यारी कहानी सुनें!`,
          everydayExample: `एक सुबह मीरा अपने बगीचे से 6 मीठे केले 🍌 लेकर स्कूल गई। उसने अपने 2 दोस्तों और खुद के बीच बराबर 2-2 केले बाँटे। सब खुश हो गए क्योंकि बराबर बाँटने से सबको सही हिस्सा मिलता है!`,
          encouragement: `इस कहानी से क्या सीखा? क्या इस पर एक छोटा क्विज़ खेलें? 🌟`
        }
      };
      return storyByLang[language] || storyByLang.English;
    }

    if (intent === 'example') {
      const exampleByLang = {
        English: {
          explanation: `🎯 Everyday-life example for Class ${classLevel} (${subject}):`,
          everydayExample: `Imagine going to the neighborhood vegetable stall 🧺 with ₹20. You buy tomatoes for ₹10 and spinach for ₹5. Total spent = ₹15, and ₹5 comes back to your pocket! That's how ${subject} helps us every single day.`,
          encouragement: `Try spotting one example from your kitchen or playground today! 🌟`
        },
        Hindi: {
          explanation: `🎯 Class ${classLevel} (${subject}) के लिए रोज़मर्रा का उदाहरण:`,
          everydayExample: `सोचो तुम पास की सब्ज़ी की दुकान 🧺 पर ₹20 लेकर गए। ₹10 के टमाटर और ₹5 का पालक लिया। कुल खर्च ₹15 हुआ और ₹5 वापस मिले! ऐसे ही ${subject} हर दिन काम आता है।`,
          encouragement: `आज अपने घर या खेल के मैदान में ऐसा एक और उदाहरण ढूँढो! 🌟`
        }
      };
      return exampleByLang[language] || exampleByLang.English;
    }

    if (intent === 'translate') {
      const translateByLang = {
        English: {
          explanation: `🌍 Translation Helper (${language}): You asked "${message}".`,
          everydayExample: `In simple English, key learning words stay clear when paired with an action: e.g., "Water gives life to plants" 🌱.`,
          encouragement: `Ask me to translate any word or sentence into Hindi, Bengali, Tamil, Telugu, Marathi, Punjabi, or Odia!`
        },
        Hindi: {
          explanation: `🌍 अनुवाद सहायक (${language}): आपने पूछा "${message}"।`,
          everydayExample: `आसान वाक्य उदाहरण: "पानी पौधों को जीवन देता है" 🌱 (Water gives life to plants)।`,
          encouragement: `किसी भी शब्द का अनुवाद या मतलब पूछ सकते हो!`
        }
      };
      return translateByLang[language] || {
        explanation: `🌍 ${language} Translation View: "${message}"`,
        everydayExample: `Learning in ${language} helps Class ${classLevel} students connect school ideas with home life!`,
        encouragement: `Connect GROQ_API_KEY or SARVAM_API_KEY for full dynamic translation.`
      };
    }

    // Default: teach intent (adaptive by classLevel, subject, language)
    const levelDesc = classLevel <= 2
      ? 'super simple step-by-step words'
      : classLevel === 3
        ? 'clear steps and friendly concepts'
        : 'clear reasoning and practical examples';

    const subjectExample = {
      Mathematics: 'counting 5 marbles + 3 marbles = 8 marbles 🔵',
      Science: 'watching a wet handkerchief dry in warm sunlight ☀️',
      English: 'building a short sentence like "The little bird sings happily" 🐦',
      EVS: 'observing how trees give us shade, fruits, and clean air 🌳'
    }[subject] || 'observing things around us at home and school';

    const teachTemplates = {
      English: {
        explanation: `Great question for Class ${classLevel} ${subject}! 📚\nLet's understand "${message}" using ${levelDesc}:\n1. Start with what we already see around us.\n2. Break the idea into small, easy steps.\n3. Practice once with a real example!`,
        everydayExample: `🏡 Everyday Example: Think of ${subjectExample}. Just like that, "${message}" works right in front of us in daily life!`,
        encouragement: `If anything feels tricky, just say "I don't understand" or ask for a quiz! ✨`
      },
      Hindi: {
        explanation: `Class ${classLevel} ${subject} के लिए बहुत अच्छा सवाल! 📚\nचलो "${message}" को आसान शब्दों में समझते हैं:\n1. पहले जो हम रोज़ देखते हैं उससे शुरू करते हैं।\n2. विषय को छोटे-छोटे भागों में बाँटते हैं।\n3. एक आसान उदाहरण से पक्का करते हैं!`,
        everydayExample: `🏡 रोज़मर्रा का उदाहरण: सोचो जैसे घर या स्कूल में हम आसपास की चीज़ें गिनते और देखते हैं — ठीक वैसे ही "${message}" काम करता है!`,
        encouragement: `अगर कठिन लगे तो कहो "I don't understand" या "और आसान करो"! ✨`
      },
      Punjabi: {
        explanation: `Class ${classLevel} ${subject} ਲਈ ਬਹੁਤ ਵਧੀਆ ਸਵਾਲ! 📚\nਆਓ "${message}" ਨੂੰ ਸੌਖੇ ਤਰੀਕੇ ਨਾਲ ਕਦਮ-ਦਰ-ਕਦਮ ਸਮਝੀਏ।`,
        everydayExample: `🏡 ਰੋਜ਼ਾਨਾ ਉਦਾਹਰਨ: ਜਿਵੇਂ ਅਸੀਂ ਘਰ ਜਾਂ ਸਕੂਲ ਵਿੱਚ ਆਲੇ-ਦੁਆਲੇ ਦੀਆਂ ਚੀਜ਼ਾਂ ਦੇਖਦੇ ਹਾਂ, ਉਸੇ ਤਰ੍ਹਾਂ ਇਹ ਸੰਕਲਪ ਰੋਜ਼ਾਨਾ ਜ਼ਿੰਦਗੀ ਵਿੱਚ ਕੰਮ ਆਉਂਦਾ ਹੈ!`,
        encouragement: `ਜੇ ਸਮਝ ਨਾ ਆਵੇ ਤਾਂ ਦੁਬਾਰਾ ਪੁੱਛੋ! ✨`
      },
      Odia: {
        explanation: `Class ${classLevel} ${subject} ପାଇଁ ବହୁତ ଭଲ ପ୍ରଶ୍ନ! 📚\nଆସ "${message}" କୁ ସହଜ ଭାଷାରେ ଧୀରେ ଧୀରେ ବୁଝିବା।`,
        everydayExample: `🏡 ଦୈନନ୍ଦିନ ଉଦାହରଣ: ଆମେ ଘରେ ଓ ବିଦ୍ୟାଳୟରେ ଯେଉଁ ଜିନିଷ ଦେଖୁ, ସେଥିରୁ ଏହା ସହଜରେ ବୁଝିହେବ!`,
        encouragement: `ଯଦି କଠିନ ଲାଗେ ତେବେ ପୁଣି ପଚାର! ✨`
      },
      Bengali: {
        explanation: `Class ${classLevel} ${subject}-এর জন্য দারুণ প্রশ্ন! 📚\nচলো "${message}" বিষয়টি ধাপে ধাপে সহজভাবে বুঝি।`,
        everydayExample: `🏡 প্রতিদিনের উদাহরণ: বাড়ি বা স্কুলের চারপাশে আমরা যা দেখি (যেমন ফল বা প্রকৃতি), ঠিক তার মতোই এটি কাজ করে!`,
        encouragement: `বুঝতে অসুবিধা হলে বলো "সহজ করে বোঝাও"! ✨`
      },
      Tamil: {
        explanation: `Class ${classLevel} ${subject} பாடத்தில் அருமையான கேள்வி! 📚\n"${message}" என்பதை எளிய படிகளில் புரிந்துகொள்வோம்.`,
        everydayExample: `🏡 அன்றாட உதாரணம்: வீட்டிலும் பள்ளியிலும் நாம் தினமும் பார்க்கும் விஷயங்களைப் போலவே இதுவும் செயல்படுகிறது!`,
        encouragement: `புரியவில்லை என்றால் மீண்டும் கேளுங்கள்! ✨`
      },
      Telugu: {
        explanation: `Class ${classLevel} ${subject} కోసం చాలా మంచి ప్రశ్న! 📚\n"${message}" గురించి సులభమైన అడుగులలో తెలుసుకుందాం.`,
        everydayExample: `🏡 రోజువారీ ఉదాహరణ: ఇంట్లోనూ బడిలోనూ మనం రోజూ చూసే విషయాల లాగే ఇది కూడా సులభంగా అర్థమవుతుంది!`,
        encouragement: `అర్థం కాకపోతే మళ్ళీ అడగండి! ✨`
      },
      Marathi: {
        explanation: `Class ${classLevel} ${subject} साठी खूप छान प्रश्न! 📚\nचला "${message}" ही संकल्पना सोप्या पायऱ्यांनी समजून घेऊया.`,
        everydayExample: `🏡 रोजचे उदाहरण: घर आणि शाळेत आपण ज्या गोष्टी पाहतो, अगदी तशाच प्रकारे ही संकल्पना रोजच्या आयुष्यात वापरली जाते!`,
        encouragement: `अवघड वाटल्यास पुन्हा विचारा! ✨`
      }
    };

    return teachTemplates[language] || teachTemplates.English;
  }

  getDemoQuiz(topic, classLevel, subject, language, count = 5) {
    const isHindi = language === 'Hindi';
    const targetCount = Math.min(15, Math.max(1, Number(count) || 5));

    const subjectBanks = {
      Mathematics: classLevel <= 2
        ? [
            {
              question: isHindi ? `${topic} अभ्यास: अगर तुम्हारे पास 3 सेब हैं और 2 और मिले, तो कुल कितने सेब हुए?` : `${topic} Practice: You have 3 apples and get 2 more. How many apples do you have in total?`,
              options: ['4', '5', '6', '7'],
              correctAnswer: 1,
              explanation: isHindi ? '3 + 2 जोड़ने पर कुल 5 सेब होते हैं।' : 'Adding 3 + 2 gives 5 apples in total.'
            },
            {
              question: isHindi ? 'इनमें से किस आकार के 3 कोने होते हैं?' : 'Which shape has 3 corners (sides)?',
              options: isHindi ? ['गोला (Circle)', 'त्रिभुज (Triangle)', 'वर्ग (Square)', 'आयत (Rectangle)'] : ['Circle', 'Triangle', 'Square', 'Rectangle'],
              correctAnswer: 1,
              explanation: isHindi ? 'त्रिभुज (Triangle) में 3 भुजाएँ और 3 कोने होते हैं।' : 'A triangle has 3 sides and 3 corners.'
            },
            {
              question: isHindi ? 'इनमें सबसे बड़ी संख्या कौन सी है?' : 'Which number is the largest?',
              options: ['12', '29', '18', '9'],
              correctAnswer: 1,
              explanation: isHindi ? '29 बाकी सभी संख्याओं से बड़ा है।' : '29 is larger than 12, 18, and 9.'
            }
          ]
        : [
            {
              question: isHindi ? `${topic} अभ्यास: 6 × 4 का मान क्या होगा?` : `${topic} Practice: What is 6 × 4?`,
              options: ['20', '24', '28', '18'],
              correctAnswer: 1,
              explanation: isHindi ? '6 को 4 बार जोड़ने (6 × 4) पर 24 आता है।' : '6 groups of 4 equal 24.'
            },
            {
              question: isHindi ? 'अगर एक पिज़्ज़ा के 4 बराबर टुकड़े हैं और तुम 1 खा लेते हो, तो कितना हिस्सा खाया?' : 'If a roti is cut into 4 equal pieces and you eat 1 piece, what fraction did you eat?',
              options: ['1/2', '1/3', '1/4', '3/4'],
              correctAnswer: 2,
              explanation: isHindi ? '4 बराबर टुकड़ों में से 1 टुकड़ा यानी 1/4।' : '1 out of 4 equal parts is written as 1/4.'
            },
            {
              question: isHindi ? '1 किलोग्राम में कितने ग्राम होते हैं?' : 'How many grams are in 1 kilogram?',
              options: ['100', '500', '1000', '10000'],
              correctAnswer: 2,
              explanation: isHindi ? '1 किलोग्राम = 1000 ग्राम।' : '1 kilogram equals 1000 grams.'
            }
          ],
      Science: [
        {
          question: isHindi ? `${topic}: पौधों को अपना भोजन बनाने के लिए क्या चाहिए?` : `${topic}: What do green plants need to make their food?`,
          options: isHindi ? ['सूरज की रोशनी, पानी और हवा', 'सिर्फ अंधेरा', 'सिर्फ पत्थर', 'बर्फ'] : ['Sunlight, water, and air', 'Only darkness', 'Only stones', 'Ice only'],
          correctAnswer: 0,
          explanation: isHindi ? 'पौधे सूरज की रोशनी, पानी और हवा की मदद से भोजन बनाते हैं।' : 'Plants use sunlight, water, and air (carbon dioxide) to make food.'
        },
        {
          question: isHindi ? 'बर्फ गरम होने पर क्या बनती है?' : 'What happens when ice melts in warmth?',
          options: isHindi ? ['पत्थर', 'पानी (तरल)', 'लकड़ी', 'रेत'] : ['Stone', 'Liquid water', 'Wood', 'Sand'],
          correctAnswer: 1,
          explanation: isHindi ? 'गर्मी मिलने पर ठोस बर्फ पिघलकर पानी बन जाती है।' : 'Solid ice melts into liquid water when warmed.'
        },
        {
          question: isHindi ? 'इनमें से कौन-सा जीवित (Living) है?' : 'Which of these is a living thing?',
          options: isHindi ? ['कुर्सी', 'पत्थर', 'आम का पेड़', 'पेंसिल'] : ['Chair', 'Stone', 'Mango tree', 'Pencil'],
          correctAnswer: 2,
          explanation: isHindi ? 'आम का पेड़ बढ़ता है और पानी-रोशनी से जीता है, इसलिए यह जीवित है।' : 'A mango tree grows, needs water, and breathes, so it is living.'
        }
      ],
      English: [
        {
          question: isHindi ? `${topic}: "Riya runs fast." इस वाक्य में Action Word (Verb) कौन सा है?` : `${topic}: In "Riya runs fast.", which word is the action word (verb)?`,
          options: ['Riya', 'runs', 'fast', 'None'],
          correctAnswer: 1,
          explanation: isHindi ? '"runs" एक काम (action) बताता है, इसलिए यह verb है।' : '"runs" shows the action Riya is doing, so it is the verb.'
        },
        {
          question: isHindi ? '"Hot" का उल्टा शब्द (Opposite) क्या है?' : 'What is the opposite of "Hot"?',
          options: ['Warm', 'Cold', 'Big', 'Bright'],
          correctAnswer: 1,
          explanation: isHindi ? '"Hot" (गरम) का उल्टा "Cold" (ठंडा) होता है।' : 'The opposite of Hot is Cold.'
        },
        {
          question: isHindi ? 'इनमें से कौन-सा शब्द एक व्यक्ति, जगह या चीज़ का नाम (Noun) है?' : 'Which of these is a naming word (Noun)?',
          options: ['Jump', 'Happy', 'School', 'Quickly'],
          correctAnswer: 2,
          explanation: isHindi ? '"School" एक जगह का नाम है, इसलिए यह Noun है।' : '"School" is the name of a place, so it is a noun.'
        }
      ],
      EVS: [
        {
          question: isHindi ? `${topic}: हमें अपने आसपास की हवा साफ़ रखने के लिए क्या करना चाहिए?` : `${topic}: What helps keep the air around us clean?`,
          options: isHindi ? ['पेड़ लगाना', 'कचरा जलाना', 'पानी बर्बाद करना', 'तेज़ हॉर्न बजाना'] : ['Planting more trees', 'Burning plastic waste', 'Wasting water', 'Honking loudly'],
          correctAnswer: 0,
          explanation: isHindi ? 'पेड़ हवा को साफ़ करते हैं और हमें ऑक्सीजन देते हैं।' : 'Trees clean the air and give us fresh oxygen.'
        },
        {
          question: isHindi ? 'बीमार होने पर हमारी देखभाल कौन करते हैं?' : 'Which community helper treats us when we fall sick?',
          options: isHindi ? ['डॉक्टर', 'बढ़ई', 'माली', 'डाकिया'] : ['Doctor', 'Carpenter', 'Gardener', 'Postman'],
          correctAnswer: 0,
          explanation: isHindi ? 'डॉक्टर और नर्स बीमार लोगों का इलाज करते हैं।' : 'Doctors check our health and help us get better.'
        },
        {
          question: isHindi ? 'पीने का पानी बचाने का सही तरीका क्या है?' : 'What is a good habit to save water at home?',
          options: isHindi ? ['नल खुला छोड़ना', 'इस्तेमाल के बाद नल बंद करना', 'पानी फेंकना', 'पाइप तोड़ना'] : ['Leave tap open', 'Close the tap after use', 'Spill buckets', 'Waste rainwater'],
          correctAnswer: 1,
          explanation: isHindi ? 'इस्तेमाल के बाद नल बंद करने से बहुत पानी बचता है।' : 'Closing the tap properly prevents water wastage.'
        }
      ]
    };

    const baseQuestions = subjectBanks[subject] || subjectBanks.Mathematics;
    const expanded = [];
    for (let i = 0; i < targetCount; i++) {
      if (i < baseQuestions.length) {
        expanded.push(baseQuestions[i]);
      } else {
        const a = i + 2;
        const b = (i % 5) + 3;
        const sum = a + b;
        expanded.push({
          question: isHindi ? `${topic} अभ्यास #${i + 1}: ${a} + ${b} कितना होता है?` : `${topic} Practice #${i + 1}: What is ${a} + ${b}?`,
          options: [String(sum - 1), String(sum), String(sum + 2), String(sum + 4)],
          correctAnswer: 1,
          explanation: isHindi ? `${a} + ${b} = ${sum}।` : `${a} + ${b} = ${sum}.`
        });
      }
    }
    return { quiz: expanded };
  }
}

module.exports = new AgenticWorkflow();
