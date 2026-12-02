"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

const requiredTravel = 0.9;

type Drag = { pointer: number; origin: number; travel: number };

export function AuthorizeControl({ amount, onAuthorize }: { amount?: string; onAuthorize: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const activeDrag = useRef<Drag>(null);
  const dispatched = useRef(false);
  const alternateHelp = useRef<HTMLParagraphElement>(null);
  const alternateButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [alternate, setAlternate] = useState(false);

  useEffect(() => {
    if (alternate) alternateHelp.current?.focus();
    else if (returnFocus.current) {
      alternateButton.current?.focus();
      returnFocus.current = false;
    }
  }, [alternate]);

  function authorize() {
    if (dispatched.current) return;
    dispatched.current = true;
    onAuthorize();
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || activeDrag.current || !track.current) return;
    const handle = event.currentTarget;
    const travel = track.current.clientWidth - handle.offsetWidth - handle.offsetLeft * 2;
    if (travel <= 0) return;
    handle.setPointerCapture(event.pointerId);
    activeDrag.current = { pointer: event.pointerId, origin: event.clientX, travel };
    setDragging(true);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = activeDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    setOffset(Math.min(drag.travel, Math.max(0, event.clientX - drag.origin)));
  }

  function reset(event: PointerEvent<HTMLDivElement>) {
    if (activeDrag.current?.pointer !== event.pointerId) return;
    activeDrag.current = null;
    setDragging(false);
    setOffset(0);
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    const drag = activeDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    const bounds = track.current?.getBoundingClientRect();
    const withinTrack = bounds && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
    const complete = withinTrack && event.clientX - drag.origin >= drag.travel * requiredTravel;
    reset(event);
    if (complete) authorize();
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
        <span className="vark-authorize-label">Desliza para autorizar</span>
        <div className="vark-authorize-handle" style={{ transform: `translateX(${offset}px)` }}
          onPointerDown={begin} onPointerMove={move} onPointerUp={release} onPointerCancel={reset} onLostPointerCapture={reset}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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
