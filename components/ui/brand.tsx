export function Brand({ inverse = false, className = "" }: { inverse?: boolean; className?: string }) {
  return (
    <div className={"inline-flex w-fit items-center gap-2.5 font-semibold " + className}>
      <span aria-hidden="true" className={"grid size-9 grid-cols-3 items-center gap-0.5 rounded-[0.55rem] px-2 " + (inverse ? "bg-mint text-mint-ink" : "bg-petrol text-mint")}>
        <span className="h-2 self-center rounded-full bg-current" />
        <span className="h-3.5 self-center rounded-full bg-current" />
        <span className="h-2.5 self-center rounded-full bg-current" />
      </span>
      <span className={"vark-brand-name whitespace-nowrap text-[1.1rem] tracking-[-0.035em] " + (inverse ? "text-petrol-ink" : "text-ink")}>
        VARK <span className={inverse ? "text-on-dark" : "text-muted"}>AI</span>
      </span>
    </div>
  );
}
