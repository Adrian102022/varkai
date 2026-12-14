"use client";

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { prepareConfirmationCue } from "@/components/confirm/confirmation-cue";
import { useVoicePlayback } from "@/components/voice/playback";
import type { VoiceHandle } from "@/components/voice/vark-voice";
import { createSubmissionGate } from "@/lib/voice/conversation";
import { cancelOffer, confirmOffer, interpretTurn, openConversation } from "@/lib/ai/actions";
import {
  assistantSectionMeta,
  resolveAssistantSection,
  type AssistantSection,
  type AssistantSectionInfo,
} from "@/lib/ai/context";
import type { Reply } from "@/lib/ai/contracts";
import type { BusinessMembership } from "@/lib/businesses/server";
import {
  authorizeWithSpeech,
  cancelWithSpeech,
  interpretVoiceDemo,
  interpretVoiceTurn,
  type VoiceAvailability,
  type VoiceReply,
} from "@/lib/voice/actions";
import type { AssistantMessage } from "./message-view";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";
import { draftKey, packDraft, readDraft, unpackDraft, writeDraft } from "@/lib/resilience/drafts";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";

type ReviewState = { id: number; result?: Reply };

type Bucket = {
  scope?: string;
  businessText?: string;
  businessMessages?: AssistantMessage[];
  demoText: string;
  demoMessages: AssistantMessage[];
};

type PersistedChat = {
  scope?: string;
  messages: Omit<AssistantMessage, "audio" | "confirmationAudio">[];
};

const emptyBucket = (): Bucket => ({
  demoText: "",
  demoMessages: [],
});

const emptyPersistedChat: PersistedChat = { messages: [] };
const chatCache = new Map<string, { raw: string | null; value: PersistedChat }>();

const draftStorageKey = (userId: string, businessId: string) => draftKey(userId, businessId, "intelligence");
const chatStorageKey = (userId: string, businessId: string) => "vark-assistant-chat:" + userId + ":" + businessId;

const noDraft = () => "";
const noChat = () => emptyPersistedChat;
const subscribeStorage = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};

function readStoredDraft(userId: string, businessId: string): string {
  const raw = readDraft(draftStorageKey(userId, businessId));
  const text = unpackDraft(raw);
  if (typeof text === "string") return text.slice(0, 500);
  if (raw) return "";
  return readDraft("vark-intelligence:" + userId + ":" + businessId).slice(0, 500);
}

function writeStoredDraft(userId: string, businessId: string, value: string) {
  const saved = writeDraft(draftStorageKey(userId, businessId), value ? packDraft(value.slice(0, 500)) : "");
  if (saved) writeDraft("vark-intelligence:" + userId + ":" + businessId, "");
}

function readStoredChat(userId: string, businessId: string): PersistedChat {
  try {
    const key = chatStorageKey(userId, businessId);
    const raw = sessionStorage.getItem(key);
    const cached = chatCache.get(key);
    if (cached && cached.raw === raw) return cached.value;
    if (!raw) {
      chatCache.set(key, { raw: null, value: emptyPersistedChat });
      return emptyPersistedChat;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      chatCache.set(key, { raw, value: emptyPersistedChat });
      return emptyPersistedChat;
    }
    const candidate = parsed as { scope?: unknown; messages?: unknown };
    const scope = typeof candidate.scope === "string" ? candidate.scope : undefined;
    const value: PersistedChat = { scope, messages: [] };
    chatCache.set(key, { raw, value });
    return value;
  } catch {
    return emptyPersistedChat;
  }
}

function writeStoredChat(userId: string, businessId: string, scope: string | undefined, messages: AssistantMessage[]) {
  try {
    const key = chatStorageKey(userId, businessId);
    if (!messages.length && !scope) {
      sessionStorage.removeItem(key);
      chatCache.set(key, { raw: null, value: emptyPersistedChat });
      return;
    }
    const compact: PersistedChat = { scope, messages: [] };
    const raw = JSON.stringify(compact);
    sessionStorage.setItem(key, raw);
    chatCache.set(key, { raw, value: compact });
  } catch {
    /* Conversation remains in memory. */
  }
}

/** `source: "voice"`: transcripción final enviada sola. Se descarta si repite la anterior dentro de la ventana de duplicados. */

