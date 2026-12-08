"use client";

import { useEffect, useRef, useState } from "react";

import { CheckCircle2, FileText, Paperclip, Send, X, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { OrganizationSelect } from "@/features/common/organization/organization-select";
import { emailRecipient, RecipientsInput } from "@/features/notifications/recipients-input";
import { useEmailSenders, useSendEmail } from "@/hooks/api/use-notifications";
import { useOrganization } from "@/hooks/api/use-organizations";
import { getErrorMessage } from "@/lib/axios";
import type { EmailAttachment, SendEmailResult } from "@/types/notification";

/** Mêmes limites que l'API (`email_rules.ts`). */
const MAX_RECIPIENTS = 50;
const MAX_SUBJECT = 200;
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const EXTENSIONS = ["pdf", "xlsx", "xls", "csv", "png", "jpg", "jpeg"] as const;

interface PendingFile {
  name: string;
  size: number;
  contentBase64: string;
}

function lireBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result ?? "");
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Lecture impossible"));
    reader.readAsDataURL(file);
  });
}

function taille(octets: number): string {
  return octets < 1024 * 1024 ? `${Math.ceil(octets / 1024)} Ko` : `${(octets / 1024 / 1024).toFixed(1)} Mo`;
}

/**
 * Rédaction d'un e-mail — POST /admin/emails/send.
 *
 *  - `message` : message libre depuis la passerelle e-mail ;
 *  - `report`  : rapport à un CLIENT (organisation obligatoire, pièces jointes
 *    PDF / Excel / CSV, modèle `admin.report`). Le contact de l'organisation
 *    est proposé comme destinataire.
 *
 * Un e-mail par destinataire ; le résultat liste les envois réussis et refusés.
 */
