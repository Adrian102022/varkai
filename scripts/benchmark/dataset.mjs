import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { decisions, fields, intents } from "../../lib/ai/interpretation-schema.mjs";
export { decisions, fields, intents, writes } from "../../lib/ai/interpretation-schema.mjs";

export const day = "2026-11-29";

const source = readFileSync(new URL("cases.txt",import.meta.url), "utf8");
export const datasetSha256 = createHash("sha256").update(source).digest("hex");
export const cases = [];
let group;
const used = new Set();
const counts = { dev: 0, eval: 0 };
for (const raw of source.split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  if (line.startsWith("@")) {
    group = line.slice(1).split(" ");
    if (!Object.hasOwn(counts,group[0]) || !decisions.includes(group[1]) || !intents.includes(group[2])) throw new Error("Grupo inválido " + line);
    continue;
  }
  if (!group) throw new Error("Fila sin grupo");
  const [split,d,i,category = d] = group;
  const [text, ...annotations] = line.split("|");
  const expected = { d,i };
  let context;
  for (const entry of annotations) {
    const index = entry.indexOf("=");
    const key = entry.slice(0,index), value = entry.slice(index+1);
    if (index < 1 || !value) throw new Error("Anotación inválida " + entry);
    if (key === "ctx") context = value;
    else {
      if (!fields.includes(key) || Object.hasOwn(expected,key)) throw new Error("Campo inválido " + key);
      expected[key] = value;
    }
  }
  const dedup = text.toLowerCase() + "\n" + (context ?? "");
  if (used.has(dedup)) throw new Error("Caso duplicado " + text);
  used.add(dedup);
  cases.push({ id: split + "-" + String(++counts[split]).padStart(3,"0"), split, category, text,
    ...(context ? { context } : {}), expected });
}
if (cases.length < 150 || !counts.dev || !counts.eval) throw new Error("Dataset insuficiente");

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const split of Object.keys(counts)) {
    writeFileSync(new URL(split + ".json",import.meta.url), JSON.stringify({ day, datasetSha256, cases: cases.filter(row => row.split === split) },null,2) + "\n");
    console.log(split,counts[split]);
  }
}
