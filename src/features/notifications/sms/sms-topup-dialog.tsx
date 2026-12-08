"use client";

import { useEffect } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useSmsTopUp } from "@/hooks/api/use-notifications";
import { getErrorMessage } from "@/lib/axios";
import { formatNumber } from "@/lib/format";

const schema = z.object({
  credits: z
    .string()
    .trim()
    .regex(/^\d+$/, { message: "Nombre entier de crédits attendu." })
    .refine((v) => Number(v) >= 1 && Number(v) <= 1_000_000, {
      message: "Entre 1 et 1 000 000 crédits par recharge.",
    }),
  reference: z.string().trim().max(120),
  note: z.string().trim().max(500),
});

type Values = z.infer<typeof schema>;

const PRESETS = [100, 500, 1_000, 5_000];

/**
 * Recharge du solde SMS de la plateforme — POST /admin/sms/topup.
 * Un crédit = un segment SMS (160 caractères GSM-7). Tracé dans le journal
 * d'audit (`sms.topup`). Le compte Twilio, lui, se recharge chez Twilio.
 */
export function SmsTopUpDialog({
  open,
  onOpenChange,
  currentCredits,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCredits?: number;
}) {
  const topUp = useSmsTopUp();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { credits: "500", reference: "", note: "" },
  });

  useEffect(() => {
    if (open) form.reset({ credits: "500", reference: "", note: "" });
  }, [open, form]);

  function onSubmit(values: Values) {
    const credits = Number(values.credits);
    topUp.mutate(
      {
        credits,
        reference: values.reference || undefined,
        note: values.note || undefined,
      },
      {
        onSuccess: (r) => {
          toast.success("Solde SMS rechargé", {
            description: `${formatNumber(credits)} crédit(s) ajouté(s) — nouveau solde : ${formatNumber(r.balanceCredits)}`,
          });
          onOpenChange(false);
        },
        onError: (error) => toast.error("Recharge impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !topUp.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Recharger le crédit SMS</DialogTitle>
          <DialogDescription>
            Crédits de la plateforme (1 crédit = 1 segment de 160 caractères).
            {currentCredits !== undefined ? ` Solde actuel : ${formatNumber(currentCredits)}.` : ""}
          </DialogDescription>
        </DialogHeader>
        <form id="sms-topup-form" noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className="gap-4">
            <Controller
              control={form.control}
              name="credits"
              render={({ field, fieldState }) => (
                <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sms-credits">Crédits à ajouter</FieldLabel>
                  <Input {...field} id="sms-credits" inputMode="numeric" autoFocus aria-invalid={fieldState.invalid} />
                  <div className="flex flex-wrap gap-1.5">
                    {PRESETS.map((n) => (
                      <Button
                        key={n}
                        type="button"
                        size="xs"
                        variant={String(n) === field.value ? "secondary" : "outline"}
                        onClick={() => field.onChange(String(n))}
                      >
                        +{formatNumber(n)}
                      </Button>
                    ))}
                  </div>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="reference"
              render={({ field, fieldState }) => (
                <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sms-reference">Référence</FieldLabel>
                  <Input {...field} id="sms-reference" placeholder="Recharge Twilio déc. 2026" />
                  <FieldDescription>Facture Twilio, bon de commande… (facultatif)</FieldDescription>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="note"
              render={({ field, fieldState }) => (
                <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="sms-note">Note</FieldLabel>
                  <Textarea {...field} id="sms-note" rows={2} placeholder="Facultatif" />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={topUp.isPending}>
            Annuler
          </Button>
          <Button type="submit" form="sms-topup-form" disabled={topUp.isPending}>
            {topUp.isPending ? <Spinner data-icon="inline-start" /> : null}
            Recharger
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
