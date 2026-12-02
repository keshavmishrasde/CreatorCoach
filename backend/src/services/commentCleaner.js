const HAS_CONTENT = /[\p{L}\p{N}]/u; // koi bhi bhasha ka letter/number (Hindi bhi)
const URL_RE = /(https?:\/\/|www\.|t\.me\/|bit\.ly)/i;
const SPAM_RE =
  /(sub(scribe)?\s*(to|for)?\s*(my|me)|sub4sub|check\s*(out)?\s*my|follow\s*me|whatsapp|telegram|dm\s*me|giveaway|free\s*(gift|money)|earn\s*\$?\d+|click\s*(the\s*)?link|promo\s*code)/i;
const REPEAT_RE = /(.)\1{7,}/u; // "aaaaaaaa", "!!!!!!!!"
const ASK_RE =
  /(\?|\b(please|plz|can you|could you|how|why|what|tutorial|explain|show|video on|make a video|kaise|kaisa|kya|kyun|banao|batao)\b)/i;

const MIN_LENGTH = 8;

// "Great video!!" aur "great video" ko same maanna ke liye
const keyOf = (t) =>
  t
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function cleanComments(raw, { max = 100 } = {}) {
  const removed = {
    empty: 0,
    tooShort: 0,
    spam: 0,
    duplicate: 0,
    overLimit: 0,
  };
  const seen = new Map(); // key -> comment (jis ke likes zyada)

  for (const c of raw) {
    const text = String(c.text || "")
      .replace(/\s+/g, " ")
      .trim();

    if (!text || !HAS_CONTENT.test(text)) {
      removed.empty++;
      continue;
    } // emoji-only bhi yahin
    if (text.length < MIN_LENGTH) {
      removed.tooShort++;
      continue;
    }
    if (
      URL_RE.test(text) ||
      SPAM_RE.test(text) ||
      REPEAT_RE.test(text) ||
      (text.match(/@\w+/g) || []).length >= 3
    ) {
      removed.spam++;
      continue;
    }

    const key = keyOf(text);
    const prev = seen.get(key);
    if (prev) {
      removed.duplicate++;
      if ((c.likes || 0) > prev.likes) prev.likes = c.likes || 0;
      continue;
    }
    seen.set(key, { ...c, text, likes: c.likes || 0 });
  }

  // Score: likes + sawal/request ka bonus + thoda lamba comment zyada kaam ka
  const score = (c) =>
    c.likes +
    (ASK_RE.test(c.text) ? 5 : 0) +
    Math.min(c.text.length, 200) / 100;
  const sorted = [...seen.values()].sort((a, b) => score(b) - score(a));

  removed.overLimit = Math.max(0, sorted.length - max);
  const comments = sorted.slice(0, max);

  return {
    comments,
    summary: { received: raw.length, kept: comments.length, removed },
  };
}

module.exports = { cleanComments };
