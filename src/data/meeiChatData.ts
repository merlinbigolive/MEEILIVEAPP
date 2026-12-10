export interface LanguageOption {
  name: string;
  native: string;
  flag: string;
  region: string;
}

export const CHAT_LANGUAGES: Record<string, LanguageOption> = {
  en: { name: 'English', native: 'English', flag: '🇺🇸', region: 'World' },
  hi: { name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳', region: 'India' },
  hinglish: { name: 'Hinglish', native: 'Roman Hindi', flag: '🇮🇳', region: 'India' },
  bn: { name: 'Bengali', native: 'বাংলা', flag: '🇧🇩', region: 'India / BD' },
  mr: { name: 'Marathi', native: 'मराठी', flag: '🇮🇳', region: 'India' },
  te: { name: 'Telugu', native: 'తెలుగు', flag: '🇮🇳', region: 'India' },
  ta: { name: 'Tamil', native: 'தமிழ்', flag: '🇮🇳', region: 'India' },
  gu: { name: 'Gujarati', native: 'ગુજરાતી', flag: '🇮🇳', region: 'India' },
  kn: { name: 'Kannada', native: 'ಕನ್ನಡ', flag: '🇮🇳', region: 'India' },
  ml: { name: 'Malayalam', native: 'മലയാളം', flag: '🇮🇳', region: 'India' },
  pa: { name: 'Punjabi', native: 'ਪੰਜਾਬੀ', flag: '🇮🇳', region: 'India' },
  ur: { name: 'Urdu', native: 'اردو', flag: '🇵🇰', region: 'South Asia' },
  or: { name: 'Odia', native: 'ଓଡ଼ିଆ', flag: '🇮🇳', region: 'India' },
  as: { name: 'Assamese', native: 'অসমীয়া', flag: '🇮🇳', region: 'India' },
  ne: { name: 'Nepali', native: 'नेपाली', flag: '🇳🇵', region: 'South Asia' },
  si: { name: 'Sinhala', native: 'සිංහල', flag: '🇱🇰', region: 'South Asia' },
  es: { name: 'Spanish', native: 'Español', flag: '🇪🇸', region: 'World' },
  fr: { name: 'French', native: 'Français', flag: '🇫🇷', region: 'World' },
  de: { name: 'German', native: 'Deutsch', flag: '🇩🇪', region: 'World' },
  it: { name: 'Italian', native: 'Italiano', flag: '🇮🇹', region: 'World' },
  pt: { name: 'Portuguese', native: 'Português', flag: '🇵🇹', region: 'World' },
  ru: { name: 'Russian', native: 'Русский', flag: '🇷🇺', region: 'World' },
  uk: { name: 'Ukrainian', native: 'Українська', flag: '🇺🇦', region: 'World' },
  ja: { name: 'Japanese', native: '日本語', flag: '🇯🇵', region: 'World' },
  ko: { name: 'Korean', native: '한국어', flag: '🇰🇷', region: 'World' },
  zh: { name: 'Mandarin Chinese', native: '简体中文', flag: '🇨🇳', region: 'World' },
  yue: { name: 'Cantonese', native: '廣東話', flag: '🇭🇰', region: 'World' },
  ar: { name: 'Arabic', native: 'العربية', flag: '🇸🇦', region: 'World' },
  tr: { name: 'Turkish', native: 'Türkçe', flag: '🇹🇷', region: 'World' },
  id: { name: 'Indonesian', native: 'Bahasa Indonesia', flag: '🇮🇩', region: 'World' },
  ms: { name: 'Malay', native: 'Bahasa Melayu', flag: '🇲🇾', region: 'World' },
  vi: { name: 'Vietnamese', native: 'Tiếng Việt', flag: '🇻🇳', region: 'World' },
  th: { name: 'Thai', native: 'ไทย', flag: '🇹🇭', region: 'World' },
  nl: { name: 'Dutch', native: 'Nederlands', flag: '🇳🇱', region: 'World' },
  pl: { name: 'Polish', native: 'Polski', flag: '🇵🇱', region: 'World' },
  sv: { name: 'Swedish', native: 'Svenska', flag: '🇸🇪', region: 'World' },
  el: { name: 'Greek', native: 'Ελληνικά', flag: '🇬🇷', region: 'World' },
  he: { name: 'Hebrew', native: 'עברית', flag: '🇮🇱', region: 'World' },
  fa: { name: 'Persian', native: 'فارسی', flag: '🇮🇷', region: 'World' },
  sw: { name: 'Swahili', native: 'Kiswahili', flag: '🇰🇪', region: 'World' },
  fil: { name: 'Filipino', native: 'Tagalog', flag: '🇵🇭', region: 'World' },
};

const TRANSLATION_BANK: Record<string, Record<string, string>> = {
  'Do you want to grab coffee this weekend?': {
    en: 'Do you want to grab coffee this weekend?',
    hi: 'क्या आप इस वीकेंड कॉफी पीना चाहेंगे?',
    hinglish: 'Kya aap is weekend coffee peena chahoge?',
    bn: 'আপনি কি এই সপ্তাহান্তে কফি খেতে চান?',
    mr: 'तुम्हाला या वीकेंडला कॉफी प्यायला आवडेल का?',
    te: 'ఈ వీకెండ్ కాఫీ తాగుదామా?',
    ta: 'இந்த வார இறுதியில் காபி குடிக்கலாமா?',
    gu: 'શું તમે આ વીકેન્ડમાં કોફી પીવા માંગો છો?',
    es: '¿Quieres tomar un café este fin de semana?',
    fr: 'Tu veux prendre un café ce week-end ?',
    de: 'Möchtest du dieses Wochenende einen Kaffee trinken gehen?',
    ja: '今週末、一緒にコーヒーを飲みませんか？',
    ar: 'هل ترغب في تناول القهوة في نهاية هذا الأسبوع؟',
  },
  'Hey! Are you free later this week?': {
    en: 'Hey! Are you free later this week?',
    hi: 'अरे! क्या आप इस हफ्ते बाद में फ्री हैं?',
    hinglish: 'Hey! Kya aap is week baad mein free ho?',
    es: '¡Hola! ¿Estás libre más tarde esta semana?',
    fr: 'Salut ! Tu es libre plus tard cette semaine ?',
    ja: 'ねえ！今週の後半は空いていますか？',
  },
  'Yeah, Saturday morning works great for me!': {
    en: 'Yeah, Saturday morning works great for me!',
    hi: 'हाँ, शनिवार की सुबह मेरे लिए बिल्कुल सही रहेगी!',
    hinglish: 'Haan, Saturday subah mere liye bilkul perfect rahegi!',
    es: '¡Sí, el sábado por la mañana me viene genial!',
    fr: 'Oui, samedi matin me convient parfaitement !',
  },
  '¡Hola! ¿Cómo va el proyecto en MEEi?': {
    en: 'Hello! How is the project going on MEEi?',
    hi: 'नमस्ते! MEEi पर प्रोजेक्ट कैसा चल रहा है?',
    hinglish: 'Hello! MEEi par project kaisa chal raha hai?',
    es: '¡Hola! ¿Cómo va el proyecto en MEEi?',
  },
};

export function translateChatText(text: string, langCode: string): string {
  if (TRANSLATION_BANK[text] && TRANSLATION_BANK[text][langCode]) {
    return TRANSLATION_BANK[text][langCode];
  }

  const info = CHAT_LANGUAGES[langCode] || {
    name: langCode.toUpperCase(),
    native: langCode,
    flag: '🌐',
  };

  if (langCode === 'hinglish') {
    const romanized = text
      .replace(/\bhello\b|\bhi\b|\bhey\b/gi, 'Hey')
      .replace(/\bhow are you\b/gi, 'aap kaise ho')
      .replace(/\bgood morning\b/gi, 'suprabhat')
      .replace(/\bthank you\b|\bthanks\b/gi, 'dhanyavaad')
      .replace(/\byes\b/gi, 'haan')
      .replace(/\bno\b/gi, 'nahi')
      .replace(/\bplease\b/gi, 'kripya')
      .replace(/\bcall me\b/gi, 'mujhe call karo');
    return `${info.flag} [Hinglish]: ${romanized}`;
  }

  if (langCode === 'hi') {
    let converted = text;
    let matched = false;
    const replacements: Array<[RegExp, string]> = [
      [/\bhello\b|\bhi\b|\bhey\b/gi, 'नमस्ते'],
      [/\bhow are you\b/gi, 'आप कैसे हैं'],
      [/\bgood morning\b/gi, 'सुप्रभात'],
      [/\bthank you\b|\bthanks\b/gi, 'धन्यवाद'],
      [/\bok\b|\bokay\b/gi, 'ठीक है'],
      [/\byes\b/gi, 'हाँ'],
      [/\bno\b/gi, 'नहीं'],
      [/\blove\b/gi, 'प्यार'],
      [/\bcall me\b/gi, 'मुझे कॉल करें'],
    ];
    replacements.forEach(([pattern, rep]) => {
      if (pattern.test(converted)) {
        converted = converted.replace(pattern, rep);
        matched = true;
      }
    });
    return matched ? converted : `${info.flag} [हिन्दी]: "${text}"`;
  }

  return `${info.flag} [${info.name} · ${info.native}]: "${text}"`;
}

export const CHOTE_EMOJI_LIST = [
  '😂', '❤️', '🔥', '😍', '🙌', '🥳', '😎',
  '☕', '✨', '👍', '🥺', '🤩', '💯', '🚀',
  '🎉', '🤗', '😇', '🫶', '🎶', '🌟', '👋',
];

export type StickerCategoryKey = 'funny' | 'love' | 'hype' | 'reactions';

export interface BigStickerItem {
  emoji: string;
  label: string;
  anim: string;
}

export const BIG_STICKER_CATEGORIES: Record<StickerCategoryKey, BigStickerItem[]> = {
  funny: [
    { emoji: '🤣', label: 'ROFL', anim: 'anim-sticker-wobble' },
    { emoji: '🤪', label: 'Goofy', anim: 'anim-sticker-shake' },
    { emoji: '🤡', label: 'Clown', anim: 'anim-sticker-bounce' },
    { emoji: '👹', label: 'Goblin', anim: 'anim-sticker-shake' },
    { emoji: '🙄', label: 'Drama', anim: 'anim-sticker-wobble' },
    { emoji: '🫠', label: 'Melting', anim: 'anim-sticker-float' },
    { emoji: '🥴', label: 'Dizzy', anim: 'anim-sticker-spin' },
    { emoji: '👻', label: 'Boo!', anim: 'anim-sticker-float' },
    { emoji: '🐒', label: 'Monkey', anim: 'anim-sticker-bounce' },
    { emoji: '💩', label: 'Bruh', anim: 'anim-sticker-glow' },
  ],
  love: [
    { emoji: '😍', label: 'HeartEyes', anim: 'anim-sticker-glow' },
    { emoji: '😘', label: 'BlowKiss', anim: 'anim-sticker-bounce' },
    { emoji: '🤗', label: 'BigHug', anim: 'anim-sticker-float' },
    { emoji: '🫶', label: 'HeartHand', anim: 'anim-sticker-glow' },
    { emoji: '🥰', label: 'Adore', anim: 'anim-sticker-float' },
    { emoji: '✨', label: 'Sparkle', anim: 'anim-sticker-spin' },
    { emoji: '🥂', label: 'Cheers', anim: 'anim-sticker-wobble' },
    { emoji: '🌸', label: 'SoftVibe', anim: 'anim-sticker-float' },
  ],
  hype: [
    { emoji: '🔥', label: 'OnFire', anim: 'anim-sticker-glow' },
    { emoji: '👑', label: 'Royal', anim: 'anim-sticker-bounce' },
    { emoji: '🥳', label: 'Party', anim: 'anim-sticker-spin' },
    { emoji: '💪', label: 'Flex', anim: 'anim-sticker-shake' },
    { emoji: '🚀', label: 'BlastOff', anim: 'anim-sticker-bounce' },
    { emoji: '💯', label: '100%', anim: 'anim-sticker-glow' },
    { emoji: '🤩', label: 'StarStruck', anim: 'anim-sticker-spin' },
    { emoji: '⚡', label: 'Volt', anim: 'anim-sticker-shake' },
  ],
  reactions: [
    { emoji: '😱', label: 'OMG!', anim: 'anim-sticker-shake' },
    { emoji: '😭', label: 'Crying', anim: 'anim-sticker-wobble' },
    { emoji: '🤯', label: 'MindBlown', anim: 'anim-sticker-spin' },
    { emoji: '😴', label: 'Sleepy', anim: 'anim-sticker-float' },
    { emoji: '👏', label: 'Clap', anim: 'anim-sticker-bounce' },
    { emoji: '🫡', label: 'Salute', anim: 'anim-sticker-glow' },
    { emoji: '🤨', label: 'Sus?', anim: 'anim-sticker-wobble' },
    { emoji: '💀', label: 'Dead', anim: 'anim-sticker-bounce' },
  ],
};

export function getStickerAnimClass(emoji: string): string {
  for (const key of Object.keys(BIG_STICKER_CATEGORIES) as StickerCategoryKey[]) {
    const found = BIG_STICKER_CATEGORIES[key].find((item) => item.emoji === emoji);
    if (found) return found.anim;
  }
  return 'big-emoji-anim';
}

export function isPureEmojiMessage(str: string): boolean {
  const trimmed = str.trim();
  if (!trimmed) return false;
  const emojiRegex = /^(?:\p{Extended_Pictographic}|\uFE0F|\u200D){1,3}$/u;
  return emojiRegex.test(trimmed);
}

export interface ShowcaseMessageItem {
  id: string;
  type: 'text' | 'voice' | 'big-emoji' | 'attachment';
  sender: 'me' | 'them';
  text?: string;
  emoji?: string;
  duration?: string;
  seconds?: number;
  seed?: number;
  transcript?: string;
  bars?: number[];
  audioDataUrl?: string;
  kind?: 'photo' | 'png' | 'gif' | 'video' | 'pdf' | 'file';
  fileName?: string;
  meta?: string;
  mediaUrl?: string;
  simDurationSec?: number;
  oneView?: boolean;
  viewed?: boolean;
  deleted?: boolean;
  time: string;
}

export interface ShowcaseContact {
  id: string;
  shortName: string;
  fullName: string;
  avatar: string;
  videoFeed: string;
  storyImg: string;
  storyCaption: string;
  storyTime: string;
  online: boolean;
  lastTime: string;
  messages: ShowcaseMessageItem[];
}

export const STARTER_SHOWCASE_CONTACTS: ShowcaseContact[] = [
  {
    id: 'showcase_adison',
    shortName: 'Adison',
    fullName: 'Adison Lubin',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    videoFeed: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=85',
    storyImg: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
    storyCaption: 'Weekend coffee spot scouting ☕🌿',
    storyTime: '18m ago',
    online: true,
    lastTime: 'Just Now',
    messages: [
      { id: 'm1', type: 'text', sender: 'them', text: 'Hey! Are you free later this week?', time: '10:14 am' },
      { id: 'm2', type: 'text', sender: 'me', text: 'Yeah, Saturday morning works great for me!', time: '10:16 am' },
      {
        id: 'm3',
        type: 'voice',
        sender: 'them',
        duration: '0:06',
        seconds: 6,
        seed: 1,
        transcript: 'Tap once to select & hear weekend voice note',
        bars: [35, 65, 90, 50, 80, 100, 70, 45, 85, 60, 40, 75, 95, 55, 40, 65, 50, 30],
        time: '10:18 am',
      },
      { id: 'm4', type: 'text', sender: 'them', text: 'Do you want to grab coffee this weekend?', time: 'Just Now' },
    ],
  },
  {
    id: 'showcase_james',
    shortName: 'James',
    fullName: 'James Vetrovs',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    videoFeed: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=85',
    storyImg: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=600&q=80',
    storyCaption: 'Shipping the v2.0 mobile build 🚀',
    storyTime: '3h ago',
    online: true,
    lastTime: '3:24 pm',
    messages: [
      { id: 'j1', type: 'text', sender: 'them', text: '¡Hola! ¿Cómo va el proyecto en MEEi?', time: '3:18 pm' },
      { id: 'j2', type: 'big-emoji', sender: 'me', emoji: '🚀', time: '3:20 pm' },
      {
        id: 'j3',
        type: 'voice',
        sender: 'me',
        duration: '0:05',
        seconds: 5,
        seed: 2,
        transcript: 'Tap once to select & play voice note',
        bars: [45, 80, 60, 95, 70, 50, 85, 100, 65, 40, 75, 90, 55, 65, 45, 70, 40, 35],
        time: '3:22 pm',
      },
      { id: 'j4', type: 'text', sender: 'them', text: '👍 Let me know if you need anything', time: '3:24 pm' },
    ],
  },
  {
    id: 'showcase_ashlynn',
    shortName: 'Ashlynn',
    fullName: 'Ashlynn Mango',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
    videoFeed: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=85',
    storyImg: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=600&q=80',
    storyCaption: 'Minimalist workspace setup ✨',
    storyTime: '5h ago',
    online: true,
    lastTime: 'Yesterday',
    messages: [
      { id: 'a1', type: 'text', sender: 'them', text: "I'll be a little late, hope that's okay", time: 'Yesterday' },
      { id: 'a2', type: 'big-emoji', sender: 'them', emoji: '🫶', time: 'Yesterday' },
    ],
  },
  {
    id: 'showcase_charlie',
    shortName: 'Charlie',
    fullName: 'Charlie Madsen',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    videoFeed: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=85',
    storyImg: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=600&q=80',
    storyCaption: 'Late night studio synth session 🎹',
    storyTime: '1h ago',
    online: false,
    lastTime: 'Monday',
    messages: [
      {
        id: 'c1',
        type: 'voice',
        sender: 'them',
        duration: '0:07',
        seconds: 7,
        seed: 3,
        transcript: 'Tap once to hear synth voice note',
        bars: [30, 55, 85, 95, 60, 75, 100, 80, 50, 90, 70, 45, 85, 65, 50, 75, 45, 30],
        time: 'Monday',
      },
    ],
  },
];

export const ATTACHMENT_PRESETS: Record<
  'photo' | 'png' | 'gif' | 'video' | 'pdf' | 'file',
  { fileName: string; meta: string; mediaUrl?: string; simDurationSec?: number }
> = {
  photo: {
    fileName: 'Weekend_Vibe.jpg',
    meta: '2.4 MB · JPG',
    mediaUrl: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=700&q=85',
  },
  png: {
    fileName: 'MEEi_UI_Badge.png',
    meta: '1.1 MB · PNG',
    mediaUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=700&q=85',
  },
  gif: {
    fileName: 'Celebration_Loop.gif',
    meta: '1.8 MB · GIF',
    mediaUrl: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=700&q=85',
  },
  video: {
    fileName: 'MEEi_Clip_Once.mp4',
    meta: '5s · 6.2 MB · MP4',
    simDurationSec: 5,
  },
  pdf: {
    fileName: 'MEEi_Product_Deck.pdf',
    meta: '1.4 MB · PDF',
  },
  file: {
    fileName: 'Design_Tokens_v2.zip',
    meta: '4.8 MB · FILE',
  },
};
