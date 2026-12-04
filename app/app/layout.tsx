import type { ReactNode } from "react";
import { VarkAssistantProvider } from "@/components/intelligence/assistant-provider";
import { VarkMiniChat } from "@/components/intelligence/mini-chat";
import { readMemberships } from "@/lib/businesses/server";
import { supabaseConfig } from "@/lib/db/supabase/env";
import { createClient } from "@/lib/db/supabase/server";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { voiceDemoEnabled } from "@/lib/voice/demo";
import { voiceState } from "@/lib/voice/server";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  if (!supabaseConfig) {
    return <>{children}</>;
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || user.is_anonymous) {
    return <>{children}</>;
  }

  const config = voiceState();
  const [membershipsResult, demo, preference] = await Promise.all([
    readMemberships(supabase, user.id),
    config.enabled ? voiceDemoEnabled() : Promise.resolve(false),
    config.enabled
      ? supabase.from("user_preferences").select("voice_autoplay").eq("user_id", user.id).maybeSingle()
      : Promise.resolve(null),
  ]);

  const memberships = membershipsResult.data ?? [];
  if (membershipsResult.error || memberships.length === 0) {
    return <>{children}</>;
  }

  const voice = config.enabled
    ? {
        enabled: true,
        speaks: Boolean(config.config.voice),
        demo,
        autoplay: preference?.data?.voice_autoplay !== false,
      }
    : { enabled: false, speaks: false };

  return (
    <VarkAssistantProvider
      userId={user.id}
      memberships={memberships}
      voice={voice}
      simulation={localVerifyEnabled()}
    >
      {children}
      <VarkMiniChat />
    </VarkAssistantProvider>
  );
}
