import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import { createClient } from "@/lib/db/supabase/server";
import { supabaseConfig } from "@/lib/db/supabase/env";
import UpdatePasswordClient from "./UpdatePasswordClient";

export const metadata = {
  title: "Actualizar contraseña - VARK AI",
};

export default async function UpdatePasswordPage() {
  let sessionValid = false;
  if (supabaseConfig) {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    sessionValid = Boolean(user && !error);
  }

  if (!sessionValid) {
    return (
      <AuthFrame
        title="Sesión de recuperación no disponible"
        description="Solicita un enlace nuevo para cambiar tu contraseña."
      >
        <Link href="/recuperar-contrasena" className="ui-button ui-button-primary">Solicitar un nuevo enlace</Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Cambiar contraseña" description="Elige una contraseña de al menos 8 caracteres.">
      <UpdatePasswordClient />
    </AuthFrame>
  );
}
