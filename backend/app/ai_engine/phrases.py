# ruff: noqa: E501
"""Everything the agent says about stock, prices and orders, in three languages.

Figures are filled in from the ERP. The AI model never writes these sentences.
Have a native speaker review the Telugu and Hindi before real customers hear them.
"""

PHRASES: dict[str, dict[str, str]] = {
    "greeting": {
        "en": "Hello! This is the automated assistant of {shop}. You can ask about stock and prices, or place an order request.",
        "te": "నమస్కారం! ఇది {shop} ఆటోమేటిక్ అసిస్టెంట్. మీరు స్టాక్, ధరలు అడగవచ్చు, లేదా ఆర్డర్ ఇవ్వవచ్చు.",
        "hi": "नमस्ते! यह {shop} का ऑटोमेटिक असिस्टेंट है। आप स्टॉक और कीमत पूछ सकते हैं, या ऑर्डर दे सकते हैं।",
    },
    "in_stock": {
        "en": "Yes, {name} is in stock.",
        "te": "అవును, {name} స్టాక్‌లో ఉంది.",
        "hi": "हाँ, {name} स्टॉक में है।",
    },
    "in_stock_qty": {
        "en": "Yes, {name} is in stock. {have} {unit} available.",
        "te": "అవును, {name} స్టాక్‌లో ఉంది. {have} {unit} అందుబాటులో ఉన్నాయి.",
        "hi": "हाँ, {name} स्टॉक में है। {have} {unit} उपलब्ध हैं।",
    },
    "out_of_stock": {
        "en": "Sorry, {name} is out of stock right now.",
        "te": "క్షమించండి, {name} ప్రస్తుతం స్టాక్‌లో లేదు.",
        "hi": "माफ़ कीजिए, {name} अभी स्टॉक में नहीं है।",
    },
    "not_enough": {
        "en": "Sorry, we don't have {want} {unit} of {name} right now. How many would you like instead?",
        "te": "క్షమించండి, {name} ప్రస్తుతం {want} {unit} లేవు. తక్కువగా ఎంత కావాలి?",
        "hi": "माफ़ कीजिए, {name} अभी {want} {unit} नहीं है। इससे कम कितना चाहिए?",
    },
    "price": {
        "en": "The price is {price} rupees per {unit}.",
        "te": "ధర ఒక {unit}కి {price} రూపాయలు.",
        "hi": "कीमत {price} रुपये प्रति {unit} है।",
    },
    "no_price": {
        "en": "Our staff will confirm the price.",
        "te": "ధరను మా సిబ్బంది చెబుతారు.",
        "hi": "कीमत हमारे कर्मचारी बताएँगे।",
    },
    "offer": {
        "en": "Would you like to place an order request?",
        "te": "ఆర్డర్ ఇవ్వాలనుకుంటున్నారా?",
        "hi": "क्या आप ऑर्डर देना चाहेंगे?",
    },
    "which": {
        "en": "Which one do you mean: {names}?",
        "te": "మీకు ఏది కావాలి: {names}?",
        "hi": "आपको कौन सा चाहिए: {names}?",
    },
    "ask_product": {
        "en": "Which product do you need?",
        "te": "మీకు ఏ ఉత్పత్తి కావాలి?",
        "hi": "आपको कौन सा उत्पाद चाहिए?",
    },
    "ask_qty": {
        "en": "How many {unit} of {name} do you need?",
        "te": "{name} ఎన్ని {unit} కావాలి?",
        "hi": "{name} कितने {unit} चाहिए?",
    },
    "ask_name": {
        "en": "May I have your name?",
        "te": "మీ పేరు చెప్పండి.",
        "hi": "अपना नाम बताइए।",
    },
    "ask_phone": {
        "en": "Please tell me your 10-digit phone number.",
        "te": "మీ పది అంకెల ఫోన్ నంబర్ చెప్పండి.",
        "hi": "अपना दस अंकों का फ़ोन नंबर बताइए।",
    },
    "confirm": {
        "en": "{name}, {want} {unit}. Your name is {caller} and your number is {phone}. Shall I send this request? Say yes or no.",
        "te": "{name}, {want} {unit}. మీ పేరు {caller}, నంబర్ {phone}. ఈ అభ్యర్థన పంపమంటారా? అవును లేదా వద్దు అని చెప్పండి.",
        "hi": "{name}, {want} {unit}। आपका नाम {caller}, नंबर {phone}। क्या यह अनुरोध भेज दूँ? हाँ या नहीं कहिए।",
    },
    "order_sent": {
        "en": "Your request {number} has been sent. It is not confirmed yet: our staff will check and contact you.",
        "te": "మీ అభ్యర్థన {number} పంపాను. ఇది ఇంకా ఖరారు కాలేదు. మా సిబ్బంది చూసి మీకు చెబుతారు.",
        "hi": "आपका अनुरोध {number} भेज दिया है। यह अभी पक्का नहीं है। हमारे कर्मचारी देखकर आपको बताएँगे।",
    },
    "order_cancelled": {
        "en": "All right, I have not sent any request. Is there anything else?",
        "te": "సరే, ఏ అభ్యర్థనా పంపలేదు. ఇంకేమైనా కావాలా?",
        "hi": "ठीक है, कोई अनुरोध नहीं भेजा है। और कुछ चाहिए?",
    },
    "not_found": {
        "en": "I couldn't find that in our list. Please say the product name again, or ask to speak to a person.",
        "te": "అది మా జాబితాలో కనిపించలేదు. ఉత్పత్తి పేరు మళ్ళీ చెప్పండి, లేదా సిబ్బందితో మాట్లాడాలని చెప్పండి.",
        "hi": "वह हमारी सूची में नहीं मिला। उत्पाद का नाम फिर से बताइए, या किसी कर्मचारी से बात करने को कहिए।",
    },
    "advice": {
        "en": "I can't advise on dosage or use. Please follow the product label. I have noted that you need our staff.",
        "te": "మోతాదు లేదా వాడకం గురించి నేను చెప్పలేను. ఉత్పత్తి లేబుల్‌పై ఉన్నట్లు పాటించండి. మీకు మా సిబ్బంది కావాలని నమోదు చేశాను.",
        "hi": "मैं मात्रा या इस्तेमाल के बारे में सलाह नहीं दे सकता। उत्पाद के लेबल का पालन कीजिए। मैंने नोट कर लिया है कि आपको हमारे कर्मचारी से बात करनी है।",
    },
    "emergency": {
        "en": "This may be an emergency. Call 108 or 112 now, and keep the product label ready for the doctor.",
        "te": "ఇది అత్యవసర పరిస్థితి కావచ్చు. వెంటనే 108 లేదా 112కు ఫోన్ చేయండి. డాక్టర్‌కు చూపించడానికి ఉత్పత్తి లేబుల్ దగ్గర ఉంచుకోండి.",
        "hi": "यह आपात स्थिति हो सकती है। तुरंत 108 या 112 पर फ़ोन कीजिए, और डॉक्टर के लिए उत्पाद का लेबल पास रखिए।",
    },
    "person": {
        "en": "I have noted that you want to speak to our staff.",
        "te": "మీరు మా సిబ్బందితో మాట్లాడాలని నమోదు చేశాను.",
        "hi": "मैंने नोट कर लिया है कि आप हमारे कर्मचारी से बात करना चाहते हैं।",
    },
    "thanks": {
        "en": "Thank you for contacting {shop}.",
        "te": "{shop}ను సంప్రదించినందుకు ధన్యవాదాలు.",
        "hi": "{shop} से संपर्क करने के लिए धन्यवाद।",
    },
}  # fmt: skip


def say(key: str, language: str, **values: object) -> str:
    return PHRASES[key][language].format(**values)
