export type Portfolio = { pending_count: number; overdue_count: number; paid_count: number; total_pending: string };

function decimal(amount: string) {
  const [whole, fraction = ""] = amount.split(".");
  return whole + "." + fraction.padEnd(2, "0");
}

export function portfolioRows(report: Portfolio) {
  return [
    { label: "Adeudos con saldo", value: String(report.pending_count), money: false },
    { label: "Adeudos vencidos", value: String(report.overdue_count), money: false },
    { label: "Adeudos liquidados", value: String(report.paid_count), money: false },
    { label: "Saldo por cobrar (MXN)", value: decimal(report.total_pending), money: true },
  ];
}

export function portfolioCsv(report: Portfolio) {
  return "\uFEFFIndicador,Valor\r\n" + portfolioRows(report).map(row => row.label + "," + row.value).join("\r\n") + "\r\n";
}
