"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const requiredTravel = 0.9;
const verticalTolerancePx = 56;

type Drag = {
  pointerId: number;
  originX: number;
  travel: number;
  latestOffset: number;
};

export function AuthorizeControl({ amount, onAuthorize }: { amount?: string; onAuthorize: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const activeDrag = useRef<Drag | null>(null);
  const cleanupListeners = useRef<(() => void) | null>(null);
  const dispatched = useRef(false);
  const alternateHelp = useRef<HTMLParagraphElement>(null);
  const alternateButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [offset, setOffset] = useState(0);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [alternate, setAlternate] = useState(false);

  useEffect(() => {
    if (alternate) alternateHelp.current?.focus();
    else if (returnFocus.current) {
      alternateButton.current?.focus();
      returnFocus.current = false;
    }
  }, [alternate]);

  const stopListeners = useCallback(() => {
    cleanupListeners.current?.();
    cleanupListeners.current = null;
  }, []);

  useEffect(() => () => stopListeners(), [stopListeners]);

  function authorize() {
    if (dispatched.current) return;
    dispatched.current = true;
    onAuthorize();
  }

  function cancelDrag() {
    stopListeners();
    activeDrag.current = null;
    setDragging(false);
    setOffset(0);
    setProgress(0);
  }

  function begin(event: ReactPointerEvent<HTMLDivElement>) {
    if (dispatched.current || !event.isPrimary || activeDrag.current || !track.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const handle = event.currentTarget;
    const travel = track.current.clientWidth - handle.offsetWidth - handle.offsetLeft * 2;
    if (travel <= 0) return;

    const drag: Drag = {
      pointerId: event.pointerId,
      originX: event.clientX,
      travel,
      latestOffset: 0,
    };
    activeDrag.current = drag;
    setDragging(true);
    setOffset(0);
    setProgress(0);

    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      /* Window-level listeners continue tracking even if pointer capture is unavailable. */
    }

    const onWindowMove = (moveEvent: PointerEvent) => {
      if (activeDrag.current?.pointerId !== moveEvent.pointerId) return;
      const next = Math.min(drag.travel, Math.max(0, moveEvent.clientX - drag.originX));
      drag.latestOffset = next;
      setOffset(next);
      setProgress(drag.travel > 0 ? next / drag.travel : 0);
    };

    const onWindowUp = (upEvent: PointerEvent) => {
      if (activeDrag.current?.pointerId !== upEvent.pointerId) return;
      const finalOffset = Math.min(drag.travel, Math.max(0, upEvent.clientX - drag.originX));
      const bounds = track.current?.getBoundingClientRect();
      const withinVerticalBand = Boolean(
        bounds && upEvent.clientY >= bounds.top - verticalTolerancePx && upEvent.clientY <= bounds.bottom + verticalTolerancePx,
      );
      const ratio = drag.travel > 0 ? finalOffset / drag.travel : 0;
      const complete = withinVerticalBand && ratio >= requiredTravel;

      stopListeners();
      activeDrag.current = null;
      setDragging(false);

      if (handleRef.current?.hasPointerCapture?.(upEvent.pointerId)) {
        try {
          handleRef.current.releasePointerCapture(upEvent.pointerId);
        } catch {
          /* Ignore release errors after pointerup. */
        }
      }

      if (complete) {
        setOffset(drag.travel);
        setProgress(1);
        authorize();
      } else {
        setOffset(0);
        setProgress(0);
      }
    };

    const onWindowCancel = (cancelEvent: PointerEvent) => {
      if (activeDrag.current?.pointerId !== cancelEvent.pointerId) return;
      cancelDrag();
    };

    window.addEventListener("pointermove", onWindowMove);
    window.addEventListener("pointerup", onWindowUp);
    window.addEventListener("pointercancel", onWindowCancel);
    cleanupListeners.current = () => {
      window.removeEventListener("pointermove", onWindowMove);
      window.removeEventListener("pointerup", onWindowUp);
      window.removeEventListener("pointercancel", onWindowCancel);
    };
  }

  if (alternate) {
    return (
      <div className="space-y-2">
        <p ref={alternateHelp} tabIndex={-1} className="rounded-control text-sm text-muted">Para continuar, autoriza la operación que acabas de revisar.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="ui-button ui-button-primary" onClick={authorize}>Autorizar {amount ?? "operación"}</button>
          <button type="button" className="ui-button ui-button-ghost" onClick={() => {
            returnFocus.current = true;
            setAlternate(false);
          }}>Volver al gesto</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div ref={track} aria-hidden="true" data-dragging={dragging} className="vark-authorize-track">
        <div className="vark-authorize-fill" style={{ transform: `scaleX(${progress})` }} />
        <span className="vark-authorize-label">
          {progress >= requiredTravel ? "Suelta para autorizar" : "Desliza para autorizar"}
        </span>
        <div
          ref={handleRef}
          className="vark-authorize-handle"
          style={{ transform: `translateX(${offset}px)` }}
          onPointerDown={begin}
        >
          <svg aria-hidden="true" className="pointer-events-none" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12h15m-6-6 6 6-6 6" />
          </svg>
        </div>
      </div>
      <button ref={alternateButton} type="button" className="ui-button ui-button-ghost mt-0.5 px-1" onClick={() => setAlternate(true)}>
        Autorizar sin deslizar
      </button>
    </div>
  );
}
