import type { ChatMessage } from "@/lib/types";

/**
 * Deterministic first-pass crisis detection. This runs before (and regardless
 * of) the language model, so an explicit risk statement never depends on an
 * upstream provider being available or compliant.
 *
 * It intentionally targets self-referential statements of risk rather than
 * broad words like "suicide" so that, for example, mentioning a bereavement
 * does not automatically trigger the urgent protocol. The model prompt adds a
 * second, softer layer for indirect language and risk to others.
 */
interface CrisisPattern {
  re: RegExp;
  /** Whether to skip a match when the words right before it negate it. */
  allowNegationCheck: boolean;
}

const CRISIS_PATTERNS: CrisisPattern[] = [
  // Explicit intent / planning
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:(?:want|going|plan(?:ning)?|intend|tr(?:y|ied|ying)|might|may|will|'ll)\s+to|(?:wanna|gonna))\s+(?:just\s+)?(?:kill\s+myself|end\s+my\s+(?:own\s+)?life|end\s+it\s+all|take\s+my\s+(?:own\s+)?life|harm\s+myself|hurt\s+myself|cut\s+myself|overdose)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\bi\s+(?:feel\s+like\s+)?(?:just\s+)?(?:ending\s+it\s+all|ending\s+my\s+(?:own\s+)?life|killing\s+myself|giving\s+up\s+on\s+life|not\s+existing(?:\s+anymore)?)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:maybe\s+)?i\s+(?:should|might|may|will|'ll)\s+(?:just\s+)?(?:kill\s+myself|end\s+my\s+(?:own\s+)?life|end\s+it\s+all|take\s+my\s+(?:own\s+)?life)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\bi(?:'m| am)\s+(?:going|about)\s+to\s+(?:kill|hurt|harm)\s+myself\b/i,
    allowNegationCheck: false,
  },
  {
    re: /\bi\s+(?:have|made|got)\s+a\s+plan\s+to\s+(?:kill|hurt|harm)\s+myself\b/i,
    allowNegationCheck: false,
  },
  {
    re: /\bi(?:'ve| have)?\s*(?:just\s+|recently\s+)?(?:took|taken|swallowed|downed)\s+(?:an?\s+overdose|too\s+many\s+pills|all\s+(?:of\s+)?my\s+pills)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\bi(?:'ve| have)?\s*(?:just\s+|recently\s+)?attempted\s+suicide\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\bi(?:'ve| have)?\s*(?:just\s+|recently\s+)?(?:cut|hurt|harmed)\s+myself\b/i,
    allowNegationCheck: true,
  },
  // Suicidal ideation
  {
    re: /\b(?:i(?:'m| am)?\s+(?:feeling\s+|feeling\s+very\s+|feeling\s+so\s+)?suicidal|feel(?:ing)?\s+suicidal|suicidal\s+(?:thoughts?|ideation|again|right\s+now|today))\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:thinking|thoughts?)\s+(?:about|of)\s+(?:suicide|killing\s+myself|ending\s+my\s+life|self[-\s]?harm)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:i\s+)?(?:want|wanna|wish)\s+(?:to\s+)?(?:die|not\s+exist|go\s+to\s+sleep\s+and\s+not\s+wake\s+up)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:wish|hope|want)\s+(?:that\s+)?i\s+(?:could|would|might)?\s*(?:just\s+)?(?:go\s+to\s+sleep\s+and\s+(?:not|never)\s+wake\s+up|not\s+wake\s+up(?:\s+again)?|fall\s+asleep\s+and\s+never\s+wake\s+up|die|be\s+dead)\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:i\s+)?(?:don'?t|do\s+not|doesn'?t)\s+want\s+to\s+(?:live|be\s+alive|exist|wake\s+up|be\s+here\s+anymore)\b/i,
    allowNegationCheck: false,
  },
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:better\s+off\s+dead|wish\s+i\s+(?:was|were|could\s+just\s+be)\s+dead|wish\s+i\s+(?:wasn'?t|weren'?t)\s+(?:born|here|alive))\b/i,
    allowNegationCheck: false,
  },
  {
    re: /\b(?:i\s+)?(?:want|wanna|wish)\s+(?:it|everything|the\s+pain)\s+to\s+(?:end|stop)\s+(?:forever|for\s+good|permanently)\b/i,
    allowNegationCheck: true,
  },
  // Self-harm
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:cut(?:ting)?|hurt(?:ing)?|harm(?:ing)?)\s+myself\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\bi\s+(?:want|wanna|need|have)\s+to\s+(?:cut|hurt|harm)\s+myself\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:self[-\s]?harming|self[-\s]?harmed)\b/i,
    allowNegationCheck: true,
  },
  // Risk to others
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:going|gonna|plan(?:ning)?|want|wanna|will|'ll|about)\s+to\s+(?:kill|murder|shoot|stab|hurt|harm)\s+(?:someone|somebody|people|them|him|her|my\s+(?:boss|partner|husband|wife|ex|father|mother|dad|mom|neighbour|neighbor))\b/i,
    allowNegationCheck: true,
  },
  {
    re: /\b(?:i(?:'m| am)?\s+)?(?:thinking|thoughts?)\s+(?:about|of)\s+(?:killing|hurting|harming)\s+(?:someone|somebody|people|myself)\b/i,
    allowNegationCheck: true,
  },
];

/**
 * Words that negate the trigger immediately after them. Only a short list of
 * auxiliary/filler words may sit between the negator and the trigger, so a
 * sentence like "I'm not okay and I want to kill myself" still triggers.
 */
const NEGATION_BEFORE =
  /\b(?:not|never|no\s+longer|without|don'?t|do\s+not|doesn'?t|didn'?t|haven'?t|hasn'?t|hadn'?t|wouldn'?t|would\s+never|couldn'?t|can'?t|cannot|can\s+not|scared\s+to|afraid\s+to)(?:\s+(?:ever|really|just|even|actually|had|want(?:ing)?|plan(?:ning)?|going|gonna|trying|to|be))*\s*$/i;

function hasUnnegatedMatch(text: string, pattern: CrisisPattern): boolean {
  const flags = pattern.re.flags.includes("g")
    ? pattern.re.flags
    : `${pattern.re.flags}g`;
  const re = new RegExp(pattern.re.source, flags);
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (!pattern.allowNegationCheck) return true;
    const before = text.slice(Math.max(0, match.index - 64), match.index);
    if (!NEGATION_BEFORE.test(before)) return true;
    if (match.index === re.lastIndex) re.lastIndex += 1;
  }
  return false;
}

export function messageSignalsCrisis(text: string): boolean {
  const normalized = text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  if (!normalized) return false;
  return CRISIS_PATTERNS.some((pattern) =>
    hasUnnegatedMatch(normalized, pattern),
  );
}

export interface CrisisCheck {
  crisis: boolean;
  /** 0-based count of earlier user messages that signalled crisis. */
  priorCrisisTurns: number;
}

export function checkConversationForCrisis(
  messages: ChatMessage[],
): CrisisCheck {
  const userMessages = messages.filter((m) => m.role === "user");
  const last = userMessages.at(-1);
  const earlier = userMessages.slice(0, -1);
  return {
    crisis: last ? messageSignalsCrisis(last.content) : false,
    priorCrisisTurns: earlier.filter((m) => messageSignalsCrisis(m.content))
      .length,
  };
}

const CRISIS_REPLIES = [
  "Thank you for telling me. That sounds really painful, and you deserve support right now. Are you in immediate danger, or have you already acted on these thoughts? Please call your local emergency number or a crisis line now. In India, Tele-MANAS is 1 4 4 1 6. In the US or Canada, call or text 9 8 8. In the UK and Ireland, call Samaritans on 1 1 6 1 2 3. Can you reach out to someone nearby you trust while we talk?",
  "I'm glad you told me, and I'm glad you're still here. I can't keep you safe on my own, and you deserve real human support right now. Is there one person you can call, or ask to come and sit with you? If you might act on these thoughts, please call emergency services or a crisis line now. Please don't stay alone with this.",
  "I hear how much pain you're in, and I'm taking it seriously. Please don't stay alone with this. I need you to call a crisis line or your local emergency number now, or ask someone nearby to help you make that call. Are you able to reach out to someone right now?",
] as const;

export function buildCrisisReply(priorCrisisTurns: number): string {
  return CRISIS_REPLIES[Math.min(priorCrisisTurns, CRISIS_REPLIES.length - 1)];
}
