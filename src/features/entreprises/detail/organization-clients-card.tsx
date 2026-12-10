"use client";

import { useState } from "react";

import Link from "next/link";

import { Building2, Link2, Search, Unlink } from "lucide-react";
import { toast } from "sonner";

import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useOrganizations, useUpdateOrganization } from "@/hooks/api/use-organizations";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getErrorMessage } from "@/lib/axios";
import { formatDate } from "@/lib/format";
import type { Organization } from "@/types/organization";

/**
 * Clients finaux d'un distributeur (organizations.distributor_id).
 *
 * Un client final peut être rattaché à un distributeur, ou à aucun (client
 * direct de SISBM) : on rattache ici un client direct existant, ou on
 * détache un client, qui redevient client direct.
 */
export function OrganizationClientsCard({ distributor }: { distributor: Organization }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [attachOpen, setAttachOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());
  const update = useUpdateOrganization();

  const clients = useOrganizations({
    distributorId: distributor.id,
    search: debouncedSearch || undefined,
    page,
    perPage,
  });
  const rows = clients.data?.data ?? [];

  function detach(client: Organization) {
    update.mutate(
      { id: client.id, payload: { distributorId: null } },
      {
        onSuccess: () =>
          toast.success("Client final détaché", {
            description: `${client.name} redevient client direct de SISBM.`,
          }),
        onError: (error) => toast.error("Détachement impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Clients finaux</CardTitle>
        <CardDescription>
          Organisations rattachées à {distributor.name}. Elles dépendent de l'offre active du distributeur.
        </CardDescription>
        <CardAction>
          <Button size="sm" onClick={() => setAttachOpen(true)} disabled={!distributor.isActive}>
            <Link2 data-icon="inline-start" />
            Rattacher un client final
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-0">
        <div className="px-4">
          <InputGroup className="md:max-w-sm">
            <InputGroupInput
              placeholder="Rechercher un client final…"
              aria-label="Rechercher un client final"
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
        </div>
        {clients.isPending ? (
          <LoadingRows rows={4} />
        ) : clients.isError ? (
          <div className="px-4">
            <ErrorState error={clients.error} onRetry={() => clients.refetch()} title="Clients indisponibles" />
          </div>
        ) : rows.length === 0 ? (
          <div className="px-4">
            <EmptyState
              icon={<Building2 />}
              title="Aucun client final"
              description={
                debouncedSearch
                  ? "Aucun résultat pour cette recherche."
                  : "Rattachez un client direct existant, ou créez un client final avec ce distributeur."
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                <TableHeader>
                  <TableRow>
                    <TableHead>Client final</TableHead>
                    <TableHead className="hidden md:table-cell">Contact</TableHead>
                    <TableHead>État</TableHead>
                    <TableHead className="hidden lg:table-cell">Créé le</TableHead>
                    <TableHead className="w-28">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((client) => (
                    <TableRow key={client.id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/entreprises/${client.id}`}
                          prefetch={false}
                          className="flex flex-col hover:underline"
                        >
                          <span className="font-medium">{client.name}</span>
                          <span className="font-mono text-muted-foreground text-xs">{client.code}</span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex flex-col">
                          <span>{client.contactEmail ?? "—"}</span>
                          <span className="text-muted-foreground text-xs">{client.contactPhone ?? ""}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {client.isActive ? (
                          <StatusBadge tone="success">Actif</StatusBadge>
                        ) : (
                          <StatusBadge tone="orange">Désactivé</StatusBadge>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">
                        {formatDate(client.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <Button size="sm" variant="ghost" disabled={update.isPending} onClick={() => detach(client)}>
                            <Unlink data-icon="inline-start" />
                            Détacher
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <PaginationBar
              meta={clients.data?.meta}
              perPage={perPage}
              label="clients finaux"
              onPageChange={setPage}
              onPerPageChange={(n) => {
                setPerPage(n);
                setPage(1);
              }}
            />
          </>
        )}
      </CardContent>

      <AttachClientDialog distributor={distributor} open={attachOpen} onOpenChange={setAttachOpen} />
    </Card>
  );
}

/** Rattacher un client direct de SISBM (client final sans distributeur) à ce distributeur. */
function AttachClientDialog({
  distributor,
  open,
  onOpenChange,
}: {
  distributor: Organization;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [clientId, setClientId] = useState("");
  const update = useUpdateOrganization();
  const direct = useOrganizations({ direct: true, isActive: true, perPage: 100 });
  const candidates = direct.data?.data ?? [];

  function attach() {
    const client = candidates.find((c) => c.id === clientId);
    if (!client) return;
    update.mutate(
      { id: client.id, payload: { distributorId: distributor.id } },
      {
        onSuccess: () => {
          toast.success("Client final rattaché", { description: `${client.name} → ${distributor.name}` });
          setClientId("");
          onOpenChange(false);
        },
        onError: (error) => toast.error("Rattachement impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !update.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rattacher un client final</DialogTitle>
          <DialogDescription>
            Choisissez un client direct de SISBM : il sera rattaché à {distributor.name} et dépendra de son offre.
          </DialogDescription>
        </DialogHeader>
        <Field className="gap-1.5">
          <FieldLabel htmlFor="attach-client">Client final</FieldLabel>
          <Select value={clientId} onValueChange={setClientId} disabled={direct.isPending}>
            <SelectTrigger id="attach-client" className="w-full">
              <SelectValue placeholder={direct.isPending ? "Chargement…" : "Choisir un client direct"} />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                {candidates.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <FieldDescription>
            {candidates.length === 0 && !direct.isPending
              ? "Aucun client direct disponible : tous les clients finaux ont déjà un distributeur."
              : "Seuls les clients finaux actifs sans distributeur sont proposés."}
          </FieldDescription>
        </Field>
        <DialogFooter>
          <Button variant="outline" disabled={update.isPending} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button disabled={!clientId || update.isPending} onClick={attach}>
            {update.isPending ? <Spinner data-icon="inline-start" /> : null}
            Rattacher
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