export type AssistantTurnPhase = "idle" | "preparing" | "interpreting" | "ready" | "clarify" | "error";

export const assistantTurnPhaseLabels: Record<AssistantTurnPhase, string> = {
  idle: "",
  preparing: "Preparando Intelligence…",
  interpreting: "Interpretando solicitud…",
  ready: "Respuesta disponible",
  clarify: "Necesita aclaración",
  error: "Error recuperable",
};

type SendTurnOptions = {
  consumeDraft?: boolean;
  autoplay?: boolean;
  resetHistory?: boolean;
  /** Dictado de VARK Voice: pasa por la barrera de duplicados y queda marcado en el historial. */
  source?: "voice" | "text";
  onAudioFinished?: (naturalEnd: boolean) => void;
};

export type VarkAssistantValue = {
  userId: string;
  businessId?: string;
  businessName?: string;
  simulation: boolean;
  voice: VoiceAvailability;
  section: AssistantSection;
  sectionInfo: AssistantSectionInfo;
  isFullView: boolean;
  open: boolean;
  setOpen: (next: boolean) => void;
  demo: boolean;
  toggleDemo: () => void;
  text: string;
  setText: (value: string) => void;
  messages: AssistantMessage[];
  scope?: string;
  working: boolean;
  turnPhase: AssistantTurnPhase;
  turnPhaseLabel: string;
  connectionError: string;
  draftSaved: boolean;
  busy: boolean;
  review?: ReviewState;
  reviewing?: AssistantMessage;
  openReview: (id: number) => void;
  closeReview: () => void;
  playback: ReturnType<typeof useVoicePlayback>;
  registerVoiceHandle: (handle: VoiceHandle | null) => void;
  stopCapture: () => void;
  registerLauncherElement: (element: HTMLButtonElement | null) => void;
  focusLauncher: () => void;
  sendTurn: (instruction: string, options?: SendTurnOptions) => Promise<void>;
  cancelPendingTurn: () => void;
  confirmTurn: (options?: { autoplay?: boolean }) => void;
  cancelTurn: (options?: { autoplay?: boolean }) => void;
  correctTurn: () => void;
  resetConversation: () => void;
  expandToFullView: () => void;
};

const VarkAssistantContext = createContext<VarkAssistantValue | null>(null);

export function useVarkAssistant() {
  const value = useContext(VarkAssistantContext);
  if (!value) throw new Error("useVarkAssistant debe usarse dentro de VarkAssistantProvider");
  return value;
}

function SearchParamsBusinessSync({ onChange }: { onChange: (negocio: string | undefined) => void }) {
  const searchParams = useSearchParams();
  const negocio = searchParams.get("negocio") ?? undefined;
  useEffect(() => {
    onChange(negocio);
  }, [negocio, onChange]);
  return null;
}

