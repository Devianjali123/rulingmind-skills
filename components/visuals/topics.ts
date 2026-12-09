import { BookOpen, BrainCircuit, Cloud, Code, Server, ShieldCheck, type LucideIcon } from "lucide-react";

/**
 * Learning areas from the developer handoff's initial scope, with icons and a
 * neutral description of the subject area (not a claim about specific
 * programmes; those come only from the published catalogue).
 */
export const LEARNING_AREA_DETAILS: { title: string; description: string; icon: LucideIcon; query: string }[] = [
  { title: "Cloud and end-user computing", description: "Cloud platforms, virtual desktops and the everyday tools organisations run on.", icon: Cloud, query: "cloud" },
  { title: "IT operations", description: "Keeping systems, networks and services reliable, monitored and supported.", icon: Server, query: "operations" },
  { title: "AI and software", description: "Building software and applying AI tools thoughtfully in real work.", icon: BrainCircuit, query: "AI" },
  { title: "Cybersecurity", description: "Protecting people, data and systems with sound security practice.", icon: ShieldCheck, query: "security" },
  { title: "Web and digital skills", description: "Creating for the web and working confidently with digital tools.", icon: Code, query: "web" },
];

const RULES: [RegExp, LucideIcon][] = [
  [/cyber|secur/i, ShieldCheck],
  [/\bai\b|artificial|machine|data|python|software|program/i, BrainCircuit],
  [/cloud|azure|aws|desktop|end-user/i, Cloud],
  [/linux|network|server|ops|operations|infra|support/i, Server],
  [/web|digital|design|front|html/i, Code],
];

/** Picks a topic icon from a category name or title. */
export function topicIcon(...texts: (string | null | undefined)[]): LucideIcon {
  const text = texts.filter(Boolean).join(" ");
  return RULES.find(([re]) => re.test(text))?.[1] ?? BookOpen;
}

/** Stable gradient choice for a cover, derived from a string. */
export function coverTone(seed: string): 0 | 1 | 2 | 3 {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 4) as 0 | 1 | 2 | 3;
}
