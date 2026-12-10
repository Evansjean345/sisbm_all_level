"use client";

import { cn } from "cn";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

/** Initiales d'un nom (« Awa Traoré » → « AT »). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

/**
 * Photo d'un conducteur dans un cercle (Cloudinary, dossier `driver`), ou ses
 * initiales s'il n'a pas de photo.
 */
export function DriverAvatar({
  name,
  photoUrl,
  className,
  size = "default",
}: {
  name: string;
  photoUrl?: string | null;
  className?: string;
  size?: "default" | "sm" | "lg";
}) {
  return (
    <Avatar size={size} className={className}>
      {photoUrl ? <AvatarImage src={photoUrl} alt={`Photo de ${name}`} /> : null}
      <AvatarFallback className={cn("bg-primary/10 font-medium text-primary")}>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
