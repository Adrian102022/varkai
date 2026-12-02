import type { ReactNode } from "react";
import { MotionSpinner } from "@/components/motion/feedback";

export function AuthSubmit({ pending, pendingLabel, disabled, children }: {
  pending: boolean;
  pendingLabel: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="submit" disabled={pending || disabled} className="ui-button ui-button-primary w-full">
      {pending ? <><MotionSpinner /> {pendingLabel}</> : children}
    </button>
  );
}
