export interface CrisisContact {
  label: string;
  href: string;
}

export interface CrisisLine {
  id: string;
  region: string;
  name: string;
  summary: string;
  contacts: CrisisContact[];
  note?: string;
}

/**
 * A short, globally useful set of crisis resources for the v1 interface.
 * These are examples, not a complete directory. Numbers change; the UI tells
 * people to use local emergency services or findahelpline.com if a line fails.
 */
export const CRISIS_LINES: CrisisLine[] = [
  {
    id: "tele-manas",
    region: "India",
    name: "Tele-MANAS",
    summary: "Free, 24/7 tele-mental health support.",
    contacts: [{ label: "Call 14416", href: "tel:14416" }],
    note: "KIRAN also answers on 1800-599-0019.",
  },
  {
    id: "988",
    region: "US & Canada",
    name: "988 Suicide & Crisis Lifeline",
    summary: "Call or text, 24/7, for people in emotional distress or crisis.",
    contacts: [
      { label: "Call 988", href: "tel:988" },
      { label: "Text 988", href: "sms:988" },
    ],
  },
  {
    id: "samaritans",
    region: "UK & Ireland",
    name: "Samaritans",
    summary: "Free, 24/7 listening support for anyone in distress.",
    contacts: [{ label: "Call 116 123", href: "tel:116123" }],
  },
  {
    id: "find-a-helpline",
    region: "Anywhere else",
    name: "Find a Helpline",
    summary: "Free crisis lines in more than 130 countries.",
    contacts: [
      {
        label: "findahelpline.com",
        href: "https://findahelpline.com/",
      },
    ],
  },
];

export const EMERGENCY_NOTE =
  "If you are in immediate danger, call your local emergency number now (112 in India and much of Europe, 911 in the US and Canada, 999 in the UK).";

export const CRISIS_DIALOG_TEXT =
  "HealAI cannot contact anyone for you. If you might act on these thoughts or are in immediate danger, reach out to emergency services or a crisis line now, and tell someone nearby that you need support.";
