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
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { OrganizationTextField } from "@/features/entreprises/organization-form-fields";
import { kindOf, ORGANIZATION_KIND_LABELS, useDistributors } from "@/features/entreprises/organization-kind";
import { useCreateOrganization, useUpdateOrganization } from "@/hooks/api/use-organizations";
import { getErrorMessage } from "@/lib/axios";
import type {
  CreatableOrganizationKind,
  CreateOrganizationPayload,
  Organization,
  UpdateOrganizationPayload,
} from "@/types/organization";

const CODE = /^[a-z0-9_-]{2,40}$/;
/** Valeur du choix « aucun distributeur » (client direct de SISBM). */
const NO_DISTRIBUTOR = "none";

/** Types proposés à la création : ce que l'organisation est, et le rôle de son premier compte. */
const KIND_CHOICES: { value: CreatableOrganizationKind; description: string }[] = [
  {
    value: "end_client",
    description: "Gère ses flottes, véhicules, conducteurs et règles. Peut être rattaché à un distributeur.",
  },
  {
    value: "distributor",
    description: "Mêmes accès qu'un client final, et crée les souscriptions de ses clients finaux.",
  },
];
const PHONE = /^\+[1-9]\d{7,14}$/;

const optionalPhone = z
  .string()
  .trim()
  .refine((value) => value === "" || PHONE.test(value), { message: "Format international attendu : +2250700000000." });

const optionalEmail = z
  .string()
  .trim()
  .refine((value) => value === "" || z.email().safeParse(value).success, { message: "Adresse e-mail invalide." });

/** Mêmes contraintes que `organization_validators.ts` — et que les CHECK de la table. */
const schema = z
  .object({
    code: z
      .string()
      .trim()
      .toLowerCase()
      .refine((value) => CODE.test(value), { message: "2 à 40 caractères : minuscules, chiffres, tiret ou souligné." }),
    name: z.string().trim().min(2, { message: "2 caractères minimum." }).max(150),
    contactEmail: optionalEmail,
    contactPhone: optionalPhone,
    countryCode: z
      .string()
      .trim()
      .refine((value) => value === "" || /^[A-Za-z]{2}$/.test(value), { message: "Code pays ISO à deux lettres." }),
    timezone: z.string().trim().max(60),
    kind: z.enum(["end_client", "distributor"]),
    distributorId: z.string(),
    maxVehicles: z
      .string()
      .trim()
      .refine((value) => value === "" || (Number.isInteger(Number(value)) && Number(value) > 0), {
        message: "Nombre entier positif attendu.",
      }),
    withAdmin: z.boolean(),
    adminFullName: z.string().trim(),
    adminEmail: z.string().trim(),
    adminPassword: z.string(),
    adminPhone: optionalPhone,
  })
  .superRefine((values, ctx) => {
    if (!values.withAdmin) return;
    if (values.adminFullName.length < 3) {
      ctx.addIssue({ code: "custom", path: ["adminFullName"], message: "3 caractères minimum." });
    }
    if (!z.email().safeParse(values.adminEmail).success) {
      ctx.addIssue({ code: "custom", path: ["adminEmail"], message: "Adresse e-mail invalide." });
    }
    if (values.adminPassword.length < 12) {
      ctx.addIssue({ code: "custom", path: ["adminPassword"], message: "12 caractères minimum." });
    }
  });

type Values = z.infer<typeof schema>;

const DEFAULTS: Values = {
  code: "",
  name: "",
  contactEmail: "",
  contactPhone: "",
  countryCode: "CI",
  timezone: "Africa/Abidjan",
  kind: "end_client",
  distributorId: NO_DISTRIBUTOR,
  maxVehicles: "",
  withAdmin: true,
  adminFullName: "",
  adminEmail: "",
  adminPassword: "",
  adminPhone: "",
};

/**
 * `settings` est remplacé en entier par l'API : on repart donc des réglages
 * existants. Vider le champ RETIRE le plafond au lieu de le conserver — sans
 * quoi une limite ne pourrait jamais être levée depuis l'écran.
 */
function toSettings(maxVehicles: string, previous: Record<string, unknown> = {}) {
  const { maxVehicles: _previousMax, ...rest } = previous;
  if (maxVehicles === "") return Object.keys(rest).length > 0 ? rest : {};
  return { ...rest, maxVehicles: Number(maxVehicles) };
}

