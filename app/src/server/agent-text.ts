// Fixed assistant lines in English, Hindi and Bengali, plus language and emergency detection.
import type { AgentLang, TokenView } from "@/lib/contracts";

type Lines = Record<AgentLang, string>;

export const OFFLINE: Lines = {
  en: "Assistant offline, please use the booking form.",
  hi: "सहायक अभी उपलब्ध नहीं है, कृपया बुकिंग फ़ॉर्म का उपयोग करें।",
  bn: "সহায়ক এখন বন্ধ আছে, অনুগ্রহ করে বুকিং ফর্মটি ব্যবহার করুন।",
};

export const BUSY: Lines = {
  en: "Assistant busy, please use the booking form.",
  hi: "सहायक अभी व्यस्त है, कृपया बुकिंग फ़ॉर्म का उपयोग करें।",
  bn: "সহায়ক এখন ব্যস্ত, অনুগ্রহ করে বুকিং ফর্মটি ব্যবহার করুন।",
};

export const SLOW_DOWN: Lines = {
  en: "Too many messages. Please wait a minute, or use the booking form.",
  hi: "बहुत सारे संदेश। कृपया एक मिनट रुकें, या बुकिंग फ़ॉर्म का उपयोग करें।",
  bn: "অনেক বেশি বার্তা। অনুগ্রহ করে এক মিনিট অপেক্ষা করুন, অথবা বুকিং ফর্মটি ব্যবহার করুন।",
};

export const EMERGENCY: Lines = {
  en: "Emergency: go to Casualty now or call 112.",
  hi: "आपातकाल: अभी कैज़ुअल्टी (इमरजेंसी विभाग) जाएँ या 112 पर कॉल करें।",
  bn: "জরুরি অবস্থা: এখনই ক্যাজুয়ালটিতে (জরুরি বিভাগ) যান অথবা 112-এ ফোন করুন।",
};

export const ASK_DOCTOR: Lines = {
  en: "Please ask the doctor at your visit.",
  hi: "कृपया अपनी जाँच के समय डॉक्टर से पूछें।",
  bn: "অনুগ্রহ করে দেখানোর সময় ডাক্তারকে জিজ্ঞাসা করুন।",
};

export const COULD_NOT_FINISH: Lines = {
  en: "Sorry, I could not finish that. Please try again or use the booking form.",
  hi: "माफ़ कीजिए, यह पूरा नहीं हो सका। कृपया फिर से कोशिश करें या बुकिंग फ़ॉर्म का उपयोग करें।",
  bn: "দুঃখিত, এটি শেষ করা গেল না। অনুগ্রহ করে আবার চেষ্টা করুন অথবা বুকিং ফর্মটি ব্যবহার করুন।",
};

export const LANGUAGE_NAME: Lines = { en: "English", hi: "Hindi", bn: "Bengali" };

/** Used when a booking succeeded but the model failed to write the reply. */
export function bookedLine(token: TokenView, lang: AgentLang): string {
  const { code, deptName, position, estWaitMin } = token;
  if (lang === "hi") return `बुकिंग हो गई। आपका टोकन ${code} है (${deptName})। आपसे पहले ${position} लोग, लगभग ${estWaitMin} मिनट।`;
  if (lang === "bn") return `বুকিং হয়ে গেছে। আপনার টোকেন ${code} (${deptName})। আপনার আগে ${position} জন, প্রায় ${estWaitMin} মিনিট।`;
  return `Booked. Your token is ${code} for ${deptName}. ${position} ahead of you, about ${estWaitMin} minutes.`;
}

/** Bengali or Devanagari script wins; otherwise the language the user picked in the UI. */
export function detectLang(text: string, uiLang: AgentLang | undefined): AgentLang {
  if (/[ঀ-৿]/.test(text)) return "bn";
  if (/[ऀ-ॿ]/.test(text)) return "hi";
  return uiLang ?? "en";
}

// Matched as whole words. A trailing "*" means "starts with", for Hindi and Bengali word endings.
const EMERGENCY_WORDS = [
  // English
  "emergency", "accident", "accidents", "bleeding", "unconscious", "fainted", "not breathing",
  "can't breathe", "cant breathe", "cannot breathe", "breathing problem", "difficulty breathing",
  "chest pain", "heart attack", "stroke", "seizure", "seizures", "poison", "poisoned", "poisoning",
  "overdose", "severe burn", "snake bite", "snakebite", "suicide", "collapsed",
  // Hindi (and common romanised forms)
  "आपातकाल*", "इमरजेंसी", "दुर्घटना*", "एक्सीडेंट", "खून बह*", "बेहोश*", "सांस नहीं", "साँस नहीं",
  "सांस लेने में*", "साँस लेने में*", "सीने में दर्द", "छाती में दर्द", "दिल का दौरा", "हार्ट अटैक",
  "दौरा पड़*", "ज़हर*", "जहर*", "behosh", "saans nahi*", "seene mein dard", "khoon beh*",
  // Bengali
  "জরুরি অবস্থা", "জরুরী অবস্থা", "ইমার্জেন্সি", "দুর্ঘটনা*", "অ্যাক্সিডেন্ট", "রক্তপাত*", "রক্ত পড়*",
  "অজ্ঞান*", "শ্বাস নিতে*", "শ্বাসকষ্ট*", "বুকে ব্যথা*", "হার্ট অ্যাটাক", "খিঁচুনি*", "বিষ খে*", "বিষাক্ত*",
];

const WORD_CHAR = "[\\p{L}\\p{M}\\p{N}]";

const EMERGENCY_PATTERNS = EMERGENCY_WORDS.map((entry) => {
  const isPrefix = entry.endsWith("*");
  const word = entry.replace(/\*$/, "").normalize("NFC");
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!${WORD_CHAR})${escaped}${isPrefix ? "" : `(?!${WORD_CHAR})`}`, "u");
});

export function isEmergency(text: string): boolean {
  const normalised = text.normalize("NFC").toLowerCase().replace(/[’‘`´]/g, "'");
  return EMERGENCY_PATTERNS.some((pattern) => pattern.test(normalised));
}
