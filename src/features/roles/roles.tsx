"use client";
import { useMemo, useState } from "react";

import { type ColumnFiltersState, type PaginationState, useTable } from "@tanstack/react-table";
import { Info, Plus, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { ExportMenu } from "@/components/export-menu";
import { useAccess } from "@/components/providers/access-provider";
import { ErrorState, LoadingRows } from "@/components/query-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OrganizationSelect } from "@/features/common/organization/organization-select";
import { PermissionMatrix } from "@/features/roles/permission-matrix";
import { RoleFormDialog } from "@/features/roles/role-form-dialog";
import { RoleSheet } from "@/features/roles/role-sheet";
import { getRolesColumns } from "@/features/roles/roles-table/columns";
import { CUSTOM_GROUP, type RoleRow, SYSTEM_GROUP } from "@/features/roles/roles-table/data";
import { RolesTable } from "@/features/roles/roles-table/table";
import { useDeleteRole, useManagedRoles } from "@/hooks/api/use-roles";
import { getErrorMessage } from "@/lib/axios";
import { dataTableFeatures } from "@/lib/data-table-features";

const ROLE_ORDER = ["super_admin", "end_client", "distributor", "admin", "operator"];

/**
 * Rôles et permissions.
 *
 *  - Rôles SYSTÈME (super_admin, end_client, distributor) : lecture seule ;
 *    super_admin n'est attribuable que dans l'organisation SISBM.
 *  - Rôles PERSONNALISÉS : propres à une organisation, avec les permissions
 *    CRUD choisies sur les ressources du catalogue. Au niveau plateforme, le
 *    sélecteur désigne l'organisation : SISBM (équipe interne, accès au
 *    tableau de bord borné à ses permissions) ou un client.
 */
export function Roles() {
  const access = useAccess();
  // Par défaut : l'organisation du compte (SISBM pour l'équipe plateforme),
  // connue une fois `/auth/me` reçu.
  const [chosenOrganizationId, setOrganizationId] = useState<string | undefined>();
  const organizationId = chosenOrganizationId ?? access.organizationId;
  const roles = useManagedRoles(organizationId, !access.isPlatform || Boolean(organizationId));
  const supprimer = useDeleteRole();
  const [selected, setSelected] = useState<RoleRow | null>(null);
  const [form, setForm] = useState<{ open: boolean; role: RoleRow | null }>({ open: false, role: null });
  const [toDelete, setToDelete] = useState<RoleRow | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 12 });

  const canCreate = access.can("user:create");
  const canEdit = access.can("user:update");
  const canDelete = access.can("user:delete");

  const rows = useMemo<RoleRow[]>(
    () =>
      [...(roles.data ?? [])]
        .sort((a, b) => {
          const ia = ROLE_ORDER.indexOf(a.code);
          const ib = ROLE_ORDER.indexOf(b.code);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.name.localeCompare(b.name);
        })
        .map((role) => ({ ...role, group: role.isSystem ? SYSTEM_GROUP : CUSTOM_GROUP })),
    [roles.data],
  );

  const columns = useMemo(
    () =>
      getRolesColumns({
        onView: setSelected,
        onEdit: canEdit ? (role) => setForm({ open: true, role }) : undefined,
        onDelete: canDelete ? setToDelete : undefined,
      }),
    [canEdit, canDelete],
  );

  const organizationName =
    rows.find((r) => r.organization?.id === organizationId)?.organization?.name ??
    (organizationId === access.organizationId ? access.organizationName : undefined);

  function confirmerSuppression() {
    if (!toDelete) return;
    supprimer.mutate(toDelete.id, {
      onSuccess: () => {
        toast.success("Rôle supprimé", { description: toDelete.name });
        setToDelete(null);
      },
      onError: (error) => toast.error("Suppression impossible", { description: getErrorMessage(error) }),
    });
  }

  const table = useTable({
    features: dataTableFeatures,
    data: rows,
    columns,
    defaultColumn: { size: 140, minSize: 80, maxSize: 420 },
    state: { columnFilters, pagination },
    onColumnFiltersChange: setColumnFilters,
    onPaginationChange: setPagination,
    autoResetPageIndex: false,
    initialState: { columnVisibility: { group: false, search: false } },
  });

  const search = (table.getColumn("search")?.getFilterValue() as string | undefined) ?? "";
  const groupFilter = (table.getColumn("group")?.getFilterValue() as string | undefined) ?? "All";

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl tracking-tight">Rôles et permissions</h1>
          <p className="text-muted-foreground text-sm">
            Rôles système et rôles personnalisés, avec leurs permissions par ressource.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {access.isPlatform ? (
            <OrganizationSelect
              size="sm"
              className="w-60"
              value={organizationId}
              onChange={(id) => {
                setOrganizationId(id);
                table.setPageIndex(0);
              }}
            />
          ) : null}
          <Button size="sm" variant="outline" onClick={() => roles.refetch()} disabled={roles.isFetching}>
            <RefreshCw data-icon="inline-start" className={roles.isFetching ? "animate-spin" : undefined} />
            Actualiser
          </Button>
          <ExportMenu<RoleRow>
            title="Rôles et permissions"
            filename="roles"
            disabled={rows.length === 0}
            getRows={() => table.getFilteredRowModel().rows.map((r) => r.original)}
            columns={[
              { header: "Rôle", value: (r) => r.name, width: 24 },
              { header: "Code", value: (r) => r.code, width: 18 },
              { header: "Type", value: (r) => r.group, width: 18 },
              { header: "Organisation", value: (r) => r.organization?.name ?? "Toutes", width: 22 },
              { header: "Utilisateurs", value: (r) => r.usersCount, width: 12 },
              { header: "Permissions", value: (r) => r.permissions.join(", "), width: 80 },
            ]}
          />
          {canCreate ? (
            <Button
              size="sm"
              onClick={() => setForm({ open: true, role: null })}
              disabled={access.isPlatform && !organizationId}
            >
              <Plus data-icon="inline-start" />
              Nouveau rôle
            </Button>
          ) : null}
        </div>
      </div>

      <Tabs className="h-full gap-4" defaultValue="roles">
        <TabsList
          variant="line"
          className="w-full justify-start gap-2 border-b ps-0 *:data-[slot=tabs-trigger]:flex-none"
        >
          <TabsTrigger value="roles">Rôles</TabsTrigger>
          <TabsTrigger value="matrix">Matrice des permissions</TabsTrigger>
        </TabsList>

        <TabsContent value="roles">
          <div className="flex flex-col gap-4">
            <Alert>
              <Info className="size-4" />
              <AlertTitle>Rôles système et rôles personnalisés</AlertTitle>
              <AlertDescription>
                Les rôles système sont en lecture seule ; « Super administrateur » n'est attribuable que dans
                l'organisation SISBM. Un rôle personnalisé appartient à une organisation et accorde les actions
                cochées (consulter, créer, modifier, supprimer) sur chaque ressource. Attribuez les rôles depuis
                l'écran Utilisateurs.
              </AlertDescription>
            </Alert>

            {roles.isError ? (
              <ErrorState error={roles.error} onRetry={() => roles.refetch()} />
            ) : (
              <div className="overflow-hidden rounded-xl border border-border/70 bg-background">
                <div className="flex flex-col items-stretch gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <InputGroup className="h-7 w-full rounded-md sm:w-82">
                    <InputGroupAddon>
                      <Search />
                    </InputGroupAddon>
                    <InputGroupInput
                      className="h-7"
                      placeholder="Rechercher un rôle ou une permission…"
                      aria-label="Rechercher un rôle"
                      value={search}
                      onChange={(e) => {
                        table.getColumn("search")?.setFilterValue(e.target.value || undefined);
                        table.setPageIndex(0);
                      }}
                    />
                  </InputGroup>

                  <Select
                    value={groupFilter}
                    onValueChange={(v) => {
                      table.getColumn("group")?.setFilterValue(v === "All" ? undefined : v);
                      table.setPageIndex(0);
                    }}
                  >
                    <SelectTrigger size="sm">
                      <span className="text-muted-foreground">Type :</span>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" align="start">
                      <SelectGroup>
                        <SelectItem value="All">Tous</SelectItem>
                        <SelectItem value={SYSTEM_GROUP}>Système</SelectItem>
                        <SelectItem value={CUSTOM_GROUP}>Personnalisé</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                {roles.isPending ? <LoadingRows rows={5} /> : <RolesTable table={table} />}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="matrix">
          {roles.isPending ? (
            <LoadingRows rows={5} />
          ) : roles.isError ? (
            <ErrorState error={roles.error} onRetry={() => roles.refetch()} />
          ) : (
            <PermissionMatrix roles={rows} />
          )}
        </TabsContent>
      </Tabs>

      <RoleSheet role={selected} onOpenChange={(open) => !open && setSelected(null)} />

      <RoleFormDialog
        open={form.open}
        onOpenChange={(open) => setForm((f) => ({ ...f, open }))}
        role={form.role}
        organizationId={organizationId}
        organizationName={organizationName}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Supprimer le rôle « ${toDelete?.name ?? ""} » ?`}
        description={
          toDelete?.usersCount
            ? `${toDelete.usersCount} compte(s) portent encore ce rôle : réattribuez-les d'abord, sinon la suppression sera refusée.`
            : "Le rôle disparaîtra de l'organisation. Cette action est définitive."
        }
        confirmLabel="Supprimer"
        destructive
        loading={supprimer.isPending}
        onConfirm={confirmerSuppression}
      />
    </div>
  );
}
