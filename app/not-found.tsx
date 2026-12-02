import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";

export const metadata = { title: "Página no disponible - VARK AI" };

export default function NotFound() {
  return (
    <AuthFrame title="Página no disponible" description="Revisa el enlace o vuelve al panel para continuar.">
      <Link href="/app" className="ui-button ui-button-primary">Ir al panel</Link>
    </AuthFrame>
  );
}
