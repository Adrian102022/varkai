"use client";

import { useState } from "react";

export function AuthField({
  name,
  label,
  type = "text",
  autoComplete,
  placeholder,
  error,
}: {
  name: string;
  label: string;
  type?: "text" | "email" | "password";
  autoComplete?: string;
  placeholder?: string;
  error?: string;
}) {
  const [value, setValue] = useState("");
  return (
    <div className="min-w-0">
      <label htmlFor={name} className="block text-sm font-semibold text-ink">{label}</label>
      <input
        type={type}
        id={name}
        name={name}
        value={value}
        onChange={event => setValue(event.target.value)}
        required
        autoComplete={autoComplete}
        spellCheck={type === "email" ? false : undefined}
        autoCapitalize={type === "email" ? "none" : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? name + "-error" : undefined}
        className="ui-input mt-1.5 w-full"
        placeholder={placeholder}
      />
      {error && <p id={name + "-error"} role="alert" className="mt-1.5 text-sm text-error-text">{error}</p>}
    </div>
  );
}
