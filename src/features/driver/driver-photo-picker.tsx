"use client";

import { useEffect, useRef, useState } from "react";

import { Camera, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { DriverAvatar } from "@/features/driver/driver-avatar";

/** Mêmes limites que l'API (`PUT /drivers/:id/photo`). */
export const DRIVER_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const DRIVER_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Photo choisie dans le formulaire, appliquée APRÈS l'enregistrement du conducteur :
 *   - `file` : nouvelle photo à envoyer ;
 *   - `remove` : retirer la photo actuelle.
 */
export interface DriverPhotoChange {
  file: File | null;
  remove: boolean;
}

export const NO_PHOTO_CHANGE: DriverPhotoChange = { file: null, remove: false };

/** Choix de la photo du conducteur : aperçu rond, changer, retirer. */
export function DriverPhotoPicker({
  name,
  currentUrl,
  value,
  onChange,
  disabled,
}: {
  name: string;
  currentUrl?: string | null;
  value: DriverPhotoChange;
  onChange: (change: DriverPhotoChange) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Aperçu local de la photo choisie, libéré quand elle change.
  useEffect(() => {
    if (!value.file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value.file]);

  const shown = preview ?? (value.remove ? null : (currentUrl ?? null));

  function pick(file: File | undefined) {
    if (!file) return;
    if (!DRIVER_PHOTO_TYPES.includes(file.type)) {
      setError("Format accepté : JPG, PNG ou WebP.");
      return;
    }
    if (file.size > DRIVER_PHOTO_MAX_BYTES) {
      setError("La photo dépasse 5 Mo.");
      return;
    }
    setError(null);
    onChange({ file, remove: false });
  }

  return (
    <Field className="gap-1.5" data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="driver-photo">Photo</FieldLabel>
      <div className="flex items-center gap-4">
        <DriverAvatar name={name || "?"} photoUrl={shown} className="size-16 text-lg" />
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            id="driver-photo"
            type="file"
            accept={DRIVER_PHOTO_TYPES.join(",")}
            className="sr-only"
            disabled={disabled}
            onChange={(event) => {
              pick(event.target.files?.[0]);
              // Permet de rechoisir le même fichier après un retrait.
              event.target.value = "";
            }}
          />
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => input.current?.click()}>
            <Camera data-icon="inline-start" />
            {shown ? "Changer la photo" : "Ajouter une photo"}
          </Button>
          {shown ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange({ file: null, remove: Boolean(currentUrl) })}
            >
              <Trash2 data-icon="inline-start" />
              Retirer
            </Button>
          ) : null}
        </div>
      </div>
      <FieldDescription>JPG, PNG ou WebP, 5 Mo maximum. Recadrée en cercle, centrée sur le visage.</FieldDescription>
      {error ? <FieldError>{error}</FieldError> : null}
    </Field>
  );
}
