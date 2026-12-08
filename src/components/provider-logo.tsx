"use client";

import { cn } from "cn";
import { siBrevo, siExpo } from "simple-icons";

/**
 * Logos des prestataires de notification : Expo (push), Brevo (e-mail),
 * Twilio (SMS).
 *
 * Expo et Brevo viennent de `simple-icons` (déjà utilisé par le tableau de
 * bord). Twilio n'y figure plus : un monogramme aux couleurs de Twilio le
 * remplace. Pour afficher le logo officiel, déposez le fichier fourni par
 * Twilio (kit de marque) dans `public/images/providers/twilio.svg` et
 * renseignez son chemin dans `PROVIDER_LOGO_FILES`.
 */
export type NotificationProvider = "expo" | "brevo" | "twilio";

const PROVIDER_LOGO_FILES: Partial<Record<NotificationProvider, string>> = {
  // twilio: "/images/providers/twilio.svg",
};

export const providerMeta: Record<NotificationProvider, { name: string; color: string; channel: string }> = {
  expo: { name: "Expo", color: "#1C2024", channel: "Notifications push" },
  brevo: { name: "Brevo", color: "#0B996E", channel: "E-mail" },
  twilio: { name: "Twilio", color: "#F22F46", channel: "SMS" },
};

const sizes = {
  sm: { box: "size-7 rounded-md", icon: "size-4", text: "text-[11px]" },
  md: { box: "size-9 rounded-lg", icon: "size-5", text: "text-sm" },
  lg: { box: "size-12 rounded-xl", icon: "size-7", text: "text-lg" },
} as const;

export function ProviderLogo({
  provider,
  size = "md",
  className,
}: {
  provider: NotificationProvider;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const s = sizes[size];
  const meta = providerMeta[provider];
  const fichier = PROVIDER_LOGO_FILES[provider];

  if (fichier) {
    return (
      // biome-ignore lint/performance/noImgElement: logo statique, sans optimisation utile
      <img src={fichier} alt={meta.name} className={cn(s.box, "border bg-background object-contain p-1", className)} />
    );
  }

  if (provider === "twilio") {
    // Monogramme « T » aux couleurs de Twilio (pas le logo officiel).
    return (
      <span
        role="img"
        aria-label={meta.name}
        className={cn(
          s.box,
          "inline-flex shrink-0 items-center justify-center font-bold text-white",
          s.text,
          className,
        )}
        style={{ backgroundColor: meta.color }}
      >
        T
      </span>
    );
  }

  const icon = provider === "brevo" ? siBrevo : siExpo;
  return (
    <span
      className={cn(s.box, "inline-flex shrink-0 items-center justify-center border bg-background", className)}
      title={meta.name}
    >
      <svg
        viewBox="0 0 24 24"
        role="img"
        aria-label={meta.name}
        // Expo est noir : suit la couleur du thème pour rester lisible en mode sombre.
        className={cn(s.icon, provider === "expo" && "fill-foreground")}
        style={provider === "expo" ? undefined : { fill: `#${icon.hex}` }}
      >
        <title>{meta.name}</title>
        <path d={icon.path} />
      </svg>
    </span>
  );
}
