// Each row aligns with the English phrases. Paired translations never need a network call.
export const languages = {};
const rows = `
en-US|English|English|🇺🇸|Hello, how are you?|Thank you!|Where is the station?|How much is this?|Good morning!|Nice to meet you.|Can you help me?|Do you speak English?|Hello!|How are you?|What is your name?|Where is the bathroom?|Good night!|Goodbye!|Yes|No|Please|I’m sorry.|I don’t understand.|I love you.|Hello world!|I’m fine.|Good evening!|Thank you very much.
hi-IN|Hindi|हिन्दी|🇮🇳|नमस्ते, आप कैसे हैं?|धन्यवाद!|स्टेशन कहाँ है?|यह कितने का है?|सुप्रभात!|आपसे मिलकर अच्छा लगा।|क्या आप मेरी मदद कर सकते हैं?|क्या आप अंग्रेज़ी बोलते हैं?|नमस्ते!|आप कैसे हैं?|आपका नाम क्या है?|शौचालय कहाँ है?|शुभ रात्रि!|अलविदा!|हाँ|नहीं|कृपया|मुझे माफ़ कीजिए।|मुझे समझ नहीं आया।|मुझे आपसे प्यार है।|नमस्ते दुनिया!|मैं ठीक हूँ।|शुभ संध्या!|बहुत-बहुत धन्यवाद।
es-ES|Spanish|Español|🇪🇸|¡Hola! ¿Cómo estás?|¡Gracias!|¿Dónde está la estación?|¿Cuánto cuesta esto?|¡Buenos días!|Mucho gusto.|¿Puedes ayudarme?|¿Hablas inglés?|¡Hola!|¿Cómo estás?|¿Cómo te llamas?|¿Dónde está el baño?|¡Buenas noches!|¡Adiós!|Sí|No|Por favor|Lo siento.|No entiendo.|Te quiero.|¡Hola, mundo!|Estoy bien.|¡Buenas tardes!|Muchas gracias.
fr-FR|French|Français|🇫🇷|Bonjour, comment allez-vous ?|Merci !|Où est la gare ?|Combien ça coûte ?|Bonne matinée !|Ravi de vous rencontrer.|Pouvez-vous m’aider ?|Parlez-vous anglais ?|Salut !|Comment allez-vous ?|Comment vous appelez-vous ?|Où sont les toilettes ?|Bonne nuit !|Au revoir !|Oui|Non|S’il vous plaît|Je suis désolé.|Je ne comprends pas.|Je t’aime.|Bonjour le monde !|Je vais bien.|Bonsoir !|Merci beaucoup.
de-DE|German|Deutsch|🇩🇪|Hallo, wie geht es Ihnen?|Danke!|Wo ist der Bahnhof?|Wie viel kostet das?|Guten Morgen!|Schön, Sie kennenzulernen.|Können Sie mir helfen?|Sprechen Sie Englisch?|Hallo!|Wie geht es Ihnen?|Wie heißen Sie?|Wo ist die Toilette?|Gute Nacht!|Auf Wiedersehen!|Ja|Nein|Bitte|Es tut mir leid.|Ich verstehe nicht.|Ich liebe dich.|Hallo Welt!|Mir geht es gut.|Guten Abend!|Vielen Dank.
zh-CN|Chinese|简体中文|🇨🇳|你好，最近怎么样？|谢谢！|车站在哪里？|这个多少钱？|早上好！|很高兴认识你。|你能帮我吗？|你会说英语吗？|你好！|你好吗？|你叫什么名字？|洗手间在哪里？|晚安！|再见！|是|不|请|对不起。|我不明白。|我爱你。|你好，世界！|我很好。|晚上好！|非常感谢。
ja-JP|Japanese|日本語|🇯🇵|こんにちは、お元気ですか？|ありがとうございます！|駅はどこですか？|これはいくらですか？|おはようございます！|はじめまして。|手伝っていただけますか？|英語を話せますか？|こんにちは！|お元気ですか？|お名前は何ですか？|トイレはどこですか？|おやすみなさい！|さようなら！|はい|いいえ|お願いします|ごめんなさい。|よく分かりません。|愛しています。|こんにちは、世界！|元気です。|こんばんは！|本当にありがとうございます。
ar-SA|Arabic|العربية|🇸🇦|مرحبًا، كيف حالك؟|شكرًا!|أين المحطة؟|بكم هذا؟|صباح الخير!|تشرفت بلقائك.|هل يمكنك مساعدتي؟|هل تتحدث الإنجليزية؟|مرحبًا!|كيف حالك؟|ما اسمك؟|أين الحمام؟|تصبح على خير!|إلى اللقاء!|نعم|لا|من فضلك|أعتذر.|لا أفهم.|أحبك.|مرحبًا بالعالم!|أنا بخير.|مساء الخير!|شكرًا جزيلًا.
pt-BR|Portuguese|Português|🇧🇷|Olá, como vai?|Obrigado!|Onde fica a estação?|Quanto custa isto?|Bom dia!|Prazer em conhecer você.|Pode me ajudar?|Você fala inglês?|Olá!|Como vai?|Qual é o seu nome?|Onde fica o banheiro?|Boa noite e bom descanso!|Tchau!|Sim|Não|Por favor|Desculpe.|Não entendo.|Eu te amo.|Olá, mundo!|Estou bem.|Boa noite!|Muito obrigado.
it-IT|Italian|Italiano|🇮🇹|Ciao, come stai?|Grazie!|Dov’è la stazione?|Quanto costa questo?|Buongiorno!|Piacere di conoscerti.|Puoi aiutarmi?|Parli inglese?|Ciao!|Come stai?|Come ti chiami?|Dov’è il bagno?|Buonanotte!|Arrivederci!|Sì|No|Per favore|Mi dispiace.|Non capisco.|Ti amo.|Ciao, mondo!|Sto bene.|Buonasera!|Grazie mille.
ko-KR|Korean|한국어|🇰🇷|안녕하세요, 잘 지내세요?|감사합니다!|역이 어디에 있나요?|이거 얼마예요?|좋은 아침이에요!|만나서 반가워요.|도와주실 수 있나요?|영어를 하세요?|안녕하세요!|잘 지내세요?|이름이 뭐예요?|화장실이 어디예요?|안녕히 주무세요!|안녕히 가세요!|네|아니요|부탁합니다|죄송합니다.|이해가 안 돼요.|사랑해요.|안녕, 세상아!|잘 지내요.|좋은 저녁이에요!|정말 감사합니다.
ru-RU|Russian|Русский|🇷🇺|Здравствуйте, как дела?|Спасибо!|Где станция?|Сколько это стоит?|Доброе утро!|Приятно познакомиться.|Вы можете мне помочь?|Вы говорите по-английски?|Здравствуйте!|Как дела?|Как вас зовут?|Где туалет?|Спокойной ночи!|До свидания!|Да|Нет|Пожалуйста|Извините.|Я не понимаю.|Я тебя люблю.|Привет, мир!|Всё хорошо.|Добрый вечер!|Большое спасибо.
bn-IN|Bengali|বাংলা|🇮🇳|নমস্কার, আপনি কেমন আছেন?|ধন্যবাদ!|স্টেশন কোথায়?|এটার দাম কত?|সুপ্রভাত!|আপনার সঙ্গে দেখা করে ভালো লাগল।|আপনি কি আমাকে সাহায্য করতে পারেন?|আপনি কি ইংরেজি বলতে পারেন?|নমস্কার!|আপনি কেমন আছেন?|আপনার নাম কী?|শৌচাগার কোথায়?|শুভ রাত্রি!|বিদায়!|হ্যাঁ|না|দয়া করে|আমি দুঃখিত।|আমি বুঝতে পারছি না।|আমি তোমাকে ভালোবাসি।|হ্যালো পৃথিবী!|আমি ভালো আছি।|শুভ সন্ধ্যা!|অনেক ধন্যবাদ।
ne-NP|Nepali|नेपाली|🇳🇵|नमस्ते, तपाईंलाई कस्तो छ?|धन्यवाद!|स्टेसन कहाँ छ?|यसको कति पर्छ?|शुभ प्रभात!|तपाईंलाई भेटेर खुसी लाग्यो।|के तपाईं मलाई मद्दत गर्न सक्नुहुन्छ?|के तपाईं अङ्ग्रेजी बोल्नुहुन्छ?|नमस्ते!|तपाईंलाई कस्तो छ?|तपाईंको नाम के हो?|शौचालय कहाँ छ?|शुभ रात्रि!|फेरि भेटौँला!|हो|होइन|कृपया|माफ गर्नुहोस्।|मैले बुझिनँ।|म तिमीलाई माया गर्छु।|नमस्ते संसार!|म ठीक छु।|शुभ सन्ध्या!|धेरै धन्यवाद।
th-TH|Thai|ไทย|🇹🇭|สวัสดี สบายดีไหม|ขอบคุณ!|สถานีอยู่ที่ไหน|อันนี้ราคาเท่าไหร่|สวัสดีตอนเช้า!|ยินดีที่ได้รู้จัก|ช่วยฉันได้ไหม|คุณพูดภาษาอังกฤษได้ไหม|สวัสดี!|สบายดีไหม|คุณชื่ออะไร|ห้องน้ำอยู่ที่ไหน|ราตรีสวัสดิ์!|ลาก่อน!|ใช่|ไม่|กรุณา|ขอโทษ|ฉันไม่เข้าใจ|ฉันรักคุณ|สวัสดีชาวโลก!|ฉันสบายดี|สวัสดีตอนเย็น!|ขอบคุณมาก
ta-IN|Tamil|தமிழ்|🇮🇳|வணக்கம், எப்படி இருக்கிறீர்கள்?|நன்றி!|நிலையம் எங்கே?|இதன் விலை என்ன?|காலை வணக்கம்!|உங்களைச் சந்தித்ததில் மகிழ்ச்சி.|உதவ முடியுமா?|ஆங்கிலம் பேசுவீர்களா?|வணக்கம்!|எப்படி இருக்கிறீர்கள்?|உங்கள் பெயர் என்ன?|கழிப்பறை எங்கே?|இனிய இரவு!|போய் வருகிறேன்!|ஆம்|இல்லை|தயவுசெய்து|மன்னிக்கவும்.|எனக்குப் புரியவில்லை.|நான் உன்னை நேசிக்கிறேன்.|வணக்கம் உலகமே!|நான் நலமாக இருக்கிறேன்.|மாலை வணக்கம்!|மிக்க நன்றி.
te-IN|Telugu|తెలుగు|🇮🇳|నమస్తే, మీరు ఎలా ఉన్నారు?|ధన్యవాదాలు!|స్టేషన్ ఎక్కడ ఉంది?|దీని ధర ఎంత?|శుభోదయం!|మిమ్మల్ని కలవడం సంతోషంగా ఉంది.|నాకు సహాయం చేయగలరా?|మీరు ఇంగ్లీష్ మాట్లాడగలరా?|నమస్తే!|మీరు ఎలా ఉన్నారు?|మీ పేరు ఏమిటి?|మరుగుదొడ్డి ఎక్కడ ఉంది?|శుభ రాత్రి!|వీడ్కోలు!|అవును|కాదు|దయచేసి|క్షమించండి.|నాకు అర్థం కాలేదు.|నేను నిన్ను ప్రేమిస్తున్నాను.|హలో ప్రపంచం!|నేను బాగున్నాను.|శుభ సాయంత్రం!|చాలా ధన్యవాదాలు.
mr-IN|Marathi|मराठी|🇮🇳|नमस्कार, तुम्ही कसे आहात?|धन्यवाद!|स्टेशन कुठे आहे?|हे केवढ्याला आहे?|सुप्रभात!|तुम्हाला भेटून आनंद झाला.|मला मदत करू शकाल का?|तुम्ही इंग्रजी बोलता का?|नमस्कार!|तुम्ही कसे आहात?|तुमचे नाव काय आहे?|स्वच्छतागृह कुठे आहे?|शुभ रात्री!|पुन्हा भेटूया!|हो|नाही|कृपया|मला माफ करा.|मला समजले नाही.|माझे तुझ्यावर प्रेम आहे.|नमस्कार जग!|मी ठीक आहे.|शुभ संध्याकाळ!|खूप धन्यवाद.
gu-IN|Gujarati|ગુજરાતી|🇮🇳|નમસ્તે, તમે કેમ છો?|આભાર!|સ્ટેશન ક્યાં છે?|આની કિંમત કેટલી છે?|સુપ્રભાત!|તમને મળીને આનંદ થયો.|તમે મને મદદ કરી શકો છો?|તમે અંગ્રેજી બોલો છો?|નમસ્તે!|તમે કેમ છો?|તમારું નામ શું છે?|શૌચાલય ક્યાં છે?|શુભ રાત્રિ!|આવજો!|હા|ના|કૃપા કરીને|મને માફ કરશો.|મને સમજાતું નથી.|હું તને પ્રેમ કરું છું.|નમસ્તે દુનિયા!|હું મજામાં છું.|શુભ સાંજ!|ખૂબ ખૂબ આભાર.
kn-IN|Kannada|ಕನ್ನಡ|🇮🇳|ನಮಸ್ಕಾರ, ಹೇಗಿದ್ದೀರಿ?|ಧನ್ಯವಾದಗಳು!|ನಿಲ್ದಾಣ ಎಲ್ಲಿದೆ?|ಇದರ ಬೆಲೆ ಎಷ್ಟು?|ಶುಭೋದಯ!|ನಿಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ ಸಂತೋಷವಾಯಿತು.|ನನಗೆ ಸಹಾಯ ಮಾಡುತ್ತೀರಾ?|ನೀವು ಇಂಗ್ಲಿಷ್ ಮಾತನಾಡುತ್ತೀರಾ?|ನಮಸ್ಕಾರ!|ಹೇಗಿದ್ದೀರಿ?|ನಿಮ್ಮ ಹೆಸರೇನು?|ಶೌಚಾಲಯ ಎಲ್ಲಿದೆ?|ಶುಭ ರಾತ್ರಿ!|ಮತ್ತೆ ಸಿಗೋಣ!|ಹೌದು|ಇಲ್ಲ|ದಯವಿಟ್ಟು|ಕ್ಷಮಿಸಿ.|ನನಗೆ ಅರ್ಥವಾಗುತ್ತಿಲ್ಲ.|ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ.|ಹಲೋ ಜಗತ್ತೇ!|ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ.|ಶುಭ ಸಂಜೆ!|ತುಂಬಾ ಧನ್ಯವಾದಗಳು.
ml-IN|Malayalam|മലയാളം|🇮🇳|നമസ്കാരം, സുഖമാണോ?|നന്ദി!|സ്റ്റേഷൻ എവിടെയാണ്?|ഇതിന് എത്രയാണ് വില?|സുപ്രഭാതം!|കണ്ടതിൽ സന്തോഷം.|എന്നെ സഹായിക്കാമോ?|നിങ്ങൾ ഇംഗ്ലീഷ് സംസാരിക്കുമോ?|നമസ്കാരം!|സുഖമാണോ?|നിങ്ങളുടെ പേര് എന്താണ്?|ശുചിമുറി എവിടെയാണ്?|ശുഭരാത്രി!|വീണ്ടും കാണാം!|അതെ|ഇല്ല|ദയവായി|ക്ഷമിക്കണം.|എനിക്ക് മനസ്സിലായില്ല.|ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു.|ഹലോ ലോകമേ!|എനിക്ക് സുഖമാണ്.|ശുഭ സായാഹ്നം!|വളരെ നന്ദി.
ur-PK|Urdu|اردو|🇵🇰|السلام علیکم، آپ کیسے ہیں؟|شکریہ!|اسٹیشن کہاں ہے؟|یہ کتنے کا ہے؟|صبح بخیر!|آپ سے مل کر خوشی ہوئی۔|کیا آپ میری مدد کر سکتے ہیں؟|کیا آپ انگریزی بولتے ہیں؟|السلام علیکم!|آپ کیسے ہیں؟|آپ کا نام کیا ہے؟|بیت الخلا کہاں ہے؟|شب بخیر!|خدا حافظ!|ہاں|نہیں|براہ کرم|مجھے معاف کیجیے۔|مجھے سمجھ نہیں آیا۔|مجھے آپ سے پیار ہے۔|ہیلو دنیا!|میں ٹھیک ہوں۔|شام بخیر!|بہت شکریہ۔
cs-CZ|Czech|Čeština|🇨🇿|Dobrý den, jak se máte?|Děkuji!|Kde je nádraží?|Kolik to stojí?|Dobré ráno!|Těší mě.|Můžete mi pomoci?|Mluvíte anglicky?|Dobrý den!|Jak se máte?|Jak se jmenujete?|Kde je toaleta?|Dobrou noc!|Na shledanou!|Ano|Ne|Prosím|Omlouvám se.|Nerozumím.|Miluji tě.|Ahoj světe!|Mám se dobře.|Dobrý večer!|Moc děkuji.
nl-NL|Dutch|Nederlands|🇳🇱|Hallo, hoe gaat het?|Bedankt!|Waar is het station?|Hoeveel kost dit?|Goedemorgen!|Aangenaam kennis te maken.|Kunt u mij helpen?|Spreekt u Engels?|Hallo!|Hoe gaat het?|Hoe heet u?|Waar is het toilet?|Welterusten!|Tot ziens!|Ja|Nee|Alstublieft|Het spijt me.|Ik begrijp het niet.|Ik hou van je.|Hallo wereld!|Goed met mij.|Goedenavond!|Heel erg bedankt.
el-GR|Greek|Ελληνικά|🇬🇷|Γεια σας, τι κάνετε;|Ευχαριστώ!|Πού είναι ο σταθμός;|Πόσο κοστίζει αυτό;|Καλημέρα!|Χάρηκα για τη γνωριμία.|Μπορείτε να με βοηθήσετε;|Μιλάτε αγγλικά;|Γεια σας!|Τι κάνετε;|Πώς σας λένε;|Πού είναι η τουαλέτα;|Καληνύχτα!|Αντίο!|Ναι|Όχι|Παρακαλώ|Συγγνώμη.|Δεν καταλαβαίνω.|Σ’ αγαπώ.|Γεια σου κόσμε!|Είμαι καλά.|Καλησπέρα!|Ευχαριστώ πολύ.
he-IL|Hebrew|עברית|🇮🇱|שלום, מה שלומך?|תודה!|איפה התחנה?|כמה זה עולה?|בוקר טוב!|נעים להכיר.|אפשר לקבל עזרה?|אפשר לדבר באנגלית?|שלום!|מה שלומך?|מה שמך?|איפה השירותים?|לילה טוב!|להתראות!|כן|לא|בבקשה|סליחה.|לא הבנתי.|אני אוהב אותך.|שלום עולם!|שלומי טוב.|ערב טוב!|תודה רבה.
id-ID|Indonesian|Bahasa Indonesia|🇮🇩|Halo, apa kabar?|Terima kasih!|Di mana stasiun?|Berapa harganya?|Selamat pagi!|Senang bertemu dengan Anda.|Bisa bantu saya?|Bisa berbahasa Inggris?|Halo!|Apa kabar?|Siapa nama Anda?|Di mana toilet?|Selamat tidur!|Sampai jumpa!|Ya|Tidak|Tolong|Maaf.|Saya tidak mengerti.|Aku cinta kamu.|Halo dunia!|Saya baik-baik saja.|Selamat malam!|Terima kasih banyak.
pl-PL|Polish|Polski|🇵🇱|Cześć, jak się masz?|Dziękuję!|Gdzie jest dworzec?|Ile to kosztuje?|Dzień dobry!|Miło cię poznać.|Czy możesz mi pomóc?|Czy mówisz po angielsku?|Cześć!|Jak się masz?|Jak masz na imię?|Gdzie jest toaleta?|Dobranoc!|Do widzenia!|Tak|Nie|Proszę|Przepraszam.|Nie rozumiem.|Kocham cię.|Witaj świecie!|Mam się dobrze.|Dobry wieczór!|Bardzo dziękuję.
sv-SE|Swedish|Svenska|🇸🇪|Hej, hur mår du?|Tack!|Var ligger stationen?|Hur mycket kostar det här?|God morgon!|Trevligt att träffas.|Kan du hjälpa mig?|Talar du engelska?|Hej!|Hur mår du?|Vad heter du?|Var ligger toaletten?|God natt!|Hej då!|Ja|Nej|Snälla|Förlåt.|Jag förstår inte.|Jag älskar dig.|Hej världen!|Jag mår bra.|God kväll!|Tack så mycket.
tr-TR|Turkish|Türkçe|🇹🇷|Merhaba, nasılsınız?|Teşekkürler!|İstasyon nerede?|Bu ne kadar?|Günaydın!|Tanıştığımıza memnun oldum.|Yardım edebilir misiniz?|İngilizce konuşuyor musunuz?|Merhaba!|Nasılsınız?|Adınız ne?|Tuvalet nerede?|İyi geceler!|Hoşça kalın!|Evet|Hayır|Lütfen|Özür dilerim.|Anlamıyorum.|Seni seviyorum.|Merhaba dünya!|İyiyim.|İyi akşamlar!|Çok teşekkür ederim.
uk-UA|Ukrainian|Українська|🇺🇦|Вітаю, як справи?|Дякую!|Де станція?|Скільки це коштує?|Доброго ранку!|Приємно познайомитися.|Ви можете мені допомогти?|Ви розмовляєте англійською?|Вітаю!|Як справи?|Як вас звати?|Де туалет?|На добраніч!|До побачення!|Так|Ні|Будь ласка|Вибачте.|Я не розумію.|Я тебе кохаю.|Привіт, світе!|У мене все добре.|Добрий вечір!|Дуже дякую.
vi-VN|Vietnamese|Tiếng Việt|🇻🇳|Xin chào, bạn khỏe không?|Cảm ơn!|Nhà ga ở đâu?|Cái này giá bao nhiêu?|Chào buổi sáng!|Rất vui được gặp bạn.|Bạn có thể giúp tôi không?|Bạn nói được tiếng Anh không?|Xin chào!|Bạn khỏe không?|Bạn tên gì?|Nhà vệ sinh ở đâu?|Chúc ngủ ngon!|Tạm biệt!|Có|Không|Làm ơn|Tôi xin lỗi.|Tôi không hiểu.|Tôi yêu bạn.|Xin chào thế giới!|Tôi khỏe.|Chào buổi tối!|Cảm ơn rất nhiều.
`;
for (const row of rows.trim().split('\n')) {
  const [locale,name,native,flag,...phrases] = row.split('|');
  const code = locale.split('-')[0];
  if (phrases.length !== 24 || !phrases.every(Boolean)) throw Error(name);
  languages[code] = {code,locale,name,native,flag,phrases};
}
export const latinHindi = [
 'Namaste, aap kaise hain?', 'Dhanyavaad!', 'Station kahaan hai?', 'Yeh kitne ka hai?', 'Suprabhaat!',
 'Aapse milkar achchha laga.', 'Kya aap meri madad kar sakte hain?', 'Kya aap angrezi bolte hain?', 'Namaste!', 'Aap kaise hain?',
 'Aapka naam kya hai?', 'Shauchalay kahaan hai?', 'Shubh raatri!', 'Alvida!', 'Haan', 'Nahin','Kripya', 'Mujhe maaf kijiye.',
 'Mujhe samajh nahin aaya.', 'Mujhe aapse pyaar hai.', 'Namaste duniya!', 'Main theek hoon.', 'Shubh sandhya!', 'Bahut-bahut dhanyavaad.'
];
function normal(t) {
  return t.normalize('NFC').toLowerCase().replace(/[\u064b-\u0652]/gu,'').replace(/['’]/gu,'').replace(/[\p{P}\s]+/gu,' ').trim();
}
const alternatives = {
 en:{0:['Hi how are you','Hello how are you doing','Hello how are you today','hey how are you'],1:['Thanks','Thanks a lot'],2:['Where is the train station','Where is the railway station'],3:['How much is this item','How much does this cost','How much is it','How much does it cost'],6:['Can you help me please'],8:['hi','hey','hiya'],9:['how are you doing','how are you today'],10:['what’s your name','what is your name please'],11:['where is the toilet','where is the restroom'],13:['bye','good bye'],17:['sorry','I am sorry'],21:['I am fine','I am doing well','I am good']},
 hi:{0:['namaste aap kaise hai','namaste kaise ho','नमस्ते आप कैसे हो','नमस्ते आप कैसे है'],1:['dhanyawad','dhanyavad','dhanyavaad','shukriya','शुक्रिया'],2:['स्टेशन कहा है','स्टेशन कहाँ हैं','स्टेशन कहां है','station kahan hai'],8:['namaskar','नमस्कार','हैलो','हेलो'],9:['aap kaise hai','kaise ho','aap kaise ho','कैसे हो','आप कैसे हो','आप कैसे है','तुम कैसे हो','tum kaise ho'],10:['आप का नाम क्या है','तुम्हारा नाम क्या है','apka naam kya hai','aapka nam kya hai'],14:['हां','haan','ha'],15:['nahi','नही'],19:['मैं तुमसे प्यार करता हूँ','मैं तुमसे प्यार करती हूँ','मैं तुमसे प्यार करता हूं','main tumse pyar karta hu','main tumse pyar karti hu'],21:['main thik hu','main theek hu','मैं ठीक हूं']},
 fr:{8:['bonjour'],9:['ça va','comment ça va','comment vas-tu']},de:{9:['wie geht es dir','wie gehts']},es:{9:['cómo está usted','como estas'],0:['hola como estas']},ja:{1:['ありがとう']},ru:{8:['привет']}
};
export function phraseNumber(text,from){
  const t=normal(text);
  if(!t) return -1;
  if (from==='hi') {
    const roman=latinHindi.findIndex(x=>normal(x)===t);
    if(roman>=0) return roman;
  }
  for (const [i,options] of Object.entries(alternatives[from]||{})) if(options.some(x=>normal(x)===t)) return +i;
  return languages[from].phrases.findIndex(x=>normal(x)===t);
}
export function lookup(text,from,to){
  // Very short conversational turns are both frequent and ambiguous
  // for general-purpose translation memories. Keep these local.
  if(from==='en'&&to==='hi'){
    const key=normal(text);
    if(/^(?:yeah|yep)$/.test(key))return 'हाँ।';
    if(/^(?:sure|certainly|definitely|absolutely|of course)$/.test(key))return 'हाँ, बिल्कुल।';
    if(/^(?:nope|no thanks|no thank you)$/.test(key))return key==='nope'?'नहीं।':'नहीं, धन्यवाद।';
    if(/^(?:(?:okay|ok|all right|alright|fine|sure|understood|got it)(?: |$))+$/.test(key))return 'ठीक है।';
    if(/^(?:(?:okay|ok|yes|alright) )*(?:great|perfect|excellent|very good|wonderful)$/.test(key))return 'बहुत अच्छा।';
    if(/^(?:sorry|my apologies|i apologize)$/.test(key))return 'माफ़ कीजिए।';
    if(/^(?:bye|bye bye|see you|see you later)$/.test(key))return 'फिर मिलेंगे।';
  }
  const i=phraseNumber(text,from);
  return i<0 ? '' : languages[to].phrases[i];
}
