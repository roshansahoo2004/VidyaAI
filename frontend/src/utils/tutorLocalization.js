export const SUPPORTED_LANGUAGES = [
  'English',
  'Hindi',
  'Punjabi',
  'Odia',
  'Bengali',
  'Tamil',
  'Telugu',
  'Marathi'
];

export const TUTOR_LOCALIZATION = {
  English: {
    subjects: {
      Mathematics: 'Mathematics',
      Science: 'Science',
      English: 'English',
      EVS: 'EVS'
    },
    welcome: (classLevel, subjectName) =>
      `Hello! 🌟 I'm VidyaAI, your friendly AI teacher. I'll help you learn Class ${classLevel} ${subjectName}. Ask me anything!`,
    inputPlaceholder: 'Type or speak your question, then edit if needed...',
    quickPrompts: {
      simplify: "I don't understand",
      example: 'Give me an example',
      story: 'Tell me a story',
      quiz: 'Give me a quiz'
    }
  },
  Hindi: {
    subjects: {
      Mathematics: 'गणित',
      Science: 'विज्ञान',
      English: 'अंग्रेज़ी',
      EVS: 'पर्यावरण अध्ययन (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `नमस्ते! 🌟 मैं तुम्हारा AI टीचर हूँ। मैं Class ${classLevel} के ${subjectName} को सीखने में तुम्हारी मदद करूँगा। कुछ भी पूछो!`,
    inputPlaceholder: 'अपना सवाल लिखो या बोलो...',
    quickPrompts: {
      simplify: 'मुझे समझ नहीं आया',
      example: 'एक उदाहरण दो',
      story: 'कहानी सुनाओ',
      quiz: 'क्विज़ दो'
    }
  },
  Punjabi: {
    subjects: {
      Mathematics: 'ਗਣਿਤ',
      Science: 'ਵਿਗਿਆਨ',
      English: 'ਅੰਗਰੇਜ਼ੀ',
      EVS: 'ਵਾਤਾਵਰਨ ਅਧਿਐਨ (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! 🌟 ਮੈਂ ਤੁਹਾਡਾ AI ਅਧਿਆਪਕ ਹਾਂ। ਮੈਂ Class ${classLevel} ਦੇ ${subjectName} ਸਿੱਖਣ ਵਿੱਚ ਤੁਹਾਡੀ ਮਦਦ ਕਰਾਂਗਾ। ਕੋਈ ਵੀ ਸਵਾਲ ਪੁੱਛੋ!`,
    inputPlaceholder: 'ਆਪਣਾ ਸਵਾਲ ਲਿਖੋ ਜਾਂ ਬੋਲੋ...',
    quickPrompts: {
      simplify: 'ਮੈਨੂੰ ਸਮਝ ਨਹੀਂ ਆਇਆ',
      example: 'ਇੱਕ ਉਦਾਹਰਨ ਦਿਓ',
      story: 'ਕਹਾਣੀ ਸੁਣਾਓ',
      quiz: 'ਕੁਇਜ਼ ਦਿਓ'
    }
  },
  Odia: {
    subjects: {
      Mathematics: 'ଗଣିତ',
      Science: 'ବିଜ୍ଞାନ',
      English: 'ଇଂରାଜୀ',
      EVS: 'ପରିବେଶ ଅଧ୍ୟୟନ (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `ନମସ୍କାର! 🌟 ମୁଁ ତୁମର AI ଶିକ୍ଷକ। ମୁଁ Class ${classLevel} ର ${subjectName} ଶିଖିବାରେ ତୁମକୁ ସାହାଯ୍ୟ କରିବି। ଯାହା ଚାହୁଁଛ ପଚାର!`,
    inputPlaceholder: 'ତୁମର ପ୍ରଶ୍ନ ଲେଖ କିମ୍ବା କୁହ...',
    quickPrompts: {
      simplify: 'ମୁଁ ବୁଝିପାରୁନି',
      example: 'ଗୋଟିଏ ଉଦାହରଣ ଦିଅ',
      story: 'ଗପଟିଏ କୁହ',
      quiz: 'କ୍ୱିଜ୍ ଦିଅ'
    }
  },
  Bengali: {
    subjects: {
      Mathematics: 'গণিত',
      Science: 'বিজ্ঞান',
      English: 'ইংরেজি',
      EVS: 'পরিবেশ বিদ্যা (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `নমস্কার! 🌟 আমি তোমার AI শিক্ষক। আমি তোমাকে Class ${classLevel}-এর ${subjectName} শিখতে সাহায্য করব। যেকোনো প্রশ্ন করো!`,
    inputPlaceholder: 'তোমার প্রশ্ন লিখো অথবা বলো...',
    quickPrompts: {
      simplify: 'আমি বুঝতে পারছি না',
      example: 'একটা উদাহরণ দাও',
      story: 'একটা গল্প বলো',
      quiz: 'কুইজ দাও'
    }
  },
  Tamil: {
    subjects: {
      Mathematics: 'கணிதம்',
      Science: 'அறிவியல்',
      English: 'ஆங்கிலம்',
      EVS: 'சூழலியல் (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `வணக்கம்! 🌟 நான் உங்கள் AI ஆசிரியர். Class ${classLevel} ${subjectName} கற்க நான் உங்களுக்கு உதவுவேன். எதை வேண்டுமானாலும் கேளுங்கள்!`,
    inputPlaceholder: 'உங்கள் கேள்வியை எழுதுங்கள் அல்லது பேசுங்கள்...',
    quickPrompts: {
      simplify: 'எனக்குப் புரியவில்லை',
      example: 'ஒரு உதாரணம் கொடுங்கள்',
      story: 'ஒரு கதை சொல்லுங்கள்',
      quiz: 'வினாடி வினா கொடுங்கள்'
    }
  },
  Telugu: {
    subjects: {
      Mathematics: 'గణితం',
      Science: 'విజ్ఞాన శాస్త్రం',
      English: 'ఇంగ్లీష్',
      EVS: 'పరిసరాల విజ్ఞానం (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `నమస్కారం! 🌟 నేను మీ AI టీచర్‌ని. Class ${classLevel} ${subjectName} నేర్చుకోవడంలో నేను మీకు సహాయం చేస్తాను. ఏదైనా అడగండి!`,
    inputPlaceholder: 'మీ ప్రశ్నను రాయండి లేదా చెప్పండి...',
    quickPrompts: {
      simplify: 'నాకు అర్థం కాలేదు',
      example: 'ఒక ఉదాహరణ ఇవ్వండి',
      story: 'ఒక కథ చెప్పండి',
      quiz: 'క్విజ్ ఇవ్వండి'
    }
  },
  Marathi: {
    subjects: {
      Mathematics: 'गणित',
      Science: 'विज्ञान',
      English: 'इंग्रजी',
      EVS: 'परिसर अभ्यास (EVS)'
    },
    welcome: (classLevel, subjectName) =>
      `नमस्कार! 🌟 मी तुमचा AI शिक्षक आहे. मी तुम्हाला Class ${classLevel} चे ${subjectName} शिकण्यास मदत करेन. कोणताही प्रश्न विचारा!`,
    inputPlaceholder: 'तुमचा प्रश्न लिहा किंवा बोला...',
    quickPrompts: {
      simplify: 'मला समजले नाही',
      example: 'एक उदाहरण द्या',
      story: 'एक गोष्ट सांगा',
      quiz: 'क्विझ द्या'
    }
  }
};

export function getTutorLocalization(language, classLevel = 3, subject = 'Mathematics') {
  const entry = TUTOR_LOCALIZATION[language] || TUTOR_LOCALIZATION.English;
  const localizedSubject = entry.subjects?.[subject] || subject;

  return {
    welcomeMessage: entry.welcome(classLevel, localizedSubject),
    inputPlaceholder: entry.inputPlaceholder,
    localizedSubject,
    quickPrompts: [
      {
        label: entry.quickPrompts.simplify,
        text: "I don't understand, please explain more simply"
      },
      {
        label: entry.quickPrompts.example,
        text: 'Give me an everyday example'
      },
      {
        label: entry.quickPrompts.story,
        text: 'Tell me a short story about this'
      },
      {
        label: entry.quickPrompts.quiz,
        text: 'Give me a quiz'
      }
    ]
  };
}

const SERVICE_LIMIT_MESSAGES = {
  English: {
    dailyQuota: 'The AI service is temporarily unavailable due to its daily usage limit. Please try again later.',
    rateLimited: 'The AI service is temporarily busy due to its usage limit. Please wait a moment and try again.',
    genericError: 'Unable to reach the AI service right now. Your question is saved—please try again.',
    incompleteQuiz: (got, req) => `Generated ${got} of ${req} valid questions. Please click Retry to load the full quiz.`,
    retryWaitHint: (waitStr) => `Estimated reset: ${waitStr}`,
    retryLabel: 'Retry'
  },
  Hindi: {
    dailyQuota: 'दैनिक उपयोग सीमा पूरी होने के कारण AI सेवा अभी अस्थायी रूप से उपलब्ध नहीं है। कृपया बाद में पुनः प्रयास करें।',
    rateLimited: 'अधिक अनुरोधों की सीमा के कारण AI सेवा अभी व्यस्त है। कृपया थोड़ा रुककर फिर से प्रयास करें।',
    genericError: 'अभी AI सेवा से उत्तर प्राप्त नहीं हो सका। आपका प्रश्न सुरक्षित है—कृपया पुनः प्रयास करें।',
    incompleteQuiz: (got, req) => `${req} में से केवल ${got} प्रश्न बन सके। पूरा क्विज़ पाने के लिए कृपया पुनः प्रयास करें।`,
    retryWaitHint: (waitStr) => `अनुमानित प्रतीक्षा समय: ${waitStr}`,
    retryLabel: 'पुनः प्रयास करें'
  },
  Punjabi: {
    dailyQuota: 'ਰੋਜ਼ਾਨਾ ਵਰਤੋਂ ਦੀ ਸੀਮਾ ਪੂਰੀ ਹੋਣ ਕਾਰਨ AI ਸੇਵਾ ਇਸ ਵੇਲੇ ਅਸਥਾਈ ਤੌਰ ਤੇ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਬਾਅਦ ਵਿੱਚ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    rateLimited: 'ਵਰਤੋਂ ਦੀ ਸੀਮਾ ਕਾਰਨ AI ਸੇਵਾ ਇਸ ਵੇਲੇ ਰੁਝੀ ਹੋਈ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    genericError: 'ਇਸ ਵੇਲੇ AI ਸੇਵਾ ਤੋਂ ਜਵਾਬ ਨਹੀਂ ਮਿਲ ਸਕਿਆ। ਤੁਹਾਡਾ ਸਵਾਲ ਸੁਰੱਖਿਅਤ ਹੈ—ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
    incompleteQuiz: (got, req) => `${req} ਵਿੱਚੋਂ ਸਿਰਫ਼ ${got} ਸਵਾਲ ਤਿਆਰ ਹੋਏ। ਪੂਰੇ ਕੁਇਜ਼ ਲਈ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।`,
    retryWaitHint: (waitStr) => `ਅੰਦਾਜ਼ਨ ਉਡੀਕ ਸਮਾਂ: ${waitStr}`,
    retryLabel: 'ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ'
  },
  Odia: {
    dailyQuota: 'ଦୈନିକ ବ୍ୟବହାର ସୀମା ପୂରଣ ହୋଇଥିବାରୁ AI ସେବା ବର୍ତ୍ତମାନ ଅସ୍ଥାୟୀ ଭାବରେ ଉପଲବ୍ଧ ନାହିଁ। ଦୟାକରି ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    rateLimited: 'ବ୍ୟବହାର ସୀମା ଯୋଗୁଁ AI ସେବା ବର୍ତ୍ତମାନ ବ୍ୟସ୍ତ ଅଛି। ଦୟାକରି କିଛି ସମୟ ଅପେକ୍ଷା କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    genericError: 'ବର୍ତ୍ତମାନ AI ସେବାରୁ ଉତ୍ତର ମିଳିପାରିଲା ନାହିଁ। ଆପଣଙ୍କ ପ୍ରଶ୍ନ ସୁରକ୍ଷିତ ଅଛି—ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
    incompleteQuiz: (got, req) => `${req}ଟି ରୁ କେବଳ ${got}ଟି ପ୍ରଶ୍ନ ପ୍ରସ୍ତୁତ ହୋଇଛି। ସମ୍ପୂର୍ଣ୍ଣ କୁଇଜ୍ ପାଇଁ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।`,
    retryWaitHint: (waitStr) => `ଆନୁମାନିକ ଅପେକ୍ଷା ସମୟ: ${waitStr}`,
    retryLabel: 'ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ'
  },
  Bengali: {
    dailyQuota: 'দৈনিক ব্যবহারের সীমা পূর্ণ হওয়ায় AI সেবাটি এখন সাময়িকভাবে উপলব্ধ নয়। অনুগ্রহ করে পরে আবার চেষ্টা করো।',
    rateLimited: 'ব্যবহারের সীমার কারণে AI সেবাটি এখন ব্যস্ত রয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করো।',
    genericError: 'এখন AI সেবা থেকে উত্তর পাওয়া যায়নি। তোমার প্রশ্ন সংরক্ষিত আছে—অনুগ্রহ করে আবার চেষ্টা করো।',
    incompleteQuiz: (got, req) => `${req}টি প্রশ্নের মধ্যে ${got}টি প্রশ্ন তৈরি হয়েছে। সম্পূর্ণ কুইজ পেতে আবার চেষ্টা করো।`,
    retryWaitHint: (waitStr) => `আনুমানিক অপেক্ষার সময়: ${waitStr}`,
    retryLabel: 'আবার চেষ্টা করো'
  },
  Tamil: {
    dailyQuota: 'தினசரி பயன்பாட்டு வரம்பு முடிந்துவிட்டதால் AI சேவை தற்காலிகமாக கிடைக்கவில்லை. தயவுசெய்து பின்னர் மீண்டும் முயற்சிக்கவும்.',
    rateLimited: 'பயன்பாட்டு வரம்பு காரணமாக AI சேவை தற்போது பிஸியாக உள்ளது. சற்று காத்திருந்து மீண்டும் முயற்சிக்கவும்.',
    genericError: 'தற்போது AI சேவையிலிருந்து பதில் பெற முடியவில்லை. உங்கள் கேள்வி பாதுகாப்பாக உள்ளது—மீண்டும் முயற்சிக்கவும்.',
    incompleteQuiz: (got, req) => `${req} கேள்விகளில் ${got} மட்டுமே உருவாகின. முழு வினாடி வினாவிற்கு மீண்டும் முயற்சிக்கவும்.`,
    retryWaitHint: (waitStr) => `மதிப்பிடப்பட்ட காத்திருப்பு: ${waitStr}`,
    retryLabel: 'மீண்டும் முயற்சி'
  },
  Telugu: {
    dailyQuota: 'రోజువారీ వినియోగ పరిమితి పూర్తయినందున AI సేవ ప్రస్తుతం తాత్కాలికంగా అందుబాటులో లేదు. దయచేసి కొంత సమయం తర్వాత మళ్లీ ప్రయత్నించండి.',
    rateLimited: 'వినియోగ పరిమితి కారణంగా AI సేవ ప్రస్తుతం బిజీగా ఉంది. దయచేసి కాసేపు ఆగి మళ్లీ ప్రయత్నించండి.',
    genericError: 'ప్రస్తుతం AI సేవ నుండి సమాధానం రాలేదు. మీ ప్రశ్న సురక్షితంగా ఉంది—దయచేసి మళ్లీ ప్రయత్నించండి.',
    incompleteQuiz: (got, req) => `${req} ప్రశ్నలలో ${got} మాత్రమే తయారయ్యాయి. పూర్తి క్విజ్ కోసం మళ్లీ ప్రయత్నించండి.`,
    retryWaitHint: (waitStr) => `అంచనా సమయం: ${waitStr}`,
    retryLabel: 'మళ్లీ ప్రయత్నించండి'
  },
  Marathi: {
    dailyQuota: 'दैनिक वापराची मर्यादा पूर्ण झाल्यामुळे AI सेवा सध्या तात्पुरती उपलब्ध नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
    rateLimited: 'वापर मर्यादेमुळे AI सेवा सध्या व्यस्त आहे. कृपया थोडा वेळ थांबून पुन्हा प्रयत्न करा.',
    genericError: 'सध्या AI सेवेकडून उत्तर मिळू शकले नाही. तुमचा प्रश्न सुरक्षित आहे—कृपया पुन्हा प्रयत्न करा.',
    incompleteQuiz: (got, req) => `${req} पैकी फक्त ${got} प्रश्न तयार झाले. पूर्ण चाचणीसाठी पुन्हा प्रयत्न करा.`,
    retryWaitHint: (waitStr) => `अंदाजे प्रतीक्षा वेळ: ${waitStr}`,
    retryLabel: 'पुन्हा प्रयत्न करा'
  }
};

export function formatWaitDuration(seconds) {
  const sec = Number(seconds);
  if (!Number.isFinite(sec) || sec <= 0) return '';
  if (sec < 60) return `~${Math.ceil(sec)}s`;
  const mins = Math.ceil(sec / 60);
  if (mins < 60) return `~${mins} min`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `~${hrs}h ${remMins}m` : `~${hrs}h`;
}

export function formatAiServiceError(err, language = 'English') {
  const strings = SERVICE_LIMIT_MESSAGES[language] || SERVICE_LIMIT_MESSAGES.English;
  const status = err?.response?.status;
  const data = err?.response?.data || {};
  const errorCode = data?.errorCode || '';
  const retryAfterSeconds = Number(data?.retryAfterSeconds) || null;
  const isDailyQuota = Boolean(data?.isDailyQuotaExhausted || errorCode === 'DAILY_QUOTA_EXHAUSTED');
  const isQuotaError = status === 429 || errorCode === 'RATE_LIMITED' || isDailyQuota;

  if (isQuotaError) {
    const baseMsg = isDailyQuota ? strings.dailyQuota : strings.rateLimited;
    const waitStr = formatWaitDuration(retryAfterSeconds);
    return {
      isQuotaError: true,
      isDailyQuota,
      retryAfterSeconds,
      message: baseMsg,
      waitHint: waitStr ? strings.retryWaitHint(waitStr) : '',
      retryLabel: strings.retryLabel
    };
  }

  if (errorCode === 'INCOMPLETE_QUIZ') {
    const got = Number(data?.generatedCount ?? 0);
    const req = Number(data?.requestedCount ?? 0);
    return {
      isQuotaError: false,
      isDailyQuota: false,
      retryAfterSeconds: null,
      message: strings.incompleteQuiz ? strings.incompleteQuiz(got, req) : strings.genericError,
      waitHint: '',
      retryLabel: strings.retryLabel
    };
  }

  return {
    isQuotaError: false,
    isDailyQuota: false,
    retryAfterSeconds: null,
    message: strings.genericError,
    waitHint: '',
    retryLabel: strings.retryLabel
  };
}
