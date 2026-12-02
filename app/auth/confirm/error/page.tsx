import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";

export const metadata = {
  title: "Error de confirmación - VARK AI",
};

function errorMessage(code: string | string[] | undefined) {
  switch (code) {
    case "invalid_link":
      return "El enlace está incompleto. Abre el enlace completo del correo.";
    case "otp_expired":
      return "Este enlace caducó, ya se usó o no es válido.";
    case "verification_timeout":
      return "Supabase tardó demasiado en responder. Intenta iniciar sesión o solicita un enlace nuevo.";
    case "session_missing":
      return "Supabase verificó el enlace, pero no abrió una sesión. Intenta iniciar sesión.";
    default:
      return typeof code === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(code) && code !== "verification_failed"
        ? `Supabase devolvió el error ${code}. Intenta de nuevo o solicita un enlace nuevo.`
        : "No pudimos verificar el enlace. Revisa tu conexión e intenta de nuevo.";
  }
}

export default async function ConfirmErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[]; flow?: string | string[] }>;
}) {
  const { code, flow } = await searchParams;
  const isRecovery = flow === "recovery";

  return (
    <AuthFrame title="Error de confirmación">
      <p className="ui-alert ui-alert-error">{errorMessage(code)}</p>
      <Link
        href={isRecovery ? "/recuperar-contrasena" : "/iniciar-sesion"}
        className="ui-button ui-button-primary mt-5"
      >
        {isRecovery ? "Solicitar un nuevo enlace" : "Volver a iniciar sesión"}
      </Link>
    </AuthFrame>
  );
}
