"use client";

import Link from "next/link";

import { FileBarChart, History } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmailComposeForm } from "@/features/notifications/email/email-compose-form";

/**
 * =========================================================================
 *  PARAMÈTRES TECHNIQUES — `/dashboard/settings/technical`
 * =========================================================================
 * Envoi d'un rapport par e-mail à une organisation : POST /admin/emails/send
 * avec `organizationId`, pièces jointes et `report: true` (modèle
 * `admin.report`, rattaché au client dans l'historique).
 */
export function TechnicalSettings() {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Paramètres techniques"
        description="Outils d'exploitation de la plateforme."
        actions={
          <Button variant="outline" asChild>
            <Link href="/dashboard/settings/email">
              <History data-icon="inline-start" />
              Historique des e-mails
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3">
            <FileBarChart className="size-5" />
            Envoyer un rapport à un client
          </CardTitle>
          <CardDescription className="flex items-center gap-2">
            <ProviderLogo provider="brevo" size="sm" />
            Rapport PDF, Excel ou CSV envoyé par Brevo aux contacts du client choisi.
          </CardDescription>
        </CardHeader>
        <CardContent className="max-w-3xl">
          <EmailComposeForm mode="report" />
        </CardContent>
      </Card>
    </div>
  );
}
