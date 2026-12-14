import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import ResendConfirmationForm from "./resend-confirmation-form";

export const metadata = {
  title: "Reenviar confirmación - VARK AI",
  robots: { index: false, follow: false },
};

export default function ResendConfirmationPage() {
  return (
    <AuthFrame title="Reenviar correo de confirmación"
      description="Usa el correo con el que te registraste. Si ya confirmaste tu cuenta, puedes iniciar sesión.">
      <ResendConfirmationForm />
      <Link href="/iniciar-sesion" className="ui-button ui-button-ghost mt-3 w-full justify-center">
        Volver a iniciar sesión
      </Link>
    </AuthFrame>
  );
}
