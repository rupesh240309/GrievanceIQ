"""Curated bilingual training corpus used to fit the complaint classifier.

Each category carries hand-written exemplars (English + Hindi) that describe
real-world Indian municipal grievances. The classifier is trained on THIS text
at boot, which means predictions are produced by an actual supervised
TF-IDF + centroid model rather than keyword if/else rules.
"""
from __future__ import annotations

from models import COMPLAINT_CATEGORIES

TRAINING_CORPUS: dict[str, list[str]] = {
    "Water Supply": [
        "No water supply in our colony for the last four days, taps are completely dry and we are buying tanker water.",
        "Water pipeline has burst near the main road and thousands of litres of drinking water are being wasted.",
        "The water coming from the tap is muddy and smells bad, children in the locality are falling sick after drinking it.",
        "Low water pressure in the morning hours, upper floor families do not get any water in the storage tank.",
        "Water supply is irregular and only comes for twenty minutes at midnight, no fixed schedule is followed.",
        "The overhead water tank in our ward has not been cleaned for two years, algae is visible inside the tank.",
        "Borewell hand pump in the village is broken since last month, women have to walk two kilometres for water.",
        "Contaminated water supply mixing with drainage line, residents are reporting stomach infections.",
        "Water tanker supply is being sold illegally by the contractor instead of supplying to the listed households.",
        "हमारी कॉलोनी में चार दिन से पानी की आपूर्ति बंद है, टंकी खाली पड़ी है।",
        "पेयजल पाइपलाइन फट गई है और सड़क पर हजारों लीटर पानी बह रहा है।",
        "नल से गंदा और बदबूदार पानी आ रहा है, बच्चे बीमार पड़ रहे हैं।",
        "मोहल्ले में पानी का प्रेशर बहुत कम है, ऊपर की मंजिल पर पानी नहीं पहुंचता।",
        "पानी की टंकी की सफाई दो साल से नहीं हुई है, पानी में कीड़े आ रहे हैं।",
    ],
    "Electricity": [
        "Frequent power cuts of six to eight hours every day, no schedule is published by the electricity board.",
        "Transformer in our street burnt out three days ago and the whole locality is in darkness at night.",
        "Voltage fluctuation is damaging household appliances, refrigerators and televisions are getting burnt.",
        "Streetlights on the main road are not working for the past two weeks, it is unsafe for women at night.",
        "Electricity bill shows a wrong reading and inflated charges, the meter was not read for three months.",
        "Loose electric wire hanging over the school gate is a serious electrocution risk for children.",
        "New electricity connection applied four months ago, file is pending at the sub division office.",
        "Power supply fails during every thunderstorm, poles are old and leaning over the road.",
        "Meter reading is not matching actual consumption, we are being overcharged on the monthly bill.",
        "बिजली रोज छह से आठ घंटे कटती है, कोई समय सारणी नहीं दी जाती।",
        "हमारी गली का ट्रांसफार्मर जल गया है, तीन दिन से अंधेरा है।",
        "बिजली का वोल्टेज बहुत कम है, फ्रिज और टीवी खराब हो रहे हैं।",
        "सड़क की स्ट्रीट लाइट दो सप्ताह से बंद है, रात में सुरक्षा नहीं है।",
        "बिजली बिल में गलत रीडिंग डालकर अधिक पैसा वसूला जा रहा है।",
    ],
    "Roads": [
        "The main road has deep potholes and water logging during rain, two wheelers are skidding daily.",
        "Road in our colony was dug up for pipeline work last year and never repaired, dust is everywhere.",
        "Footpath is broken and occupied by vendors, pedestrians are forced to walk on the road.",
        "Bridge near the canal is damaged and unsafe, heavy vehicles are still passing over it.",
        "Street road has no tar layer for two kilometres, during rain it becomes a mud track.",
        "Speed breakers have been removed on the school road, speeding vehicles are endangering children.",
        "Contractor used poor quality material for the road work, the surface is cracking within three months.",
        "No drainage on the road, rain water stays for days and damages the asphalt completely.",
        "Road repair work started six months ago but is abandoned, the half-built stretch is dangerous.",
        "सड़क पर गहरे गड्ढे हैं, बारिश में पानी भर जाता है और दुर्घटना होती है।",
        "पाइपलाइन कार्य के लिए सड़क खोदी गई थी लेकिन आज तक ठीक नहीं हुई।",
        "फुटपाथ टूटा हुआ है और लोगों को सड़क पर चलना पड़ता है।",
        "स्कूल के सामने स्पीड ब्रेकर हटा दिए गए हैं, तेज गाड़ियां बच्चों के लिए खतरा हैं।",
        "ठेकेदार ने घटिया सामग्री से सड़क बनाई है, तीन महीने में सड़क टूटने लगी है।",
    ],
    "Sanitation": [
        "Garbage is not collected from our ward for eight days, waste is piling up on the street corner.",
        "Open drain near the market is overflowing with sewage water entering the shops.",
        "Public toilet in the bus stand is filthy and has no water supply, nobody is cleaning it.",
        "Stagnant water near the school is breeding mosquitoes and dengue cases are increasing.",
        "Sweepers have not come to our locality for the last one week, streets are full of litter.",
        "A dead animal has not been removed from the roadside since yesterday, unbearable smell.",
        "Community dustbin is broken and garbage is spread on the road, stray dogs are tearing the bags.",
        "Sewage line is blocked and dirty water is flowing into the residential lane.",
        "There is no public toilet facility in our slum area, women face severe problems.",
        "आठ दिन से कूड़ा नहीं उठाया गया, गली के कोने पर कचरे का ढेर लगा है।",
        "बाजार के पास नाली उफन रही है और गंदा पानी दुकानों में आ रहा है।",
        "सार्वजनिक शौचालय बहुत गंदा है और पानी की सुविधा नहीं है।",
        "स्कूल के पास पानी जमा है जिससे मच्छर पनप रहे हैं और डेंगू फैल रहा है।",
        "एक हफ्ते से सफाई कर्मचारी नहीं आए, सड़कें कचरे से भरी हैं।",
    ],
    "Healthcare": [
        "No doctor is available at the primary health centre for the last five days, patients are sent back.",
        "Government hospital has no stock of essential medicines, injections and tablets are unavailable.",
        "Ambulance service does not reach the village, the response time is more than an hour.",
        "There is only one nurse for the whole PHC and no doctor at night, emergency cases suffer.",
        "Hospital has no working oxygen equipment, critical patients are being referred to district HQ.",
        "Anganwadi centre lacks vaccination facility and cold chain box is not working.",
        "Doctors are absent from the rural clinic and private chemists are exploiting patients.",
        "The hospital ward has no clean bedsheets and the bathroom is not cleaned regularly.",
        "Emergency ward is locked after ten in the night, accident victims are left unattended.",
        "पांच दिन से प्राथमिक स्वास्थ्य केंद्र में डॉक्टर नहीं है, मरीजों को लौटा दिया जाता है।",
        "सरकारी अस्पताल में जरूरी दवाइयों का स्टॉक खत्म है।",
        "गांव में एंबुलेंस एक घंटे से पहले नहीं पहुंचती, मरीज देर से पहुंचते हैं।",
        "रात में अस्पताल में डॉक्टर नहीं होता, इमरजेंसी में कोई देखभाल नहीं है।",
        "अस्पताल में ऑक्सीजन की सुविधा नहीं है, गंभीर मरीज रेफर कर दिए जाते हैं।",
    ],
    "Public Distribution": [
        "The fair price shop dealer is giving less than the entitled quota of wheat and rice.",
        "Ration card holders are being told the stock is finished and the shop is closed.",
        "Dealer sells rice in the open market and opens the shop only for two days a month.",
        "Kerosene allocation is not reaching the card holders, the dealer takes money for entries.",
        "Biometric machine at the ration shop is not working so people cannot get their grain.",
        "Our ration card has been deleted from the system without any notice or reason.",
        "The fair price shop is not opening on the announced distribution dates, families go hungry.",
        "Ration quantity is less than the allocation mention in the card and dealer refuses to weigh.",
        "There is no PDS shop within three kilometres in our village, elderly have to travel far.",
        "उचित दर दुकान का डीलर तय कोटे से कम गेहूं और चावल दे रहा है।",
        "राशन दुकान पर स्टॉक खत्म होने का बहाला देकर लोगों को लौटा दिया जाता है।",
        "डीलर चावल बाजार में बेच रहा है और दुकान महीने में दो दिन ही खोलता है।",
        "राशन कार्ड बिना सूचना के सिस्टम से हटा दिया गया है।",
        "राशन की मात्रा तय मात्रा से कम मिल रही है और डीलर वजन करने से मना करता है।",
    ],
}

