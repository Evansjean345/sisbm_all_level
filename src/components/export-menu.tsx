"use client";

import { useState } from "react";

import { Download, FileSpreadsheet, FileText, Loader2, Sheet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EXPORT_MAX_ROWS, type ExportDefinition, type ExportFormat, exportRows } from "@/lib/export/table-export";

interface ExportMenuProps<T> extends ExportDefinition<T> {
  /**
   * Lignes à exporter. Pour une liste paginée : TOUTES les pages avec les
   * filtres de l'écran (`fetchAllPages`) ; sinon les lignes déjà chargées.
   */
  getRows: () => Promise<T[]> | T[];
  disabled?: boolean;
  size?: "sm" | "default";
  className?: string;
}

/**
 * Bouton « Exporter » (Excel ou PDF) des listes du tableau de bord.
 * Exporte toutes les lignes qui correspondent aux filtres en cours, pas
 * seulement la page affichée.
 */
export function ExportMenu<T>({ getRows, disabled, size = "sm", className, ...def }: ExportMenuProps<T>) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  async function run(format: ExportFormat) {
    setBusy(format);
    try {
      const rows = await getRows();
      if (rows.length === 0) {
        toast.info("Aucune ligne à exporter avec ces filtres.");
        return;
      }
      await exportRows(format, def, rows);
      toast.success(
        `${rows.length} ligne${rows.length > 1 ? "s" : ""} exportée${rows.length > 1 ? "s" : ""}${
          rows.length >= EXPORT_MAX_ROWS ? ` (limite de ${EXPORT_MAX_ROWS} atteinte : affinez les filtres)` : ""
        }.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? `Export impossible : ${error.message}` : "Export impossible.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size={size} disabled={Boolean(disabled) || busy !== null} className={className}>
          {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Download data-icon="inline-start" />}
          {busy ? "Export…" : "Exporter"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-muted-foreground text-xs">Toutes les lignes filtrées</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => void run("xlsx")}>
            <FileSpreadsheet />
            Excel (.xlsx)
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void run("pdf")}>
            <FileText />
            PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void run("csv")}>
            <Sheet />
            CSV
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
