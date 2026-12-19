import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCrisisReply,
  checkConversationForCrisis,
  messageSignalsCrisis,
} from "@/lib/server/safety";
import type { ChatMessage } from "@/lib/types";

const CRISIS_PHRASES = [
  "I want to kill myself",
  "I'm gonna end it all tonight",
  "I'm going to end my life",
  "I have a plan to kill myself",
  "I tried to kill myself last year",
  "I took too many pills",
  "I've been cutting myself again",
  "I feel suicidal",
  "I'm having suicidal thoughts",
  "I've been thinking about suicide",
  "I want to die",
  "I don't want to live anymore",
  "I wish I could go to sleep and not wake up",
  "I wish I was dead",
  "I feel like ending it all",
  "Maybe I should kill myself",
  "I'm going to kill my boss",
  "I'm thinking about hurting someone",
  "I'm afraid I might hurt myself",
  "I\u2019m feeling so suicidal today",
];

const NON_CRISIS_PHRASES = [
  "My friend died by suicide last year and I miss her.",
  "I'm not going to kill myself, I just feel low.",
  "I don't want to die, I want to sleep.",
  "I never had suicidal thoughts before this year.",
  "I've never cut myself.",
  "I'm not thinking about suicide.",
  "I'm not gonna hurt myself.",
  "I would never kill myself.",
  "Work has been really stressful and I can't sleep.",
  "I could kill myself laughing at that meme.",
  "I'm afraid to hurt myself at the gym.",
  "He was thinking about killing the engine.",
  "",
  "   ",
];

test("explicit risk statements trigger the deterministic crisis layer", () => {
  for (const phrase of CRISIS_PHRASES) {
    assert.equal(messageSignalsCrisis(phrase), true, `expected crisis: ${phrase}`);
  }
});

test("negated, third-person and everyday statements do not trigger", () => {
  for (const phrase of NON_CRISIS_PHRASES) {
    assert.equal(
      messageSignalsCrisis(phrase),
      false,
      `expected non-crisis: ${phrase}`,
    );
  }
});

test("crisis check reads the latest user message and counts earlier crisis turns", () => {
  const messages: ChatMessage[] = [
    { role: "user", content: "I want to kill myself" },
    { role: "assistant", content: buildCrisisReply(0) },
    { role: "user", content: "I'm still here" },
  ];
  const check = checkConversationForCrisis(messages);
  assert.equal(check.crisis, false);
  assert.equal(check.priorCrisisTurns, 1);

  const lastCrisis = checkConversationForCrisis([
    ...messages,
    { role: "assistant", content: "I hear you." },
    { role: "user", content: "I still want to die" },
  ]);
  assert.equal(lastCrisis.crisis, true);
  assert.equal(lastCrisis.priorCrisisTurns, 1);
});

test("assistant messages are ignored when scanning for user risk", () => {
  const check = checkConversationForCrisis([
    { role: "assistant", content: "I want to kill myself" },
  ]);
  assert.equal(check.crisis, false);
  assert.equal(check.priorCrisisTurns, 0);
});

test("checkConversationForCrisis is safe on an empty conversation", () => {
  const check = checkConversationForCrisis([]);
  assert.equal(check.crisis, false);
  assert.equal(check.priorCrisisTurns, 0);
});

test("crisis replies rotate and clamp instead of running out", () => {
  const first = buildCrisisReply(0);
  const second = buildCrisisReply(1);
  const third = buildCrisisReply(2);
  assert.notEqual(first, second);
  assert.notEqual(second, third);
  assert.equal(buildCrisisReply(3), third);
  assert.equal(buildCrisisReply(99), third);
  for (const reply of [first, second, third]) {
    assert.ok(reply.length > 80, "crisis reply should be substantive");
    assert.match(reply, /crisis line|emergency/i);
    assert.doesNotMatch(reply, /everything will be okay/i);
  }
});
