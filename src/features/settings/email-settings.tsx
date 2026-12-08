"use client";

import { useState } from "react";

import { History, Mail, RefreshCw, Send, UserRoundCheck } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { ProviderLogo } from "@/components/provider-logo";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmailComposeForm } from "@/features/notifications/email/email-compose-form";
import { EmailHistory } from "@/features/notifications/email/email-history";
import { useEmailSenders } from "@/hooks/api/use-notifications";

/**
 * =========================================================================
 *  PASSERELLE E-MAIL (Brevo) — `/dashboard/settings/email`
 * =========================================================================
 * Toutes les fonctions e-mail : expéditeurs du compte Brevo, envoi d'un
 * message, historique de tous les e-mails de la plateforme.
 */
export function EmailSettings() {
  const senders = useEmailSenders();
  const [tab, setTab] = useState("send");
  const d = senders.data;
  const brevo = d?.provider === "brevo";

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <ProviderLogo provider="brevo" size="lg" />
            Passerelle e-mail
          </span>
        }
        description="Brevo : expéditeurs, envoi de messages et historique des e-mails de la plateforme."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="size-4" /> Compte d'envoi
          </CardTitle>
          <CardDescription>
            Codes de réinitialisation, incidents, alertes, rappels d'échéance et messages du tableau de bord.
          </CardDescription>
          {d ? (
            <CardAction>
              <StatusBadge tone={brevo ? "success" : "warning"}>
                {brevo ? "Brevo connecté" : "Mode journal (développement)"}
              </StatusBadge>
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          {senders.isError ? (
            <ErrorState error={senders.error} onRetry={() => senders.refetch()} title="Brevo injoignable" />
          ) : !d ? (
            <LoadingRows rows={2} />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Expéditeur par défaut : </span>
                  <span className="font-medium">{d.defaultSender.name}</span>{" "}
                  <span className="text-muted-foreground">&lt;{d.defaultSender.email}&gt;</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Passerelle : </span>
                  <span className="font-mono text-xs">{d.provider}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={() => senders.refetch()}
                  disabled={senders.isFetching}
                >
                  <RefreshCw className={senders.isFetching ? "animate-spin" : undefined} /> Actualiser
                </Button>
              </div>
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Expéditeur</TableHead>
                      <TableHead>Adresse</TableHead>
                      <TableHead>État</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.senders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-muted-foreground">
                          Aucun expéditeur : ajoutez-en un dans Brevo (Expéditeurs, domaines et IP dédiées).
                        </TableCell>
                      </TableRow>
                    ) : (
                      d.senders.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium">
                            <span className="flex items-center gap-2">
                              <UserRoundCheck className="size-4 text-muted-foreground" />
                              {s.name}
                            </span>
                          </TableCell>
                          <TableCell>{s.email}</TableCell>
                          <TableCell>
                            <StatusBadge tone={s.active ? "success" : "neutral"}>
                              {s.active ? "Actif" : "À valider dans Brevo"}
                            </StatusBadge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="send">
            <Send /> Envoyer un e-mail
          </TabsTrigger>
          <TabsTrigger value="history">
            <History /> Historique
          </TabsTrigger>
        </TabsList>
        <TabsContent value="send">
          <Card>
            <CardHeader>
              <CardTitle>Nouveau message</CardTitle>
              <CardDescription>
                Envoyé depuis un expéditeur actif du compte Brevo, un e-mail par destinataire.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <EmailComposeForm mode="message" />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>E-mails envoyés</CardTitle>
              <CardDescription>Tous les e-mails de la plateforme, du plus récent au plus ancien.</CardDescription>
            </CardHeader>
            <CardContent>
              <EmailHistory />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
