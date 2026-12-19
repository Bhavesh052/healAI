import test from "node:test";
import assert from "node:assert/strict";
import {
  pickEnglishVoice,
  splitForSpeech,
  stripForSpeech,
} from "@/lib/voice";
import { isMeaningfulTranscript } from "@/hooks/useVoiceCall";

function fakeVoice(name: string, lang: string): SpeechSynthesisVoice {
  return {
    name,
    lang,
    default: false,
    localService: true,
    voiceURI: name,
  } as SpeechSynthesisVoice;
}

test("stripForSpeech removes markup and emoji before speaking", () => {
  assert.equal(stripForSpeech("**Hello** _there_ 👋"), "Hello there");
  assert.equal(
    stripForSpeech(`${"<thi"}nk>secret${"</thi"}nk> Hi there, I hear you.`),
    "Hi there, I hear you.",
  );
  assert.equal(stripForSpeech("   "), "");
});

test("splitForSpeech keeps short replies as one utterance", () => {
  assert.deepEqual(splitForSpeech("I hear you. Tell me more."), [
    "I hear you. Tell me more.",
  ]);
  assert.deepEqual(splitForSpeech("   "), []);
});

test("splitForSpeech respects the length limit and keeps every word", () => {
  const sentence =
    "That sounds like a great deal to carry on your own, and I want to make sure I understand what feels heaviest right now.";
  const text = Array.from({ length: 6 }, () => sentence).join(" ");
  const chunks = splitForSpeech(text, 120);

  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 120, `chunk too long: ${chunk.length}`);
    assert.ok(chunk.length > 0);
  }
  assert.equal(chunks.join(" ").replace(/\s+/g, " "), text.replace(/\s+/g, " "));
});

test("splitForSpeech hard-splits a single unpunctuated run", () => {
  const text = "word ".repeat(120).trim();
  const chunks = splitForSpeech(text, 100);
  assert.ok(chunks.length >= 5);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 100);
  }
  assert.equal(chunks.join(" "), text);
});

test("pickEnglishVoice prefers calm English voices and falls back sensibly", () => {
  const mixed = [
    fakeVoice("Daniel", "en-GB"),
    fakeVoice("Google US English", "en-US"),
    fakeVoice("Thomas", "fr-FR"),
  ];
  assert.equal(pickEnglishVoice(mixed)?.name, "Google US English");

  const regional = [fakeVoice("Moira", "en-IE"), fakeVoice("Thomas", "fr-FR")];
  assert.equal(pickEnglishVoice(regional)?.name, "Moira");

  const onlyFrench = [fakeVoice("Thomas", "fr-FR")];
  assert.equal(pickEnglishVoice(onlyFrench)?.name, "Thomas");

  assert.equal(pickEnglishVoice([]), null);
});

test("isMeaningfulTranscript ignores silence, filler and punctuation noise", () => {
  assert.equal(isMeaningfulTranscript(""), false);
  assert.equal(isMeaningfulTranscript("   ...  "), false);
  assert.equal(isMeaningfulTranscript("um"), false);
  assert.equal(isMeaningfulTranscript("um, uh, hmm"), false);
  assert.equal(isMeaningfulTranscript("a"), false);
  assert.equal(isMeaningfulTranscript("I feel low today"), true);
  assert.equal(isMeaningfulTranscript("okay"), true);
  assert.equal(isMeaningfulTranscript("uh, I can't sleep"), true);
});
