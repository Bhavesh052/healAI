import type { Metadata } from "next";
import Link from "next/link";
import CrisisResources from "@/components/CrisisResources";
import ModeNote from "@/components/site/ModeNote";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import VoiceConsole from "@/components/site/VoiceConsole";
import WaveArt from "@/components/site/WaveArt";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const STEPS = [
  {
    title: "You speak.",
    body: "Open the call room and allow your microphone. Talk the way you would to a friend — a few sentences at a time. Tap Done speaking when you’ve finished a thought.",
  },
  {
    title: "HealAI answers.",
    body: "Your words go to an AI model that has been asked to listen first: reflect what you said, ask one question, and never diagnose or prescribe.",
  },
  {
    title: "You hear it.",
    body: "The reply is spoken aloud and kept short, usually a few sentences. If you’d rather read along, turn on captions. You can interrupt at any time.",
  },
  {
    title: "You end when ready.",
    body: "Stay as long as it helps. When you end the call, the room closes and the conversation is gone. There is no history to manage.",
  },
];

const TOPICS = [
  {
    title: "A week that won’t let go.",
    body: "Work, study, deadlines, or a boss who makes everything feel urgent.",
  },
  {
    title: "The same argument, on repeat.",
    body: "Something you said, something they said, and the version that keeps playing in your head.",
  },
  {
    title: "A heaviness you can’t name.",
    body: "You’re tired, flat, or numb, and you don’t know where to start.",
  },
  {
    title: "A loss you’re still carrying.",
    body: "Grief, a breakup, a friendship that faded, a version of your life you miss.",
  },
  {
    title: "A decision you keep circling.",
    body: "Two options, both with a cost, and no clear way to choose.",
  },
  {
    title: "A worry that shows up at night.",
    body: "Racing thoughts, a tight chest, sleep that doesn’t come.",
  },
];

const CAN_DO = [
  "Listen without rushing you to feel better.",
  "Reflect what you said so you can hear it clearly.",
  "Ask one useful question at a time.",
  "Walk through a grounding exercise or a small next step when you want one.",
  "Point you to real crisis lines when things get heavy.",
];

const CANT_DO = [
  "Diagnose a condition or tell you what you “have”.",
  "Prescribe, change, or advise on medication.",
  "Replace a therapist, doctor, or crisis service.",
  "Keep you safe or contact someone for you.",
  "Remember you between calls — there are no accounts or saved history.",
  "Guarantee that an AI reply will always be right or helpful.",
];

const DATA_FLOW = [
  {
    title: "Your microphone",
    body: "HealAI asks for microphone access when a call starts. The audio moves the voice orb and feeds speech recognition. HealAI’s own server never receives audio.",
  },
  {
    title: "Your browser transcribes",
    body: "Speech-to-text uses your browser’s built-in Web Speech API. In Chrome and Edge, audio may be processed by the browser maker’s speech service under its own terms, so check your browser if that matters to you.",
  },
  {
    title: "The server asks the AI model",
    body: "Only the text of the conversation is posted to HealAI’s /api/respond endpoint. If a provider key is set on the server, that text is sent to the provider — Groq, Google Gemini, or Mistral — to generate a reply. With no keys, HealAI answers with clearly labelled scripted demo replies and sends nothing to an AI provider.",
  },
  {
    title: "The reply is spoken",
    body: "The reply comes back as text, appears on screen only if you turn captions on, and is read aloud by your browser’s text-to-speech voice.",
  },
];

