import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { acceptsLegalDocuments, termsVersion, privacyVersion } from "../../lib/legal/versions.ts";

test("el alta requiere las dos aceptaciones y las versiones vigentes", () => {
  const form = new FormData();
  form.set("termsVersion", termsVersion);
  form.set("privacyVersion", privacyVersion);
  assert.equal(acceptsLegalDocuments(form), false);
  form.set("acceptTerms", "yes");
  assert.equal(acceptsLegalDocuments(form), false);
  form.set("consentAccountPrivacy", "yes");
  assert.equal(acceptsLegalDocuments(form), true);
  form.set("termsVersion", "anterior");
  assert.equal(acceptsLegalDocuments(form), false);
});

const url = process.env.VARK_TEST_SUPABASE_URL;
const key = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;

test("Supabase local impide el alta directa sin aceptación vigente", { skip: !url || !key }, async () => {
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  for (const data of [{}, { legal_terms_version: "anterior", legal_privacy_version: privacyVersion }, {
    legal_terms_version: termsVersion, legal_privacy_version: privacyVersion,
  }]) {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const result = await supabase.auth.signUp({
      email: `legal-${randomUUID()}@example.com`,
      password: `Fixture-${randomUUID()}!A9`,
      options: { data },
    });
    if (data.legal_terms_version === termsVersion) {
      assert.equal(result.error, null);
      assert.ok(result.data.user?.id);
    } else {
      assert.ok(result.error);
      assert.equal(result.data.user, null);
    }
  }
});
