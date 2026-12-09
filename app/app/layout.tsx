import type { ReactNode } from "react";
import { VarkAssistantProvider } from "@/components/intelligence/assistant-provider";
import { WorkspaceShell } from "@/components/workspace-shell";
import { WorkspaceResilience } from "@/components/resilience/workspace-resilience";
import { VarkMiniChat } from "@/components/intelligence/mini-chat";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { readMemberships } from "@/lib/businesses/server";
import { supabaseConfig } from "@/lib/db/supabase/env";
import { createClient } from "@/lib/db/supabase/server";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { readUserPreferences } from "@/lib/theme/preferences";
import { normalizeAppearance } from "@/lib/theme/theme";
import { voiceDemoEnabled } from "@/lib/voice/demo";
import { browserVoiceEnabled, ttsState, voiceState } from "@/lib/voice/server";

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
  const listen = browserVoiceEnabled();
  const tts = ttsState();
  const hasVoice = listen || tts.enabled;
  const [membershipsResult, demo, preference] = await Promise.all([
    readMemberships(supabase, user.id),
    hasVoice ? voiceDemoEnabled() : Promise.resolve(false),
    readUserPreferences(user.id),
  ]);

  const memberships = membershipsResult.data ?? [];
  const appearance = normalizeAppearance(preference.data?.theme_id, preference.data?.color_mode);
  if (membershipsResult.error || memberships.length === 0) {
    return <ThemeProvider key={user.id} account={user.id} initial={appearance} readError={Boolean(preference.error)}>{children}</ThemeProvider>;
  }

  const voice = hasVoice
    ? {
        enabled: true,
        listen,
        cartesia: config.enabled,
        speaks: tts.enabled,
        demo,
        autoplay: preference.data?.voice_autoplay !== false,
      }
    : { enabled: false, listen: false, speaks: false };

  return (
    <ThemeProvider key={user.id} account={user.id} initial={appearance} readError={Boolean(preference.error)}>
      <WorkspaceResilience userId={user.id} memberships={memberships}>
        <VarkAssistantProvider
          userId={user.id}
          memberships={memberships}
          voice={voice}
          simulation={localVerifyEnabled()}
        >
          <WorkspaceShell memberships={memberships}>{children}</WorkspaceShell>
          <VarkMiniChat />
        </VarkAssistantProvider>
      </WorkspaceResilience>
    </ThemeProvider>
  );
}
