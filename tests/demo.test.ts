import test from "node:test";
import assert from "node:assert/strict";
import { buildDemoReply } from "@/lib/server/demo";
import type { ChatMessage } from "@/lib/types";

function conversation(...turns: Array<[ChatMessage["role"], string]>): ChatMessage[] {
  return turns.map(([role, content]) => ({ role, content }));
}

test("demo replies reflect the topic the person raised", () => {
  const sleep = buildDemoReply(conversation(["user", "I can't sleep at all lately"]));
  assert.match(sleep, /rest|sleep|night/i);

  const work = buildDemoReply(
    conversation(["user", "My boss keeps piling on deadlines"]),
  );
  assert.match(work, /work|study|pressure|heaviest/i);

  const grief = buildDemoReply(
    conversation(["user", "My grandfather passed away last month"]),
  );
  assert.match(grief, /loss|miss|grief|hardest/i);
});

test("demo replies vary across turns and never repeat the same line back to back", () => {
  const first = buildDemoReply(conversation(["user", "I feel so anxious"]));
  const second = buildDemoReply(
    conversation(
      ["user", "I feel so anxious"],
      ["assistant", first],
      ["user", "My chest is tight and I keep overthinking"],
    ),
  );
  assert.notEqual(first, second);
});

test("demo mode closes warmly when the person says goodbye", () => {
  const reply = buildDemoReply(
    conversation(
      ["user", "I had a hard week"],
      ["assistant", "That sounds heavy. What part of it is weighing on you most?"],
      ["user", "Thanks, that's all for today"],
    ),
  );
  assert.match(reply, /thank you for talking/i);
  assert.match(reply, /gentle with yourself/i);
});

test("demo replies fall back to a gentle generic prompt for unfamiliar topics", () => {
  const reply = buildDemoReply(
    conversation(["user", "The weather has been unusual this week"]),
  );
  assert.match(reply, /what part of it|one word|what do you need|small, kind thing/i);
});

test("every demo reply is plain text suitable for speech", () => {
  const inputs = [
    "I'm anxious",
    "I'm sad",
    "Work is too much",
    "My partner and I broke up",
    "I'm so angry",
    "I'm grieving",
    "I can't decide what to do",
    "thanks",
    "random words",
  ];
  for (const input of inputs) {
    const reply = buildDemoReply(conversation(["user", input]));
    assert.ok(reply.length > 20 && reply.length < 400, input);
    assert.doesNotMatch(reply, /[*#_`<>[\]{}]/, input);
  }
});
