let context: AudioContext | undefined;

/** Prepare audio in the event that starts a review, before the server response arrives. */
export function prepareConfirmationCue() {
  if (typeof AudioContext === "undefined" || navigator.userActivation?.isActive === false) return;
  try {
    if (!context || context.state === "closed") context = new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => undefined);
  } catch {
    // The visible review is complete even when audio is unavailable.
  }
}

export function playConfirmationCue() {
  const audio = context;
  if (audio?.state !== "running") return;

  try {
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    const start = audio.currentTime;
    tone.type = "sine";
    tone.frequency.setValueAtTime(440, start);
    tone.frequency.setValueAtTime(587.33, start + 0.13);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(0.055, start + 0.018);
    envelope.gain.linearRampToValueAtTime(0, start + 0.118);
    envelope.gain.setValueAtTime(0, start + 0.13);
    envelope.gain.linearRampToValueAtTime(0.048, start + 0.148);
    envelope.gain.linearRampToValueAtTime(0, start + 0.29);
    tone.connect(envelope).connect(audio.destination);
    tone.onended = () => {
      tone.disconnect();
      envelope.disconnect();
    };
    tone.start(start);
    tone.stop(start + 0.3);
  } catch {
    // Audio never controls whether a proposal can be reviewed or authorized.
  }
}
