"use client";

import { type KeyboardEvent, useId, useState } from "react";

import { cn } from "cn";
import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";

/**
 * Saisie de destinataires en « pastilles » : Entrée, virgule, point-virgule
 * ou espace valident une valeur ; un collage de plusieurs adresses est
 * découpé. `normalize` met en forme, `validate` rejette (message affiché).
 */
export function RecipientsInput({
  id,
  value,
  onChange,
  placeholder,
  normalize = (v) => v.trim(),
  validate,
  max,
  invalid,
  disabled,
  splitOnSpace = true,
}: {
  id?: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  normalize?: (raw: string) => string;
  /** Renvoie un message d'erreur, ou `null` si la valeur est acceptée. */
  validate?: (value: string) => string | null;
  max?: number;
  invalid?: boolean;
  disabled?: boolean;
  /** Faux pour les numéros saisis avec espaces (« +225 07 00 00 00 00 »). */
  splitOnSpace?: boolean;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function add(raw: string): boolean {
    const morceaux = raw
      .split(splitOnSpace ? /[\s,;]+/ : /[\n,;]+/)
      .map(normalize)
      .filter(Boolean);
    if (morceaux.length === 0) return true;
    const next = [...value];
    for (const m of morceaux) {
      const probleme = validate?.(m) ?? null;
      if (probleme) {
        setError(`${m} : ${probleme}`);
        return false;
      }
      if (max !== undefined && next.length >= max) {
        setError(`${max} destinataires au plus.`);
        return false;
      }
      if (!next.some((v) => v.toLowerCase() === m.toLowerCase())) next.push(m);
    }
    setError(null);
    onChange(next);
    return true;
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const touches = splitOnSpace ? ["Enter", ",", ";", " ", "Tab"] : ["Enter", ",", ";", "Tab"];
    if (touches.includes(e.key) && draft.trim()) {
      if (e.key !== "Tab") e.preventDefault();
      if (add(draft)) setDraft("");
    } else if (e.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={inputId}
        aria-invalid={Boolean(invalid) || Boolean(error)}
        className={cn(
          "flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-md border bg-transparent px-2 py-1.5 text-sm shadow-xs",
          "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
          "aria-invalid:border-destructive",
          disabled && "pointer-events-none opacity-50",
        )}
      >
        {value.map((v) => (
          <Badge key={v} variant="secondary" className="gap-1 pr-1 font-normal">
            {v}
            <button
              type="button"
              aria-label={`Retirer ${v}`}
              className="rounded-sm opacity-60 hover:opacity-100"
              onClick={() => onChange(value.filter((x) => x !== v))}
            >
              <X className="size-3" />
            </button>
          </Badge>
        ))}
        <input
          id={inputId}
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            if (draft.trim() && add(draft)) setDraft("");
          }}
          onPaste={(e) => {
            const texte = e.clipboardData.getData("text");
            if ((splitOnSpace ? /[\s,;]/ : /[\n,;]/).test(texte.trim())) {
              e.preventDefault();
              add(texte);
            }
          }}
          placeholder={value.length === 0 ? placeholder : undefined}
          className="min-w-32 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </label>
      {error ? <p className="text-destructive text-xs">{error}</p> : null}
    </div>
  );
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

export const emailRecipient = {
  normalize: (v: string) => v.trim().toLowerCase(),
  validate: (v: string) => (EMAIL_PATTERN.test(v) ? null : "adresse e-mail invalide"),
};

export const phoneRecipient = {
  normalize: (v: string) => v.replace(/[\s.()-]/g, ""),
  validate: (v: string) => (E164_PATTERN.test(v) ? null : "format international attendu (+2250700000000)"),
};
