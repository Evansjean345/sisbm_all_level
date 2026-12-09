"use client";

import Link from "next/link";

import { CircleX, MessageSquareText, Send, Settings2 } from "lucide-react";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SmsHistory } from "@/features/notifications/sms/sms-history";
import { useSmsBalance, useSmsHistory } from "@/hooks/api/use-notifications";
import { formatNumber } from "@/lib/format";

/**
 * =========================================================================
 *  GESTION DES SMS — `/dashboard/sms`
 * =========================================================================
 * SMS envoyés par la plateforme (table `notifications`, canal `sms`). Le
 * solde, la recharge et la configuration Twilio sont dans
 * « Paramètres › Passerelle SMS ».
 */
export function SmsManagement() {
  const balance = useSmsBalance();
  // Compteurs globaux (sans filtre) : une ligne suffit, seuls `meta.counts` et `meta.segments` servent.
  const global = useSmsHistory({ perPage: 1 });
  const counts = global.data?.meta.counts;
  const envoyes = counts ? counts.sent + counts.delivered : undefined;
  const p = balance.data?.platform;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <ProviderLogo provider="twilio" size="lg" />
            Gestion des SMS
          </span>
        }
        description="SMS envoyés par la plateforme : codes de réinitialisation, notifications de compte et alertes."
        actions={
          <Button variant="outline" asChild>
            <Link href="/dashboard/settings/sms-gateway">
              <Settings2 data-icon="inline-start" />
              Solde et passerelle SMS
            </Link>
          </Button>
        }
      />

      <div className={metricGridClass}>
        <MetricCard
          icon={Send}
          label="SMS envoyés"
          value={envoyes === undefined ? "…" : formatNumber(envoyes)}
          hint={`${formatNumber(global.data?.meta.segments ?? 0)} segment(s) facturé(s)`}
        />
        <MetricCard
          icon={CircleX}
          label="Échecs"
          value={counts ? formatNumber(counts.failed) : "…"}
          hint="Refusés par Twilio ou solde insuffisant"
        />
        <MetricCard
          icon={MessageSquareText}
          label="Crédits restants"
          value={p ? formatNumber(p.balanceCredits) : "…"}
          badge={
            p ? <StatusBadge tone={p.isLow ? "danger" : "success"}>{p.isLow ? "Bas" : "Suffisant"}</StatusBadge> : null
          }
          hint={
            <Link href="/dashboard/settings/sms-gateway" className="hover:underline">
              Recharger depuis la passerelle SMS
            </Link>
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>SMS envoyés</CardTitle>
          <CardDescription>Du plus récent au plus ancien. Cliquez sur un SMS pour voir son détail.</CardDescription>
        </CardHeader>
        <CardContent>
          <SmsHistory />
        </CardContent>
      </Card>
    </div>
  );
}