export function VarkAssistantProvider({
  userId,
  memberships,
  voice,
  simulation,
  children,
}: {
  userId: string;
  memberships: BusinessMembership[];
  voice: VoiceAvailability;
  simulation: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/app";
  const router = useRouter();
  const [requestedBusiness, setRequestedBusiness] = useState<string | undefined>(undefined);
  const activeMembership = useMemo(
    () => (requestedBusiness === undefined ? memberships[0] : memberships.find(({ business }) => business.id === requestedBusiness)),
    [memberships, requestedBusiness],
  );
  const businessId = activeMembership?.business.id;
  const businessName = activeMembership?.business.name;

  const section = resolveAssistantSection(pathname);
  const sectionInfo = assistantSectionMeta[section];
  const isFullView = section === "inteligencia";

  const [open, setOpenState] = useState(false);
  const [prevFullView, setPrevFullView] = useState(isFullView);
  if (isFullView !== prevFullView) {
    setPrevFullView(isFullView);
    if (isFullView && open) setOpenState(false);
  }

  const [demo, setDemo] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [turnPhase, setTurnPhase] = useState<AssistantTurnPhase>("idle");
  const [connectionError, setConnectionError] = useState("");
  const { canSend, check } = useWorkspaceConnection();
  const [busy, start] = useTransition();
  const [reviewByBusiness, setReviewByBusiness] = useState<Record<string, ReviewState | undefined>>({});
  const [buckets, setBuckets] = useState<Record<string, Bucket>>({});

  const playback = useVoicePlayback();
  const voiceControl = useRef<VoiceHandle | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const demoStage = useRef("initial");
  const locking = useRef(false);
  const requestToken = useRef(0);
  const pendingTurnRef = useRef<{ businessId: string; isDemoMode: boolean; id: number; instruction: string } | null>(null);
  const serial = useRef(0);
  const voiceGate = useRef(createSubmissionGate());
  const verifiedScopes = useRef(new Set<string>());
  const warmedScopes = useRef(new Map<string, Promise<{ scope?: string; error?: string }>>());

  const storedDraft = useSyncExternalStore(
    subscribeStorage,
    useCallback(() => (businessId ? readStoredDraft(userId, businessId) : ""), [userId, businessId]),
    noDraft,
  );
  const storedChat = useSyncExternalStore(
    subscribeStorage,
    useCallback(() => (businessId ? readStoredChat(userId, businessId) : emptyPersistedChat), [userId, businessId]),
    noChat,
  );

  const registerVoiceHandle = useCallback((handle: VoiceHandle | null) => {
    voiceControl.current = handle;
  }, []);

  const stopCapture = useCallback(() => {
    voiceControl.current?.suspend();
  }, []);

  const registerLauncherElement = useCallback((element: HTMLButtonElement | null) => {
    launcherRef.current = element;
  }, []);

  const focusLauncher = useCallback(() => {
    requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  const setOpen = useCallback((next: boolean) => {
    if (!next) {
      voiceControl.current?.suspend();
      playback.stop();
    }
    setOpenState(next);
  }, [playback]);

  // Verify persisted sessionStorage scope against server once per active business session.
  useEffect(() => {
    if (!canSend || !businessId || !storedChat.scope) return;
    const verificationKey = userId + ":" + businessId;
    if (verifiedScopes.current.has(verificationKey)) return;
    verifiedScopes.current.add(verificationKey);
    const persistedScope = storedChat.scope;
    let cancelled = false;
    void openConversation(businessId)
      .then(session => {
        if (cancelled || !session.scope) return;
        if (session.scope !== persistedScope) {
          writeStoredChat(userId, businessId, session.scope, []);
          setBuckets(previous => {
            const current = previous[businessId] ?? emptyBucket();
            return {
              ...previous,
              [businessId]: { ...current, scope: session.scope, businessMessages: [] },
            };
          });
        }
      })
      .catch(() => { verifiedScopes.current.delete(verificationKey); });
    return () => {
      cancelled = true;
    };
  }, [userId, businessId, storedChat.scope, canSend]);

  // Precalienta el scope del negocio sin consumir créditos ni llamar modelos cuando el usuario abre Intelligence o el mini chat.
  useEffect(() => {
    if (!canSend || !businessId || (!isFullView && !open)) return;
    const currentScope = buckets[businessId]?.scope ?? storedChat.scope;
    if (currentScope) return;
    const warmKey = userId + ":" + businessId;
    if (warmedScopes.current.has(warmKey)) return;
    let cancelled = false;
    const promise = openConversation(businessId);
    warmedScopes.current.set(warmKey, promise);
    void promise
      .then(session => {
        if (cancelled || !session.scope) return;
        writeStoredChat(userId, businessId, session.scope, []);
        setBuckets(previous => {
          const current = previous[businessId] ?? emptyBucket();
          if (current.scope) return previous;
          return { ...previous, [businessId]: { ...current, scope: session.scope } };
        });
      })
      .catch(() => { warmedScopes.current.delete(warmKey); });
    return () => {
      cancelled = true;
    };
  }, [buckets, businessId, canSend, isFullView, open, storedChat.scope, userId]);

  const activeBucket = businessId ? buckets[businessId] : undefined;
  const businessMessages = useMemo(
    () => activeBucket?.businessMessages ?? storedChat.messages,
    [activeBucket?.businessMessages, storedChat.messages],
  );
  const businessText = activeBucket?.businessText ?? storedDraft;
  const scope = activeBucket?.scope ?? storedChat.scope;
  const modeMessages = useMemo(
    () => (demo ? (activeBucket?.demoMessages ?? []) : businessMessages),
    [demo, activeBucket?.demoMessages, businessMessages],
  );
  const text = demo ? (activeBucket?.demoText ?? "") : businessText;
  const review = businessId ? reviewByBusiness[businessId] : undefined;
  const reviewing = review ? modeMessages.find(item => item.id === review.id) : undefined;
  const working = busy || voiceBusy;
  const speechEnabled = voice.speaks || voice.cartesia === true;

  const setText = useCallback((value: string) => {
    if (!businessId) return;
    setConnectionError("");
    if (!demo) writeStoredDraft(userId, businessId, value);
    setBuckets(previous => {
      const current = previous[businessId] ?? emptyBucket();
      return {
        ...previous,
        [businessId]: demo ? { ...current, demoText: value } : { ...current, businessText: value },
      };
    });
  }, [businessId, demo, userId]);

  const setModeMessages = useCallback((
    targetBusiness: string,
    isDemoMode: boolean,
    fallbackMessages: AssistantMessage[],
    fallbackScope: string | undefined,
    updater: (previous: AssistantMessage[]) => AssistantMessage[],
    nextScope?: string | null,
  ) => {
    setBuckets(previous => {
      const current = previous[targetBusiness] ?? emptyBucket();
      if (isDemoMode) {
        return { ...previous, [targetBusiness]: { ...current, demoMessages: updater(current.demoMessages) } };
      }
      const resolvedScope = nextScope === undefined ? (current.scope ?? fallbackScope) : (nextScope ?? undefined);
      const baseMessages = current.businessMessages ?? fallbackMessages;
      const nextMessages = updater(baseMessages);
      writeStoredChat(userId, targetBusiness, resolvedScope, nextMessages);
      return {
        ...previous,
        [targetBusiness]: { ...current, scope: resolvedScope, businessMessages: nextMessages },
      };
    });
  }, [userId]);

  const patchMessage = useCallback((
    targetBusiness: string,
    isDemoMode: boolean,
    fallbackMessages: AssistantMessage[],
    fallbackScope: string | undefined,
    id: number,
    patch: Partial<AssistantMessage>,
    nextScope?: string | null,
  ) => {
    setModeMessages(
      targetBusiness,
      isDemoMode,
      fallbackMessages,
      fallbackScope,
      previous => previous.map(item => (item.id === id ? { ...item, ...patch } : item)),
      nextScope,
    );
  }, [setModeMessages]);

  const openReview = useCallback((id: number) => {
    if (!businessId) return;
    prepareConfirmationCue();
    setReviewByBusiness(previous => ({ ...previous, [businessId]: { id } }));
  }, [businessId]);

  const closeReview = useCallback(() => {
    if (!businessId) return;
    playback.stop();
    setReviewByBusiness(previous => ({ ...previous, [businessId]: undefined }));
  }, [businessId, playback]);

  const toggleDemo = useCallback(() => {
    if (locking.current) return;
    voiceControl.current?.suspend();
    playback.stop();
    setDemo(previous => !previous);
  }, [playback]);

  const cancelPendingTurn = useCallback(() => {
    if (!locking.current) return;
    requestToken.current++;
    const active = pendingTurnRef.current;
    pendingTurnRef.current = null;
    locking.current = false;
    setVoiceBusy(false);
    setTurnPhase("idle");
    if (active) {
      if (!text.trim()) setText(active.instruction);
      patchMessage(
        active.businessId,
        active.isDemoMode,
        active.isDemoMode ? [] : storedChat.messages,
        active.isDemoMode ? undefined : storedChat.scope,
        active.id,
        { reply: { error: true, message: "Consulta cancelada. Puedes corregir o enviar otra instrucción." } },
      );
    }
  }, [patchMessage, setText, storedChat.messages, storedChat.scope, text]);

  const sendTurn = useCallback(async (instruction: string, options?: SendTurnOptions) => {
    const targetBusiness = businessId;
    if (!targetBusiness || !instruction.trim()) { options?.onAudioFinished?.(false); return; }
    if (options?.source === "voice") {
      // Segunda barrera contra duplicados: un mismo dictado entregado dos veces por el proveedor no crea otro turno.
      if (!voiceGate.current(instruction, Date.now())) return;
    }
    if (locking.current) {
      setConnectionError("La consulta anterior sigue pendiente. Espera su resultado o cancélala antes de reenviar.");
      options?.onAudioFinished?.(false);
      return;
    }
    if (!canSendNow(canSend)) {
      if (!text.trim()) setText(instruction);
      setConnectionError(needsConnection);
      options?.onAudioFinished?.(false);
      setTurnPhase("error");
      return;
    }
    setConnectionError("");
    const isDemoMode = demo;
    const fallbackMessages = isDemoMode ? [] : storedChat.messages;
    const fallbackScope = isDemoMode ? undefined : storedChat.scope;
    const currentScope = buckets[targetBusiness]?.scope ?? fallbackScope;
    const shouldAutoplay = options?.autoplay ?? (voice.autoplay !== false);

    if (!isDemoMode) prepareConfirmationCue();
    if (voice.speaks) playback.arm();
    playback.stop();
    voiceControl.current?.suspend({ keepConversation: true });

    const maxExisting = (buckets[targetBusiness]?.businessMessages ?? fallbackMessages).reduce((max, item) => Math.max(max, item.id), 0);
    if (maxExisting > serial.current) serial.current = maxExisting;
    const id = ++serial.current;
    const token = ++requestToken.current;
    pendingTurnRef.current = { businessId: targetBusiness, isDemoMode, id, instruction };

    setModeMessages(targetBusiness, isDemoMode, fallbackMessages, fallbackScope, previous => [...previous.slice(-7), { id, instruction, ...(options?.source === "voice" ? { source: "voice" as const } : {}) }]);
    locking.current = true;
    setVoiceBusy(true);
    setTurnPhase(currentScope || isDemoMode ? "interpreting" : "preparing");

    let detached = false;
    let handedToPlayback = false;
    const request = (async () => {
      let result: VoiceReply;
      let resolvedScope = currentScope;
      if (isDemoMode) {
        const demoResult = await interpretVoiceDemo(targetBusiness, instruction, demoStage.current);
        demoStage.current = demoResult.stage;
        result = demoResult;
      } else {
        const warmKey = userId + ":" + targetBusiness;
        const inFlight = warmedScopes.current.get(warmKey);
        const session = resolvedScope
          ? { scope: resolvedScope }
          : await (inFlight ?? openConversation(targetBusiness));
        if (!session.scope) return { result: { reply: { error: true, message: session.error ?? "No se pudo abrir la conversación." }, speech: "" }, resolvedScope };
        resolvedScope = session.scope;
        if (requestToken.current === token) setTurnPhase("interpreting");
        const routeContext = { section };
        result = speechEnabled
          ? await interpretVoiceTurn(targetBusiness, resolvedScope, instruction, routeContext)
          : { reply: await interpretTurn(targetBusiness, resolvedScope, instruction, routeContext), speech: "" };
      }

      return { result, resolvedScope };
    })();

    try {
      const { result, resolvedScope } = await withDeadline(request, 32_000);
      if (requestToken.current !== token) return;
      const nextScope = result.reply.reopen ? null : resolvedScope;
      if (options?.consumeDraft && !result.reply.error) {
        if (!isDemoMode) writeStoredDraft(userId, targetBusiness, "");
        setBuckets(previous => {
          const current = previous[targetBusiness] ?? emptyBucket();
          return {
            ...previous,
            [targetBusiness]: isDemoMode ? { ...current, demoText: "" } : { ...current, businessText: "" },
          };
        });
      }
      patchMessage(targetBusiness, isDemoMode, fallbackMessages, fallbackScope, id, { reply: result.reply, audio: result }, nextScope);
      if (result.reply.error) setTurnPhase("error");
      else if (result.reply.choose || (!result.reply.offer && /\?$/.test(result.reply.message.trim()))) setTurnPhase("clarify");
      else setTurnPhase("ready");
      if (result.reply.offer) {
        setReviewByBusiness(previous => ({ ...previous, [targetBusiness]: { id } }));
      }
      if (result.spoken && shouldAutoplay) {
        const canContinue = !result.reply.offer && !result.reply.error && !result.reply.reopen && !result.reply.blocked;
        handedToPlayback = Boolean(canContinue && options?.onAudioFinished);
        void playback.play(String(id), result.spoken, handedToPlayback ? naturalEnd => {
          options?.onAudioFinished?.(naturalEnd && requestToken.current === token);
        } : undefined);
      }
    } catch {
      if (requestToken.current !== token) return;
      detached = true;
      void request.then(() => { if (requestToken.current === token) locking.current = false; }, () => { if (requestToken.current === token) locking.current = false; });
      check();
      setTurnPhase("error");
      if (!text.trim()) setText(instruction);
      patchMessage(targetBusiness, isDemoMode, fallbackMessages, fallbackScope, id, {
        reply: { error: true, message: "Se interrumpió la consulta. Reenvía el texto cuando se restablezca la conexión." },
      });
    } finally {
      if (!handedToPlayback) options?.onAudioFinished?.(false);
      if (requestToken.current === token) {
        pendingTurnRef.current = null;
        if (!detached) locking.current = false;
        setVoiceBusy(false);
      }
    }
  }, [buckets, businessId, canSend, check, demo, patchMessage, playback, section, setModeMessages, setText, speechEnabled, storedChat.messages, storedChat.scope, text, userId, voice.autoplay, voice.speaks]);
  const confirmTurn = useCallback((options?: { autoplay?: boolean }) => {
    const targetBusiness = businessId;
    const currentReview = targetBusiness ? reviewByBusiness[targetBusiness] : undefined;
    const currentBucket = targetBusiness ? buckets[targetBusiness] : undefined;
    const fallbackMessages = storedChat.messages;
    const fallbackScope = storedChat.scope;
    const currentScope = currentBucket?.scope ?? fallbackScope;
    const activeMessages = currentBucket?.businessMessages ?? fallbackMessages;
    const targetMessage = currentReview ? activeMessages.find(item => item.id === currentReview.id) : undefined;
    const offer = targetMessage?.reply?.offer;
    if (!targetBusiness || !currentScope || !offer || !currentReview || locking.current || !canSendNow(canSend)) return;

    const id = currentReview.id;
    const shouldAutoplay = options?.autoplay ?? (voice.autoplay !== false);
    playback.arm();
    playback.stop();
    locking.current = true;

    start(async () => {
      let confirmation: Reply;
      try {
        if (speechEnabled) {
          const spoken = await withDeadline(authorizeWithSpeech(targetBusiness, currentScope, offer.id, offer.digest), 50_000);
          confirmation = spoken.reply;
          patchMessage(targetBusiness, false, fallbackMessages, fallbackScope, id, { confirmationAudio: spoken });
          if (spoken.spoken && shouldAutoplay) {
            void playback.play(id + ":confirm", spoken.spoken);
          }
        } else {
          confirmation = await withDeadline(confirmOffer(targetBusiness, currentScope, offer.id, offer.digest), 45_000);
        }
      } catch {
        check();
        confirmation = { error: true, message: waitingForReceipt };
      } finally {
        locking.current = false;
      }
      patchMessage(targetBusiness, false, fallbackMessages, fallbackScope, id, { confirmation });
      if (!confirmation.error && confirmation.redirectTo) {
        setReviewByBusiness(previous => ({ ...previous, [targetBusiness]: undefined }));
        setOpenState(false);
        router.push(confirmation.redirectTo);
        router.refresh();
        return;
      }
      setReviewByBusiness(previous => ({ ...previous, [targetBusiness]: { id, result: confirmation } }));
      if (!confirmation.error) {
        router.refresh();
      }
    });
  }, [buckets, businessId, canSend, check, patchMessage, playback, reviewByBusiness, router, speechEnabled, storedChat.messages, storedChat.scope, voice.autoplay]);

  const cancelTurn = useCallback((options?: { autoplay?: boolean }) => {
    const targetBusiness = businessId;
    const currentReview = targetBusiness ? reviewByBusiness[targetBusiness] : undefined;
    const currentBucket = targetBusiness ? buckets[targetBusiness] : undefined;
    const fallbackMessages = storedChat.messages;
    const fallbackScope = storedChat.scope;
    const currentScope = currentBucket?.scope ?? fallbackScope;
    const activeMessages = currentBucket?.businessMessages ?? fallbackMessages;
    const targetMessage = currentReview ? activeMessages.find(item => item.id === currentReview.id) : undefined;
    const offer = targetMessage?.reply?.offer;
    if (!targetBusiness || !currentScope || !offer || !currentReview || locking.current || !canSendNow(canSend)) return;

    const id = currentReview.id;
    const shouldAutoplay = options?.autoplay ?? (voice.autoplay !== false);
    if (voice.speaks) playback.arm();
    playback.stop();
    locking.current = true;

    start(async () => {
      let confirmation: Reply;
      try {
        if (speechEnabled) {
          const spoken = await cancelWithSpeech(targetBusiness, currentScope, offer.id);
          confirmation = spoken.reply;
          patchMessage(targetBusiness, false, fallbackMessages, fallbackScope, id, { confirmationAudio: spoken });
          if (spoken.spoken && shouldAutoplay) {
            void playback.play(id + ":confirm", spoken.spoken);
          }
        } else {
          confirmation = await cancelOffer(targetBusiness, currentScope, offer.id);
        }
      } catch {
        confirmation = { error: true, message: "No pudimos comprobar la cancelación. La propuesta sigue su plazo de vencimiento." };
      } finally {
        locking.current = false;
      }
      patchMessage(targetBusiness, false, fallbackMessages, fallbackScope, id, { confirmation, closed: "cancelled" });
      setReviewByBusiness(previous => ({ ...previous, [targetBusiness]: undefined }));
    });
  }, [buckets, businessId, canSend, patchMessage, playback, reviewByBusiness, speechEnabled, storedChat.messages, storedChat.scope, voice.autoplay, voice.speaks]);

  const correctTurn = useCallback(() => {
    if (!businessId || !reviewing) return;
    patchMessage(businessId, false, storedChat.messages, storedChat.scope, reviewing.id, { closed: "correcting" });
    setText(reviewing.instruction);
    setReviewByBusiness(previous => ({ ...previous, [businessId]: undefined }));
    playback.stop();
  }, [businessId, patchMessage, playback, reviewing, setText, storedChat.messages, storedChat.scope]);

  const resetConversation = useCallback(() => {
    if (!businessId || working || review) return;
    if (demo) {
      demoStage.current = "initial";
      playback.stop();
      setModeMessages(businessId, true, [], undefined, () => []);
      return;
    }
    playback.stop();
    void sendTurn("Empieza de nuevo").then(() => {
      setModeMessages(businessId, false, storedChat.messages, storedChat.scope, previous => previous.slice(-1));
    });
  }, [businessId, demo, playback, review, sendTurn, setModeMessages, storedChat.messages, storedChat.scope, working]);

  const expandToFullView = useCallback(() => {
    if (!businessId) return;
    voiceControl.current?.suspend();
    setOpenState(false);
    router.push("/app/inteligencia?" + new URLSearchParams({ negocio: businessId }).toString());
  }, [businessId, router]);

  const draftSaved = Boolean(!demo && businessId && text && storedDraft === text);
  const turnPhaseLabel = assistantTurnPhaseLabels[turnPhase];

  const value = useMemo<VarkAssistantValue>(() => ({
    userId,
    businessId,
    businessName,
    simulation,
    voice,
    section,
    sectionInfo,
    isFullView,
    open: open && !isFullView,
    setOpen,
    demo,
    toggleDemo,
    text,
    setText,
    messages: modeMessages,
    scope,
    working,
    turnPhase,
    turnPhaseLabel,
    connectionError,
    draftSaved,
    busy,
    review,
    reviewing,
    openReview,
    closeReview,
    playback,
    registerVoiceHandle,
    stopCapture,
    registerLauncherElement,
    focusLauncher,
    sendTurn,
    cancelPendingTurn,
    confirmTurn,
    cancelTurn,
    correctTurn,
    resetConversation,
    expandToFullView,
  }), [
    busy,
    businessId,
    businessName,
    cancelPendingTurn,
    cancelTurn,
    closeReview,
    confirmTurn,
    connectionError,
    correctTurn,
    demo,
    draftSaved,
    expandToFullView,
    focusLauncher,
    isFullView,
    modeMessages,
    open,
    openReview,
    playback,
    registerLauncherElement,
    registerVoiceHandle,
    resetConversation,
    review,
    reviewing,
    scope,
    section,
    sectionInfo,
    sendTurn,
    setOpen,
    setText,
    simulation,
    stopCapture,
    text,
    toggleDemo,
    turnPhase,
    turnPhaseLabel,
    userId,
    voice,
    working,
  ]);

  return (
    <VarkAssistantContext.Provider value={value}>
      <Suspense fallback={null}>
        <SearchParamsBusinessSync onChange={setRequestedBusiness} />
      </Suspense>
      {children}
    </VarkAssistantContext.Provider>
  );
}
