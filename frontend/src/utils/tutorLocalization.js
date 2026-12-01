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
