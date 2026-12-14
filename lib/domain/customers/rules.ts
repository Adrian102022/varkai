export type Customer = {
  id: string;
  name: string;
  contact: string | null;
  created_at: string;
  updated_at: string;
};

export type CustomerFormState = {
  error?: string;
  href?: string;
  uncertain?: boolean;
  fields?: Partial<Record<"name" | "contact", string>>;
};

export function canDeleteCustomer(role: string) {
  return role === "owner" || role === "admin";
}

export function customerUrl(businessId: string, options: Record<string, string> = {}) {
  return "/app/clientes?" + new URLSearchParams({ ...options, negocio: businessId }).toString();
}

export function isCustomerId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

export function normalizeCustomerText(value: unknown) {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
}

export function validateCustomer(formData: FormData) {
  const name = normalizeCustomerText(formData.get("name"));
  const contact = normalizeCustomerText(formData.get("contact")) || null;
  const fields: CustomerFormState["fields"] = {};

  if (!name) fields.name = "Escribe el nombre del cliente.";
  else if ([...name].length > 120) fields.name = "Usa un nombre de hasta 120 caracteres.";
  if (contact && [...contact].length > 200) fields.contact = "Usa hasta 200 caracteres para el contacto.";

  return { name, contact, fields };
}
