"use client";

import { useState } from "react";

import Link from "next/link";

import { Building2, Network, Plus, PowerOff, RefreshCw, Search } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrganizationFormDialog } from "@/features/entreprises/organization-form-dialog";
import {
  kindOf,
  ORGANIZATION_KIND_LABELS,
  OrganizationKindBadge,
  organizationLinkLabel,
  useDistributors,
} from "@/features/entreprises/organization-kind";
import { OrganizationRowActions } from "@/features/entreprises/organization-row-actions";
import { useOrganizations } from "@/hooks/api/use-organizations";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { fetchAllPages } from "@/lib/export/table-export";
import { formatDate } from "@/lib/format";
import { organizationService } from "@/services/organization.service";
import type { Organization } from "@/types/organization";

const ALL = "all";
/** Filtre « type » : distributeurs, clients finaux (tous), ou clients directs de SISBM. */
type KindFilter = typeof ALL | "distributor" | "end_client" | "direct";

/**
 * Entreprises clientes.
 *
 * Écran réservé à l'exploitant plateforme : un administrateur client reçoit
 * 403 sur `/organizations`. L'état d'erreur le dit explicitement plutôt que
 * d'afficher une liste vide trompeuse.
 */
export function Organizations() {
  const [search, setSearch] = useState("");
  const [activity, setActivity] = useState<string>(ALL);
  const [kind, setKind] = useState<KindFilter>(ALL);
  const [distributor, setDistributor] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());

  const { distributors } = useDistributors();
  const organizations = useOrganizations({
    page,
    perPage,
    search: debouncedSearch || undefined,
    isActive: activity === ALL ? undefined : activity === "active",
    kind: kindParam(kind, distributor),
    distributorId: distributor !== ALL ? distributor : undefined,
    direct: distributor === ALL && kind === "direct" ? true : undefined,
  });

  const rows = organizations.data?.data ?? [];
  const total = organizations.data?.meta.total ?? 0;
  const inactive = rows.filter((organization) => !organization.isActive).length;

  // Export : TOUTES les pages avec les filtres de l'écran.
  const filtres = {
    search: debouncedSearch || undefined,
    isActive: activity === ALL ? undefined : activity === "active",
    kind: kindParam(kind, distributor),
    distributorId: distributor !== ALL ? distributor : undefined,
    direct: distributor === ALL && kind === "direct" ? true : undefined,
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Entreprises"
        description="Distributeurs et clients finaux : création, rattachement d'un client final à son distributeur, comptes."
        actions={
          <>
            <ExportMenu<Organization>
              size="default"
              title="Entreprises"
              filename="entreprises"
              disabled={rows.length === 0}
              filters={[
                kind === ALL ? "" : `Type : ${kind === "direct" ? "Clients directs" : ORGANIZATION_KIND_LABELS[kind]}`,
                distributor === ALL
                  ? ""
                  : `Distributeur : ${distributors.find((d) => d.id === distributor)?.name ?? ""}`,
                activity === ALL ? "" : `Statut : ${activity === "active" ? "Active" : "Inactive"}`,
                debouncedSearch ? `Recherche : « ${debouncedSearch} »` : "",
              ]}
              getRows={() => fetchAllPages((p, n) => organizationService.list({ ...filtres, page: p, perPage: n }))}
              columns={[
                { header: "Code", value: (o) => o.code, width: 14 },
                { header: "Nom", value: (o) => o.name, width: 28 },
                { header: "Type", value: (o) => ORGANIZATION_KIND_LABELS[kindOf(o)], width: 16 },
                { header: "Distribution", value: (o) => organizationLinkLabel(o), width: 24 },
                { header: "E-mail", value: (o) => o.contactEmail ?? "", width: 26 },
                { header: "Téléphone", value: (o) => o.contactPhone ?? "", width: 16 },
                { header: "Pays", value: (o) => o.countryCode ?? "", width: 8 },
                { header: "Fuseau", value: (o) => o.timezone, width: 16 },
                { header: "Statut", value: (o) => (o.isActive ? "Active" : "Inactive"), width: 10 },
                { header: "Créée le", value: (o) => o.createdAt, format: "date", width: 12 },
              ]}
            />
            <Button onClick={() => setCreateOpen(true)}>
              <Plus data-icon="inline-start" />
              Nouvelle entreprise
            </Button>
          </>
        }
      />

      <div className={metricGridClass}>
        <MetricCard icon={Building2} label="Entreprises" value={total} hint="Organisations enregistrées." />
        <MetricCard
          icon={PowerOff}
          label="Désactivées"
          value={inactive}
          hint="Sur la page affichée : leurs comptes ne peuvent plus se connecter."
        />
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <InputGroup className="md:max-w-lg">
          <InputGroupInput
            placeholder="Rechercher par nom ou par code…"
            aria-label="Rechercher une entreprise"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <div className="flex flex-1 flex-wrap items-center gap-2 xl:justify-end">
          <Select
            value={kind}
            onValueChange={(value) => {
              setKind(value as KindFilter);
              if (value === "distributor" || value === "direct") setDistributor(ALL);
              setPage(1);
            }}
          >
            <SelectTrigger size="sm">
              <span className="text-muted-foreground">Type :</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                <SelectItem value={ALL}>Tous</SelectItem>
                <SelectItem value="distributor">Distributeurs</SelectItem>
                <SelectItem value="end_client">Clients finaux</SelectItem>
                <SelectItem value="direct">Clients directs SISBM</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select
            value={distributor}
            onValueChange={(value) => {
              setDistributor(value);
              if (value !== ALL) setKind("end_client");
              setPage(1);
            }}
          >
            <SelectTrigger size="sm" aria-label="Clients finaux d'un distributeur">
              <Network className="text-muted-foreground" />
              <span className="text-muted-foreground">Distributeur :</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                <SelectItem value={ALL}>Tous</SelectItem>
                {distributors.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select
            value={activity}
            onValueChange={(value) => {
              setActivity(value);
              setPage(1);
            }}
          >
            <SelectTrigger size="sm">
              <span className="text-muted-foreground">État :</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                <SelectItem value={ALL}>Toutes</SelectItem>
                <SelectItem value="active">Actives</SelectItem>
                <SelectItem value="inactive">Désactivées</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => organizations.refetch()}
            disabled={organizations.isFetching}
          >
            <RefreshCw data-icon="inline-start" className={organizations.isFetching ? "animate-spin" : undefined} />
            Actualiser
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="px-0">
          {organizations.isPending ? (
            <LoadingRows rows={6} />
          ) : organizations.isError ? (
            <div className="px-4">
              <ErrorState
                error={organizations.error}
                onRetry={() => organizations.refetch()}
                title="Entreprises indisponibles"
              />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<Building2 />}
                title="Aucune entreprise"
                description={emptyDescription(distributor !== ALL, Boolean(debouncedSearch))}
                action={
                  <Button size="sm" onClick={() => setCreateOpen(true)}>
                    <Plus data-icon="inline-start" />
                    Nouvelle entreprise
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entreprise</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="hidden sm:table-cell">Distribution</TableHead>
                      <TableHead className="hidden md:table-cell">Contact</TableHead>
                      <TableHead className="hidden lg:table-cell">Pays / fuseau</TableHead>
                      <TableHead>État</TableHead>
                      <TableHead className="hidden xl:table-cell">Créée le</TableHead>
                      <TableHead className="w-12">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((organization) => (
                      <TableRow key={organization.id}>
                        <TableCell>
                          <Link
                            href={`/dashboard/entreprises/${organization.id}`}
                            prefetch={false}
                            className="flex flex-col hover:underline"
                          >
                            <span className="font-medium">{organization.name}</span>
                            <span className="font-mono text-muted-foreground text-xs">{organization.code}</span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <OrganizationKindBadge kind={kindOf(organization)} />
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <OrganizationLink organization={organization} />
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="flex flex-col">
                            <span>{organization.contactEmail ?? "—"}</span>
                            <span className="text-muted-foreground text-xs">{organization.contactPhone ?? ""}</span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground lg:table-cell">
                          {[organization.countryCode, organization.timezone].filter(Boolean).join(" · ")}
                        </TableCell>
                        <TableCell>
                          {organization.isActive ? (
                            <StatusBadge tone="success">Active</StatusBadge>
                          ) : (
                            <StatusBadge tone="orange">Désactivée</StatusBadge>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground xl:table-cell">
                          {formatDate(organization.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <OrganizationRowActions organization={organization} />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <PaginationBar
                meta={organizations.data?.meta}
                perPage={perPage}
                label="entreprises"
                onPageChange={setPage}
                onPerPageChange={(n) => {
                  setPerPage(n);
                  setPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      <OrganizationFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}

/** Type demandé à l'API : un distributeur choisi ne liste que ses clients finaux. */
function kindParam(kind: KindFilter, distributor: string): "distributor" | "end_client" | undefined {
  if (distributor !== ALL) return "end_client";
  return kind === "distributor" || kind === "end_client" ? kind : undefined;
}

function emptyDescription(byDistributor: boolean, searching: boolean): string {
  if (byDistributor) return "Ce distributeur n'a encore aucun client final.";
  if (searching) return "Aucun résultat pour cette recherche.";
  return "Créez votre premier distributeur ou client final.";
}

/**
 * Lien avec la distribution : le distributeur d'un client final (cliquable),
 * ou le nombre de clients finaux d'un distributeur.
 */
function OrganizationLink({ organization }: { organization: Organization }) {
  const kind = kindOf(organization);
  if (kind === "end_client" && organization.distributor) {
    return (
      <Link
        href={`/dashboard/entreprises/${organization.distributor.id}`}
        prefetch={false}
        className="text-sm hover:underline"
      >
        Via {organization.distributor.name}
      </Link>
    );
  }
  if (kind === "distributor" && (organization.endClientsCount ?? 0) > 0) {
    return (
      <Link
        href={`/dashboard/entreprises/${organization.id}?onglet=clients`}
        prefetch={false}
        className="text-sm hover:underline"
      >
        {organizationLinkLabel(organization)}
      </Link>
    );
  }
  return <span className="text-muted-foreground text-sm">{organizationLinkLabel(organization)}</span>;
}
