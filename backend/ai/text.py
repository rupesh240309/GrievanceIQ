"""Text intelligence primitives: normalisation, tokenisation (English + Hindi),
stop-word removal, keyword extraction and extractive summarisation.

No external NLP service is called - every output is derived locally from the
text that is actually in the database.
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter

# --------------------------------------------------------------------------
# Stop words
# --------------------------------------------------------------------------
EN_STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
    "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but",
    "by", "can", "cannot", "could", "did", "do", "does", "doing", "down", "during", "each", "few",
    "for", "from", "further", "had", "has", "have", "having", "he", "her", "here", "hers",
    "herself", "him", "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its",
    "itself", "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of",
    "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own",
    "same", "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs",
    "them", "themselves", "then", "there", "these", "they", "this", "those", "through", "to",
    "too", "under", "until", "up", "very", "was", "we", "were", "what", "when", "where", "which",
    "while", "who", "whom", "why", "will", "with", "would", "you", "your", "yours", "yourself",
    "yourselves", "also", "even", "still", "since", "many", "much", "every", "day", "days",
    "please", "kindly", "sir", "madam", "request", "requesting", "requested", "thank", "thanks",
    "hi", "hello", "regarding", "complaint", "complaints", "problem", "problems", "issue",
    "issues", "area", "people", " residents", "residents", "local", "area",
}

HI_STOPWORDS = {
    "और", "का", "कि", "की", "के", "को", "से", "में", "पर", "है", "हैं", "था", "थी", "थे", "हो",
    "होता", "होती", "होते", "यह", "वह", "ये", "वे", "एक", "कोई", "कुछ", "बहुत", "नहीं", "न",
    "लिए", "साथ", "द्वारा", "जो", "तो", "भी", "कर", "करने", "किया", "करना", "हम", "आप", "वहाँ",
    "यहाँ", "जा", "रहा", "रही", "रहे", "दिन", "बार", "अब", "तक", "से", "पर", "अपने", "अपनी",
    "कृपया", "महोदय", "शिकायत", "समस्या", "क्षेत्र", "लोगों", "निवासी",
}

STOPWORDS = EN_STOPWORDS | HI_STOPWORDS

# Domain vocabulary that should always survive stop-word removal.
DOMAIN_TERMS = {
    "water", "supply", "leak", "leakage", "pipeline", "pipe", "tank", "tanker", "pressure",
    "contaminated", "contamination", "dirty", "muddy", "salty", "borewell", "handpump",
    "electricity", "power", "outage", "outages", "blackout", "transformer", "voltage",
    "fluctuation", "meter", "billing", "bill", "streetlight", "streetlights", "cable", "wire",
    "road", "roads", "pothole", "potholes", "damaged", "repair", "asphalt", "footpath",
    "drainage", "drain", "waterlogging", "waterlogged", "bridge", "culvert", "tar",
    "sanitation", "garbage", "waste", "trash", "dump", "sewage", "sewer", "toilet", "latrine",
    "sweeping", "cleaning", "mosquito", "stagnant", "smell", "rats", "cesspool",
    "healthcare", "hospital", "doctor", "nurse", "medicine", "medicines", "ambulance", "opd",
    "vaccination", "phc", "clinic", "staff", "attendance", "emergency", "equipment",
    "ration", "pds", "distribution", "fair", "priceshop", "card", "quota", "wheat", "rice",
    "kerosene", "grain", "dealer", "stock", "entitlement", "allocation",
    "municipal", "corporation", "municipality", "supervisor", "engineer", "officer", "contractor",
    "survey", "budget", "tender", "inspection", "audit",
    "पानी", "जल", "पाइप", "पाइपलाइन", "टंकी", "रिसाव", "दूषित", "बिजली", "ट्रांसफार्मर",
    "बिजलीघर", "कटौती", "वोल्टेज", "सड़क", "गड्ढे", "गड्ढा", "मरम्मत", "नाली", "नालियां",
    "सफाई", "कचरा", "कूड़ा", "गंदगी", "सीवेज", "अस्पताल", "डॉक्टर", "दवा", "दवाई", "एंबुलेंस",
    "राशन", "उचित", "दुकान", "गेहूं", "चावल", "कोटा", "डीलर",
}

_HI_LABEL = re.compile(r"[\u0900-\u097F]")
_WORD_RE = re.compile(r"[a-zA-Z\u0900-\u097F][a-zA-Z\u0900-\u097F\-']*")


def normalise(text: str) -> str:
    text = unicodedata.normalize("NFC", text or "")
    text = text.replace("\u200d", "").replace("\u200c", "")
    return re.sub(r"\s+", " ", text).strip()


def detect_language(text: str) -> str:
    """Crude but reliable for this corpus: Devanagari share of letters."""
    letters = re.findall(r"[a-zA-Z\u0900-\u097F]", text or "")
    if not letters:
        return "en"
    devanagari = len(_HI_LABEL.findall(text or ""))
    return "hi" if devanagari / len(letters) > 0.2 else "en"


def tokenize(text: str, *, drop_stopwords: bool = True) -> list[str]:
    text = normalise(text).lower()
    tokens = [t.strip("-'_") for t in _WORD_RE.findall(text)]
    tokens = [t for t in tokens if len(t) > 1 or t in DOMAIN_TERMS]
    if drop_stopwords:
        tokens = [t for t in tokens if t in DOMAIN_TERMS or t not in STOPWORDS]
    return [t for t in tokens if t]


def vector_text(text: str) -> str:
    """Normalised string fed to TF-IDF. Keeps order, drops noise tokens."""
    return " ".join(tokenize(text))


def extract_keywords(text: str, top_k: int = 8) -> list[str]:
    """Frequency-ranked keywords with a bonus for domain vocabulary."""
    tokens = tokenize(text)
    counts = Counter(tokens)
    scored: list[tuple[float, str]] = []
    for token, count in counts.items():
        score = float(count) * (1.6 if token in DOMAIN_TERMS else 1.0)
        score += 0.35 * min(len(token), 12) / 12
        scored.append((score, token))
    scored.sort(reverse=True)
    out: list[str] = []
    for _, token in scored:
        if token not in out:
            out.append(token)
        if len(out) >= top_k:
            break
    return out


def extract_phrases(text: str, top_k: int = 5) -> list[str]:
    """Bigrams that appear in the text, useful for issue naming."""
    tokens = tokenize(text)
    bigrams = Counter(zip(tokens, tokens[1:]))
    return [" ".join(pair) for pair, _ in bigrams.most_common(top_k)]


_SENTENCE_SPLIT = re.compile(r"(?<=[.!?।])\s+")


def summarise(text: str, max_sentences: int = 2, max_chars: int = 260) -> str:
    """Extractive summariser: scores sentences by keyword density + position."""
    clean = normalise(text)
    if len(clean) <= max_chars:
        return clean
    sentences = [s.strip() for s in _SENTENCE_SPLIT.split(clean) if len(s.strip()) > 12]
    if not sentences:
        return clean[: max_chars - 1].rstrip() + "…"

    keywords = set(extract_keywords(clean, top_k=14))
    scored: list[tuple[float, int, str]] = []
    for index, sentence in enumerate(sentences):
        tokens = tokenize(sentence)
        if not tokens:
            continue
        density = sum(1 for t in tokens if t in keywords) / (len(tokens) ** 0.5)
        position_bonus = 0.6 if index == 0 else 0.0
        scored.append((density + position_bonus, index, sentence))

    scored.sort(key=lambda item: item[0], reverse=True)
    chosen = sorted(scored[:max_sentences], key=lambda item: item[1])
    summary = " ".join(s for _, _, s in chosen)
    if len(summary) > max_chars:
        summary = summary[: max_chars - 1].rstrip() + "…"
    return summary
