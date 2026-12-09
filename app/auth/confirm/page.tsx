import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/auth-frame";
import { confirmEmailAction } from "@/lib/auth/actions";
import { confirmErrorPath, isRecoveryLink, readAuthLink } from "@/lib/auth/confirmation";

export const metadata = {
  title: "Verificar enlace - VARK AI",
  robots: { index: false, follow: false },
};

export default async function ConfirmPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const link = readAuthLink(params);
  if (!link) {
    const expired = params.error_code === "otp_expired" || params.error_code === "flow_state_expired";
    redirect(confirmErrorPath(expired ? "otp_expired" : "invalid_link", isRecoveryLink(params)));
  }

  const button = link.recovery ? "Continuar a cambiar mi contraseña" : "Confirmar mi correo";

  return (
    <AuthFrame title={link.recovery ? "Restablecer contraseña" : "Confirmar correo"}
      description="Pulsa el botón para verificar el enlace y abrir tu sesión en VARK AI.">
      <form action={confirmEmailAction}>
        {link.kind === "otp" ? (
          <>
            <input type="hidden" name="token_hash" value={link.credential} />
            <input type="hidden" name="type" value={link.type} />
          </>
        ) : (
          <>
            <input type="hidden" name="code" value={link.credential} />
            {link.recovery && <input type="hidden" name="flow" value="recovery" />}
          </>
        )}
        <button type="submit" className="ui-button ui-button-primary w-full justify-center">{button}</button>
      </form>
    </AuthFrame>
  );
}
