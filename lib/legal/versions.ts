export const termsVersion = "2026-12-13.1";
export const privacyVersion = "2026-12-13.1";

export function acceptsLegalDocuments(form: FormData) {
  return form.get("termsVersion") === termsVersion && form.get("privacyVersion") === privacyVersion
    && form.get("acceptTerms") === "yes" && form.get("consentAccountPrivacy") === "yes";
}
