import assert from "node:assert/strict";
import test from "node:test";
import { portfolioCsv, portfolioRows } from "../../lib/reports/portfolio.ts";

test("el CSV conserva el importe exacto, el encabezado UTF-8 y las filas del reporte", () => {
  const report = { pending_count: 7, overdue_count: 2, paid_count: 4, total_pending: "999999999999.9" };
  const csv = portfolioCsv(report);
  assert.ok(csv.startsWith("\uFEFFIndicador,Valor\r\n"));
  assert.ok(csv.endsWith("\r\n"));
  assert.deepEqual(csv.slice(1).trimEnd().split("\r\n").slice(1).map(row => row.split(",")),
    portfolioRows(report).map(({ label, value }) => [label, value]));
  assert.ok(csv.includes("999999999999.90"));
  assert.equal(portfolioRows({ ...report, total_pending: "0" }).at(-1).value, "0.00");
});
