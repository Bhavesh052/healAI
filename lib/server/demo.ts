import type { ChatMessage } from "@/lib/types";

/**
 * Scripted fallback used ONLY when no AI provider key is configured.
 * It exists so the voice loop and safety flow can be tried without keys.
 * The UI labels it clearly as Demo mode. It is not a language model and does
 * not claim to be therapy.
 */
interface Topic {
  re: RegExp;
  replies: string[];
}

const TOPICS: Topic[] = [
  {
    re: /\b(?:sleep|insomnia|awake|restless|can'?t sleep|nightmare|tired|exhausted)\b/i,
    replies: [
      "It sounds like rest has been hard to find. What's the first thing that tends to run through your mind when you try to settle?",
      "When sleep is broken, everything else can feel heavier. Is there anything that has helped you feel even a little calmer at night?",
    ],
  },
  {
    re: /\b(?:anxious|anxiety|panic|worried|worry|overthink|overthinking|nervous|scared|fear|racing thoughts)\b/i,
    replies: [
      "It sounds like your mind has been working overtime. What's the thought that keeps coming back the most?",
      "Anxiety can make every small thing feel urgent. If you had to separate what you can control from what you can't, what would be on each side?",
      "That sounds exhausting. Would it help to slow down for a moment and notice where you're holding the tension in your body?",
    ],
  },
  {
    re: /\b(?:sad|low|depressed|depression|empty|crying|cry|hopeless|numb|worthless|heavy)\b/i,
    replies: [
      "I hear that things have felt heavy. When did you first notice this weight settling in?",
      "That sounds really draining. What has been the hardest part of getting through an ordinary day lately?",
      "You've been carrying a lot on your own. What would feel like one small, kind thing you could do for yourself today?",
    ],
  },
  {
    re: /\b(?:work|job|boss|office|deadline|exam|study|college|school|burnout|career|interview|assignment)\b/i,
    replies: [
      "It sounds like the pressure around work or study has been sitting with you for a while. If you had to name the heaviest part of it, what would that be?",
      "That sounds like a lot to hold at once. What would make the next hour or two feel a little more manageable?",
    ],
  },
  {
    re: /\b(?:relationship|breakup|broke up|boyfriend|girlfriend|partner|husband|wife|marriage|family|mother|father|mom|dad|parents|friend|lonely|alone)\b/i,
    replies: [
      "That sounds painful, especially when the person involved matters to you. What do you wish they understood?",
      "Feeling unseen by someone close can hurt deeply. What part of this are you carrying on your own right now?",
    ],
  },
  {
    re: /\b(?:angry|anger|frustrated|frustrating|annoyed|unfair|resent|resentment|irritated)\b/i,
    replies: [
      "It sounds like something important to you has been crossed. What part of it feels most unfair?",
      "Anger often points to something we care about. If the anger could speak plainly, what would it be asking for?",
    ],
  },
  {
    re: /\b(?:grief|grieving|loss|lost|died|death|passed away|funeral|miss)\b/i,
    replies: [
      "I'm sorry. Loss can leave a shape that doesn't easily go away. What do you miss most about what you've lost?",
      "There's no tidy timeline for grief. What has been hardest about the days since it happened?",
    ],
  },
  {
    re: /\b(?:decision|decide|choice|confused|stuck|torn|should i)\b/i,
    replies: [
      "It sounds like you're caught between options. What matters most to you in this decision, even if it's hard to name?",
      "Being stuck can be its own kind of tired. What would the smaller, next step look like, rather than the whole decision?",
    ],
  },
];

const GENERIC_REPLIES = [
  "I hear you. That sounds like a lot to carry. What part of it is weighing on you most right now?",
  "You've been sitting with something difficult. If you had to put the feeling into one word, what would it be?",
  "That makes sense. What do you need most in this moment: to let it out, to make sense of it, or to find one small next step?",
  "Thank you for saying that out loud. What would feel like a small, kind thing you could do for yourself today?",
];

const CLOSING_RE =
  /^(?:thanks|thank you|thanks a lot|ok(?:ay)? thanks|bye|goodbye|that'?s all|i'?m done|i feel better|gotta go|talk later)\b/i;

export function buildDemoReply(messages: ChatMessage[]): string {
  const userMessages = messages.filter((m) => m.role === "user");
  const last = userMessages.at(-1)?.content.trim() ?? "";
  const previousAssistantTurns = messages.filter(
    (m) => m.role === "assistant",
  ).length;
  const userTurns = userMessages.length;

  if (
    CLOSING_RE.test(last) ||
    (userTurns > 1 && /\b(?:thank you|thanks|bye|goodbye)\b/i.test(last))
  ) {
    return "Thank you for talking with me today. Be gentle with yourself, and reach out to someone you trust if the weight comes back.";
  }

  for (const topic of TOPICS) {
    if (topic.re.test(last)) {
      const index = Math.max(0, userTurns - 1) % topic.replies.length;
      return topic.replies[(index + previousAssistantTurns) % topic.replies.length];
    }
  }

  return GENERIC_REPLIES[
    Math.max(0, userTurns - 1) % GENERIC_REPLIES.length
  ];
}
