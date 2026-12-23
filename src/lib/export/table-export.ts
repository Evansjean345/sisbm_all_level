/**
 * =========================================================================
 *  EXPORT EXCEL / PDF des listes du tableau de bord
 * =========================================================================
 *
 * Une seule définition de colonnes par écran (`ExportColumn`) sert aux deux
 * formats. Les bibliothèques sont chargées À LA DEMANDE (import dynamique) :
 * elles ne pèsent rien tant que personne n'exporte.
 *
 *   - Excel : write-excel-file — titre, date d'export, filtres, en-tête figé
 *             et filtrable, nombres et dates gardés comme valeurs Excel.
 *   - PDF   : jsPDF + jspdf-autotable — A4 paysage, en-tête répété à chaque
 *             page, numéro de page.
 *   - CSV   : séparateur « ; » (Excel FR), comme les exports CSV existants.
 */

import type { Cell, Row } from "write-excel-file/browser";

import { downloadCsv } from "@/lib/format";
import type { Paginated } from "@/types/api";

/** Valeur d'une cellule : texte, nombre, date (Date ou chaîne ISO) ou vide. */
export type ExportValue = string | number | Date | boolean | null | undefined;

export interface ExportColumn<T> {
  header: string;
  value: (row: T) => ExportValue;
  /** Largeur Excel en caractères (défaut : selon l'en-tête, 12 à 40). */
  width?: number;
  /** Format d'affichage : `date` (jj/mm/aaaa), `datetime` (jj/mm/aaaa hh:mm), `number`. */
  format?: "date" | "datetime" | "number";
}

export interface ExportDefinition<T> {
  /** Titre du document (ex. « Véhicules »). */
  title: string;
  /** Nom du fichier, sans extension ni date (ex. « vehicules »). */
  filename: string;
  columns: ExportColumn<T>[];
  /** Filtres appliqués, affichés sous le titre (ex. « Statut : Actif »). */
  filters?: string[];
}

export type ExportFormat = "xlsx" | "pdf" | "csv";

/* ------------------------------------------------------------- utilitaires */

const BRAND = "#0E508D";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function stamp(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function asDate(v: ExportValue): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "string" && v) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function formatDate(d: Date, withTime: boolean) {
  const day = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  return withTime ? `${day} ${pad(d.getHours())}:${pad(d.getMinutes())}` : day;
}

/** Texte affiché (PDF) : dates au format français, nombres avec espaces. */
function asText<T>(col: ExportColumn<T>, raw: ExportValue): string {
  if (raw === null || raw === undefined || raw === "") return "";
  if (col.format === "date" || col.format === "datetime") {
    const d = asDate(raw);
    return d ? formatDate(d, col.format === "datetime") : String(raw);
  }
  if (typeof raw === "boolean") return raw ? "Oui" : "Non";
  if (raw instanceof Date) return formatDate(raw, true);
  if (typeof raw === "number") return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(raw);
  return String(raw);
}

/** Les polices PDF standard ignorent les espaces insécables fines (format fr-FR) : on les remplace. */
function pdfSafe(s: string) {
  return s
    .replace(/[\u202f\u00a0]/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
}

function subtitle(def: { filters?: string[] }, count: number) {
  const parts = [`Exporté le ${formatDate(new Date(), true)}`, `${count} ligne${count > 1 ? "s" : ""}`];
  return [parts.join(" · "), ...(def.filters?.filter(Boolean) ?? [])].join(" — ");
}

/* ------------------------------------------------------------------ Excel */

async function toExcel<T>(def: ExportDefinition<T>, rows: T[]) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const n = def.columns.length;
  const vide = (count: number): Cell[] => Array.from({ length: count }, () => null);

  const titre: Row = [{ value: def.title, fontWeight: "bold", fontSize: 14 }, ...vide(n - 1)];
  const sousTitre: Row = [{ value: subtitle(def, rows.length), textColor: "#6b7280" }, ...vide(n - 1)];
  const entete: Row = def.columns.map(
    (c): Cell => ({ value: c.header, fontWeight: "bold", textColor: "#ffffff", backgroundColor: BRAND, wrap: true }),
  );

  const donnees: Row[] = rows.map((r) =>
    def.columns.map((c): Cell => {
      const raw = c.value(r);
      if (raw === null || raw === undefined || raw === "") return null;
      if (c.format === "date" || c.format === "datetime") {
        const d = asDate(raw);
        if (d) return { value: d, type: Date, format: c.format === "date" ? "dd/mm/yyyy" : "dd/mm/yyyy hh:mm" };
        return { value: String(raw), type: String };
      }
      if (typeof raw === "number") return { value: raw, type: Number };
      if (typeof raw === "boolean") return { value: raw ? "Oui" : "Non", type: String };
      if (raw instanceof Date) return { value: raw, type: Date, format: "dd/mm/yyyy hh:mm" };
      return { value: String(raw), type: String };
    }),
  );

  const largeurs = def.columns.map((c) => ({ width: c.width ?? Math.min(40, Math.max(12, c.header.length + 4)) }));
  const ligneEntete = 4;
  await writeXlsxFile([titre, sousTitre, vide(n), entete, ...donnees], {
    sheet: def.title.slice(0, 31).replace(/[\\/?*[\]:]/g, " "),
    columns: largeurs,
    stickyRowsCount: ligneEntete,
    autoFilter:
      rows.length > 0
        ? { from: { row: ligneEntete, column: 1 }, to: { row: ligneEntete + rows.length, column: n } }
        : undefined,
    orientation: "landscape",
  }).toFile(`${def.filename}_${stamp()}.xlsx`);
}