const FAQS = [
  {
    q: "Is HealAI therapy?",
    a: "No. HealAI is an AI companion that borrows everyday listening skills. It cannot diagnose, prescribe, or replace a therapist, and it will say so if you ask. If you’re struggling with your mental health, a qualified professional is the right next step.",
  },
  {
    q: "Do I need an account?",
    a: "No. There is no sign-up, no login, and no saved history. Open the call room, talk, and close the tab when you’re done.",
  },
  {
    q: "Which browsers work?",
    a: "Voice calls are built for recent desktop versions of Chrome and Edge, which support speech recognition and speech synthesis. Safari and Firefox may work partially or not at all, and phone browsers vary. If voice isn’t available, HealAI tells you before the call starts.",
  },
  {
    q: "Can I type instead?",
    a: "No. HealAI is voice only by design, so there’s no text box and no chat history. Captions can show what was said while they are switched on, but only as an accessibility aid.",
  },
  {
    q: "What is demo mode?",
    a: "When no AI provider key is set on the server, HealAI runs in demo mode. You can still try the whole voice flow, but replies are fixed scripts rather than an AI model, and the screen says so.",
  },
  {
    q: "Does it remember what I said?",
    a: "Not after the call. The conversation stays in your tab’s memory and is sent only as needed to generate each reply. Ending the call or closing the tab clears it. The Privacy section above has the honest details.",
  },
  {
    q: "What if I’m in crisis?",
    a: "HealAI is not an emergency service. If what you say suggests you may be at risk, it sets its usual reply aside, switches to a crisis-support response, and shows crisis lines on screen. Please contact local emergency services or a crisis line directly if you are in danger.",
  },
  {
    q: "Is it free?",
    a: "HealAI v1 has no payments or subscriptions. Live replies depend on the free-tier API keys the person running the server has configured; demo mode needs no keys at all.",
  },
  {
    q: "Does it speak other languages?",
    a: "Version 1 listens and replies in English only.",
  },
];

