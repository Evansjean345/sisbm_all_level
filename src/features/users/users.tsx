"use client";
import * as React from "react";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type SortingState,
  useTable,
} from "@tanstack/react-table";
import { cn } from "cn";
import { Grid, Plus, RefreshCw, Rows3, Search } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { ErrorState } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { userStatusMeta } from "@/components/status-labels";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { UserCreateDialog } from "@/features/users/user-create-dialog";
import { UserRowActions } from "@/features/users/user-row-actions";
import { getUsersColumns, UserAvatar } from "@/features/users/users-columns";
import { UsersTable } from "@/features/users/users-table";
import { useOrganizations } from "@/hooks/api/use-organizations";
import { useRoles, useRolesMap } from "@/hooks/api/use-roles";
import { useUsers } from "@/hooks/api/use-users";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { dataTableFeatures } from "@/lib/data-table-features";
import { fetchAllPages } from "@/lib/export/table-export";
import { userService } from "@/services/user.service";
import {
  USER_POPULATIONS,
  type User,
  type UserPopulation,
  type UserSortField,
  type UserStatus,
  userPopulationMeta,
} from "@/types/user";

const ALL = "all";
const EMPTY: User[] = [];

/** Colonnes triées par l'API (`sortBy`) ; les autres ne sont pas triables (pagination serveur). */
const SERVER_SORT: Record<string, UserSortField> = {
  fullName: "fullName",
  status: "status",
  lastLoginAt: "lastLoginAt",
  createdAt: "createdAt",
};

/** `?population=` de l'URL (barre latérale). `clients` : ancien lien, = clients finaux. */
function populationOf(raw: string | null): UserPopulation | undefined {
  if (raw === "clients") return "end_clients";
  return (USER_POPULATIONS as readonly string[]).includes(raw ?? "") ? (raw as UserPopulation) : undefined;
}

/**
 * Utilisateurs de la plateforme — GET /admin/users.
 *
 * Trois populations, choisies par la barre latérale (`?population=`) ou les
 * onglets : comptes SISBM, des clients finaux, des distributeurs. Recherche,
 * filtres et tri sont faits PAR L'API (pagination cohérente d'une page à
 * l'autre) ; les onglets affichent le nombre de comptes de chaque population.
 */
