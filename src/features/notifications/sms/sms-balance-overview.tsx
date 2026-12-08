"use client";

import { CalendarClock, CircleDollarSign, MessageSquareText, Send, TriangleAlert } from "lucide-react";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import type { SmsBalance } from "@/types/notification";

/** Montant Twilio : dollars, 2 décimales. */
export function formatMoney(amount: number | undefined, currency = "USD"): string {
  if (amount === undefined || !Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

/**
 * Solde SMS — GET /admin/sms/balance.
 *
 *  - crédits de la PLATEFORME (`sms_balance`) : ce que SISBM s'autorise à
 *    envoyer, débités à chaque SMS ;
 *  - compte TWILIO : solde en dollars et SMS facturés ce mois-ci.
 */
export function SmsBalanceOverview({ balance }: { balance: SmsBalance }) {
  const { platform, provider } = balance;
  // Jauge : le seuil d'alerte vaut 10 % d'une « réserve confortable ».
  const reserve = Math.max(platform.lowBalanceThreshold * 10, platform.balanceCredits, 1);
  const ratio = Math.round((platform.balanceCredits / reserve) * 100);

  return (
    <div className="flex flex-col gap-4">
      {platform.isLow ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>Solde SMS bas</AlertTitle>
          <AlertDescription>
            {formatNumber(platform.balanceCredits)} crédit(s) restant(s), sous le seuil d'alerte de{" "}
            {formatNumber(platform.lowBalanceThreshold)}.
            {platform.enforced
              ? " Les SMS (codes, alertes) seront refusés une fois le solde épuisé."
              : " Le contrôle du solde est désactivé : les SMS continuent de partir."}
          </AlertDescription>
        </Alert>
      ) : null}
      {provider.error ? (
        <Alert>
          <TriangleAlert />
          <AlertTitle>Compte Twilio injoignable</AlertTitle>
          <AlertDescription>{provider.error}</AlertDescription>
        </Alert>
      ) : null}

      <div className={metricGridClass}>
        <MetricCard
          icon={MessageSquareText}
          label="Crédits de la plateforme"
          value={formatNumber(platform.balanceCredits)}
          badge={
            <StatusBadge tone={platform.isLow ? "danger" : "success"}>
              {platform.isLow ? "Bas" : "Suffisant"}
            </StatusBadge>
          }
          hint={
            <span className="flex flex-col gap-1.5">
              <Progress value={Math.min(ratio, 100)} className="h-1.5" />
              Seuil d'alerte : {formatNumber(platform.lowBalanceThreshold)} crédit(s)
            </span>
          }
        />
        <MetricCard
          icon={Send}
          label="SMS envoyés"
          value={formatNumber(platform.totalSent)}
          hint="Segments débités depuis la mise en service"
        />
        <MetricCard
          icon={CircleDollarSign}
          label="Solde du compte Twilio"
          value={provider.balance ? formatMoney(provider.balance.amount, provider.balance.currency) : "—"}
          hint={provider.configured ? "Crédit restant chez Twilio" : "Compte Twilio non configuré (variables TWILIO_*)"}
        />
        <MetricCard
          icon={CalendarClock}
          label="SMS facturés ce mois"
          value={provider.smsThisMonth ? formatNumber(provider.smsThisMonth.count) : "—"}
          hint={
            provider.smsThisMonth
              ? `${formatMoney(provider.smsThisMonth.price, provider.smsThisMonth.priceUnit.toUpperCase())} du ${formatDate(provider.smsThisMonth.startDate)} au ${formatDate(provider.smsThisMonth.endDate)}`
              : "Relevé Twilio indisponible"
          }
        />
      </div>

      <p className="text-muted-foreground text-sm">
        Dernière recharge :{" "}
        {platform.lastTopupAt ? (
          <span title={formatDateTime(platform.lastTopupAt)}>{formatRelative(platform.lastTopupAt)}</span>
        ) : (
          "jamais"
        )}
        {provider.smsThisMonth ? ` · Relevé Twilio du ${formatDateTime(provider.smsThisMonth.asOf)}` : ""}
      </p>
    </div>
  );
}
