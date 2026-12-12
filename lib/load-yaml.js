// Loads a YAML data file and validates it, so a typo fails the build with a clear message
// instead of rendering a broken page.
import { readFileSync } from "node:fs";
import { CORE_SCHEMA, load } from "js-yaml";

export const loadYaml = (path) => load(readFileSync(path, "utf8"), { schema: CORE_SCHEMA, filename: path });

const isRealDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

// Checks one record against a field spec: { name: { type, required } }.
// Types: "string", "date" (YYYY-MM-DD), "https-url", "boolean", "number", "string-list", and
// "list" (a non-empty list of mappings, each checked against the rule's `items` spec).
// A rule may add min/max (numbers), pattern (strings) or oneOf (string-list values).
export const checkRecord = (record, spec, where) => {
  const problems = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) return [`${where}: expected a mapping of fields`];
  for (const key of Object.keys(record)) {
    if (!(key in spec)) problems.push(`${where}: unknown field "${key}"`);
  }
  for (const [key, rule] of Object.entries(spec)) {
    const value = record[key];
    if (value === undefined || value === null || value === "") {
      if (rule.required) problems.push(`${where}: missing "${key}"`);
      continue;
    }
    const ok =
      (rule.type === "string" && typeof value === "string") ||
      (rule.type === "boolean" && typeof value === "boolean") ||
      (rule.type === "date" && isRealDate(value)) ||
      (rule.type === "https-url" && typeof value === "string" && /^https:\/\/[^\s"'<>]+$/.test(value)) ||
      (rule.type === "number" && typeof value === "number" && Number.isFinite(value)) ||
      (rule.type === "list" && Array.isArray(value) && value.length > 0) ||
      (rule.type === "string-list" &&
        Array.isArray(value) &&
        value.length > 0 &&
        value.every((item) => typeof item === "string" && item.trim() !== ""));
    if (!ok) {
      problems.push(`${where}: "${key}" should be a ${rule.type}, got ${JSON.stringify(value)}`);
      continue;
    }
    if (rule.items) value.forEach((item, i) => problems.push(...checkRecord(item, rule.items, `${where}.${key}[${i}]`)));
    if (rule.min !== undefined && value < rule.min) problems.push(`${where}: "${key}" should be at least ${rule.min}`);
    if (rule.max !== undefined && value > rule.max) problems.push(`${where}: "${key}" should be at most ${rule.max}`);
    if (rule.pattern && !rule.pattern.test(value)) problems.push(`${where}: "${key}" doesn't match ${rule.pattern}`);
    if (rule.oneOf) {
      for (const item of value) {
        if (!rule.oneOf.includes(item)) problems.push(`${where}: "${key}" has unknown value "${item}" (allowed: ${rule.oneOf.join(", ")})`);
      }
    }
  }
  return problems;
};

export const failIfProblems = (problems, file) => {
  if (problems.length) {
    throw new Error(`${file} has problems:\n  - ${problems.join("\n  - ")}`);
  }
};
