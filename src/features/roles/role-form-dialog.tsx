"use client";

import { useEffect, useMemo } from "react";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useCreateRole, usePermissionCatalog, useUpdateRole } from "@/hooks/api/use-roles";
import { getErrorMessage } from "@/lib/axios";
import type { ManagedRole, PermissionAction, PermissionCatalogResource } from "@/types/role";

/** Colonnes de la matrice, dans l'ordre CRUD. */
const ACTIONS: { action: PermissionAction; label: string }[] = [
  { action: "read", label: "Consulter" },
  { action: "create", label: "Créer" },
  { action: "update", label: "Modifier" },
  { action: "delete", label: "Supprimer" },
];

const schema = z.object({
  name: z.string().trim().min(2, { message: "2 caractères minimum." }).max(60, { message: "60 caractères maximum." }),
  description: z.string().trim().max(500, { message: "500 caractères maximum." }),
  permissions: z.array(z.string()).min(1, { message: "Cochez au moins une permission." }),
});

type Values = z.infer<typeof schema>;

/**
 * Permissions cochées à partir de celles d'un rôle : une écriture implique la
 * consultation (même règle que l'API, qui l'ajoute de toute façon).
 */
function normaliser(permissions: readonly string[], catalog: readonly PermissionCatalogResource[]): string[] {
  const connues = new Set(catalog.flatMap((r) => r.actions.map((a) => a.permission)));
  const out = new Set(permissions.filter((p) => connues.has(p)));
  for (const p of [...out]) {
    const [resource, action] = p.split(":");
    if (action !== "read") out.add(`${resource}:read`);
  }
  return [...out];
}

/**
 * Création et modification d'un rôle PERSONNALISÉ : nom, description et
 * matrice CRUD des ressources (véhicules, trackers, utilisateurs, zones,
 * politiques, alertes, incidents, rapports, commandes, journal d'audit).
 *
 * L'API reste seule juge : catalogue fermé et non-escalade (un compte ne crée
 * pas un rôle plus puissant que le sien).
 */
