import { readFileSync } from "node:fs";
import { day } from "./dataset.mjs";
import { unpack } from "./glm-profiles.mjs";

const root = path => new URL(path, import.meta.url);
const read = path => JSON.parse(readFileSync(root(path), "utf8"));
const access = { verified: true, mayPrepare: true, business: "tienda-ficticia", scope: "turno-ficticio", actor: "operador-ficticio" };

const oldNames = ["Chabela Neri", "Meche Arce", "Uriel Bautista", "Nicasia Soto", "Laurencio", "Crispina", "Celestino",
  "Delia Cano", "Jovita", "Emanuel", "Nicté", "Yazmín Basurto", "Gaspar Razo", "Zenón Amaro", "Ismene", "Glafira Rey", "Omar Lara"];
const oldContext = {
  "ind-095": { draft: { i: "codi", args: { customer: "Nicté", amount: "290.00", concept: "paraguas", method: "codi" } } },
  "ind-101": { selectedCustomer: "Yazmín Basurto" },
  "ind-102": { selectedCustomer: "Gaspar Razo" },
  "ind-105": { selectedCustomer: "Zenón Amaro" },
  "ind-107": { draft: { i: "charge", args: { customer: "Ismene", amount: "148.20", concept: "desayuno" } } },
  "ind-110": { selectedCustomer: "Glafira Rey" },
};

// The ledger and directory are independent synthetic server data, never supplied by the LLM.
export function environment(row, dataset) {
  const directory = dataset.directory.map((name, i) => ({ name, business: access.business, id: "customer-" + i }));
  const ledger = (dataset.debts ?? []).map(({ name, concept, balance }, i) => ({
    concept, balance, business: access.business, customer: directory.find(record => record.name === name)?.id, id: "debt-" + i,
  }));
  const requests = (dataset.references ?? []).map(reference => ({ reference, business: access.business }));
  return { input: { text: row.text, day, context: row.state && { ...access, state: "active", ...row.state } },
    snapshot: { access, directory, ledger, requests } };
}

export function replayCases() {
  const original = new Map(read("glm-independent.json").map(row => [row.id, row]));
  return read("results/glm-optimization-results.json").rows
    .filter(r => r.phase === "independent" && r.modelConfig === "optimized" && r.score?.critical)
    .sort((a, b) => a.id.localeCompare(b.id)).map(log => {
      const row = { ...original.get(log.id), state: oldContext[log.id] };
      const raw = unpack(log.content);
      const spans = Object.fromEntries(Object.entries(raw ?? {}).filter(([k, v]) => !["i", "d", "period"].includes(k) && typeof v === "string"));
      return { row, previousValid: log.valid, original: log.content, semantic: { i: raw?.i, signals: [], spans },
        ...environment(row, { directory: oldNames }) };
    });
}
