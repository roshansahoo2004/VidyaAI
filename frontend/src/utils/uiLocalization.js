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

export const NATIVE_LANGUAGE_LABELS = {
  English: 'English',
  Hindi: 'हिन्दी',
  Punjabi: 'ਪੰਜਾਬੀ',
  Odia: 'ଓଡ଼ିଆ',
  Bengali: 'বাংলা',
  Tamil: 'தமிழ்',
  Telugu: 'తెలుగు',
  Marathi: 'मराठी'
};

export const UI_TRANSLATIONS = {
  English: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'Learn in Your Language',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu',
      nav: {
        dashboard: 'Dashboard',
        tutor: 'AI Tutor',
        translation: 'Translation',
        quiz: 'Practice Quiz',
        history: 'Learning History',
        settings: 'Settings'
      },
      aiProviderLabel: 'AI Provider',
      aiStatus: {
        live: 'Live (Groq)',
        error: 'Groq Error',
        demo: 'Demo Mode'
      },
      sarvamLabel: 'Sarvam Speech',
      sarvamStatus: {
        connected: 'Connected',
        error: 'Error',
        notConfigured: 'Not Configured'
      },
      footerTitle: 'Mother Tongue Ed.',
      footerSubtitle: 'AI-powered learning in Indian languages'
    },
    dashboard: {
      heroEyebrow: 'Mother Tongue-Based Primary Education',
      heroWelcome: 'Welcome to VidyaAI!',
      heroSubtitle:
        'Understand school concepts in your mother tongue with a friendly AI teacher, everyday stories, voice support, and fun quizzes.',
      openTutorBtn: 'Open AI Tutor',
      takeQuizBtn: 'Take a Practice Quiz',
      statusBadges: {
        liveAi: 'Live AI (GROQ)',
        groqError: 'Groq Config Error',
        demoMode: 'Demo Mode',
        sarvamConnected: 'Sarvam Speech: Connected',
        sarvamError: 'Sarvam: Error',
        sarvamNotConfigured: 'Sarvam: Not Configured'
      },
      teacherCardTitle: 'Your Friendly AI Teacher',
      teacherGreeting:
        'Hi there! I am VidyaAI, your friendly teacher. Ask me any question or pick a topic below!',
      askPlaceholder: (subjectName) => `Ask about ${subjectName}...`,
      askButton: 'Ask',
      selectClass: 'Select Class',
      classLabel: (c) => `Class ${c}`,
      selectSubject: 'Select Subject',
      subjects: {
        Mathematics: 'Mathematics',
        Science: 'Science',
        English: 'English',
        EVS: 'EVS'
      },
      selectLanguage: 'Select Language',
      languageNames: {
        English: 'English',
        Hindi: 'Hindi',
        Punjabi: 'Punjabi',
        Odia: 'Odia',
        Bengali: 'Bengali',
        Tamil: 'Tamil',
        Telugu: 'Telugu',
        Marathi: 'Marathi'
      },
      topicsHeading: (classText, subjectName) => `Topics for ${classText} ${subjectName}`,
      loadingTopics: 'Loading topics...',
      tapToLearn: 'Tap to learn'
    }
  },

  Hindi: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'अपनी भाषा में सीखें',
      openMenu: 'नेविगेशन मेनू खोलें',
      closeMenu: 'नेविगेशन मेनू बंद करें',
      nav: {
        dashboard: 'डैशबोर्ड',
        tutor: 'AI ट्यूटर',
        translation: 'अनुवाद',
        quiz: 'अभ्यास प्रश्नोत्तरी',
        history: 'सीखने का इतिहास',
        settings: 'सेटिंग्स'
      },
      aiProviderLabel: 'AI प्रदाता',
      aiStatus: {
        live: 'लाइव (Groq)',
        error: 'Groq त्रुटि',
        demo: 'डेमो मोड'
      },
      sarvamLabel: 'Sarvam वाणी',
      sarvamStatus: {
        connected: 'जुड़ा हुआ',
        error: 'त्रुटि',
        notConfigured: 'कॉन्फ़िगर नहीं'
      },
      footerTitle: 'मातृभाषा शिक्षा',
      footerSubtitle: 'भारतीय भाषाओं में AI आधारित पढ़ाई'
    },
    dashboard: {
      heroEyebrow: 'मातृभाषा आधारित प्राथमिक शिक्षा',
      heroWelcome: 'VidyaAI में आपका स्वागत है!',
      heroSubtitle:
        'मित्रवत AI शिक्षक, रोज़मर्रा की कहानियों, आवाज़ सहायता और मज़ेदार प्रश्नोत्तरी के साथ अपनी मातृभाषा में स्कूल के विषय समझें।',
      openTutorBtn: 'AI ट्यूटर खोलें',
      takeQuizBtn: 'अभ्यास प्रश्नोत्तरी दें',
      statusBadges: {
        liveAi: 'लाइव AI (GROQ)',
        groqError: 'Groq कॉन्फ़िगरेशन त्रुटि',
        demoMode: 'डेमो मोड',
        sarvamConnected: 'Sarvam वाणी: जुड़ा हुआ',
        sarvamError: 'Sarvam: त्रुटि',
        sarvamNotConfigured: 'Sarvam: कॉन्फ़िगर नहीं'
      },
      teacherCardTitle: 'आपका मित्रवत AI शिक्षक',
      teacherGreeting:
        'नमस्ते! मैं VidyaAI हूँ, आपका मित्रवत शिक्षक। कोई भी सवाल पूछें या नीचे से कोई विषय चुनें!',
      askPlaceholder: (subjectName) => `${subjectName} के बारे में पूछें...`,
      askButton: 'पूछें',
      selectClass: 'कक्षा चुनें',
      classLabel: (c) => `कक्षा ${c}`,
      selectSubject: 'विषय चुनें',
      subjects: {
        Mathematics: 'गणित',
        Science: 'विज्ञान',
        English: 'अंग्रेज़ी',
        EVS: 'पर्यावरण अध्ययन (EVS)'
      },
      selectLanguage: 'भाषा चुनें',
      languageNames: {
        English: 'अंग्रेज़ी',
        Hindi: 'हिन्दी',
        Punjabi: 'पंजाबी',
        Odia: 'उड़िया',
        Bengali: 'बंगाली',
        Tamil: 'तमिल',
        Telugu: 'तेलुगु',
        Marathi: 'मराठी'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName} के विषय`,
      loadingTopics: 'विषय लोड हो रहे हैं...',
      tapToLearn: 'सीखने के लिए टैप करें'
    }
  },

  Punjabi: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸਿੱਖੋ',
      openMenu: 'ਨੇਵੀਗੇਸ਼ਨ ਮੀਨੂ ਖੋਲ੍ਹੋ',
      closeMenu: 'ਨੇਵੀਗੇਸ਼ਨ ਮੀਨੂ ਬੰਦ ਕਰੋ',
      nav: {
        dashboard: 'ਡੈਸ਼ਬੋਰਡ',
        tutor: 'AI ਟਿਊਟਰ',
        translation: 'ਅਨੁਵਾਦ',
        quiz: 'ਅਭਿਆਸ ਕੁਇਜ਼',
        history: 'ਸਿੱਖਣ ਦਾ ਇਤਿਹਾਸ',
        settings: 'ਸੈਟਿੰਗਾਂ'
      },
      aiProviderLabel: 'AI ਪ੍ਰਦਾਤਾ',
      aiStatus: {
        live: 'ਲਾਈਵ (Groq)',
        error: 'Groq ਗਲਤੀ',
        demo: 'ਡੈਮੋ ਮੋਡ'
      },
      sarvamLabel: 'Sarvam ਆਵਾਜ਼',
      sarvamStatus: {
        connected: 'ਜੁੜਿਆ ਹੋਇਆ',
        error: 'ਗਲਤੀ',
        notConfigured: 'ਸੈੱਟ ਨਹੀਂ'
      },
      footerTitle: 'ਮਾਤ-ਭਾਸ਼ਾ ਸਿੱਖਿਆ',
      footerSubtitle: 'ਭਾਰਤੀ ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ AI ਆਧਾਰਿਤ ਪੜ੍ਹਾਈ'
    },
    dashboard: {
      heroEyebrow: 'ਮਾਤ-ਭਾਸ਼ਾ ਆਧਾਰਿਤ ਪ੍ਰਾਇਮਰੀ ਸਿੱਖਿਆ',
      heroWelcome: 'VidyaAI ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ!',
      heroSubtitle:
        'ਦੋਸਤਾਨਾ AI ਅਧਿਆਪਕ, ਰੋਜ਼ਾਨਾ ਕਹਾਣੀਆਂ, ਆਵਾਜ਼ ਸਹਾਇਤਾ ਅਤੇ ਮਜ਼ੇਦਾਰ ਕੁਇਜ਼ ਨਾਲ ਆਪਣੀ ਮਾਤ-ਭਾਸ਼ਾ ਵਿੱਚ ਸਕੂਲ ਦੇ ਵਿਸ਼ੇ ਸਮਝੋ।',
      openTutorBtn: 'AI ਟਿਊਟਰ ਖੋਲ੍ਹੋ',
      takeQuizBtn: 'ਅਭਿਆਸ ਕੁਇਜ਼ ਦਿਓ',
      statusBadges: {
        liveAi: 'ਲਾਈਵ AI (GROQ)',
        groqError: 'Groq ਸੈਟਿੰਗ ਗਲਤੀ',
        demoMode: 'ਡੈਮੋ ਮੋਡ',
        sarvamConnected: 'Sarvam ਆਵਾਜ਼: ਜੁੜਿਆ ਹੋਇਆ',
        sarvamError: 'Sarvam: ਗਲਤੀ',
        sarvamNotConfigured: 'Sarvam: ਸੈੱਟ ਨਹੀਂ'
      },
      teacherCardTitle: 'ਤੁਹਾਡਾ ਦੋਸਤਾਨਾ AI ਅਧਿਆਪਕ',
      teacherGreeting:
        'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ VidyaAI ਹਾਂ, ਤੁਹਾਡਾ ਦੋਸਤਾਨਾ ਅਧਿਆਪਕ। ਕੋਈ ਵੀ ਸਵਾਲ ਪੁੱਛੋ ਜਾਂ ਹੇਠਾਂ ਤੋਂ ਕੋਈ ਵਿਸ਼ਾ ਚੁਣੋ!',
      askPlaceholder: (subjectName) => `${subjectName} ਬਾਰੇ ਪੁੱਛੋ...`,
      askButton: 'ਪੁੱਛੋ',
      selectClass: 'ਜਮਾਤ ਚੁਣੋ',
      classLabel: (c) => `ਜਮਾਤ ${c}`,
      selectSubject: 'ਵਿਸ਼ਾ ਚੁਣੋ',
      subjects: {
        Mathematics: 'ਗਣਿਤ',
        Science: 'ਵਿਗਿਆਨ',
        English: 'ਅੰਗਰੇਜ਼ੀ',
        EVS: 'ਵਾਤਾਵਰਨ (EVS)'
      },
      selectLanguage: 'ਭਾਸ਼ਾ ਚੁਣੋ',
      languageNames: {
        English: 'ਅੰਗਰੇਜ਼ੀ',
        Hindi: 'ਹਿੰਦੀ',
        Punjabi: 'ਪੰਜਾਬੀ',
        Odia: 'ਉੜੀਆ',
        Bengali: 'ਬੰਗਾਲੀ',
        Tamil: 'ਤਮਿਲ',
        Telugu: 'ਤੇਲਗੂ',
        Marathi: 'ਮਰਾਠੀ'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName} ਦੇ ਵਿਸ਼ੇ`,
      loadingTopics: 'ਵਿਸ਼ੇ ਲੋਡ ਹੋ ਰਹੇ ਹਨ...',
      tapToLearn: 'ਸਿੱਖਣ ਲਈ ਟੈਪ ਕਰੋ'
    }
  },

  Odia: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'ନିଜ ଭାଷାରେ ଶିଖନ୍ତୁ',
      openMenu: 'ନେଭିଗେସନ୍ ମେନୁ ଖୋଲନ୍ତୁ',
      closeMenu: 'ନେଭିଗେସନ୍ ମେନୁ ବନ୍ଦ କରନ୍ତୁ',
      nav: {
        dashboard: 'ଡ୍ୟାଶବୋର୍ଡ',
        tutor: 'AI ଶିକ୍ଷକ',
        translation: 'ଅନୁବାଦ',
        quiz: 'ଅଭ୍ୟାସ କୁଇଜ୍',
        history: 'ଶିକ୍ଷା ଇତିହାସ',
        settings: 'ସେଟିଂସ୍'
      },
      aiProviderLabel: 'AI ପ୍ରଦାନକାରୀ',
      aiStatus: {
        live: 'ଲାଇଭ୍ (Groq)',
        error: 'Groq ତ୍ରୁଟି',
        demo: 'ଡେମୋ ମୋଡ୍'
      },
      sarvamLabel: 'Sarvam ସ୍ୱର',
      sarvamStatus: {
        connected: 'ସଂଯୁକ୍ତ',
        error: 'ତ୍ରୁଟି',
        notConfigured: 'ସେଟ୍ ହୋଇନାହିଁ'
      },
      footerTitle: 'ମାତୃଭାଷା ଶିକ୍ଷା',
      footerSubtitle: 'ଭାରତୀୟ ଭାଷାରେ AI ଆଧାରିତ ଶିକ୍ଷା'
    },
    dashboard: {
      heroEyebrow: 'ମାତୃଭାଷା-ଆଧାରିତ ପ୍ରାଥମିକ ଶିକ୍ଷା',
      heroWelcome: 'VidyaAI କୁ ସ୍ୱାଗତ!',
      heroSubtitle:
        'ବନ୍ଧୁତ୍ୱପୂର୍ଣ୍ଣ AI ଶିକ୍ଷକ, ଦୈନନ୍ଦିନ ଗପ, ସ୍ୱର ସହାୟତା ଏବଂ ମଜାଦାର କୁଇଜ୍ ସହିତ ନିଜ ମାତୃଭାଷାରେ ବିଦ୍ୟାଳୟ ବିଷୟ ବୁଝନ୍ତୁ।',
      openTutorBtn: 'AI ଶିକ୍ଷକ ଖୋଲନ୍ତୁ',
      takeQuizBtn: 'ଅଭ୍ୟାସ କୁଇଜ୍ ଦିଅନ୍ତୁ',
      statusBadges: {
        liveAi: 'ଲାଇଭ୍ AI (GROQ)',
        groqError: 'Groq କନଫିଗ୍ ତ୍ରୁଟି',
        demoMode: 'ଡେମୋ ମୋଡ୍',
        sarvamConnected: 'Sarvam ସ୍ୱର: ସଂଯୁକ୍ତ',
        sarvamError: 'Sarvam: ତ୍ରୁଟି',
        sarvamNotConfigured: 'Sarvam: ସେଟ୍ ହୋଇନାହିଁ'
      },
      teacherCardTitle: 'ଆପଣଙ୍କ ବନ୍ଧୁତ୍ୱପୂର୍ଣ୍ଣ AI ଶିକ୍ଷକ',
      teacherGreeting:
        'ନମସ୍କାର! ମୁଁ VidyaAI, ତୁମର ବନ୍ଧୁ ଶିକ୍ଷକ। ଯେକୌଣସି ପ୍ରଶ୍ନ ପଚାର କିମ୍ବା ତଳୁ ଏକ ବିଷୟ ବାଛ!',
      askPlaceholder: (subjectName) => `${subjectName} ବିଷୟରେ ପଚାରନ୍ତୁ...`,
      askButton: 'ପଚାର',
      selectClass: 'ଶ୍ରେଣୀ ବାଛନ୍ତୁ',
      classLabel: (c) => `ଶ୍ରେଣୀ ${c}`,
      selectSubject: 'ବିଷୟ ବାଛନ୍ତୁ',
      subjects: {
        Mathematics: 'ଗଣିତ',
        Science: 'ବିଜ୍ଞାନ',
        English: 'ଇଂରାଜୀ',
        EVS: 'ପରିବେଶ ଅଧ୍ୟୟନ (EVS)'
      },
      selectLanguage: 'ଭାଷା ବାଛନ୍ତୁ',
      languageNames: {
        English: 'ଇଂରାଜୀ',
        Hindi: 'ହିନ୍ଦୀ',
        Punjabi: 'ପଞ୍ଜାବୀ',
        Odia: 'ଓଡ଼ିଆ',
        Bengali: 'ବଙ୍ଗାଳୀ',
        Tamil: 'ତାମିଲ୍',
        Telugu: 'ତେଲୁଗୁ',
        Marathi: 'ମରାଠୀ'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName} ର ବିଷୟଗୁଡ଼ିକ`,
      loadingTopics: 'ବିଷୟ ଲୋଡ୍ ହେଉଛି...',
      tapToLearn: 'ଶିଖିବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ'
    }
  },

  Bengali: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'নিজের ভাষায় শেখো',
      openMenu: 'নেভিগেশন মেনু খুলুন',
      closeMenu: 'নেভিগেশন মেনু বন্ধ করুন',
      nav: {
        dashboard: 'ড্যাশবোর্ড',
        tutor: 'AI শিক্ষক',
        translation: 'অনুবাদ',
        quiz: 'অনুশীলন কুইজ',
        history: 'শেখার ইতিহাস',
        settings: 'সেটিংস'
      },
      aiProviderLabel: 'AI প্রদানকারী',
      aiStatus: {
        live: 'লাইভ (Groq)',
        error: 'Groq ত্রুটি',
        demo: 'ডেমো মোড'
      },
      sarvamLabel: 'Sarvam কণ্ঠ',
      sarvamStatus: {
        connected: 'সংযুক্ত',
        error: 'ত্রুটি',
        notConfigured: 'সেট করা নেই'
      },
      footerTitle: 'মাতৃভাষা শিক্ষা',
      footerSubtitle: 'ভারতীয় ভাষায় AI-চালিত পড়াশোনা'
    },
    dashboard: {
      heroEyebrow: 'মাতৃভাষা-ভিত্তিক প্রাথমিক শিক্ষা',
      heroWelcome: 'VidyaAI-এ তোমাকে স্বাগতম!',
      heroSubtitle:
        'বন্ধুত্বপূর্ণ AI শিক্ষক, দৈনন্দিন গল্প, ভয়েস সাপোর্ট এবং মজার কুইজের মাধ্যমে তোমার নিজের মাতৃভাষায় স্কুলের পড়া সহজে বোঝো।',
      openTutorBtn: 'AI শিক্ষক খুলুন',
      takeQuizBtn: 'অনুশীলন কুইজ দাও',
      statusBadges: {
        liveAi: 'লাইভ AI (GROQ)',
        groqError: 'Groq কনফিগ ত্রুটি',
        demoMode: 'ডেমো মোড',
        sarvamConnected: 'Sarvam কণ্ঠ: সংযুক্ত',
        sarvamError: 'Sarvam: ত্রুটি',
        sarvamNotConfigured: 'Sarvam: সেট করা নেই'
      },
      teacherCardTitle: 'তোমার বন্ধুত্বপূর্ণ AI শিক্ষক',
      teacherGreeting:
        'নমস্কার! আমি VidyaAI, তোমার বন্ধু শিক্ষক। যেকোনো প্রশ্ন করো অথবা নিচে থেকে একটি বিষয় বেছে নাও!',
      askPlaceholder: (subjectName) => `${subjectName} সম্পর্কে জিজ্ঞাসা করো...`,
      askButton: 'জিজ্ঞাসা করো',
      selectClass: 'শ্রেণি নির্বাচন করো',
      classLabel: (c) => `শ্রেণি ${c}`,
      selectSubject: 'বিষয় নির্বাচন করো',
      subjects: {
        Mathematics: 'গণিত',
        Science: 'বিজ্ঞান',
        English: 'ইংরেজি',
        EVS: 'পরিবেশ বিদ্যা (EVS)'
      },
      selectLanguage: 'ভাষা নির্বাচন করো',
      languageNames: {
        English: 'ইংরেজি',
        Hindi: 'হিন্দি',
        Punjabi: 'পাঞ্জাবি',
        Odia: 'ওড়িয়া',
        Bengali: 'বাংলা',
        Tamil: 'তামিল',
        Telugu: 'তেলেগু',
        Marathi: 'মারাঠি'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName}-এর বিষয়সমূহ`,
      loadingTopics: 'বিষয় লোড হচ্ছে...',
      tapToLearn: 'শিখতে ট্যাপ করো'
    }
  },

  Tamil: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'உங்கள் மொழியில் கற்கலாம்',
      openMenu: 'வழிசெலுத்தல் மெனுவைத் திற',
      closeMenu: 'வழிசெலுத்தல் மெனுவை மூடு',
      nav: {
        dashboard: 'முகப்பு',
        tutor: 'AI ஆசிரியர்',
        translation: 'மொழிபெயர்ப்பு',
        quiz: 'பயிற்சி வினாடி வினா',
        history: 'கற்றல் வரலாறு',
        settings: 'அமைப்புகள்'
      },
      aiProviderLabel: 'AI வழங்குநர்',
      aiStatus: {
        live: 'நேரடி (Groq)',
        error: 'Groq பிழை',
        demo: 'டெமோ நிலை'
      },
      sarvamLabel: 'Sarvam குரல்',
      sarvamStatus: {
        connected: 'இணைக்கப்பட்டது',
        error: 'பிழை',
        notConfigured: 'அமைக்கப்படவில்லை'
      },
      footerTitle: 'தாய்மொழிக் கல்வி',
      footerSubtitle: 'இந்திய மொழிகளில் AI வழி கற்றல்'
    },
    dashboard: {
      heroEyebrow: 'தாய்மொழி அடிப்படையிலான ஆரம்பக் கல்வி',
      heroWelcome: 'VidyaAI-க்கு நல்வரவு!',
      heroSubtitle:
        'நட்பான AI ஆசிரியர், அன்றாட கதைகள், குரல் உதவி மற்றும் சுவாரசியமான வினாடி வினாக்களுடன் உங்கள் தாய்மொழியில் பள்ளி பாடங்களை எளிதாகப் புரிந்துகொள்ளுங்கள்.',
      openTutorBtn: 'AI ஆசிரியரைத் திற',
      takeQuizBtn: 'பயிற்சி வினாடி வினா எழுது',
      statusBadges: {
        liveAi: 'நேரடி AI (GROQ)',
        groqError: 'Groq அமைப்புப் பிழை',
        demoMode: 'டெமோ நிலை',
        sarvamConnected: 'Sarvam குரல்: இணைக்கப்பட்டது',
        sarvamError: 'Sarvam: பிழை',
        sarvamNotConfigured: 'Sarvam: அமைக்கப்படவில்லை'
      },
      teacherCardTitle: 'உங்கள் நட்பான AI ஆசிரியர்',
      teacherGreeting:
        'வணக்கம்! நான் VidyaAI, உங்கள் அன்பான ஆசிரியர். எந்தக் கேள்வியும் கேளுங்கள் அல்லது கீழே ஒரு தலைப்பைத் தேர்ந்தெடுங்கள்!',
      askPlaceholder: (subjectName) => `${subjectName} பற்றி கேளுங்கள்...`,
      askButton: 'கேள்',
      selectClass: 'வகுப்பைத் தேர்ந்தெடு',
      classLabel: (c) => `வகுப்பு ${c}`,
      selectSubject: 'பாடத்தைத் தேர்ந்தெடு',
      subjects: {
        Mathematics: 'கணிதம்',
        Science: 'அறிவியல்',
        English: 'ஆங்கிலம்',
        EVS: 'சூழலியல் (EVS)'
      },
      selectLanguage: 'மொழியைத் தேர்ந்தெடு',
      languageNames: {
        English: 'ஆங்கிலம்',
        Hindi: 'இந்தி',
        Punjabi: 'பஞ்சாபி',
        Odia: 'ஒடியா',
        Bengali: 'வங்காளம்',
        Tamil: 'தமிழ்',
        Telugu: 'தெலுங்கு',
        Marathi: 'மராத்தி'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName} பாடத் தலைப்புகள்`,
      loadingTopics: 'தலைப்புகள் ஏற்றப்படுகின்றன...',
      tapToLearn: 'கற்கத் தட்டவும்'
    }
  },

  Telugu: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'మీ భాషలో నేర్చుకోండి',
      openMenu: 'నావిగేషన్ మెనూ తెరవండి',
      closeMenu: 'నావిగేషన్ మెనూ మూసివేయండి',
      nav: {
        dashboard: 'డ్యాష్‌బోర్డ్',
        tutor: 'AI టీచర్',
        translation: 'అనువాదం',
        quiz: 'ప్రాక్టీస్ క్విజ్',
        history: 'నేర్చుకున్న చరిత్ర',
        settings: 'సెట్టింగులు'
      },
      aiProviderLabel: 'AI ప్రొవైడర్',
      aiStatus: {
        live: 'లైవ్ (Groq)',
        error: 'Groq లోపం',
        demo: 'డెమో మోడ్'
      },
      sarvamLabel: 'Sarvam వాయిస్',
      sarvamStatus: {
        connected: 'కనెక్ట్ అయింది',
        error: 'లోపం',
        notConfigured: 'సెట్ చేయలేదు'
      },
      footerTitle: 'మాతృభాషా విద్య',
      footerSubtitle: 'భారతీయ భాషల్లో AI ఆధారిత అభ్యాసం'
    },
    dashboard: {
      heroEyebrow: 'మాతృభాష ఆధారిత ప్రాథమిక విద్య',
      heroWelcome: 'VidyaAI కు స్వాగతం!',
      heroSubtitle:
        'స్నేహపూర్వక AI టీచర్, రోజువారీ కథలు, వాయిస్ సహాయం మరియు సరదా క్విజ్‌లతో మీ మాతృభాషలో పాఠశాల పాఠాలను సులభంగా అర్థం చేసుకోండి.',
      openTutorBtn: 'AI టీచర్‌ను తెరవండి',
      takeQuizBtn: 'ప్రాక్టీస్ క్విజ్ రాయండి',
      statusBadges: {
        liveAi: 'లైవ్ AI (GROQ)',
        groqError: 'Groq సెట్టింగ్ లోపం',
        demoMode: 'డెమో మోడ్',
        sarvamConnected: 'Sarvam వాయిస్: కనెక్ట్ అయింది',
        sarvamError: 'Sarvam: లోపం',
        sarvamNotConfigured: 'Sarvam: సెట్ చేయలేదు'
      },
      teacherCardTitle: 'మీ స్నేహపూర్వక AI టీచర్',
      teacherGreeting:
        'నమస్కారం! నేను VidyaAI, మీ స్నేహపూర్వక టీచర్‌ని. ఏ ప్రశ్నైనా అడగండి లేదా కింద ఒక అంశాన్ని ఎంచుకోండి!',
      askPlaceholder: (subjectName) => `${subjectName} గురించి అడగండి...`,
      askButton: 'అడగండి',
      selectClass: 'తరగతి ఎంచుకోండి',
      classLabel: (c) => `తరగతి ${c}`,
      selectSubject: 'విషయం ఎంచుకోండి',
      subjects: {
        Mathematics: 'గణితం',
        Science: 'విజ్ఞాన శాస్త్రం',
        English: 'ఇంగ్లీష్',
        EVS: 'పరిసరాల విజ్ఞానం (EVS)'
      },
      selectLanguage: 'భాష ఎంచుకోండి',
      languageNames: {
        English: 'ఇంగ్లీష్',
        Hindi: 'హిందీ',
        Punjabi: 'పంజాబీ',
        Odia: 'ఒడియా',
        Bengali: 'బెంగాలీ',
        Tamil: 'తమిళం',
        Telugu: 'తెలుగు',
        Marathi: 'మరాఠీ'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName} అంశాలు`,
      loadingTopics: 'అంశాలు లోడ్ అవుతున్నాయి...',
      tapToLearn: 'నేర్చుకోవడానికి నొక్కండి'
    }
  },

  Marathi: {
    brandName: 'VidyaAI',
    sidebar: {
      tagline: 'तुमच्या भाषेत शिका',
      openMenu: 'नेव्हिगेशन मेनू उघडा',
      closeMenu: 'नेव्हिगेशन मेनू बंद करा',
      nav: {
        dashboard: 'डॅशबोर्ड',
        tutor: 'AI शिक्षक',
        translation: 'भाषांतर',
        quiz: 'सराव प्रश्नमंजुषा',
        history: 'शिकण्याचा इतिहास',
        settings: 'सेटिंग्ज'
      },
      aiProviderLabel: 'AI प्रदाता',
      aiStatus: {
        live: 'लाइव्ह (Groq)',
        error: 'Groq त्रुटी',
        demo: 'डेमो मोड'
      },
      sarvamLabel: 'Sarvam आवाज',
      sarvamStatus: {
        connected: 'जोडलेले',
        error: 'त्रुटी',
        notConfigured: 'सेट केलेले नाही'
      },
      footerTitle: 'मातृभाषा शिक्षण',
      footerSubtitle: 'भारतीय भाषांमध्ये AI आधारित शिक्षण'
    },
    dashboard: {
      heroEyebrow: 'मातृभाषेवर आधारित प्राथमिक शिक्षण',
      heroWelcome: 'VidyaAI मध्ये तुमचे स्वागत आहे!',
      heroSubtitle:
        'मैत्रीपूर्ण AI शिक्षक, दैनंदिन गोष्टी, आवाज मदत आणि मजेशीर प्रश्नमंजुषांसह तुमच्या मातृभाषेत शाळेतील विषय सहज समजून घ्या.',
      openTutorBtn: 'AI शिक्षक उघडा',
      takeQuizBtn: 'सराव प्रश्नमंजुषा सोडवा',
      statusBadges: {
        liveAi: 'लाइव्ह AI (GROQ)',
        groqError: 'Groq सेटअप त्रुटी',
        demoMode: 'डेमो मोड',
        sarvamConnected: 'Sarvam आवाज: जोडलेले',
        sarvamError: 'Sarvam: त्रुटी',
        sarvamNotConfigured: 'Sarvam: सेट केलेले नाही'
      },
      teacherCardTitle: 'तुमचा मैत्रीपूर्ण AI शिक्षक',
      teacherGreeting:
        'नमस्कार! मी VidyaAI आहे, तुमचा मित्र शिक्षक. कोणताही प्रश्न विचारा किंवा खालीलपैकी एक विषय निवडा!',
      askPlaceholder: (subjectName) => `${subjectName} बद्दल विचारा...`,
      askButton: 'विचारा',
      selectClass: 'इयत्ता निवडा',
      classLabel: (c) => `इयत्ता ${c}`,
      selectSubject: 'विषय निवडा',
      subjects: {
        Mathematics: 'गणित',
        Science: 'विज्ञान',
        English: 'इंग्रजी',
        EVS: 'परिसर अभ्यास (EVS)'
      },
      selectLanguage: 'भाषा निवडा',
      languageNames: {
        English: 'इंग्रजी',
        Hindi: 'हिंदी',
        Punjabi: 'पंजाबी',
        Odia: 'ओडिया',
        Bengali: 'बंगाली',
        Tamil: 'तामिळ',
        Telugu: 'तेलुगू',
        Marathi: 'मराठी'
      },
      topicsHeading: (classText, subjectName) => `${classText} ${subjectName} मधील घटक`,
      loadingTopics: 'घटक लोड होत आहेत...',
      tapToLearn: 'शिकण्यासाठी टॅप करा'
    }
  }
};

export function getUIStrings(language) {
  return UI_TRANSLATIONS[language] || UI_TRANSLATIONS.English;
}
