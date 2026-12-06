import { randomInt } from "node:crypto";
import { parsePromptSections } from "./promptSections";
import type { DraftPreview, PreviewSection } from "./analysis";

/**
 * Letters used for scrambled text. No vowels (and no y/h/m/n/r/s/t), so a
 * scrambled run can never spell a real word — it only keeps the text's shape.
 */
const SCRAMBLE_LETTERS = "bcdfgjklpqvwxz";

/**
 * Replaces every letter with a random letter and every digit with a random
 * digit, keeping whitespace, punctuation and line structure. The output has
 * the same shape as the input but carries none of its content.
 */
export function scrambleText(text: string): string {
  let out = "";
  for (const ch of text) {
    if (/[A-Za-zÀ-ɏ]/.test(ch)) {
      out += SCRAMBLE_LETTERS[randomInt(SCRAMBLE_LETTERS.length)];
    } else if (/[0-9]/.test(ch)) {
      out += String(randomInt(10));
    } else if (/[\s.,;:!?()[\]{}<>/\\|"'`*_=+\-–—•·#@&%$~^]/.test(ch)) {
      out += ch;
    } else {
      // Any other script (CJK, emoji, …) → neutral placeholder letter.
      out += SCRAMBLE_LETTERS[randomInt(SCRAMBLE_LETTERS.length)];
    }
  }
  return out;
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

const countLines = (text: string) => (text ? text.split("\n").length : 0);

/**
 * Preview of a prompt for the browser: everything before the
 * first numbered section ("1. …") is real; every numbered section keeps its real
 * title but gets a scrambled body. The full prompt never leaves the server.
 */
export function buildPreview(prompt: string): DraftPreview {
  const parsed = parsePromptSections(prompt);

  // Unlock only the intro + PROJECT OVERVIEW (everything before section "1.").
  // Every numbered section is locked. With no "1." banner, unlock the first block.
  const firstNumbered = parsed.findIndex((s) => s.title !== null && /^\s*1\.\s/.test(s.title));
  const unlockedCount = firstNumbered >= 0 ? firstNumbered : Math.min(1, parsed.length);

  const sections: PreviewSection[] = parsed.map((section, index) => {
    const locked = index >= unlockedCount;
    const body = locked ? scrambleText(section.body) : section.body;
    return { index, title: section.title, locked, body, lines: countLines(section.body) };
  });

  return {
    sections,
    totalSections: sections.length,
    unlockedSections: unlockedCount,
    wordCount: countWords(prompt),
  };
}