export function Users() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const population = populationOf(searchParams.get("population"));
  const [distributorId, setDistributorId] = React.useState<string | undefined>();
  const [search, setSearch] = React.useState("");
  const [roleId, setRoleId] = React.useState<string | typeof ALL>(ALL);
  const recherche = useDebouncedValue(search.trim(), 300);
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 });
  const [status, setStatus] = React.useState<UserStatus | typeof ALL>(ALL);
  const [organizationId, setOrganizationId] = React.useState<string | undefined>();
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "fullName", desc: false }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({ search: false });
  const [view, setView] = React.useState<"list" | "grid">("list");
  const [createOpen, setCreateOpen] = React.useState(false);

  const roles = useRoles();
  const rolesMap = useRolesMap();
  const tri = sorting[0];
  const sortBy = tri ? SERVER_SORT[tri.id] : undefined;
  const sortOrder = tri?.desc ? "desc" : "asc";
  const users = useUsers({
    page: pagination.pageIndex + 1,
    perPage: pagination.pageSize,
    status: status === ALL ? undefined : status,
    organizationId,
    roleId: roleId === ALL ? undefined : roleId,
    search: recherche || undefined,
    population,
    distributorId: population === "end_clients" ? distributorId : undefined,
    sortBy,
    sortOrder: sortBy ? sortOrder : undefined,
  });
  // Distributeurs : filtre « clients de tel distributeur » (population clients finaux).
  const distributeurs = useOrganizations({ kind: "distributor", perPage: 100 });
  const populations = users.data?.meta.populations;
  const totalTous = populations ? Object.values(populations).reduce((a, b) => a + b, 0) : undefined;

  // Nouvelle recherche : retour à la première page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: déclenché par le changement de filtre
  React.useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
  }, [recherche, population, roleId, distributorId]);

  function changerPopulation(next: UserPopulation | undefined) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("population", next);
    else params.delete("population");
    setDistributorId(undefined);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const columns = React.useMemo(
    () =>
      getUsersColumns(rolesMap).map((c) => {
        const id = (c as { id?: string; accessorKey?: string }).id ?? (c as { accessorKey?: string }).accessorKey;
        return id && !SERVER_SORT[id] ? { ...c, enableSorting: false } : c;
      }),
    [rolesMap],
  );

  // Pagination, recherche, filtres et tri côté serveur (meta de l'API).
  const table = useTable({
    features: dataTableFeatures,
    data: users.data?.data ?? EMPTY,
    columns,
    state: { sorting, columnFilters, columnVisibility, pagination },
    getRowId: (row) => row.id,
    manualPagination: true,
    manualSorting: true,
    rowCount: users.data?.meta.total ?? 0,
    autoResetPageIndex: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  const visibleUsers = table.getRowModel().rows.map((row) => row.original);

  // Export : TOUS les comptes avec les filtres et le tri de l'écran.
  const filtres = {
    status: status === ALL ? undefined : status,
    organizationId,
    roleId: roleId === ALL ? undefined : roleId,
    search: recherche || undefined,
    population,
    distributorId: population === "end_clients" ? distributorId : undefined,
    sortBy,
    sortOrder: sortBy ? sortOrder : undefined,
  } as const;

  return (
    <Card>
      <CardHeader className="border-b has-data-[slot=card-action]:grid-cols-1 md:has-data-[slot=card-action]:grid-cols-[1fr_auto]">
        <CardTitle className="text-xl leading-none">
          {population ? userPopulationMeta[population].title : "Utilisateurs"}
        </CardTitle>
        <CardDescription className="max-w-sm leading-snug">
          {population
            ? userPopulationMeta[population].description
            : "Tous les comptes de la plateforme, par organisation, et leurs accès."}
        </CardDescription>
        <CardAction className="col-start-1 row-start-auto flex w-full flex-wrap justify-start gap-2 justify-self-stretch md:col-start-2 md:row-span-2 md:row-start-1 md:w-auto md:flex-nowrap md:justify-end md:justify-self-end">
          <InputGroup className="h-7 w-full md:w-64">
            <InputGroupAddon align="inline-start">
              <Search className="size-3.5" />
            </InputGroupAddon>
            <InputGroupInput
              className="h-7"
              placeholder="Nom, e-mail ou téléphone…"
              aria-label="Rechercher un utilisateur"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </InputGroup>
          <Button variant="outline" size="sm" onClick={() => users.refetch()} disabled={users.isFetching}>
            <RefreshCw className={users.isFetching ? "animate-spin" : undefined} /> Actualiser
          </Button>
          <ExportMenu<User>
            title={population ? userPopulationMeta[population].title : "Utilisateurs"}
            filename={`utilisateurs-${population ?? "tous"}`}
            disabled={visibleUsers.length === 0}
            filters={[
              status === ALL ? "" : `Statut : ${userStatusMeta[status].label}`,
              roleId === ALL ? "" : `Rôle : ${rolesMap.get(roleId)?.name ?? ""}`,
              recherche ? `Recherche : « ${recherche} »` : "",
            ]}
            getRows={() => fetchAllPages((p, n) => userService.list({ ...filtres, page: p, perPage: n }))}
            columns={[
              { header: "Organisation", value: (u) => u.organization?.name ?? "", width: 22 },
              { header: "Nom", value: (u) => u.fullName, width: 24 },
              { header: "E-mail", value: (u) => u.email, width: 28 },
              { header: "Téléphone", value: (u) => u.phone ?? "", width: 16 },
              { header: "Rôle", value: (u) => u.role?.name ?? rolesMap.get(u.roleId)?.name ?? u.roleId, width: 18 },
              { header: "Statut", value: (u) => userStatusMeta[u.status].label, width: 12 },
              { header: "Dernière connexion", value: (u) => u.lastLoginAt, format: "datetime", width: 18 },
              { header: "Créé le", value: (u) => u.createdAt, format: "date", width: 12 },
            ]}
          />
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus /> Ajouter
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-0">
        <div className="px-4">
          <div
            role="tablist"
            aria-label="Population"
            className="flex flex-wrap gap-1 self-start rounded-lg bg-muted-foreground/10 p-1"
          >
            {[
              { value: undefined, label: "Tous", n: totalTous },
              ...USER_POPULATIONS.map((p) => ({
                value: p,
                label: userPopulationMeta[p].short,
                n: populations?.[p],
              })),
            ].map((o) => (
              <button
                key={o.value ?? ALL}
                type="button"
                role="tab"
                aria-selected={population === o.value}
                onClick={() => changerPopulation(o.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium text-sm transition-colors",
                  population === o.value
                    ? "bg-background text-foreground shadow-xs"
                    : "text-foreground/80 hover:bg-background/60",
                )}
              >
                {o.label}
                <span className="text-muted-foreground tabular-nums">{o.n ?? "…"}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4">
          <div className="flex flex-wrap items-center gap-3">
            <OrganizationFilter
              value={organizationId}
              onChange={(id) => {
                setOrganizationId(id);
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
            />
            {population === "end_clients" ? (
              <Select value={distributorId ?? ALL} onValueChange={(v) => setDistributorId(v === ALL ? undefined : v)}>
                <SelectTrigger size="sm">
                  <span className="text-muted-foreground">Distributeur :</span>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="start">
                  <SelectGroup>
                    <SelectItem value={ALL}>Tous</SelectItem>
                    {(distributeurs.data?.data ?? []).map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
            <Select value={roleId} onValueChange={setRoleId}>
              <SelectTrigger size="sm">
                <span className="text-muted-foreground">Rôle :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectGroup>
                  <SelectItem value={ALL}>Tous</SelectItem>
                  {(roles.data ?? []).map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value as UserStatus | typeof ALL);
                setPagination((p) => ({ ...p, pageIndex: 0 }));
              }}
            >
              <SelectTrigger size="sm">
                <span className="text-muted-foreground">Statut :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectGroup>
                  <SelectItem value={ALL}>Tous</SelectItem>
                  {(Object.keys(userStatusMeta) as UserStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {userStatusMeta[s].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-muted-foreground text-sm tabular-nums">
              {users.data ? `${users.data.meta.total} utilisateur(s)` : ""}
            </div>
            <Tabs value={view} onValueChange={(v) => setView(v as "list" | "grid")}>
              <TabsList>
                <TabsTrigger value="list" aria-label="Vue liste">
                  <Rows3 />
                </TabsTrigger>
                <TabsTrigger value="grid" aria-label="Vue grille">
                  <Grid />
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        {users.isError ? (
          <div className="px-4">
            <ErrorState error={users.error} onRetry={() => users.refetch()} />
          </div>
        ) : users.isPending ? (
          <div className="flex flex-col gap-2 px-4">
            {Array.from({ length: 5 }, (_, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: squelettes statiques
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : view === "list" ? (
          <UsersTable table={table} loading={users.isFetching} />
        ) : (
          <div className="grid gap-3 px-4 sm:grid-cols-2 xl:grid-cols-4">
            {visibleUsers.map((user) => {
              const meta = userStatusMeta[user.status];
              return (
                <Card key={user.id} size="sm">
                  <CardHeader>
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={user} />
                      <div className="min-w-0">
                        <CardTitle className="truncate">{user.fullName}</CardTitle>
                        <CardDescription className="truncate">{user.email}</CardDescription>
                      </div>
                    </div>
                    <CardAction>
                      <UserRowActions user={user} />
                    </CardAction>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between gap-2 text-muted-foreground text-xs">
                    <span>{rolesMap.get(user.roleId)?.name ?? "—"}</span>
                    <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </CardContent>

      <UserCreateDialog open={createOpen} onOpenChange={setCreateOpen} defaultOrganizationId={organizationId} />
    </Card>
  );
}
