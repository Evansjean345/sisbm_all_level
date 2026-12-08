"use client";

import { BellRing, RefreshCw } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChannelCard } from "@/features/notifications/channels/channel-card";
import { useAlertChannels } from "@/hooks/api/use-notifications";

/**
 * =========================================================================
 *  CONFIGURATION DES NOTIFICATIONS — `/dashboard/notification-config`
 * =========================================================================
 * Canaux par lesquels partent les alertes (migration 041 de l'API) :
 *   push   Expo push notifications (application mobile)
 *   email  Brevo
 *   sms    Twilio
 * Une alerte part sur CHAQUE canal actif dont le seuil de gravité est atteint.
 */
export function NotificationConfig() {
  const channels = useAlertChannels();

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Configuration des notifications"
        description="Choisissez par quels canaux les alertes sont envoyées, à partir de quelle gravité, et à qui."
        actions={
          <Button variant="outline" onClick={() => channels.refetch()} disabled={channels.isFetching}>
            <RefreshCw data-icon="inline-start" className={channels.isFetching ? "animate-spin" : undefined} />
            Actualiser
          </Button>
        }
      />

      <Card className="py-4">
        <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <BellRing className="size-4" /> Alerte déclenchée
          </span>
          <span className="text-muted-foreground">→</span>
          <span className="flex items-center gap-2">
            <ProviderLogo provider="expo" size="sm" /> Push
          </span>
          <span className="flex items-center gap-2">
            <ProviderLogo provider="brevo" size="sm" /> E-mail
          </span>
          <span className="flex items-center gap-2">
            <ProviderLogo provider="twilio" size="sm" /> SMS
          </span>
          <span className="text-muted-foreground lg:ml-auto">
            Chaque canal actif dont le seuil est atteint reçoit l'alerte.
          </span>
        </CardContent>
      </Card>

      {channels.isError ? (
        <ErrorState error={channels.error} onRetry={() => channels.refetch()} />
      ) : channels.isPending ? (
        <LoadingRows rows={3} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {channels.data.map((c) => (
            <ChannelCard key={`${c.channel}:${c.updatedAt}`} setting={c} />
          ))}
        </div>
      )}
    </div>
  );
}
