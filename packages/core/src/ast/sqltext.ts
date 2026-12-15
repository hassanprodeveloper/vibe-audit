import type { SqlFile } from "./facts.js";

export interface SqlStatement {
  text: string;
  file: string;
  /** 1-based line where the statement's first token appears. */
  line: number;
  /** Offset of `text` within its file, for line arithmetic. */
  offset: number;
}

/** Replaces comments with spaces (keeping newlines) so offsets and lines stay valid. */
function blankComments(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const two = sql.slice(i, i + 2);
    if (two === "--") {
      while (i < sql.length && sql[i] !== "\n") {
        out += " ";
        i++;
      }
    } else if (two === "/*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end < 0 ? sql.length : end + 2;
      out += sql.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else {
      out += sql[i];
      i++;
    }
  }
  return out;
}

/** Splits migration files into statements, respecting quotes and dollar-quoted bodies. */
export function sqlStatements(files: SqlFile[]): SqlStatement[] {
  const out: SqlStatement[] = [];
  for (const file of files) {
    const sql = blankComments(file.text);
    let start = 0;
    let i = 0;
    const push = (end: number): void => {
      const raw = sql.slice(start, end);
      const lead = raw.length - raw.trimStart().length;
      const text = raw.trim();
      if (text) out.push({ text, file: file.file, line: sql.slice(0, start + lead).split("\n").length, offset: start + lead });
      start = end + 1;
    };
    while (i < sql.length) {
      const ch = sql[i]!;
      if (ch === "'" || ch === '"') {
        i = sql.indexOf(ch, i + 1);
        if (i < 0) break;
      } else if (ch === "$") {
        const tag = /^\$[A-Za-z_]*\$/.exec(sql.slice(i));
        if (tag) {
          const end = sql.indexOf(tag[0], i + tag[0].length);
          i = end < 0 ? sql.length : end + tag[0].length - 1;
        }
      } else if (ch === ";") push(i);
      i++;
    }
    push(sql.length);
  }
  return out;
}

/** Splits `a, b(c, d), e` on top-level commas, returning each part with its offset. */
export function splitTopLevel(text: string): { text: string; offset: number }[] {
  const parts: { text: string; offset: number }[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if ((ch === "," && depth === 0) || i === text.length) {
      const raw = text.slice(start, i);
      const lead = raw.length - raw.trimStart().length;
      if (raw.trim()) parts.push({ text: raw.trim(), offset: start + lead });
      start = i + 1;
    }
  }
  return parts;
}

/** Content between the first `(` and its matching `)`. */
export function firstParens(text: string): { inner: string; offset: number } | undefined {
  const open = text.indexOf("(");
  if (open < 0) return undefined;
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return { inner: text.slice(open + 1, i), offset: open + 1 };
  }
  return undefined;
}