export function EmailComposeForm({ mode }: { mode: "message" | "report" }) {
  const report = mode === "report";
  const senders = useEmailSenders();
  const send = useSendEmail();
  const fileInput = useRef<HTMLInputElement>(null);

  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [senderEmail, setSenderEmail] = useState("");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SendEmailResult | null>(null);

  const organization = useOrganization(report ? organizationId : undefined);
  const actifs = (senders.data?.senders ?? []).filter((s) => s.active);

  // Expéditeur par défaut : celui de la configuration s'il est actif, sinon le premier actif.
  useEffect(() => {
    if (senderEmail || actifs.length === 0) return;
    const defaut = senders.data?.defaultSender.email.toLowerCase();
    setSenderEmail(actifs.find((s) => s.email.toLowerCase() === defaut)?.email ?? actifs[0].email);
  }, [actifs, senderEmail, senders.data]);

  // Rapport : le contact du client choisi devient le premier destinataire.
  const contact = organization.data?.contactEmail ?? null;
  useEffect(() => {
    if (report && contact) setRecipients((r) => (r.length === 0 ? [contact.toLowerCase()] : r));
  }, [report, contact]);

  async function ajouterFichiers(liste: FileList | null) {
    if (!liste) return;
    const nouveaux: PendingFile[] = [];
    for (const f of Array.from(liste)) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!(EXTENSIONS as readonly string[]).includes(ext)) {
        toast.error(`« ${f.name} » refusé`, { description: `Formats acceptés : ${EXTENSIONS.join(", ")}.` });
        continue;
      }
      nouveaux.push({ name: f.name, size: f.size, contentBase64: await lireBase64(f) });
    }
    const tous = [...files, ...nouveaux].slice(0, MAX_ATTACHMENTS);
    if (files.length + nouveaux.length > MAX_ATTACHMENTS) {
      toast.warning(`${MAX_ATTACHMENTS} pièces jointes au plus.`);
    }
    setFiles(tous);
    if (fileInput.current) fileInput.current.value = "";
  }

  const totalOctets = files.reduce((n, f) => n + f.size, 0);

  function verifier(): boolean {
    const e: Record<string, string> = {};
    if (report && !organizationId) e.organization = "Choisissez le client destinataire du rapport.";
    if (!senderEmail) e.sender = "Choisissez un expéditeur actif.";
    if (recipients.length === 0) e.recipients = "Ajoutez au moins un destinataire.";
    if (!subject.trim()) e.subject = "L'objet est obligatoire.";
    if (!message.trim() && files.length === 0) e.message = "Le message est vide.";
    if (report && files.length === 0) e.files = "Joignez le rapport (PDF, Excel ou CSV).";
    if (totalOctets > MAX_ATTACHMENT_BYTES) e.files = "Les pièces jointes dépassent 8 Mo.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function envoyer() {
    if (!verifier()) return;
    const attachments: EmailAttachment[] = files.map((f) => ({ name: f.name, contentBase64: f.contentBase64 }));
    send.mutate(
      {
        organizationId: report ? organizationId : undefined,
        senderEmail,
        recipients: recipients.map((email) => ({ email })),
        subject: subject.trim(),
        message: message.trim() || undefined,
        attachments: attachments.length > 0 ? attachments : undefined,
        report: report || undefined,
      },
      {
        onSuccess: (r) => {
          setResult(r);
          if (r.failed.length === 0) {
            toast.success(report ? "Rapport envoyé" : "E-mail envoyé", {
              description: `${r.sent.length} destinataire(s)`,
            });
            setRecipients(report && contact ? [contact.toLowerCase()] : []);
            setSubject("");
            setMessage("");
            setFiles([]);
          } else {
            toast.warning("Envoi partiel", {
              description: `${r.sent.length} envoyé(s), ${r.failed.length} refusé(s)`,
            });
          }
        },
        onError: (error) => toast.error("Envoi impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        envoyer();
      }}
    >
      <FieldGroup className="gap-4">
        {report ? (
          <Field className="gap-1.5" data-invalid={Boolean(errors.organization)}>
            <FieldLabel htmlFor="mail-organization">Client</FieldLabel>
            <OrganizationSelect
              id="mail-organization"
              value={organizationId}
              onChange={(id) => {
                setOrganizationId(id);
                setRecipients([]);
              }}
              invalid={Boolean(errors.organization)}
              placeholder="Choisir le client destinataire"
            />
            <FieldDescription>
              L'envoi est rattaché à ce client dans l'historique.
              {organizationId && organization.data && !contact ? " Aucun e-mail de contact enregistré." : ""}
            </FieldDescription>
            {errors.organization ? <FieldError>{errors.organization}</FieldError> : null}
          </Field>
        ) : null}

        <Field className="gap-1.5" data-invalid={Boolean(errors.sender)}>
          <FieldLabel htmlFor="mail-sender">Expéditeur</FieldLabel>
          <Select value={senderEmail} onValueChange={setSenderEmail} disabled={senders.isPending}>
            <SelectTrigger id="mail-sender" className="w-full" aria-invalid={Boolean(errors.sender)}>
              <SelectValue placeholder={senders.isPending ? "Chargement…" : "Choisir un expéditeur"} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {actifs.map((s) => (
                  <SelectItem key={s.id} value={s.email}>
                    {s.name} — {s.email}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {senders.isError ? (
            <FieldDescription className="text-destructive">{getErrorMessage(senders.error)}</FieldDescription>
          ) : (
            <FieldDescription>Expéditeurs activés dans le compte Brevo.</FieldDescription>
          )}
          {errors.sender ? <FieldError>{errors.sender}</FieldError> : null}
        </Field>

        <Field className="gap-1.5" data-invalid={Boolean(errors.recipients)}>
          <FieldLabel htmlFor="mail-recipients">Destinataires</FieldLabel>
          <RecipientsInput
            id="mail-recipients"
            value={recipients}
            onChange={setRecipients}
            placeholder="adresse@exemple.ci — Entrée pour valider"
            max={MAX_RECIPIENTS}
            invalid={Boolean(errors.recipients)}
            {...emailRecipient}
          />
          <FieldDescription>Un e-mail distinct par destinataire (aucun ne voit les autres).</FieldDescription>
          {errors.recipients ? <FieldError>{errors.recipients}</FieldError> : null}
        </Field>

        <Field className="gap-1.5" data-invalid={Boolean(errors.subject)}>
          <FieldLabel htmlFor="mail-subject">Objet</FieldLabel>
          <Input
            id="mail-subject"
            value={subject}
            maxLength={MAX_SUBJECT}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={report ? "Rapport des véhicules — décembre 2026" : "Objet du message"}
            aria-invalid={Boolean(errors.subject)}
          />
          {errors.subject ? <FieldError>{errors.subject}</FieldError> : null}
        </Field>

        <Field className="gap-1.5" data-invalid={Boolean(errors.message)}>
          <FieldLabel htmlFor="mail-message">Message</FieldLabel>
          <Textarea
            id="mail-message"
            rows={report ? 5 : 8}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={report ? "Bonjour,\n\nVeuillez trouver ci-joint le rapport demandé." : "Bonjour,"}
            aria-invalid={Boolean(errors.message)}
          />
          <FieldDescription>Texte simple ; une ligne vide sépare les paragraphes.</FieldDescription>
          {errors.message ? <FieldError>{errors.message}</FieldError> : null}
        </Field>

        <Field className="gap-1.5" data-invalid={Boolean(errors.files)}>
          <FieldLabel>Pièces jointes{report ? "" : " (facultatif)"}</FieldLabel>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            accept={EXTENSIONS.map((e) => `.${e}`).join(",")}
            onChange={(e) => void ajouterFichiers(e.target.files)}
          />
          <div className="flex flex-col gap-2">
            {files.map((f) => (
              <div key={f.name} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                <FileText className="size-4 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-muted-foreground text-xs tabular-nums">{taille(f.size)}</span>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Retirer ${f.name}`}
                  onClick={() => setFiles(files.filter((x) => x.name !== f.name))}
                >
                  <X />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              disabled={files.length >= MAX_ATTACHMENTS}
              onClick={() => fileInput.current?.click()}
            >
              <Paperclip data-icon="inline-start" />
              Joindre un fichier
            </Button>
          </div>
          <FieldDescription>
            PDF, Excel, CSV ou image — {MAX_ATTACHMENTS} fichiers et 8 Mo au total ({taille(totalOctets)} utilisés).
          </FieldDescription>
          {errors.files ? <FieldError>{errors.files}</FieldError> : null}
        </Field>
      </FieldGroup>

      <Button type="submit" className="self-end" disabled={send.isPending}>
        {send.isPending ? <Spinner data-icon="inline-start" /> : <Send data-icon="inline-start" />}
        {report ? "Envoyer le rapport" : "Envoyer"}
      </Button>

      {result ? (
        <Alert variant={result.failed.length > 0 ? "destructive" : "default"}>
          {result.failed.length > 0 ? <XCircle /> : <CheckCircle2 />}
          <AlertTitle>
            {result.sent.length} envoyé(s){result.failed.length > 0 ? `, ${result.failed.length} refusé(s)` : ""}
          </AlertTitle>
          <AlertDescription>
            <ul className="flex flex-col gap-0.5">
              {result.sent.map((s) => (
                <li key={s.notificationId}>✓ {s.email}</li>
              ))}
              {result.failed.map((f) => (
                <li key={f.email}>
                  ✗ {f.email} — {f.errorMessage}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
    </form>
  );
}