/* -------------------------------------------------------------------- PDF */

async function toPdf<T>(def: ExportDefinition<T>, rows: T[]) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const largeur = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(BRAND);
  doc.text(pdfSafe(def.title), 12, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor("#6b7280");
  const lignes = doc.splitTextToSize(pdfSafe(subtitle(def, rows.length)), largeur - 24) as string[];
  doc.text(lignes, 12, 20);

  autoTable(doc, {
    startY: 20 + lignes.length * 4 + 2,
    head: [def.columns.map((c) => pdfSafe(c.header))],
    body: rows.map((r) => def.columns.map((c) => pdfSafe(asText(c, c.value(r))))),
    margin: { left: 12, right: 12, bottom: 14 },
    styles: {
      font: "helvetica",
      fontSize: def.columns.length > 9 ? 6.5 : 7.5,
      cellPadding: 1.6,
      overflow: "linebreak",
    },
    headStyles: { fillColor: BRAND, textColor: "#ffffff", fontStyle: "bold" },
    alternateRowStyles: { fillColor: "#f4f6f9" },
    didDrawPage: () => {
      const hauteur = doc.internal.pageSize.getHeight();
      doc.setFontSize(7.5);
      doc.setTextColor("#9ca3af");
      doc.text(pdfSafe(`SISBM CORE · ${def.title}`), 12, hauteur - 6);
      doc.text(`Page ${doc.getCurrentPageInfo().pageNumber}`, largeur - 12, hauteur - 6, { align: "right" });
    },
  });
  doc.save(`${def.filename}_${stamp()}.pdf`);
}

/* -------------------------------------------------------------------- CSV */

function toCsv<T>(def: ExportDefinition<T>, rows: T[]) {
  downloadCsv(
    `${def.filename}_${stamp()}.csv`,
    rows.map((r) => Object.fromEntries(def.columns.map((c) => [c.header, asText(c, c.value(r))]))),
  );
}

/** Génère et télécharge le fichier. */
export async function exportRows<T>(format: ExportFormat, def: ExportDefinition<T>, rows: T[]) {
  if (format === "xlsx") await toExcel(def, rows);
  else if (format === "pdf") await toPdf(def, rows);
  else toCsv(def, rows);
}

/* ------------------------------------------------ toutes les pages d'une liste */

/**
 * Une page de l'API : pagination Lucid (`lastPage`) ou simplifiée (`total`,
 * listes des alertes et des incidents).
 */
type PageOf<T> = Paginated<T> | { data: T[]; meta: { total: number; lastPage?: number } };

/** Au-delà, l'export s'arrête (le fichier resterait exploitable, le navigateur aussi). */
export const EXPORT_MAX_ROWS = 10_000;

/**
 * Lit TOUTES les pages d'une liste paginée de l'API avec les mêmes filtres
 * que l'écran (100 lignes par requête, plafond `EXPORT_MAX_ROWS`).
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number, perPage: number) => Promise<PageOf<T>>,
  perPage = 100,
): Promise<T[]> {
  const rows: T[] = [];
  let page = 1;
  for (;;) {
    const res = await fetchPage(page, perPage);
    rows.push(...res.data);
    const last = res.meta.lastPage ?? Math.ceil(res.meta.total / perPage);
    if (page >= last || res.data.length === 0 || rows.length >= EXPORT_MAX_ROWS) break;
    page++;
  }
  return rows.slice(0, EXPORT_MAX_ROWS);
}
