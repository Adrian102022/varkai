import { appendFileSync, closeSync, openSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openShadow } from "../../lib/ai/openrouter.server.mjs";
import { interpretInstruction, plain } from "../../lib/ai/language.ts";
import { cases, day } from "./dataset.mjs";
import { baseline, exact } from "./scoring.mjs";

const fixtureIds = ["dev-001", "dev-017", "eval-055", "eval-062", "eval-064", "eval-081", "eval-090", "eval-133", "eval-154", "eval-185"];

export function comparison(row, plan) {
  const deterministic = baseline(row);
  const local = interpretInstruction(row.text, day);
  if (local.kind === "blocked") return "blocked";
  if (local.kind === "cancel") return "hold";
  if (!plan || plan.d !== "propose") return "no_proposal";
  if ((plan.i === "codi" || plan.method === "codi" || plan.i === "compound") &&
      !/\b(?:codi|qr)\b/.test(plain(row.text))) return "explicit_method_required";
  return exact(deterministic, plan) ? "corroborated" : "unverified_arguments";
}

async function main() {
  const shadow = await openShadow();
  if (shadow.error) {
    console.log(JSON.stringify(shadow));
    process.exitCode = 1;
    return;
  }
  console.log(JSON.stringify(shadow.metadata));
  if (!process.argv.includes("--run")) return;
  const ledger = new URL("results/glm-shadow.jsonl", import.meta.url);
  const fd = openSync(ledger, "wx");
  try {
    appendFileSync(fd, JSON.stringify({ configuration: shadow.metadata }) + "\n");
    for (const id of fixtureIds) {
      const row = cases.find(candidate => candidate.id === id);
      const { plan, ...result } = await shadow.interpret({ text: row.text, context: row.context, day });
      const evidence = { id, ...result, deterministicExact: exact(row.expected, baseline(row)),
        glmExact: exact(row.expected, plan), serverCheck: comparison(row, plan) };
      appendFileSync(fd, JSON.stringify(evidence) + "\n");
      console.log(JSON.stringify(evidence));
      if (result.error && !["invalid_plan", "invalid_response", "truncated"].includes(result.error)) {
        process.exitCode = 1;
        break;
      }
    }
  } finally {
    closeSync(fd);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch(error => {
    console.error(error.code === "EEXIST" ? "La corrida ya tiene un registro de consumo." : "No se pudo completar la corrida.");
    process.exitCode = 1;
  });
}
