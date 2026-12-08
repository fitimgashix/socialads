import { readFileSync } from 'node:fs';
import type { Phase } from './schemas.ts';

const PROMPT_VERSION = '2026-12-08.3';
const dir = new URL('./prompts/', import.meta.url);
const cache = new Map<string, string>();

function load(name: string): string {
  let t = cache.get(name);
  if (!t) {
    t = readFileSync(new URL(name, dir), 'utf8');
    cache.set(name, t);
  }
  return t;
}

/** Untrusted data must not be able to close our tags and inject instructions. */
function fence(text: string): string {
  return text.replace(/<\/?(context|client_request|feedback)\b[^>]*>/gi, (m) => m.replace(/</g, '‹').replace(/>/g, '›'));
}

export interface BuiltPrompt { system: string; user: string; promptVersion: string }

export function buildPrompt(phase: Phase, context: unknown, clientRequest: string, feedback?: string[]): BuiltPrompt {
  const system = `${load('base.md')}\n\n${load(`phase-${phase.toLowerCase()}.md`)}`;
  const parts = [
    `<context>\n${fence(JSON.stringify(context, null, 2))}\n</context>`,
    `<client_request>\n${fence(clientRequest)}\n</client_request>`,
  ];
  if (feedback?.length) {
    parts.push(`<feedback>\nPërgjigja e mëparshme nuk u pranua. Rregulloji këto dhe kthe JSON-in e plotë:\n- ${fence(feedback.join('\n- '))}\n</feedback>`);
  }
  return { system, user: parts.join('\n\n'), promptVersion: PROMPT_VERSION };
}