export default function HomePage() {
  return (
    <div className="site">
      <SiteHeader />

      <main id="main">
        {/* 1 — Opening */}
        <section className="hero" aria-labelledby="hero-title">
          <div className="shell heroGrid">
            <h1 id="hero-title" className="heroTitle">
              Say it out loud.
              <span>Someone is listening.</span>
            </h1>

            <p className="heroContext">
              HealAI is an AI voice companion for the things that are hard to
              say. Speak for a few minutes, hear a calm reply, and think out
              loud — no chat box, no typing, no account.
            </p>

            <div className="heroAction">
              <Link href="/session" className="btn btnAccent heroCta">
                Start a voice session
              </Link>
              <ModeNote />
            </div>

            <div className="heroWork">
              <VoiceConsole />
            </div>
          </div>
        </section>

        {/* 2 — How it unfolds */}
        <section id="how" className="section how" aria-labelledby="how-title">
          <div className="shell howGrid">
            <div className="howIntro">
              <h2 id="how-title" className="sectionTitle">
                How a call unfolds.
              </h2>
              <p className="sectionLead">
                A session is a spoken conversation, not a feed. You talk, HealAI
                listens, replies aloud, and then hands the turn back to you.
              </p>
            </div>

            <ol className="stepsList">
              {STEPS.map((step) => (
                <li key={step.title} className="step">
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 3 — Voice only */}
        <section className="voiceOnly" aria-labelledby="voice-only-title">
          <div className="shell">
            <div className="voiceOnlyGrid">
              <h2 id="voice-only-title" className="voiceOnlyTitle">
                Voice only. On purpose.
              </h2>
              <div className="voiceOnlyCopy">
                <p>
                  Most support apps hand you a text box and a list of past
                  messages. HealAI doesn’t. There is nothing to scroll back
                  through, edit, or reread at 2 a.m.
                </p>
                <p>
                  Speaking is messier than typing, and that is the point. You
                  pause, correct yourself, and hear your own thoughts before
                  anyone replies. HealAI keeps the call only in memory: when you
                  end it, it’s gone.
                </p>
                <p className="voiceOnlyNote">
                  Live captions exist for accessibility. They are off by
                  default and are never stored.
                </p>
              </div>
            </div>
            <WaveArt />
          </div>
        </section>

        {/* 4 — Topics */}
        <section className="section topics" aria-labelledby="topics-title">
          <div className="shell">
            <div className="sectionHead">
              <h2 id="topics-title" className="sectionTitle">
                Things people bring to a call.
              </h2>
              <p className="sectionLead">
                You don’t need a diagnosis or a tidy story. You can start with
                something ordinary that has been sitting there too long.
              </p>
            </div>

            <ul className="topicList">
              {TOPICS.map((topic) => (
                <li key={topic.title} className="topicRow">
                  <h3>{topic.title}</h3>
                  <p>{topic.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 5 — Honest boundaries */}
        <section
          id="safety"
          className="section boundaries"
          aria-labelledby="boundaries-title"
        >
          <div className="shell">
            <div className="sectionHead">
              <h2 id="boundaries-title" className="sectionTitle">
                What it can and can’t do.
              </h2>
              <p className="sectionLead">
                It helps to know the edges of a tool before you lean on it.
                HealAI is built to listen, not to replace care.
              </p>
            </div>

            <div className="boundsGrid">
              <div className="boundsCol">
                <h3>What it can do</h3>
                <ul className="boundsList boundsList--can">
                  {CAN_DO.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="boundsCol">
                <h3>What it can’t do</h3>
                <ul className="boundsList boundsList--cant">
                  {CANT_DO.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 6 — Crisis resources */}
        <section
          id="crisis"
          className="section crisisSection"
          aria-labelledby="crisis-title"
        >
          <div className="shell">
            <div className="sectionHead">
              <h2 id="crisis-title" className="sectionTitle">
                If today is heavier than a conversation.
              </h2>
              <p className="sectionLead">
                HealAI is not an emergency service, and no AI can keep you safe.
                If you are thinking about ending your life, or hurting yourself
                or someone else, please reach a person now.
              </p>
            </div>

            <CrisisResources tone="dark" showEmergencyNote headingLevel="h3" />

            <p className="crisisAfter">
              You can also tell HealAI directly. It will set its usual reply
              aside, switch to a crisis-support response, and show these
              contacts on screen during the call.
            </p>
          </div>
        </section>

        {/* 7 — Privacy */}
        <section
          id="privacy"
          className="section privacy"
          aria-labelledby="privacy-title"
        >
          <div className="shell">
            <div className="sectionHead">
              <h2 id="privacy-title" className="sectionTitle">
                What happens to your words.
              </h2>
              <p className="sectionLead">
                The short, plain path from your microphone to your speakers —
                and what is kept along the way.
              </p>
            </div>

            <ol className="flowList">
              {DATA_FLOW.map((item) => (
                <li key={item.title} className="flowItem">
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </li>
              ))}
            </ol>

            <div className="privacyKeep">
              <h3>What is kept — and what isn’t.</h3>
              <p>
                HealAI has no database, no accounts, and no transcript history.
                Your conversation lives in the open tab’s memory and disappears
                when you end the call or close the tab. The server keeps only a
                temporary count of requests per minute to prevent abuse.
              </p>
              <p>
                Be practical about the rest: like any web request, the AI
                provider and the hosting platform can see the text needed to
                answer you, along with basic request data. Please don’t share
                anything you can’t risk a third party processing.
              </p>
            </div>
          </div>
        </section>

        {/* 8 — Questions */}
        <section id="faq" className="section faq" aria-labelledby="faq-title">
          <div className="shell faqGrid">
            <div className="faqIntro">
              <h2 id="faq-title" className="sectionTitle">
                Common questions.
              </h2>
              <p className="sectionLead">
                Straight answers about what this is, what it isn’t, and how it
                runs. If something is still unclear, start a call and end it
                after one reply.
              </p>
            </div>

            <div className="faqList">
              {FAQS.map((item) => (
                <details key={item.q} className="faqItem">
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 9 — Final call to action */}
        <section className="ctaBlock" aria-labelledby="cta-title">
          <div className="shell ctaGrid">
            <h2 id="cta-title" className="ctaTitle">
              When you’re ready, say it out loud.
            </h2>
            <div className="ctaSide">
              <p>
                No sign-up. No typing. A voice room that opens when you need it,
                and closes when you’re done.
              </p>
              <Link href="/session" className="btn btnInk ctaButton">
                Start a voice session
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
