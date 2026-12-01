const TOPIC_LABELS = {
  // Fallback topics
  Addition: {
    Hindi: 'जोड़', Punjabi: 'ਜੋੜ', Odia: 'ଯୋଗ', Bengali: 'যোগ', Tamil: 'கூட்டல்', Telugu: 'కూడిక', Marathi: 'बेरीज'
  },
  Subtraction: {
    Hindi: 'घटाव', Punjabi: 'ਘਟਾਓ', Odia: 'ବିୟୋଗ', Bengali: 'বিয়োগ', Tamil: 'கழித்தல்', Telugu: 'తీసివేత', Marathi: 'वजाबाकी'
  },
  Shapes: {
    Hindi: 'आकार', Punjabi: 'ਆਕਾਰ', Odia: 'ଆକୃତି', Bengali: 'আকৃতি', Tamil: 'வடிவங்கள்', Telugu: 'ఆకారాలు', Marathi: 'आकार'
  },
  Counting: {
    Hindi: 'गिनती', Punjabi: 'ਗਿਣਤੀ', Odia: 'ଗଣନା', Bengali: 'গোনা', Tamil: 'எண்ணுதல்', Telugu: 'లెక్కింపు', Marathi: 'मोजणी'
  },
  Patterns: {
    Hindi: 'पैटर्न', Punjabi: 'ਪੈਟਰਨ', Odia: 'ଢାଞ୍ଚା', Bengali: 'নকশা ও প্যাটার্ন', Tamil: 'அமைப்புகள்', Telugu: 'నమూనాలు', Marathi: 'नमुने (पॅटर्न)'
  },

  // Mathematics 1-5
  'Counting 1-100': {
    Hindi: '1 से 100 तक गिनती', Punjabi: '1 ਤੋਂ 100 ਤੱਕ ਗਿਣਤੀ', Odia: '1-100 ଗଣନା', Bengali: '১-১০০ পর্যন্ত গোনা', Tamil: '1-100 எண்ணுதல்', Telugu: '1-100 లెక్కింపు', Marathi: '१ ते १०० मोजणी'
  },
  'Addition basics': {
    Hindi: 'जोड़ की शुरुआत', Punjabi: 'ਜੋੜ ਦੀ ਸ਼ੁਰੂਆਤ', Odia: 'ଯୋଗର ମୂଳ କଥା', Bengali: 'যোগের প্রাথমিক ধারণা', Tamil: 'அடிப்படைக் கூட்டல்', Telugu: 'కూడిక ప్రాథమికాంశాలు', Marathi: 'बेरीज ओळख'
  },
  'Shapes around us': {
    Hindi: 'हमारे आसपास के आकार', Punjabi: 'ਸਾਡੇ ਆਲੇ-ਦੁਆਲੇ ਦੇ ਆਕਾਰ', Odia: 'ଆମ ଚାରିପାଖର ଆକୃତି', Bengali: 'আমাদের চারপাশের আকৃতি', Tamil: 'நம்மைச் சுற்றியுள்ள வடிவங்கள்', Telugu: 'మన చుట్టూ ఉన్న ఆకారాలు', Marathi: 'आपल्या सभोवतालचे आकार'
  },
  'Bigger and smaller': {
    Hindi: 'बड़ा और छोटा', Punjabi: 'ਵੱਡਾ ਅਤੇ ਛੋਟਾ', Odia: 'ବଡ଼ ଓ ସାନ', Bengali: 'বড় ও ছোট', Tamil: 'பெரியது மற்றும் சிறியது', Telugu: 'పెద్దది మరియు చిన్నది', Marathi: 'लहान आणि मोठा'
  },
  'Simple patterns': {
    Hindi: 'सरल पैटर्न', Punjabi: 'ਸੌਖੇ ਪੈਟਰਨ', Odia: 'ସରଳ ଢାଞ୍ଚା', Bengali: 'সহজ প্যাটার্ন', Tamil: 'எளிய அமைப்புகள்', Telugu: 'సులభమైన నమూనాలు', Marathi: 'सोपे नमुने'
  },
  'Addition & Subtraction': {
    Hindi: 'जोड़ और घटाव', Punjabi: 'ਜੋੜ ਅਤੇ ਘਟਾਓ', Odia: 'ଯୋଗ ଓ ବିୟୋଗ', Bengali: 'যোগ ও বিয়োগ', Tamil: 'கூட்டலும் கழித்தலும்', Telugu: 'కూడిక మరియు తీసివేత', Marathi: 'बेरीज आणि वजाबाकी'
  },
  'Skip counting': {
    Hindi: 'छलांग लगाकर गिनती', Punjabi: 'ਛਾਲ ਮਾਰ ਕੇ ਗਿਣਤੀ', Odia: 'ଡିଆଁ ଗଣନା', Bengali: 'লাফিয়ে গোনা', Tamil: 'தாண்டி எண்ணுதல்', Telugu: 'దాటి లెక్కించడం', Marathi: 'उडी मारून मोजणी'
  },
  'Measuring length': {
    Hindi: 'लंबाई मापना', Punjabi: 'ਲੰਬਾਈ ਮਾਪਣਾ', Odia: 'ଲମ୍ବ ମାପିବା', Bengali: 'দৈর্ঘ্য মাপা', Tamil: 'நீளம் அளத்தல்', Telugu: 'పొడవు కొలవడం', Marathi: 'लांबी मोजणे'
  },
  'Time (hours)': {
    Hindi: 'समय (घंटे)', Punjabi: 'ਸਮਾਂ (ਘੰਟੇ)', Odia: 'ସମୟ (ଘଣ୍ଟା)', Bengali: 'সময় (ঘণ্টা)', Tamil: 'நேரம் (மணி)', Telugu: 'సమయం (గంటలు)', Marathi: 'वेळ (तास)'
  },
  'Money basics': {
    Hindi: 'रुपये-पैसे की समझ', Punjabi: 'ਪੈਸਿਆਂ ਦੀ ਸਮਝ', Odia: 'ଟଙ୍କା ପଇସା ପରିଚୟ', Bengali: 'টাকা-পয়সার ধারণা', Tamil: 'பணம் அடிப்படை', Telugu: 'డబ్బు ప్రాథమికాంశాలు', Marathi: 'पैशांची ओळख'
  },
  'Multiplication tables': {
    Hindi: 'पहाड़े और गुणा', Punjabi: 'ਪਹਾੜੇ ਅਤੇ ਗੁਣਾ', Odia: 'ଗୁଣନ ପଣିକିଆ', Bengali: 'নামতা ও গুণ', Tamil: 'பெருக்கல் வாய்ப்பாடு', Telugu: 'గుణకార పట్టికలు', Marathi: 'पाढे आणि गुणाकार'
  },
  'Division basics': {
    Hindi: 'भाग की शुरुआत', Punjabi: 'ਭਾਗ ਦੀ ਸ਼ੁਰੂਆਤ', Odia: 'ଭାଗର ମୂଳ କଥା', Bengali: 'ভাগের প্রাথমিক ধারণা', Tamil: 'அடிப்படை வகுத்தல்', Telugu: 'భాగాహారం ప్రాథమికాంశాలు', Marathi: 'भागाकार ओळख'
  },
  'Fractions intro': {
    Hindi: 'भिन्न का परिचय', Punjabi: 'ਭਿੰਨਾਂ ਦੀ ਜਾਣ-ਪਛਾਣ', Odia: 'ଭଗ୍ନାଂଶ ପରିଚୟ', Bengali: 'ভগ্নাংশ পরিচিতি', Tamil: 'பின்னங்கள் அறிமுகம்', Telugu: 'భిన్నాల పరిచయం', Marathi: 'अपूर्णांकाची ओळख'
  },
  'Geometry shapes': {
    Hindi: 'ज्यामितीय आकृतियाँ', Punjabi: 'ਜਿਆਮਿਤੀ ਆਕਾਰ', Odia: 'ଜ୍ୟାମିତିକ ଆକୃତି', Bengali: 'জ্যামিতিক আকার', Tamil: 'வடிவியல் வடிவங்கள்', Telugu: 'జ్యామితి ఆకారాలు', Marathi: 'भौमितिक आकार'
  },
  'Weight & capacity': {
    Hindi: 'वज़न और धारिता', Punjabi: 'ਭਾਰ ਅਤੇ ਸਮਰੱਥਾ', Odia: 'ଓଜନ ଓ ଧାରଣ କ୍ଷମତା', Bengali: 'ওজন ও ধারণক্ষমতা', Tamil: 'எடையும் கொள்ளளவும்', Telugu: 'బరువు మరియు సామర్థ్యం', Marathi: 'वजन आणि धारकता'
  },
  'Large numbers': {
    Hindi: 'बड़ी संख्याएँ', Punjabi: 'ਵੱਡੀਆਂ ਸੰਖਿਆਵਾਂ', Odia: 'ବଡ଼ ସଂଖ୍ୟା', Bengali: 'বড় সংখ্যা', Tamil: 'பெரிய எண்கள்', Telugu: 'పెద్ద సంఖ్యలు', Marathi: 'मोठ्या संख्या'
  },
  'Factors & multiples': {
    Hindi: 'गुणनखंड और गुणज', Punjabi: 'ਗੁਣਨਖੰਡ ਅਤੇ ਗੁਣਜ', Odia: 'ଗୁଣନୀୟକ ଓ ଗୁଣିତକ', Bengali: 'গুণনীয়ক ও গুণিতক', Tamil: 'காரணிகள் மற்றும் மடங்குகள்', Telugu: 'కారణాంకాలు మరియు గుణిజాలు', Marathi: 'विभाजक आणि गुणिते'
  },
  Decimals: {
    Hindi: 'दशमलव', Punjabi: 'ਦਸ਼ਮਲਵ', Odia: 'ଦଶମିକ', Bengali: 'দশমিক', Tamil: 'தசம எண்கள்', Telugu: 'దశాంశాలు', Marathi: 'दशांश अपूर्णांक'
  },
  'Perimeter & Area': {
    Hindi: 'परिमाप और क्षेत्रफल', Punjabi: 'ਘੇਰਾ ਅਤੇ ਖੇਤਰਫਲ', Odia: 'ପରିସୀମା ଓ କ୍ଷେତ୍ରଫଳ', Bengali: 'পরিসীমা ও ক্ষেত্রফল', Tamil: 'சுற்றளவும் பரப்பளவும்', Telugu: 'చుట్టుకొలత మరియు వైశాల్యం', Marathi: 'परिमिती आणि क्षेत्रफळ'
  },
  'Data handling': {
    Hindi: 'आँकड़ों का प्रबंधन', Punjabi: 'ਅੰਕੜਿਆਂ ਦੀ ਸੰਭਾਲ', Odia: 'ତଥ୍ୟ ପରିଚାଳନା', Bengali: 'তথ্য ব্যবস্থাপনা', Tamil: 'தரவு கையாளுதல்', Telugu: 'దత్తాంశ నిర్వహణ', Marathi: 'माहिती व्यवस्थापन'
  },
  'LCM & HCF': {
    Hindi: 'ल.स. और म.स.', Punjabi: 'ਲ.ਸ.ਵ. ਅਤੇ ਮ.ਸ.ਵ.', Odia: 'ଲ.ସା.ଗୁ. ଓ ଗ.ସା.ଗୁ.', Bengali: 'ল.সা.গু ও গ.সা.গু', Tamil: 'மீ.சி.ம மற்றும் மீ.பெ.வ', Telugu: 'క.సా.గు మరియు గ.సా.భా', Marathi: 'लसावि आणि मसावि'
  },
  Percentage: {
    Hindi: 'प्रतिशत', Punjabi: 'ਪ੍ਰਤੀਸ਼ਤ', Odia: 'ଶତକଡ଼ା', Bengali: 'শতকরা', Tamil: 'சதவீதம்', Telugu: 'శాతం', Marathi: 'टक्केवारी'
  },
  'Profit & Loss': {
    Hindi: 'लाभ और हानि', Punjabi: 'ਲਾਭ ਅਤੇ ਹਾਨੀ', Odia: 'ଲାଭ ଓ କ୍ଷତି', Bengali: 'লাভ ও ক্ষতি', Tamil: 'இலாபம் மற்றும் நட்டம்', Telugu: 'లాభం మరియు నష్టం', Marathi: 'नफा आणि तोटा'
  },
  Volume: {
    Hindi: 'आयतन', Punjabi: 'ਆਇਤਨ', Odia: 'ଆୟତନ', Bengali: 'আয়তন', Tamil: 'கன அளவு', Telugu: 'ఘనపరిమాణం', Marathi: 'घनफळ'
  },
  'Advanced geometry': {
    Hindi: 'उन्नत ज्यामिति', Punjabi: 'ਉੱਚ ਜਿਆਮਿਤੀ', Odia: 'ଉନ୍ନତ ଜ୍ୟାମିତି', Bengali: 'উন্নত জ্যামিতি', Tamil: 'மேம்பட்ட வடிவியல்', Telugu: 'అధునాతన జ్యామితి', Marathi: 'प्रगत भूमिती'
  },

  // Science 1-5
  'My body parts': {
    Hindi: 'मेरे शरीर के अंग', Punjabi: 'ਮੇਰੇ ਸਰੀਰ ਦੇ ਅੰਗ', Odia: 'ମୋ ଶରୀରର ଅଙ୍ଗ', Bengali: 'আমার শরীরের অঙ্গ', Tamil: 'என் உடல் உறுப்புகள்', Telugu: 'నా శరీర భాగాలు', Marathi: 'माझ्या शरीराचे अवयव'
  },
  'Animals around us': {
    Hindi: 'हमारे आसपास के जानवर', Punjabi: 'ਸਾਡੇ ਆਲੇ-ਦੁਆਲੇ ਦੇ ਜਾਨਵਰ', Odia: 'ଆମ ଚାରିପାଖର ପଶୁ', Bengali: 'আমাদের চারপাশের প্রাণী', Tamil: 'நம்மைச் சுற்றியுள்ள விலங்குகள்', Telugu: 'మన చుట్టూ ఉన్న జంతువులు', Marathi: 'आपल्या सभोवतालचे प्राणी'
  },
  'Plants we see': {
    Hindi: 'हम जो पौधे देखते हैं', Punjabi: 'ਜੋ ਪੌਦੇ ਅਸੀਂ ਦੇਖਦੇ ਹਾਂ', Odia: 'ଆମେ ଦେଖୁଥିବା ଗଛଲତା', Bengali: 'যেসব গাছপালা আমরা দেখি', Tamil: 'நாம் பார்க்கும் தாவரங்கள்', Telugu: 'మనం చూసే మొక్కలు', Marathi: 'आपण पाहणारी झाडे-रोपे'
  },
  'Water everywhere': {
    Hindi: 'हर जगह पानी', Punjabi: 'ਹਰ ਥਾਂ ਪਾਣੀ', Odia: 'ସବୁଠି ପାଣି', Bengali: 'সব জায়গায় জল', Tamil: 'எங்கும் தண்ணீர்', Telugu: 'అంతటా నీరు', Marathi: 'सर्वत्र पाणी'
  },
  'Day and Night': {
    Hindi: 'दिन और रात', Punjabi: 'ਦਿਨ ਅਤੇ ਰਾਤ', Odia: 'ଦିନ ଓ ରାତି', Bengali: 'দিন ও রাত', Tamil: 'பகலும் இரவும்', Telugu: 'పగలు మరియు రాత్రి', Marathi: 'दिवस आणि रात्र'
  },
  'Living & non-living': {
    Hindi: 'सजीव और निर्जीव', Punjabi: 'ਜੀਵਤ ਅਤੇ ਨਿਰਜੀਵ', Odia: 'ଜୀବ ଓ ନିର୍ଜୀବ', Bengali: 'জীব ও জড়', Tamil: 'உயிருள்ளவை மற்றும் உயிரற்றவை', Telugu: 'సజీవులు మరియు నిర్జీవులు', Marathi: 'सजीव आणि निर्जीव'
  },
  'Food we eat': {
    Hindi: 'हम जो भोजन खाते हैं', Punjabi: 'ਜੋ ਭੋਜਨ ਅਸੀਂ ਖਾਂਦੇ ਹਾਂ', Odia: 'ଆମେ ଖାଉଥିବା ଖାଦ୍ୟ', Bengali: 'আমরা যে খাবার খাই', Tamil: 'நாம் உண்ணும் உணவு', Telugu: 'మనం తినే ఆహారం', Marathi: 'आपण खातो ते अन्न'
  },
  'Animal homes': {
    Hindi: 'जानवरों के घर', Punjabi: 'ਜਾਨਵਰਾਂ ਦੇ ਘਰ', Odia: 'ପଶୁମାନଙ୍କ ଘର', Bengali: 'প্রাণীদের বাসস্থান', Tamil: 'விலங்குகளின் இருப்பிடங்கள்', Telugu: 'జంతువుల నివాసాలు', Marathi: 'प्राण्यांची घरे'
  },
  'Clean & dirty water': {
    Hindi: 'साफ़ और गंदा पानी', Punjabi: 'ਸਾਫ਼ ਅਤੇ ਗੰਦਾ ਪਾਣੀ', Odia: 'ପରିଷ୍କାର ଓ ମଇଳା ପାଣି', Bengali: 'পরিষ্কার ও নোংরা জল', Tamil: 'சுத்தமான மற்றும் அசுத்தமான நீர்', Telugu: 'శుభ్రమైన మరియు మురికి నీరు', Marathi: 'स्वच्छ आणि अस्वच्छ पाणी'
  },
  'Push and pull': {
    Hindi: 'धक्का और खिंचाव', Punjabi: 'ਧੱਕਾ ਅਤੇ ਖਿੱਚ', Odia: 'ଠେଲା ଓ ଟଣା', Bengali: 'ঠেলা ও টানা', Tamil: 'தள்ளுதல் மற்றும் இழுத்தல்', Telugu: 'తోయడం మరియు లాగడం', Marathi: 'ढकलणे आणि ओढणे'
  },
  'States of matter': {
    Hindi: 'पदार्थ की अवस्थाएँ', Punjabi: 'ਪਦਾਰਥ ਦੀਆਂ ਅਵਸਥਾਵਾਂ', Odia: 'ପଦାର୍ଥର ଅବସ୍ଥା', Bengali: 'পদার্থের অবস্থা', Tamil: 'பருப்பொருளின் நிலைகள்', Telugu: 'పదార్థం స్థితులు', Marathi: 'पदार्थाच्या अवस्था'
  },
  'Animal groups': {
    Hindi: 'जानवरों के समूह', Punjabi: 'ਜਾਨਵਰਾਂ ਦੇ ਸਮੂਹ', Odia: 'ପଶୁ ଗୋଷ୍ଠୀ', Bengali: 'প্রাণীদের শ্রেণিবিভাগ', Tamil: 'விலங்குக் குழுக்கள்', Telugu: 'జంతు సమూహాలు', Marathi: 'प्राण्यांचे गट'
  },
  'Plant parts': {
    Hindi: 'पौधे के भाग', Punjabi: 'ਪੌਦੇ ਦੇ ਹਿੱਸੇ', Odia: 'ଗଛର ଅଂଶ', Bengali: 'গাছের বিভিন্ন অংশ', Tamil: 'தாவரத்தின் பாகங்கள்', Telugu: 'మొక్క భాగాలు', Marathi: 'वनस्पतीचे भाग'
  },
  'Solar system intro': {
    Hindi: 'सौर मंडल का परिचय', Punjabi: 'ਸੂਰਜੀ ਪਰਿਵਾਰ ਦੀ ਜਾਣ-ਪਛਾਣ', Odia: 'ସୌରଜଗତ ପରିଚୟ', Bengali: 'সৌরজগৎ পরিচিতি', Tamil: 'சூரிய குடும்பம் அறிமுகம்', Telugu: 'సౌర కుటుంబం పరిచయం', Marathi: 'सूर्यमालेची ओळख'
  },
  'Sound around us': {
    Hindi: 'हमारे आसपास की आवाज़ें', Punjabi: 'ਸਾਡੇ ਆਲੇ-ਦੁਆਲੇ ਦੀਆਂ ਆਵਾਜ਼ਾਂ', Odia: 'ଆମ ଚାରିପାଖର ଶବ୍ଦ', Bengali: 'আমাদের চারপাশের শব্দ', Tamil: 'நம்மைச் சுற்றியுள்ள ஒலி', Telugu: 'మన చుట్టూ ఉన్న శబ్దాలు', Marathi: 'आपल्या सभोवतालचा ध्वनी'
  },
  'Digestive system': {
    Hindi: 'पाचन तंत्र', Punjabi: 'ਪਾਚਨ ਪ੍ਰਣਾਲੀ', Odia: 'ପାଚନ ତନ୍ତ୍ର', Bengali: 'পরিপাক তন্ত্র', Tamil: 'செரிமான மண்டலம்', Telugu: 'జీర్ణ వ్యవస్థ', Marathi: 'पचन संस्था'
  },
  'Food chain': {
    Hindi: 'खाद्य श्रृंखला', Punjabi: 'ਭੋਜਨ ਲੜੀ', Odia: 'ଖାଦ୍ୟ ଶୃଙ୍ଖଳ', Bengali: 'খাদ্য শৃঙ্খল', Tamil: 'உணவுச் சங்கிலி', Telugu: 'ఆహార గొలుసు', Marathi: 'अन्नसाखळी'
  },
  'Rocks & minerals': {
    Hindi: 'चट्टानें और खनिज', Punjabi: 'ਚੱਟਾਨਾਂ ਅਤੇ ਖਣਿਜ', Odia: 'ଶିଳା ଓ ଖଣିଜ', Bengali: 'শিলা ও খনিজ', Tamil: 'பாறைகள் மற்றும் கனிமங்கள்', Telugu: 'శిలలు మరియు ఖనిజాలు', Marathi: 'खडक आणि खनिजे'
  },
  'Force & friction': {
    Hindi: 'बल और घर्षण', Punjabi: 'ਬਲ ਅਤੇ ਰਗੜ', Odia: 'ବଳ ଓ ଘର୍ଷଣ', Bengali: 'বল ও ঘর্ষণ', Tamil: 'விசை மற்றும் உராய்வு', Telugu: 'బలం మరియు ఘర్షణ', Marathi: 'बल आणि घर्षण'
  },
  'Light & shadows': {
    Hindi: 'प्रकाश और छाया', Punjabi: 'ਰੋਸ਼ਨੀ ਅਤੇ ਪਰਛਾਵਾਂ', Odia: 'ଆଲୋକ ଓ ଛାଇ', Bengali: 'আলো ও ছায়া', Tamil: 'ஒளியும் நிழலும்', Telugu: 'కాంతి మరియు నీడలు', Marathi: 'प्रकाश आणि सावली'
  },
  'Human body systems': {
    Hindi: 'मानव शरीर के तंत्र', Punjabi: 'ਮਨੁੱਖੀ ਸਰੀਰ ਦੀਆਂ ਪ੍ਰਣਾਲੀਆਂ', Odia: 'ମାନବ ଶରୀର ତନ୍ତ୍ର', Bengali: 'মানবদেহের তন্ত্র', Tamil: 'மனித உடல் மண்டலங்கள்', Telugu: 'మానవ శరీర వ్యవస్థలు', Marathi: 'मानवी शरीरातील संस्था'
  },
  Ecosystems: {
    Hindi: 'पारिस्थितिकी तंत्र', Punjabi: 'ਈਕੋਸਿਸਟਮ', Odia: 'ପରିସଂସ୍ଥା', Bengali: 'বাস্তুতন্ত্র', Tamil: 'சுற்றுச்சூழல் அமைப்பு', Telugu: 'పర్యావరణ వ్యవస్థలు', Marathi: 'परिसंस्था'
  },
  'Simple machines': {
    Hindi: 'सरल मशीनें', Punjabi: 'ਸਧਾਰਨ ਮਸ਼ੀਨਾਂ', Odia: 'ସରଳ ଯନ୍ତ୍ର', Bengali: 'সরল যন্ত্র', Tamil: 'எளிய இயந்திரங்கள்', Telugu: 'సరళ యంత్రాలు', Marathi: 'साधी यंत्रे'
  },
  'Electricity basics': {
    Hindi: 'बिजली की मूल बातें', Punjabi: 'ਬਿਜਲੀ ਦੀਆਂ ਮੁੱਢਲੀਆਂ ਗੱਲਾਂ', Odia: 'ବିଦ୍ୟୁତର ମୂଳ କଥା', Bengali: 'বিদ্যুতের প্রাথমিক ধারণা', Tamil: 'மின்சார அடிப்படைகள்', Telugu: 'విద్యుత్తు ప్రాథమికాంశాలు', Marathi: 'विजेची ओळख'
  },
  'Earth & space': {
    Hindi: 'पृथ्वी और अंतरिक्ष', Punjabi: 'ਧਰਤੀ ਅਤੇ ਪੁਲਾੜ', Odia: 'ପୃଥିବୀ ଓ ମହାକାଶ', Bengali: 'পৃথিবী ও মহাকাশ', Tamil: 'பூமியும் விண்வெளியும்', Telugu: 'భూమి మరియు అంతరిక్షం', Marathi: 'पृथ्वी आणि अवकाश'
  },

  // English 1-5
  'Alphabets & sounds': {
    Hindi: 'वर्णमाला और ध्वनियाँ', Punjabi: 'ਅੱਖਰ ਅਤੇ ਆਵਾਜ਼ਾਂ', Odia: 'ବର୍ଣ୍ଣମାଳା ଓ ଧ୍ୱନି', Bengali: 'বর্ণমালা ও ধ্বনি', Tamil: 'எழுத்துக்களும் ஒலிகளும்', Telugu: 'అక్షరాలు మరియు శబ్దాలు', Marathi: 'मुळाक्षरे आणि ध्वनी'
  },
  'Simple words': {
    Hindi: 'सरल शब्द', Punjabi: 'ਸੌਖੇ ਸ਼ਬਦ', Odia: 'ସରଳ ଶବ୍ଦ', Bengali: 'সহজ শব্দ', Tamil: 'எளிய சொற்கள்', Telugu: 'సులభమైన పదాలు', Marathi: 'सोपे शब्द'
  },
  'Colors & numbers': {
    Hindi: 'रंग और संख्याएँ', Punjabi: 'ਰੰਗ ਅਤੇ ਨੰਬਰ', Odia: 'ରଙ୍ଗ ଓ ସଂଖ୍ୟା', Bengali: 'রং ও সংখ্যা', Tamil: 'நிறங்கள் மற்றும் எண்கள்', Telugu: 'రంగులు మరియు సంఖ్యలు', Marathi: 'रंग आणि संख्या'
  },
  'My family': {
    Hindi: 'मेरा परिवार', Punjabi: 'ਮੇਰਾ ਪਰਿਵਾਰ', Odia: 'ମୋ ପରିବାର', Bengali: 'আমার পরিবার', Tamil: 'என் குடும்பம்', Telugu: 'నా కుటుంబం', Marathi: 'माझे कुटुंब'
  },
  Greetings: {
    Hindi: 'अभिवादन शब्द', Punjabi: 'ਸ਼ੁਭਕਾਮਨਾਵਾਂ', Odia: 'ଅଭିବାଦନ', Bengali: 'অভিবাদন', Tamil: 'வாழ்த்துக்கள்', Telugu: 'శుభాకాంక్షలు', Marathi: 'अभिवादन'
  },
  'Sentence making': {
    Hindi: 'वाक्य बनाना', Punjabi: 'ਵਾਕ ਬਣਾਉਣਾ', Odia: 'ବାକ୍ୟ ଗଠନ', Bengali: 'বাক্য গঠন', Tamil: 'வாக்கியம் அமைத்தல்', Telugu: 'వాక్య నిర్మాణం', Marathi: 'वाक्य तयार करणे'
  },
  'Nouns & verbs': {
    Hindi: 'संज्ञा और क्रिया', Punjabi: 'ਨਾਂਵ ਅਤੇ ਕਿਰਿਆ', Odia: 'ବିଶେଷ୍ୟ ଓ କ୍ରିୟା', Bengali: 'বিশেষ্য ও ক্রিয়া', Tamil: 'பெயர்ச்சொல் மற்றும் வினைச்சொல்', Telugu: 'నామవాచకం మరియు క్రియ', Marathi: 'नाम आणि क्रियापद'
  },
  Opposites: {
    Hindi: 'विलोम शब्द', Punjabi: 'ਵਿਰੋਧੀ ਸ਼ਬਦ', Odia: 'ବିପରୀତ ଶବ୍ଦ', Bengali: 'বিপরীত শব্দ', Tamil: 'எதிர்ச்சொற்கள்', Telugu: 'వ్యతిరేక పదాలు', Marathi: 'विरुद्धार्थी शब्द'
  },
  'Short stories': {
    Hindi: 'छोटी कहानियाँ', Punjabi: 'ਛੋਟੀਆਂ ਕਹਾਣੀਆਂ', Odia: 'ଛୋଟ ଗପ', Bengali: 'ছোট গল্প', Tamil: 'சிறுகதைகள்', Telugu: 'చిన్న కథలు', Marathi: 'लहान गोष्टी'
  },
  'Rhyming words': {
    Hindi: 'तुकांत शब्द', Punjabi: 'ਤੁਕਾਂਤ ਸ਼ਬਦ', Odia: 'ଛନ୍ଦ ଶବ୍ଦ', Bengali: 'ছন্দের মিল শব্দ', Tamil: 'எதுகை மோனைச் சொற்கள்', Telugu: 'ప్రాస పదాలు', Marathi: 'यमक जुळणारे शब्द'
  },
  'Tenses basics': {
    Hindi: 'काल (Tenses) की मूल बातें', Punjabi: 'ਕਾਲ (Tenses) ਦੀ ਜਾਣਕਾਰੀ', Odia: 'କାଳର ମୂଳ କଥା', Bengali: 'কালের (Tense) ধারণা', Tamil: 'காலங்கள் அடிப்படை', Telugu: 'కాలాలు ప్రాథమికాంశాలు', Marathi: 'काळांची ओळख'
  },
  Adjectives: {
    Hindi: 'विशेषण', Punjabi: 'ਵਿਸ਼ੇਸ਼ਣ', Odia: 'ବିଶେଷଣ', Bengali: 'বিশেষণ', Tamil: 'பெயரடை', Telugu: 'విశేషణాలు', Marathi: 'विशेषणे'
  },
  'Short paragraphs': {
    Hindi: 'छोटे अनुच्छेद', Punjabi: 'ਛੋਟੇ ਪੈਰੇ', Odia: 'ଛୋଟ ଅନୁଚ୍ଛେଦ', Bengali: 'ছোট অনুচ্ছেদ', Tamil: 'சிறு பத்திகள்', Telugu: 'చిన్న పేరాలు', Marathi: 'लहान परिच्छेद'
  },
  'Story reading': {
    Hindi: 'कहानी पढ़ना', Punjabi: 'ਕਹਾਣੀ ਪੜ੍ਹਨਾ', Odia: 'ଗପ ପଢ଼ିବା', Bengali: 'গল্প পড়া', Tamil: 'கதை வாசிப்பு', Telugu: 'కథ చదవడం', Marathi: 'गोष्ट वाचणे'
  },
  Prepositions: {
    Hindi: 'संबंधबोधक अव्यय (Prepositions)', Punjabi: 'ਸੰਬੰਧਕ (Prepositions)', Odia: 'ପୂର୍ବସର୍ଗ (Prepositions)', Bengali: 'পদান্বয়ী অব্যয় (Prepositions)', Tamil: 'முன்னிடைச்சொற்கள்', Telugu: 'విభక్తి ప్రత్యయాలు', Marathi: 'शब्दयोगी अव्यये'
  },
  'Essay writing': {
    Hindi: 'निबंध लेखन', Punjabi: 'ਲੇਖ ਲਿਖਣਾ', Odia: 'ରଚନା ଲେଖା', Bengali: 'প্রবন্ধ রচনা', Tamil: 'கட்டுரை எழுதுதல்', Telugu: 'వ్యాస రచన', Marathi: 'निबंध लेखन'
  },
  'Active voice': {
    Hindi: 'कर्तृवाच्य (Active voice)', Punjabi: 'ਕਰਤਰੀ ਵਾਚ (Active voice)', Odia: 'କର୍ତ୍ତୃବାଚ୍ୟ', Bengali: 'কর্তৃবাচ্য (Active voice)', Tamil: 'செய்வினை', Telugu: 'కర్తరి వాక్యం', Marathi: 'कर्तरी प्रयोग'
  },
  Comprehension: {
    Hindi: 'अपठित गद्यांश', Punjabi: 'ਪੈਰਾ ਸਮਝਣਾ', Odia: 'ବୋଧଗମ୍ୟତା', Bengali: 'বোধ পরীক্ষণ', Tamil: 'படித்துப் புரிந்துகொள்ளுதல்', Telugu: 'అవగాహన పఠనం', Marathi: 'आकलन उतारा'
  },
  'Letter writing': {
    Hindi: 'पत्र लेखन', Punjabi: 'ਪੱਤਰ ਲਿਖਣਾ', Odia: 'ଚିଠି ଲେଖା', Bengali: 'চিঠি লেখা', Tamil: 'கடிதம் எழுதுதல்', Telugu: 'లేఖ రచన', Marathi: 'पत्रलेखन'
  },
  'Vocabulary building': {
    Hindi: 'शब्दावली बढ़ाना', Punjabi: 'ਸ਼ਬਦਾਵਲੀ ਵਧਾਉਣਾ', Odia: 'ଶବ୍ଦଭଣ୍ଡାର ବୃଦ୍ଧି', Bengali: 'শব্দভাণ্ডার বৃদ্ধি', Tamil: 'சொல்வளம் பெருக்கல்', Telugu: 'పదజాలం పెంచుకోవడం', Marathi: 'शब्दसंग्रह वाढवणे'
  },
  'Advanced grammar': {
    Hindi: 'उन्नत व्याकरण', Punjabi: 'ਉੱਚ ਵਿਆਕਰਨ', Odia: 'ଉନ୍ନତ ବ୍ୟାକରଣ', Bengali: 'উন্নত ব্যাকরণ', Tamil: 'மேம்பட்ட இலக்கணம்', Telugu: 'అధునాతన వ్యాకరణం', Marathi: 'प्रगत व्याकरण'
  },
  'Creative writing': {
    Hindi: 'रचनात्मक लेखन', Punjabi: 'ਰਚਨਾਤਮਕ ਲਿਖਤ', Odia: 'ସୃଜନଶୀଳ ଲେଖା', Bengali: 'সৃজনশীল লেখা', Tamil: 'படைப்பாற்றல் எழுத்து', Telugu: 'సృజనాత్మక రచన', Marathi: 'सर्जनशील लेखन'
  },
  'Debate skills': {
    Hindi: 'वाद-विवाद कौशल', Punjabi: 'ਬਹਿਸ ਕਰਨ ਦੀ ਕਲਾ', Odia: 'ତର୍କ କୌଶଳ', Bengali: 'বিতর্ক দক্ষতা', Tamil: 'விவாதத் திறன்', Telugu: 'వాదన నైపుణ్యాలు', Marathi: 'वादविवाद कौशल्य'
  },
  'Poetry analysis': {
    Hindi: 'कविता की समझ', Punjabi: 'ਕਵਿਤਾ ਦੀ ਸਮਝ', Odia: 'କବିତା ବିଶ୍ଳେଷଣ', Bengali: 'কবিতা বিশ্লেষণ', Tamil: 'கவிதை ஆய்வு', Telugu: 'కవిత్వ విశ్లేషణ', Marathi: 'कविता आकलन'
  },
  'Report writing': {
    Hindi: 'रिपोर्ट लेखन', Punjabi: 'ਰਿਪੋਰਟ ਲਿਖਣਾ', Odia: 'ରିପୋର୍ଟ ଲେଖା', Bengali: 'প্রতিবেদন রচনা', Tamil: 'அறிக்கை எழுதுதல்', Telugu: 'నివేదిక రచన', Marathi: 'अहवाल लेखन'
  },

  // EVS 1-5
  'My school': {
    Hindi: 'मेरा स्कूल', Punjabi: 'ਮੇਰਾ ਸਕੂਲ', Odia: 'ମୋ ବିଦ୍ୟାଳୟ', Bengali: 'আমার স্কুল', Tamil: 'என் பள்ளி', Telugu: 'నా పాఠశాల', Marathi: 'माझी शाळा'
  },
  'Clothes we wear': {
    Hindi: 'हम जो कपड़े पहनते हैं', Punjabi: 'ਜੋ ਕੱਪੜੇ ਅਸੀਂ ਪਹਿਨਦੇ ਹਾਂ', Odia: 'ଆମେ ପିନ୍ଧୁଥିବା ପୋଷାକ', Bengali: 'আমরা যে পোশাক পরি', Tamil: 'நாம் அணியும் உடைகள்', Telugu: 'మనం ధరించే బట్టలు', Marathi: 'आपण घालतो ते कपडे'
  },
  'Animals & birds': {
    Hindi: 'जानवर और पक्षी', Punjabi: 'ਜਾਨਵਰ ਅਤੇ ਪੰਛୀ', Odia: 'ପଶୁ ଓ ପକ୍ଷୀ', Bengali: 'পশু ও পাখি', Tamil: 'விலங்குகள் மற்றும் பறவைகள்', Telugu: 'జంతువులు మరియు పక్షులు', Marathi: 'प्राणी आणि पक्षी'
  },
  'Our helpers': {
    Hindi: 'हमारे सहायक', Punjabi: 'ਸਾਡੇ ਸਹਾਇਕ', Odia: 'ଆମର ସାହାଯ୍ୟକାରୀ', Bengali: 'আমাদের সাহায্যকারীরা', Tamil: 'நமது உதவியாளர்கள்', Telugu: 'మన సహాయకులు', Marathi: 'आपले मदतनीस'
  },
  'Plants & trees': {
    Hindi: 'पौधे और पेड़', Punjabi: 'ਪੌਦੇ ਅਤੇ ਰੁੱਖ', Odia: 'ଗଛ ଓ ବୃକ୍ଷ', Bengali: 'গাছপালা ও বৃক্ষ', Tamil: 'தாவரங்கள் மற்றும் மரங்கள்', Telugu: 'మొక్కలు మరియు చెట్లు', Marathi: 'रोपे आणि झाडे'
  },
  'Water sources': {
    Hindi: 'पानी के स्रोत', Punjabi: 'ਪਾਣੀ ਦੇ ਸਰੋਤ', Odia: 'ଜଳର ଉତ୍ସ', Bengali: 'জলের উৎস', Tamil: 'நீர் ஆதாரங்கள்', Telugu: 'నీటి వనరులు', Marathi: 'पाण्याचे स्रोत'
  },
  Festivals: {
    Hindi: 'त्योहार', Punjabi: 'ਤਿਉਹਾਰ', Odia: 'ପର୍ବପର୍ବାଣୀ', Bengali: 'উৎসব', Tamil: 'திருவிழாக்கள்', Telugu: 'పండుగలు', Marathi: 'सण आणि उत्सव'
  },
  Transport: {
    Hindi: 'यातायात के साधन', Punjabi: 'ਆਵਾਜਾਈ ਦੇ ਸਾਧਨ', Odia: 'ଯାତାୟାତ', Bengali: 'যানবাহন', Tamil: 'போக்குவரத்து', Telugu: 'రవాణా', Marathi: 'वाहतूक'
  },
  'Our earth': {
    Hindi: 'हमारी पृथ्वी', Punjabi: 'ਸਾਡੀ ਧਰਤੀ', Odia: 'ଆମ ପୃଥିବୀ', Bengali: 'আমাদের পৃথিবী', Tamil: 'நமது பூமி', Telugu: 'మన భూమి', Marathi: 'आपली पृथ्वी'
  },
  'Weather & seasons': {
    Hindi: 'मौसम और ऋतुएँ', Punjabi: 'ਮੌਸਮ ਅਤੇ ਰੁੱਤਾਂ', Odia: 'ପାଗ ଓ ଋତୁ', Bengali: 'আবহাওয়া ও ঋতু', Tamil: 'வானிலை மற்றும் பருவங்கள்', Telugu: 'వాతావరణం మరియు ఋతువులు', Marathi: 'हवामान आणि ऋतू'
  },
  'Maps & directions': {
    Hindi: 'मानचित्र और दिशाएँ', Punjabi: 'ਨਕਸ਼ੇ ਅਤੇ ਦਿਸ਼ਾਵਾਂ', Odia: 'ମାନଚିତ୍ର ଓ ଦିଗ', Bengali: 'মানচিত্র ও দিক', Tamil: 'வரைபடங்கள் மற்றும் திசைகள்', Telugu: 'పటాలు మరియు దిక్కులు', Marathi: 'नकाशे आणि दिशा'
  },
  'Community helpers': {
    Hindi: 'समुदाय के सहायक', Punjabi: 'ਸਮਾਜਿਕ ਸਹਾਇਕ', Odia: 'ସମାଜର ସାହାଯ୍ୟକାରୀ', Bengali: 'সমাজের সাহায্যকারী', Tamil: 'சமூக உதவியாளர்கள்', Telugu: 'సమాజ సహాయకులు', Marathi: 'समाजसेवक'
  },
  'Waste management': {
    Hindi: 'कचरा प्रबंधन', Punjabi: 'ਕੂੜਾ ਪ੍ਰਬੰਧਨ', Odia: 'ଆବର୍ଜନା ପରିଚାଳନା', Bengali: 'বর্জ্য ব্যবস্থাপনা', Tamil: 'கழிவு மேலாண்மை', Telugu: 'వ్యర్థాల నిర్వహణ', Marathi: 'कचरा व्यवस्थापन'
  },
  'Natural resources': {
    Hindi: 'प्राकृतिक संसाधन', Punjabi: 'ਕੁਦਰਤੀ ਸਰੋਤ', Odia: 'ପ୍ରାକୃତିକ ସମ୍ପଦ', Bengali: 'প্রাকৃতিক সম্পদ', Tamil: 'இயற்கை வளங்கள்', Telugu: 'సహజ వనరులు', Marathi: 'नैसर्गिक संसाधने'
  },
  'States of India': {
    Hindi: 'भारत के राज्य', Punjabi: 'ਭਾਰਤ ਦੇ ਰਾਜ', Odia: 'ଭାରତର ରାଜ୍ୟଗୁଡ଼ିକ', Bengali: 'ভারতের রাজ্যসমূহ', Tamil: 'இந்திய மாநிலங்கள்', Telugu: 'భారతదేశ రాష్ట్రాలు', Marathi: 'भारताची राज्ये'
  },
  Conservation: {
    Hindi: 'संरक्षण', Punjabi: 'ਸੰਭਾਲ', Odia: 'ସଂରକ୍ଷଣ', Bengali: 'সংরক্ষণ', Tamil: 'பாதுகாப்பு', Telugu: 'సంరక్షణ', Marathi: 'संवर्धन'
  },
  Pollution: {
    Hindi: 'प्रदूषण', Punjabi: 'ਪ੍ਰਦੂਸ਼ਣ', Odia: 'ପ୍ରଦୂଷଣ', Bengali: 'দূষণ', Tamil: 'மாசுபாடு', Telugu: 'కాలుష్యం', Marathi: 'प्रदूषण'
  },
  'Cultural heritage': {
    Hindi: 'सांस्कृतिक विरासत', Punjabi: 'ਸੱਭਿਆਚਾਰਕ ਵਿਰਾਸਤ', Odia: 'ସାଂସ୍କୃତିକ ଐତିହ୍ୟ', Bengali: 'সাংস্কৃতিক ঐতিহ্য', Tamil: 'கலாச்சார பாரம்பரியம்', Telugu: 'సాంస్కృతిక వారసత్వం', Marathi: 'सांस्कृतिक वारसा'
  },
  'Environment protection': {
    Hindi: 'पर्यावरण संरक्षण', Punjabi: 'ਵਾਤਾਵਰਨ ਸੁਰੱਖਿਆ', Odia: 'ପରିବେଶ ସୁରକ୍ଷା', Bengali: 'পরিবেশ সুরক্ষা', Tamil: 'சுற்றுச்சூழல் பாதுகாப்பு', Telugu: 'పర్యావరణ పరిరక్షణ', Marathi: 'पर्यावरण संरक्षण'
  },
  'Indian geography': {
    Hindi: 'भारतीय भूगोल', Punjabi: 'ਭਾਰਤੀ ਭੂਗੋਲ', Odia: 'ଭାରତୀୟ ଭୂଗୋଳ', Bengali: 'ভারতের ভূগোল', Tamil: 'இந்தியப் புவியியல்', Telugu: 'భారత భూగోళ శాస్త్రం', Marathi: 'भारताचा भूगोल'
  },
  'Government basics': {
    Hindi: 'सरकार की मूल बातें', Punjabi: 'ਸਰਕਾਰ ਦੀ ਮੁੱਢਲੀ ਜਾਣਕਾਰੀ', Odia: 'ସରକାରର ମୂଳ କଥା', Bengali: 'সরকারের প্রাথমিক ধারণা', Tamil: 'அரசு அடிப்படைகள்', Telugu: 'ప్రభుత్వ ప్రాథమికాంశాలు', Marathi: 'शासनाची ओळख'
  },
  'Health & hygiene': {
    Hindi: 'स्वास्थ्य और स्वच्छता', Punjabi: 'ਸਿਹਤ ਅਤੇ ਸਫ਼ਾਈ', Odia: 'ସ୍ୱାସ୍ଥ୍ୟ ଓ ପରିଚ୍ଛନ୍ନତା', Bengali: 'স্বাস্থ্য ও পরিচ্ছন্নতা', Tamil: 'சுகாதாரம் மற்றும் தூய்மை', Telugu: 'ఆరోగ్యం మరియు పరిశుభ్రత', Marathi: 'आरोग्य आणि स्वच्छता'
  },
  'Sustainable living': {
    Hindi: 'सतत जीवनशैली', Punjabi: 'ਟਿਕਾਊ ਜੀਵਨ-ਸ਼ੈਲੀ', Odia: 'ସ୍ଥାୟୀ ଜୀବନଶୈଳୀ', Bengali: 'টেকসই জীবনযাপন', Tamil: 'நிலைத்த வாழ்க்கை', Telugu: 'సుస్థిర జీవనం', Marathi: 'शाश्वत जीवनशैली'
  }
};

export function getLocalizedTopic(topic, language) {
  if (!language || language === 'English') return topic;
  return TOPIC_LABELS[topic]?.[language] || topic;
}

export { TOPIC_LABELS };
