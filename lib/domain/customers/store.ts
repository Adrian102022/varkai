import type { createClient } from "@/lib/db/supabase/server";
import type { Customer } from "./rules";

type SessionClient = Awaited<ReturnType<typeof createClient>>;
const customerFields = "id,name,contact,created_at,updated_at";
export const customersPerPage = 24;

export function listCustomers(supabase: SessionClient, businessId: string, search: string, page: number, byName = false) {
  const query = supabase
    .from("customers")
    .select(customerFields, { count: "exact" })
    .eq("business_id", businessId)
    .order("name")
    .order("id")
    .range((page - 1) * customersPerPage, page * customersPerPage - 1);

  if (search) {
    if (byName) search = search.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    // Escapa por separado la expresión regular y el valor citado de PostgREST.
    const regex = search.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
    const accents: Record<string, string> = { a: "[aáàä]", e: "[eéèë]", i: "[iíìï]", o: "[oóòö]", u: "[uúùü]", n: "[nñ]" };
    const pattern = byName ? regex.replace(/[aeioun]/g, letter => accents[letter]) : regex;
    const quoted = '"' + pattern.replaceAll("\\", "\\\\").replaceAll('"', '\\"') + '"';
    query.or("name.imatch." + quoted + (byName ? "" : ",contact.imatch." + quoted));
  }

  return query.overrideTypes<Customer[], { merge: false }>();
}

export function readCustomer(supabase: SessionClient, businessId: string, customerId: string) {
  return supabase
    .from("customers")
    .select(customerFields)
    .eq("business_id", businessId)
    .eq("id", customerId)
    .maybeSingle()
    .overrideTypes<Customer, { merge: false }>();
}

export function writeCustomer(
  supabase: SessionClient,
  businessId: string,
  customerId: string | null,
  values: Pick<Customer, "name" | "contact">,
) {
  const customers = supabase.from("customers");
  const operation = customerId
    ? customers.update(values).eq("business_id", businessId).eq("id", customerId)
    : customers.insert({ ...values, business_id: businessId });
  return operation.select("id").maybeSingle();
}

export function removeCustomer(supabase: SessionClient, businessId: string, customerId: string) {
  return supabase
    .from("customers")
    .delete()
    .eq("business_id", businessId)
    .eq("id", customerId)
    .select("id")
    .maybeSingle();
}
