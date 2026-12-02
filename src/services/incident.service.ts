import { adminPath, api } from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type {
  ChangeIncidentStatusPayload,
  CreateIncidentPayload,
  DeclareIncidentPayload,
  Incident,
  IncidentList,
  IncidentListParams,
  IncidentTimelineEntry,
} from "@/types/incident";

/** Incidents — routes plateforme `/admin/incidents`. */
export const incidentService = {
  /** GET /admin/incidents?organizationId=&status=&severity=&category=&search=&page=&perPage= */
  async list(params: IncidentListParams = {}): Promise<IncidentList> {
    const { data } = await api.get<IncidentList>(adminPath("/incidents"), { params });
    return data;
  },

  /** GET /admin/incidents/:id */
  async get(id: string): Promise<Incident> {
    const { data } = await api.get<ApiResponse<Incident>>(adminPath(`/incidents/${id}`));
    return data.data;
  },

  /** GET /admin/incidents/:id/timeline — la ligne la plus ancienne d'abord. */
  async timeline(id: string): Promise<IncidentTimelineEntry[]> {
    const { data } = await api.get<ApiResponse<IncidentTimelineEntry[]>>(adminPath(`/incidents/${id}/timeline`));
    return data.data;
  },

  /** POST /admin/incidents/:id/notes — { content } ; refusé sur un dossier clos. */
  async addNote(id: string, content: string): Promise<IncidentTimelineEntry> {
    const { data } = await api.post<ApiResponse<IncidentTimelineEntry>>(adminPath(`/incidents/${id}/notes`), {
      content,
    });
    return data.data;
  },

  /** POST /admin/incidents — la référence INC-AAAA-000123 est attribuée par l'API. */
  async create(payload: CreateIncidentPayload): Promise<Incident> {
    const { data } = await api.post<ApiResponse<Incident>>(adminPath("/incidents"), payload);
    return data.data;
  },

  /** POST /admin/incidents/declarations — déclaration pour le compte d'un client. */
  async declare(payload: DeclareIncidentPayload): Promise<Incident> {
    const { data } = await api.post<ApiResponse<Incident>>(adminPath("/incidents/declarations"), payload);
    return data.data;
  },

  /** PATCH /admin/incidents/:id/status */
  async changeStatus(id: string, payload: ChangeIncidentStatusPayload): Promise<Incident> {
    const { data } = await api.patch<ApiResponse<Incident>>(adminPath(`/incidents/${id}/status`), payload);
    return data.data;
  },
};
