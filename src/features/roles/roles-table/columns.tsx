"use client";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, MoreVertical, Pencil, Trash2 } from "lucide-react";

import { permissionLabel } from "@/components/status-labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { RoleRow } from "@/features/roles/roles-table/data";
import type { DataTableFeatures } from "@/lib/data-table-features";

export interface RoleRowActions {
  onView: (role: RoleRow) => void;
  /** Absent : le compte ne peut pas modifier de rôle. */
  onEdit?: (role: RoleRow) => void;
  onDelete?: (role: RoleRow) => void;
}

export function getRolesColumns({ onView, onEdit, onDelete }: RoleRowActions): ColumnDef<DataTableFeatures, RoleRow>[] {
  return [
    {
      id: "group",
      accessorKey: "group",
      filterFn: "equalsString",
      enableHiding: true,
    },
    {
      id: "search",
      accessorFn: (row) => [row.name, row.code, row.description ?? "", ...row.permissions].join(" "),
      filterFn: "includesString",
      enableHiding: true,
    },
    {
      id: "role",
      accessorKey: "name",
      header: "Rôle",
      size: 200,
      minSize: 180,
      cell: ({ row }) => (
        <button type="button" className="flex flex-col text-left" onClick={() => onView(row.original)}>
          <span className="font-medium text-sm hover:underline">{row.original.name}</span>
          <span className="font-mono text-muted-foreground text-xs">{row.original.code}</span>
        </button>
      ),
    },
    {
      id: "description",
      accessorKey: "description",
      header: "Description",
      size: 260,
      cell: ({ row }) => (
        <span className="line-clamp-2 whitespace-normal text-muted-foreground text-sm">
          {row.original.description ?? "—"}
        </span>
      ),
    },
    {
      id: "users",
      accessorKey: "usersCount",
      header: "Utilisateurs",
      size: 100,
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.usersCount ?? "—"}</span>,
    },
    {
      id: "permissions",
      accessorFn: (row) => row.permissions.join(" "),
      header: "Permissions",
      size: 340,
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center justify-start gap-2">
          {row.original.permissions.slice(0, 3).map((permission) => (
            <Badge className="rounded-sm" variant="outline" key={permission} title={permission}>
              {permissionLabel(permission)}
            </Badge>
          ))}
          {row.original.permissions.length > 3 ? (
            <span className="text-sm tabular-nums">+{row.original.permissions.length - 3}</span>
          ) : null}
        </div>
      ),
    },
    {
      id: "type",
      accessorFn: (row) => (row.isSystem ? "Système" : "Personnalisé"),
      header: "Type",
      size: 120,
      cell: ({ row }) => (
        <Badge className="rounded-sm" variant="outline">
          {row.original.isSystem ? "Système" : "Personnalisé"}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "",
      size: 70,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions pour ${row.original.name}`}>
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-48" align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => onView(row.original)}>
                <Eye />
                Voir les permissions
              </DropdownMenuItem>
              {row.original.editable && onEdit ? (
                <DropdownMenuItem onClick={() => onEdit(row.original)}>
                  <Pencil />
                  Modifier
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuGroup>
            {row.original.editable && onDelete ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => onDelete(row.original)}>
                  <Trash2 />
                  Supprimer
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
      enableColumnFilter: false,
    },
  ];
}
