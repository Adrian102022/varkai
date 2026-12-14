type Phase = "off" | "ready" | "awaiting-audio";

export function createContinuousVoiceCycle() {
  let phase: Phase = "off";
  let ticket = 0;
  return {
    isEnabled() { return phase !== "off"; },
    enable() { ticket++; phase = "ready"; },
    stop() { ticket++; phase = "off"; },
    waitForAudio() {
      if (phase !== "ready") return null;
      phase = "awaiting-audio";
      return ++ticket;
    },
    finish(id: number, naturalEnd: boolean) {
      if (ticket !== id || phase !== "awaiting-audio") return "stale";
      phase = naturalEnd ? "ready" : "off";
      return naturalEnd ? "resume" : "stop";
    },
  };
}
