import { describe, expect, it } from "vitest";
import { parseRichText, plainText } from "@/lib/content/rich-text";
import { formatFee } from "@/lib/format";

describe("rich text", () => {
  it("parses headings, paragraphs and lists", () => {
    const blocks = parseRichText("## Overview\nLine one\nline two\n\n- a\n- b\n1. first\n### Next");
    expect(blocks).toEqual([
      { type: "h2", text: "Overview" },
      { type: "p", text: "Line one line two" },
      { type: "ul", items: ["a", "b"] },
      { type: "ol", items: ["first"] },
      { type: "h3", text: "Next" },
    ]);
  });
  it("keeps HTML as inert text (rendered by React, never injected)", () => {
    const blocks = parseRichText('<img src=x onerror="alert(1)">');
    expect(blocks).toEqual([{ type: "p", text: '<img src=x onerror="alert(1)">' }]);
  });
  it("produces plain-text excerpts", () => {
    expect(plainText("## Title\n- one\n- two", 100)).not.toContain("#");
  });
});

describe("fees", () => {
  it("formats approved fees in Indian notation", () => {
    expect(formatFee(150000, "INR")).toContain("1,50,000");
  });
});
