import { api, scopedPath } from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type {
  EventReportDownload,
  EventReportOptions,
  EventReportPreview,
  EventReportRequest,
} from "@/types/event-report";

/** Corps envoyé : `organizationId` n'a de sens que pour le SuperAdmin (route `/admin`). */
function corps(request: EventReportRequest): EventReportRequest {
  const { organizationId, ...reste } = request;
  return scopedPath("/reports").startsWith("/admin") && organizationId ? { ...reste, organizationId } : reste;
}

/** Nom du fichier lu dans `Content-Disposition` (repli : nom générique). */
function nomDuFichier(disposition: string | undefined, format: string): string {
  const m = disposition?.match(/filename="?([^";]+)"?/i);
  return m?.[1] ?? `rapport-evenements.${format}`;
}

/**
 * Une erreur d'export arrive en `Blob` (réponse binaire attendue) : elle est
 * relue en JSON pour que `getErrorMessage` affiche le message de l'API.
 */
async function erreurLisible(error: unknown): Promise<never> {
  const e = error as { response?: { data?: unknown } };
  if (e.response?.data instanceof Blob) {
    try {
      e.response.data = JSON.parse(await e.response.data.text());
    } catch {
      // Corps illisible : l'erreur d'origine est conservée.
    }
  }
  throw error;
}

export const eventReportService = {
  /** GET [/admin]/reports/events/options — modèles, catalogue, colonnes, formats, limites. */
  async options(): Promise<EventReportOptions> {
    const { data } = await api.get<ApiResponse<EventReportOptions>>(scopedPath("/reports/events/options"));
    return data.data;
  },

  /** POST [/admin]/reports/events/preview — volumes et premières lignes. */
  async preview(request: EventReportRequest): Promise<EventReportPreview> {
    const { data } = await api.post<ApiResponse<EventReportPreview>>(
      scopedPath("/reports/events/preview"),
      corps(request),
    );
    return data.data;
  },

  /** POST [/admin]/reports/events/export — télécharge le fichier Excel ou PDF. */
  async export(request: EventReportRequest): Promise<EventReportDownload> {
    const reponse = await api
      .post<Blob>(scopedPath("/reports/events/export"), corps(request), { responseType: "blob" })
      .catch(erreurLisible);
    const entetes = reponse.headers as Record<string, string | undefined>;
    const fileName = nomDuFichier(entetes["content-disposition"], request.format ?? "xlsx");
    const url = URL.createObjectURL(reponse.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    // Laisse au navigateur le temps de lancer le téléchargement.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return {
      fileName,
      rows: Number(entetes["x-report-rows"] ?? 0),
      total: Number(entetes["x-report-total"] ?? 0),
    };
  },
};
