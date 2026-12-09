/**
 * Minimal, safe text formatting for CMS content. Editors write plain text with:
 *   ## Heading / ### Subheading
 *   - bullet item   |   1. numbered item
 *   blank line = new paragraph
 * Output is a block tree rendered by <RichText> as React elements — no HTML is
 * ever injected, so stored content cannot execute script (XSS-safe by design).
 */
export type Block =
  | { type: "h2" | "h3" | "p"; text: string }
  | { type: "ul" | "ol"; items: string[] };

export function parseRichText(input: string | null | undefined): Block[] {
  if (!input) return [];
  const lines = input.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ").trim() });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    const ul = /^[-*•]\s+(.*)$/.exec(line);
    const ol = /^\d+[.)]\s+(.*)$/.exec(line);
    if (h) {
      flushPara();
      flushList();
      blocks.push({ type: h[1].length === 2 ? "h2" : "h3", text: h[2] });
    } else if (ul || ol) {
      flushPara();
      const type = ul ? "ul" : "ol";
      if (!list || list.type !== type) {
        flushList();
        list = { type, items: [] };
      }
      list.items.push((ul ?? ol)![1]);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

/** Plain-text excerpt (for meta descriptions). */
export function plainText(input: string | null | undefined, max = 160): string {
  const t = (input ?? "").replace(/^#{2,3}\s+/gm, "").replace(/^[-*•]\s+/gm, "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
