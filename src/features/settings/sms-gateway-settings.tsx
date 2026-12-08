"use client";

import Link from "next/link";

import { MessageSquareText, RefreshCw } from "lucide-react";

import { DetailList } from "@/components/detail-list";
import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SmsBalanceOverview } from "@/features/notifications/sms/sms-balance-overview";
import { useSmsBalance } from "@/hooks/api/use-notifications";
import { formatNumber } from "@/lib/format";

/** Variables d'environnement de l'API pour la passerelle SMS (aucune valeur affichée). */
const ENV_VARIABLES = [
  ["SMS_PROVIDER", "twilio (envoi réel) ou log (développement)"],
  ["TWILIO_ACCOUNT_SID", "identifiant du compte (AC…)"],
  ["TWILIO_API_KEY_SID / TWILIO_API_KEY_SECRET", "clé d'API (SK…) et son secret"],
  ["TWILIO_FROM", "Sender ID enregistré (SISBM) ou numéro E.164"],
  ["SMS_ENFORCE_BALANCE", "débiter les crédits de la plateforme à chaque SMS"],
] as const;

/**
 * =========================================================================
 *  PASSERELLE SMS — `/dashboard/settings/sms-gateway`
 * =========================================================================
 * État de la passerelle (Twilio) et soldes SMS. La recharge se fait depuis
 * « Gestion des SMS ».
 */
export function SmsGatewaySettings() {
  const balance = useSmsBalance();
  const b = balance.data;
  const reelle = b?.provider.name === "twilio";

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Passerelle SMS"
        description="Prestataire d'envoi des SMS de la plateforme et soldes disponibles."
        actions={
          <>
            <Button variant="outline" onClick={() => balance.refetch()} disabled={balance.isFetching}>
              <RefreshCw data-icon="inline-start" className={balance.isFetching ? "animate-spin" : undefined} />
              Actualiser
            </Button>
            <Button asChild>
              <Link href="/dashboard/sms">
                <MessageSquareText data-icon="inline-start" />
                Gestion des SMS
              </Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <ProviderLogo provider="twilio" />
            Twilio Programmable Messaging
          </CardTitle>
          <CardDescription>Codes de réinitialisation, notifications de compte et alertes par SMS.</CardDescription>
          {b ? (
            <CardAction>
              <StatusBadge tone={reelle && b.provider.configured ? "success" : "warning"}>
                {reelle ? (b.provider.configured ? "Connectée" : "Non configurée") : "Mode journal"}
              </StatusBadge>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          {balance.isPending ? (
            <LoadingRows rows={2} />
          ) : b ? (
            <DetailList
              items={[
                {
                  label: "Passerelle active",
                  value: reelle ? "Twilio (envoi réel)" : "Journal — développement, aucun SMS ne part",
                },
                { label: "Compte Twilio", value: b.provider.configured ? "Configuré" : "Identifiants absents" },
                {
                  label: "Contrôle du solde",
                  value: b.platform.enforced ? "Actif : un SMS débite les crédits" : "Désactivé",
                },
                { label: "Seuil d'alerte", value: `${formatNumber(b.platform.lowBalanceThreshold)} crédit(s)` },
                { label: "Compteur interne", value: b.platform.provider, mono: true },
              ]}
            />
          ) : null}
        </CardContent>
      </Card>

      {balance.isError ? (
        <ErrorState error={balance.error} onRetry={() => balance.refetch()} />
      ) : b ? (
        <SmsBalanceOverview balance={b} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>
            Se règle dans le fichier <code className="font-mono">.env</code> de l'API (jamais dans le tableau de bord),
            puis redémarrage du serveur.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {ENV_VARIABLES.map(([nom, role]) => (
              <div key={nom} className="flex flex-col gap-0.5">
                <dt className="font-mono text-xs">{nom}</dt>
                <dd className="text-muted-foreground">{role}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