/**
 * Création et modification d'une organisation.
 *
 * À la création, le bloc administrateur est optionnel mais recommandé :
 * l'API le crée dans la MÊME transaction, et une organisation sans compte
 * n'est joignable par personne. En modification, le `code` disparaît du
 * formulaire — il sert d'identifiant stable aux intégrations tierces.
 */
export function OrganizationFormDialog({
  organization,
  open,
  onOpenChange,
}: {
  organization?: Organization;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateOrganization();
  const update = useUpdateOrganization();
  const pending = create.isPending || update.isPending;
  const isEdit = Boolean(organization);

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const withAdmin = form.watch("withAdmin");
  const kind = form.watch("kind");
  const { distributors, isPending: distributorsPending } = useDistributors();
  // Type de l'organisation modifiée (non modifiable) ou choisi à la création.
  const currentKind = organization ? kindOf(organization) : kind;
  const canHaveDistributor = currentKind === "end_client";

  useEffect(() => {
    if (!open) return;
    if (organization) {
      const max = organization.settings.maxVehicles;
      form.reset({
        ...DEFAULTS,
        code: organization.code,
        name: organization.name,
        contactEmail: organization.contactEmail ?? "",
        contactPhone: organization.contactPhone ?? "",
        countryCode: organization.countryCode ?? "",
        timezone: organization.timezone,
        kind: kindOf(organization) === "distributor" ? "distributor" : "end_client",
        distributorId: organization.distributorId ?? NO_DISTRIBUTOR,
        maxVehicles: typeof max === "number" ? String(max) : "",
        withAdmin: false,
      });
      return;
    }
    form.reset(DEFAULTS);
  }, [open, organization, form]);

  function onSubmit(values: Values) {
    const distributorId = values.distributorId === NO_DISTRIBUTOR ? null : values.distributorId;
    if (organization) {
      const payload: UpdateOrganizationPayload = {
        name: values.name,
        contactEmail: values.contactEmail || undefined,
        contactPhone: values.contactPhone || undefined,
        countryCode: values.countryCode ? values.countryCode.toUpperCase() : undefined,
        timezone: values.timezone || undefined,
        settings: toSettings(values.maxVehicles, organization.settings),
        // Rattachement au distributeur : client final seulement, envoyé s'il change.
        ...(kindOf(organization) === "end_client" && distributorId !== (organization.distributorId ?? null)
          ? { distributorId }
          : {}),
      };
      update.mutate(
        { id: organization.id, payload },
        {
          onSuccess: (updated) => {
            toast.success("Organisation modifiée", { description: updated.name });
            onOpenChange(false);
          },
          onError: (error) => toast.error("Modification impossible", { description: getErrorMessage(error) }),
        },
      );
      return;
    }

    const payload: CreateOrganizationPayload = {
      code: values.code,
      name: values.name,
      contactEmail: values.contactEmail || undefined,
      contactPhone: values.contactPhone || undefined,
      countryCode: values.countryCode ? values.countryCode.toUpperCase() : undefined,
      timezone: values.timezone || undefined,
      settings: toSettings(values.maxVehicles),
      kind: values.kind,
      distributorId: values.kind === "end_client" ? distributorId : undefined,
      admin: values.withAdmin
        ? {
            email: values.adminEmail,
            password: values.adminPassword,
            fullName: values.adminFullName,
            phone: values.adminPhone || undefined,
          }
        : undefined,
    };

    create.mutate(payload, {
      onSuccess: (created) => {
        const type = ORGANIZATION_KIND_LABELS[values.kind].toLowerCase();
        toast.success(`${ORGANIZATION_KIND_LABELS[values.kind]} créé`, {
          description: created.admin
            ? `${created.organization.name} · compte ${type} ${created.admin.email}`
            : created.organization.name,
        });
        onOpenChange(false);
      },
      onError: (error) => toast.error("Création impossible", { description: getErrorMessage(error) }),
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Modifier ${organization?.name}` : "Nouvelle entreprise"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Le code et le type d'organisation ne sont pas modifiables."
              : "Distributeur ou client final : l'organisation et son premier compte sont créés dans une seule transaction."}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh]">
          <form
            id="organization-form"
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4 px-1"
          >
            {isEdit ? null : (
              <Controller
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <Field className="gap-1.5">
                    <FieldLabel>Type d'organisation</FieldLabel>
                    <RadioGroup
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        // Un distributeur n'a pas lui-même de distributeur.
                        if (value === "distributor") form.setValue("distributorId", NO_DISTRIBUTOR);
                      }}
                      className="grid gap-2 sm:grid-cols-2"
                    >
                      {KIND_CHOICES.map((choice) => (
                        <FieldLabel key={choice.value} htmlFor={`kind-${choice.value}`}>
                          <Field orientation="horizontal">
                            <RadioGroupItem id={`kind-${choice.value}`} value={choice.value} />
                            <FieldContent>
                              <FieldTitle>{ORGANIZATION_KIND_LABELS[choice.value]}</FieldTitle>
                              <FieldDescription>{choice.description}</FieldDescription>
                            </FieldContent>
                          </Field>
                        </FieldLabel>
                      ))}
                    </RadioGroup>
                  </Field>
                )}
              />
            )}

            {canHaveDistributor ? (
              <Controller
                control={form.control}
                name="distributorId"
                render={({ field }) => (
                  <Field className="gap-1.5">
                    <FieldLabel htmlFor="field-distributorId">Distributeur</FieldLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={distributorsPending}>
                      <SelectTrigger id="field-distributorId" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectGroup>
                          <SelectItem value={NO_DISTRIBUTOR}>Aucun — client direct de SISBM</SelectItem>
                          {distributors.map((d) => (
                            <SelectItem key={d.id} value={d.id}>
                              {d.name}
                            </SelectItem>
                          ))}
                          {/* Distributeur actuel désactivé : toujours affiché pour ne pas le perdre. */}
                          {organization?.distributor &&
                          !distributors.some((d) => d.id === organization.distributor?.id) ? (
                            <SelectItem value={organization.distributor.id}>
                              {organization.distributor.name} (désactivé)
                            </SelectItem>
                          ) : null}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      Facultatif. Un client final rattaché dépend de l'offre de son distributeur.
                    </FieldDescription>
                  </Field>
                )}
              />
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              {isEdit ? null : (
                <OrganizationTextField
                  control={form.control}
                  name="code"
                  label="Code"
                  placeholder="transports-kone"
                  description="Minuscules, chiffres, tiret ou souligné. Définitif."
                  className="font-mono"
                />
              )}
              <OrganizationTextField
                control={form.control}
                name="name"
                label="Raison sociale"
                placeholder="Transports Koné"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <OrganizationTextField
                control={form.control}
                name="contactEmail"
                label="E-mail de contact"
                type="email"
                placeholder="contact@kone.ci"
              />
              <OrganizationTextField
                control={form.control}
                name="contactPhone"
                label="Téléphone de contact"
                placeholder="+2250700000001"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <OrganizationTextField control={form.control} name="countryCode" label="Pays" placeholder="CI" />
              <OrganizationTextField
                control={form.control}
                name="timezone"
                label="Fuseau horaire"
                placeholder="Africa/Abidjan"
              />
            </div>

            <OrganizationTextField
              control={form.control}
              name="maxVehicles"
              label="Plafond de véhicules"
              placeholder="50"
              description="Laissez vide pour ne pas fixer de plafond."
            />

            {isEdit ? null : (
              <>
                <Separator />
                <Field orientation="horizontal" className="items-center justify-between gap-4">
                  <div className="flex flex-col gap-0.5">
                    <FieldLabel htmlFor="field-with-admin">Créer le premier compte</FieldLabel>
                    <FieldDescription>
                      Il reçoit le rôle « {ORGANIZATION_KIND_LABELS[kind]} ». Sans ce compte, personne ne pourra se
                      connecter à la nouvelle organisation.
                    </FieldDescription>
                  </div>
                  <Switch
                    id="field-with-admin"
                    checked={withAdmin}
                    onCheckedChange={(checked) => form.setValue("withAdmin", checked === true)}
                  />
                </Field>

                {withAdmin ? (
                  <div className="flex flex-col gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <OrganizationTextField
                        control={form.control}
                        name="adminFullName"
                        label="Nom complet"
                        placeholder="Directeur Koné"
                      />
                      <OrganizationTextField
                        control={form.control}
                        name="adminEmail"
                        label="E-mail"
                        type="email"
                        placeholder="direction@kone.ci"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <OrganizationTextField
                        control={form.control}
                        name="adminPassword"
                        label="Mot de passe initial"
                        type="password"
                        autoComplete="new-password"
                        description="12 caractères minimum."
                      />
                      <OrganizationTextField
                        control={form.control}
                        name="adminPhone"
                        label="Téléphone"
                        placeholder="+2250700000002"
                      />
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </form>
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="submit" form="organization-form" disabled={pending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {isEdit ? "Enregistrer" : `Créer le ${ORGANIZATION_KIND_LABELS[kind].toLowerCase()}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
