import { firstParens, splitTopLevel, sqlStatements } from "../ast/sqltext.js";
import type { Finding } from "../types.js";
import { type CodeRule } from "./code-helpers.js";

export const BALANCE_COLUMN =
  /^(credits?|balance|credit_?balance|credits_?balance|credits_?left|credits_?remaining|remaining_?credits|available_?credits|credits_?cents|balance_?cents|token_?balance|tokens?|quota|coins?|points)$/i;
const NUMERIC_TYPE = /^(int|integer|bigint|smallint|int2|int4|int8|numeric|decimal|real|float\d*|double)\b/i;
const NON_NEGATIVE = /(>=\s*0|>\s*-?\s*1\b|>\s*0)/;

const clean = (name: string): string => name.replace(/"/g, "").replace(/^public\./i, "").toLowerCase();

interface Column {
  table: string;
  tableSql: string;
  name: string;
  file: string;
  line: number;
}

export const race003: CodeRule = (facts) => {
  if (facts.profile === "unknown") return [];
  const columns: Column[] = [];
  const checked = new Set<string>();
  const dropped = new Set<string>();

  const noteInlineCheck = (table: string, def: string, column?: string): void => {
    for (const m of def.matchAll(/check\s*\(([^)]*(?:\([^)]*\))?[^)]*)\)/gi)) {
      if (!NON_NEGATIVE.test(m[1] ?? "")) continue;
      if (column) checked.add(`${table}.${column}`);
      else for (const w of (m[1] ?? "").match(/[A-Za-z_]\w*/g) ?? []) checked.add(`${table}.${w.toLowerCase()}`);
    }
  };

  const addColumn = (table: string, tableSql: string, def: string, file: string, line: number): void => {
    const m = /^"?(\w+)"?\s+(\S+)/.exec(def);
    if (!m || /^(constraint|primary|unique|check|foreign|exclude|like)$/i.test(m[1]!)) return;
    const name = m[1]!.toLowerCase();
    noteInlineCheck(table, def, name);
    if (BALANCE_COLUMN.test(name) && NUMERIC_TYPE.test(m[2]!)) columns.push({ table, tableSql, name, file, line });
  };

  for (const st of sqlStatements(facts.sqlFiles)) {
    const create = /^create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?([\w."]+)\s*\(/i.exec(st.text);
    if (create) {
      const tableSql = create[1]!.replace(/"/g, "");
      const table = clean(create[1]!);
      const parens = firstParens(st.text);
      if (!parens) continue;
      for (const part of splitTopLevel(parens.inner)) {
        const line = st.line + (st.text.slice(0, parens.offset + part.offset).match(/\n/g)?.length ?? 0);
        if (/^(constraint\s+\S+\s+)?check\b/i.test(part.text)) noteInlineCheck(table, part.text);
        else if (/^constraint\b/i.test(part.text)) noteInlineCheck(table, part.text);
        else addColumn(table, tableSql, part.text, st.file, line);
      }
      continue;
    }
    const alter = /^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?([\w."]+)\s+(.*)$/is.exec(st.text);
    if (alter) {
      const table = clean(alter[1]!);
      const tableSql = alter[1]!.replace(/"/g, "");
      for (const action of splitTopLevel(alter[2]!)) {
        const add = /^add\s+column\s+(?:if\s+not\s+exists\s+)?([\s\S]+)$/i.exec(action.text);
        if (add) addColumn(table, tableSql, add[1]!, st.file, st.line);
        else if (/^add\s+(constraint\s+\S+\s+)?check\b/i.test(action.text)) noteInlineCheck(table, action.text);
      }
      continue;
    }
    const drop = /^drop\s+table\s+(?:if\s+exists\s+)?([\w."]+)/i.exec(st.text);
    if (drop) dropped.add(clean(drop[1]!));
  }

  return columns
    .filter((c) => !checked.has(`${c.table}.${c.name}`) && !dropped.has(c.table) && !/ledger|transactions?|history|log$|events?$/.test(c.table))
    .map(
      (c): Finding => ({
        ruleId: "RACE-003",
        severity: "medium",
        confidence: "high",
        file: c.file,
        line: c.line,
        message: `Column ${c.table}.${c.name} stores a balance but has no CHECK (${c.name} >= 0). A race or a bad RPC can drive it negative and the database will accept it.`,
        fix: { type: "sql", code: `alter table ${c.tableSql} add constraint ${c.table.replace(/^.*\./, "")}_${c.name}_nonneg check (${c.name} >= 0);` },
      }),
    );
};
