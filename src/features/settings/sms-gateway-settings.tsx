"use client";

import { useState } from "react";

import Link from "next/link";

import { List, Plus, RefreshCw } from "lucide-react";

import { DetailList } from "@/components/detail-list";
import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SmsBalanceOverview } from "@/features/notifications/sms/sms-balance-overview";
import { SmsTopUpDialog } from "@/features/notifications/sms/sms-topup-dialog";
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
 * État de la passerelle (Twilio), soldes SMS de la plateforme et du compte
 * Twilio, recharge du crédit. La liste des SMS envoyés est dans
 * « Gestion des SMS ».
 */
export function SmsGatewaySettings() {
  const balance = useSmsBalance();
  const [topUpOpen, setTopUpOpen] = useState(false);
  const b = balance.data;
  const reelle = b?.provider.name === "twilio";

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Passerelle SMS"
        description="Prestataire d'envoi des SMS, soldes disponibles et recharge du crédit."
        actions={
          <>
            <Button variant="outline" onClick={() => balance.refetch()} disabled={balance.isFetching}>
              <RefreshCw data-icon="inline-start" className={balance.isFetching ? "animate-spin" : undefined} />
              Actualiser
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/sms">
                <List data-icon="inline-start" />
                SMS envoyés
              </Link>
            </Button>
            <Button onClick={() => setTopUpOpen(true)}>
              <Plus data-icon="inline-start" />
              Recharger le crédit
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
          <CardTitle>Fonctionnement du solde</CardTitle>
          <CardDescription>Deux soldes, deux rôles.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <p className="font-medium">Crédits de la plateforme</p>
            <p className="text-muted-foreground">
              Chaque SMS débite autant de crédits que de segments (160 caractères). Un SMS refusé par Twilio est
              recrédité. Rechargez-les ici après chaque achat chez Twilio.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-medium">Compte Twilio</p>
            <p className="text-muted-foreground">
              Le solde en dollars se recharge dans la console Twilio. S'il est vide, Twilio refuse les SMS même si la
              plateforme a des crédits.
            </p>
          </div>
        </CardContent>
      </Card>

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

      <SmsTopUpDialog open={topUpOpen} onOpenChange={setTopUpOpen} currentCredits={b?.platform.balanceCredits} />
    </div>
  );
}