export function RoleFormDialog({
  open,
  onOpenChange,
  role,
  organizationId,
  organizationName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rôle à modifier ; absent : création. */
  role: ManagedRole | null;
  /** Organisation du nouveau rôle (plateforme). Ignorée par l'API côté organisation. */
  organizationId: string | undefined;
  organizationName: string | undefined;
}) {
  const catalog = usePermissionCatalog(open);
  const create = useCreateRole();
  const update = useUpdateRole();
  const pending = create.isPending || update.isPending;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "", permissions: [] },
  });
  const permissions = useWatch({ control: form.control, name: "permissions" });
  const coches = useMemo(() => new Set(permissions), [permissions]);

  useEffect(() => {
    if (!open) return;
    form.reset({
      name: role?.name ?? "",
      description: role?.description ?? "",
      permissions: role ? normaliser(role.permissions, catalog.data ?? []) : [],
    });
  }, [open, role, catalog.data, form]);

  function basculer(resource: PermissionCatalogResource, action: PermissionAction, checked: boolean) {
    const next = new Set(coches);
    const permission = `${resource.resource}:${action}`;
    if (checked) {
      next.add(permission);
      if (action !== "read") next.add(`${resource.resource}:read`);
    } else {
      next.delete(permission);
      // Sans consultation, aucune écriture n'a de sens.
      if (action === "read") for (const a of resource.actions) next.delete(a.permission);
    }
    form.setValue("permissions", [...next], { shouldValidate: form.formState.isSubmitted, shouldDirty: true });
  }

  function toutBasculer(resource: PermissionCatalogResource, checked: boolean) {
    const next = new Set(coches);
    for (const a of resource.actions) {
      if (checked) next.add(a.permission);
      else next.delete(a.permission);
    }
    form.setValue("permissions", [...next], { shouldValidate: form.formState.isSubmitted, shouldDirty: true });
  }

  function onSubmit(values: Values) {
    const payload = {
      name: values.name,
      description: values.description || null,
      permissions: values.permissions,
    };
    const fin = {
      onSuccess: () => {
        toast.success(role ? "Rôle modifié" : "Rôle créé", { description: values.name });
        onOpenChange(false);
      },
      onError: (error: unknown) =>
        toast.error(role ? "Modification impossible" : "Création impossible", {
          description: getErrorMessage(error),
        }),
    };
    if (role) update.mutate({ id: role.id, payload }, fin);
    else create.mutate({ ...payload, organizationId }, fin);
  }

  const erreurPermissions = form.formState.errors.permissions;
  const organisation = role?.organization?.name ?? organizationName;

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{role ? `Modifier « ${role.name} »` : "Nouveau rôle personnalisé"}</DialogTitle>
          <DialogDescription>
            {organisation ? `Organisation : ${organisation}. ` : null}
            Cochez les actions autorisées pour chaque ressource.
          </DialogDescription>
        </DialogHeader>
        <form id="role-form" noValidate onSubmit={form.handleSubmit(onSubmit)} className="min-h-0">
          <FieldGroup className="gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="name"
                render={({ field, fieldState }) => (
                  <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="role-name">Nom du rôle</FieldLabel>
                    <Input
                      id="role-name"
                      placeholder="Opérateur de supervision"
                      autoComplete="off"
                      aria-invalid={fieldState.invalid}
                      {...field}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
              <Controller
                control={form.control}
                name="description"
                render={({ field, fieldState }) => (
                  <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="role-description">Description</FieldLabel>
                    <Textarea
                      id="role-description"
                      rows={1}
                      className="min-h-9"
                      placeholder="Facultatif"
                      aria-invalid={fieldState.invalid}
                      {...field}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            </div>

            <Field className="gap-1.5" data-invalid={Boolean(erreurPermissions)}>
              <FieldLabel>Permissions</FieldLabel>
              <div className="max-h-[46vh] overflow-auto rounded-lg border">
                {catalog.isPending ? (
                  <div className="flex items-center gap-2 p-4 text-muted-foreground text-sm">
                    <Spinner /> Chargement du catalogue…
                  </div>
                ) : (
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-background">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="px-3">Ressource</TableHead>
                        {ACTIONS.map((a) => (
                          <TableHead key={a.action} className="w-24 px-2 text-center">
                            {a.label}
                          </TableHead>
                        ))}
                        <TableHead className="w-16 px-2 text-center">Tout</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(catalog.data ?? []).map((resource) => {
                        const toutes = resource.actions.every((a) => coches.has(a.permission));
                        return (
                          <TableRow key={resource.resource}>
                            <TableCell className="px-3 py-2">
                              <div className="flex flex-col">
                                <span className="font-medium text-sm">{resource.label}</span>
                                <span className="whitespace-normal text-muted-foreground text-xs">
                                  {resource.hint}
                                </span>
                              </div>
                            </TableCell>
                            {ACTIONS.map(({ action, label }) => {
                              const offerte = resource.actions.some((a) => a.action === action);
                              const permission = `${resource.resource}:${action}`;
                              return (
                                <TableCell key={action} className="px-2 text-center">
                                  {offerte ? (
                                    <Checkbox
                                      checked={coches.has(permission)}
                                      onCheckedChange={(v) => basculer(resource, action, v === true)}
                                      aria-label={`${resource.label} : ${label}`}
                                      disabled={pending}
                                    />
                                  ) : (
                                    <span className="text-muted-foreground/50 text-xs">—</span>
                                  )}
                                </TableCell>
                              );
                            })}
                            <TableCell className="px-2 text-center">
                              <Checkbox
                                checked={toutes}
                                onCheckedChange={(v) => toutBasculer(resource, v === true)}
                                aria-label={`${resource.label} : tout`}
                                disabled={pending}
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </div>
              <FieldDescription>
                Une action d'écriture ajoute automatiquement « Consulter ». Vous ne pouvez accorder que des
                permissions que votre propre rôle détient.
              </FieldDescription>
              {erreurPermissions ? <FieldError errors={[erreurPermissions]} /> : null}
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button type="submit" form="role-form" disabled={pending || catalog.isPending}>
            {pending ? <Spinner data-icon="inline-start" /> : null}
            {role ? "Enregistrer" : "Créer le rôle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