DEPARTMENT_MAP: dict[str, str] = {
    "Water Supply": "Public Health Engineering (Water Works)",
    "Electricity": "State Electricity Distribution Company",
    "Roads": "Public Works Department (Roads & Bridges)",
    "Sanitation": "Municipal Corporation - Sanitation Wing",
    "Healthcare": "Department of Health & Family Welfare",
    "Public Distribution": "Department of Food & Public Distribution",
}

# Keywords that historically correlate with escalations, used by the priority model.
URGENCY_TERMS: dict[str, float] = {
    "accident": 2.0, "death": 2.5, "died": 2.5, "injured": 2.0, "electrocution": 2.5,
    "fire": 2.0, "collapse": 2.0, "danger": 1.6, "dangerous": 1.6, "unsafe": 1.4,
    "children": 1.2, "school": 1.0, "hospital": 1.2, "emergency": 1.5, "dengue": 1.8,
    "malaria": 1.6, "disease": 1.4, "sick": 1.2, "contaminated": 1.7, "sewage": 1.2,
    "overflow": 1.1, "burst": 1.5, "burnt": 1.4, "live wire": 2.2, "oxygen": 1.8,
    "women": 1.3, "pregnant": 1.8, "elderly": 1.2, "weeks": 0.8, "months": 1.0,
    "बीमार": 1.2, "दुर्घटना": 2.0, "मौत": 2.5, "आग": 2.0, "खतरा": 1.6, "बच्चे": 1.2,
    "अस्पताल": 1.2, "दूषित": 1.7, "डेंगू": 1.8, "महिलाएं": 1.3, "बुजुर्ग": 1.2,
}

CATEGORY_BASE_PRIORITY: dict[str, float] = {
    "Water Supply": 1.0,
    "Electricity": 1.1,
    "Roads": 0.9,
    "Sanitation": 1.0,
    "Healthcare": 1.3,
    "Public Distribution": 0.9,
}


def all_categories() -> list[str]:
    return list(COMPLAINT_CATEGORIES)


def training_texts() -> tuple[list[str], list[str]]:
    texts: list[str] = []
    labels: list[str] = []
    for category, examples in TRAINING_CORPUS.items():
        for example in examples:
            texts.append(example)
            labels.append(category)
    return texts, labels
