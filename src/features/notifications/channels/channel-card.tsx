"use client";

import { useState } from "react";

import Link from "next/link";

import { Building2, FlaskConical, Save, Smartphone, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { type NotificationProvider, ProviderLogo, providerMeta } from "@/components/provider-logo";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { emailRecipient, phoneRecipient, RecipientsInput } from "@/features/notifications/recipients-input";
import { useTestAlertChannel, useUpdateAlertChannel } from "@/hooks/api/use-notifications";
import { getErrorMessage } from "@/lib/axios";
import { formatNumber, formatRelative } from "@/lib/format";
import {
  type AlertChannel,
  type AlertChannelSetting,
  CHANNEL_SEVERITIES,
  type ChannelSeverity,
  channelSeverityLabels,
} from "@/types/notification";

const CHANNEL_TEXT: Record<
  AlertChannel,
  { title: string; provider: NotificationProvider; recipients: string; organization: string }
> = {
  push: {
    title: "Notifications push",
    provider: "expo",
    recipients: "Envoyées aux téléphones des comptes SISBM connectés à l'application mobile.",
    organization: "Aussi aux téléphones des comptes de l'organisation de l'alerte.",
  },
  email: {
    title: "E-mail",
    provider: "brevo",
    recipients:
      "Adresses de l'équipe SISBM. Vide : celles de ALERT_EMAIL_RECIPIENTS, sinon le contact de l'organisation SISBM.",
    organization: "Aussi au contact et aux comptes propriétaires de l'organisation de l'alerte.",
  },
  sms: {
    title: "SMS",
    provider: "twilio",
    recipients: "Numéros de l'équipe SISBM, au format international. Chaque SMS débite le solde de la plateforme.",
    organization: "Aussi au téléphone de contact et aux comptes propriétaires de l'organisation de l'alerte.",
  },
};

interface Draft {
  enabled: boolean;
  minSeverity: ChannelSeverity;
  recipients: string[];
  notifyOrganization: boolean;
}

const draftOf = (s: AlertChannelSetting): Draft => ({
  enabled: s.enabled,
  minSeverity: s.minSeverity,
  recipients: s.recipients,
  notifyOrganization: s.notifyOrganization,
});

/**
 * Un canal des alertes : activation, seuil, destinataires, organisation, test.
 * Le parent remonte la carte quand `updatedAt` change : le brouillon repart
 * de la version enregistrée, sans écraser une saisie lors d'une simple relecture.
 */
export function ChannelCard({ setting }: { setting: AlertChannelSetting }) {
  const texte = CHANNEL_TEXT[setting.channel];
  const update = useUpdateAlertChannel();
  const test = useTestAlertChannel();
  const [draft, setDraft] = useState<Draft>(() => draftOf(setting));
  const [testTo, setTestTo] = useState("");
  const [testOpen, setTestOpen] = useState(false);

  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(setting));
  const p = setting.provider;
  const reel = p.driver !== "log";
  const sansDestinataire =
    draft.enabled && setting.channel === "sms" && draft.recipients.length === 0 && !draft.notifyOrganization;
  const sansAppareil = draft.enabled && setting.channel === "push" && (p.registeredDevices ?? 0) === 0;

  function enregistrer() {
    update.mutate(
      {
        channel: setting.channel,
        payload: {
          enabled: draft.enabled,
          minSeverity: draft.minSeverity,
          notifyOrganization: draft.notifyOrganization,
          ...(setting.channel === "push" ? {} : { recipients: draft.recipients }),
        },
      },
      {
        onSuccess: () => toast.success(`Canal « ${texte.title} » enregistré`),
        onError: (error) => toast.error("Enregistrement impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  function tester() {
    test.mutate(
      { channel: setting.channel, to: testTo.trim() || undefined },
      {
        onSuccess: (r) => {
          setTestOpen(false);
          if (r.failed.length === 0) {
            toast.success("Message de test envoyé", { description: r.sent.map((s) => s.to).join(", ") });
          } else {
            toast.error("Test en échec", {
              description: r.failed.map((f) => `${f.to} : ${f.errorMessage}`).join(" · "),
            });
          }
        },
        onError: (error) => toast.error("Test impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          <ProviderLogo provider={texte.provider} />
          <span className="flex flex-col">
            {texte.title}
            <span className="font-normal text-muted-foreground text-xs">{providerMeta[texte.provider].name}</span>
          </span>
        </CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-2 pt-1">
          <StatusBadge tone={reel && p.configured ? "success" : "warning"}>
            {reel ? (p.configured ? "Connecté" : "Non configuré") : "Mode journal"}
          </StatusBadge>
          {setting.channel === "push" ? (
            <span className="inline-flex items-center gap-1 text-xs">
              <Smartphone className="size-3.5" /> {formatNumber(p.registeredDevices ?? 0)} appareil(s)
            </span>
          ) : null}
          {setting.channel === "sms" && p.balanceCredits !== undefined ? (
            <Link href="/dashboard/sms" className="text-xs hover:underline">
              <StatusBadge tone={p.isLow ? "danger" : "neutral"} dot={false}>
                {formatNumber(p.balanceCredits)} crédit(s)
              </StatusBadge>
            </Link>
          ) : null}
          {setting.channel === "email" && p.sender ? <span className="text-xs">{p.sender.email}</span> : null}
        </CardDescription>
        <CardAction>
          <Switch
            checked={draft.enabled}
            onCheckedChange={(enabled) => setDraft({ ...draft, enabled })}
            aria-label={`Activer le canal ${texte.title}`}
          />
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        <Field className="gap-1.5">
          <FieldLabel htmlFor={`${setting.channel}-severity`}>Alertes envoyées</FieldLabel>
          <Select
            value={draft.minSeverity}
            onValueChange={(v) => setDraft({ ...draft, minSeverity: v as ChannelSeverity })}
            disabled={!draft.enabled}
          >
            <SelectTrigger id={`${setting.channel}-severity`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {[...CHANNEL_SEVERITIES].reverse().map((s) => (
                  <SelectItem key={s} value={s}>
                    {channelSeverityLabels[s]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        {setting.channel === "push" ? (
          <p className="text-muted-foreground text-sm">{texte.recipients}</p>
        ) : (
          <Field className="gap-1.5">
            <FieldLabel htmlFor={`${setting.channel}-recipients`}>
              {setting.channel === "email" ? "Adresses de l'équipe" : "Numéros de l'équipe"}
            </FieldLabel>
            <RecipientsInput
              id={`${setting.channel}-recipients`}
              value={draft.recipients}
              onChange={(recipients) => setDraft({ ...draft, recipients })}
              placeholder={setting.channel === "email" ? "Ajouter une adresse…" : "Ajouter un numéro (+225…)"}
              max={20}
              disabled={!draft.enabled}
              {...(setting.channel === "email" ? emailRecipient : { ...phoneRecipient, splitOnSpace: false })}
            />
            <FieldDescription>{texte.recipients}</FieldDescription>
          </Field>
        )}

        <div className="flex items-start gap-3 rounded-lg border p-3">
          <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="flex flex-1 flex-col gap-0.5">
            <span className="font-medium text-sm">Prévenir l'organisation concernée</span>
            <span className="text-muted-foreground text-xs">{texte.organization}</span>
          </span>
          <Switch
            size="sm"
            checked={draft.notifyOrganization}
            disabled={!draft.enabled}
            onCheckedChange={(notifyOrganization) => setDraft({ ...draft, notifyOrganization })}
            aria-label="Prévenir l'organisation concernée"
          />
        </div>

        {sansDestinataire ? (
          <Alert>
            <TriangleAlert />
            <AlertDescription>Aucun destinataire : ajoutez un numéro ou prévenez l'organisation.</AlertDescription>
          </Alert>
        ) : null}
        {sansAppareil ? (
          <Alert>
            <TriangleAlert />
            <AlertDescription>
              Aucun appareil enregistré : les notifications partiront dès qu'un compte se connectera à l'application
              mobile.
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 border-t">
        <span className="text-muted-foreground text-xs">Modifié {formatRelative(setting.updatedAt)}</span>
        <div className="flex gap-2">
          <Popover open={testOpen} onOpenChange={setTestOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm">
                <FlaskConical data-icon="inline-start" /> Tester
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72">
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  tester();
                }}
              >
                {setting.channel === "push" ? (
                  <p className="text-sm">Envoie une notification de test à VOS appareils (application mobile).</p>
                ) : (
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor={`${setting.channel}-test`}>
                      {setting.channel === "email" ? "Adresse de test" : "Numéro de test"}
                    </FieldLabel>
                    <Input
                      id={`${setting.channel}-test`}
                      value={testTo}
                      onChange={(e) => setTestTo(e.target.value)}
                      placeholder={setting.channel === "email" ? "vous@sisbm.ci" : "+2250700000000"}
                    />
                    <FieldDescription>Vide : les destinataires enregistrés du canal.</FieldDescription>
                  </Field>
                )}
                <Button type="submit" size="sm" disabled={test.isPending}>
                  {test.isPending ? <Spinner data-icon="inline-start" /> : null}
                  Envoyer le test
                </Button>
              </form>
            </PopoverContent>
          </Popover>
          <Button size="sm" onClick={enregistrer} disabled={!dirty || update.isPending}>
            {update.isPending ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
            Enregistrer
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
