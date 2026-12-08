"use client";

import { useState } from "react";

import Link from "next/link";

import { Plus, RefreshCw, Settings2 } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SmsBalanceOverview } from "@/features/notifications/sms/sms-balance-overview";
import { SmsTopUpDialog } from "@/features/notifications/sms/sms-topup-dialog";
import { useSmsBalance } from "@/hooks/api/use-notifications";

/**
 * =========================================================================
 *  GESTION DES SMS — `/dashboard/sms`
 * =========================================================================
 * Solde SMS de la plateforme et du compte Twilio, recharge du crédit.
 */
export function SmsManagement() {
  const balance = useSmsBalance();
  const [topUpOpen, setTopUpOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <ProviderLogo provider="twilio" size="lg" />
            Gestion des SMS
          </span>
        }
        description="Crédits SMS de la plateforme et compte Twilio : codes de connexion, mots de passe oubliés et alertes."
        actions={
          <>
            <Button variant="outline" onClick={() => balance.refetch()} disabled={balance.isFetching}>
              <RefreshCw data-icon="inline-start" className={balance.isFetching ? "animate-spin" : undefined} />
              Actualiser
            </Button>
            <Button onClick={() => setTopUpOpen(true)}>
              <Plus data-icon="inline-start" />
              Recharger le crédit
            </Button>
          </>
        }
      />

      {balance.isError ? (
        <ErrorState error={balance.error} onRetry={() => balance.refetch()} />
      ) : balance.isPending ? (
        <LoadingRows rows={4} />
      ) : (
        <SmsBalanceOverview balance={balance.data} />
      )}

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
          <div className="md:col-span-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/settings/sms-gateway">
                <Settings2 data-icon="inline-start" />
                Paramètres de la passerelle SMS
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <SmsTopUpDialog
        open={topUpOpen}
        onOpenChange={setTopUpOpen}
        currentCredits={balance.data?.platform.balanceCredits}
      />
    </div>
  );
}
