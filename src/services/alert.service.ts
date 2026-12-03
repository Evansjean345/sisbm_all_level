import { adminPath, api } from "@/lib/axios";
import type {
  Alert,
  AlertList,
  AlertListParams,
  ChangeAlertStatusPayload,
  EventCatalogueFamily,
  EventList,
  EventListParams,
} from "@/types/alert";
import type { ApiResponse } from "@/types/api";

/** Alertes — routes plateforme `/admin/alerts` et `/admin/events`. */
export const alertService = {
  /** GET /admin/alerts?organizationId=&status=&severity=&family=&type=&vehicleId=&incidentId=&page=&perPage= */
  async list(params: AlertListParams = {}): Promise<AlertList> {
    const { data } = await api.get<AlertList>(adminPath("/alerts"), { params });
    return data;
  },

  /** GET /admin/alerts/:id */
  async get(id: string): Promise<Alert> {
    const { data } = await api.get<ApiResponse<Alert>>(adminPath(`/alerts/${id}`));
    return data.data;
  },

  /** PATCH /admin/alerts/:id/status — { status, note? } */
  async changeStatus(id: string, payload: ChangeAlertStatusPayload): Promise<Alert> {
    const { data } = await api.patch<ApiResponse<Alert>>(adminPath(`/alerts/${id}/status`), payload);
    return data.data;
  },

  /** GET /admin/events?organizationId=&family=&vehicleId=&incidentId=&page=&perPage= */
  async events(params: EventListParams = {}): Promise<EventList> {
    const { data } = await api.get<EventList>(adminPath("/events"), { params });
    return data;
  },

  /** GET /admin/events/catalogue */
  async catalogue(): Promise<EventCatalogueFamily[]> {
    const { data } = await api.get<ApiResponse<EventCatalogueFamily[]>>(adminPath("/events/catalogue"));
    return data.data;
  },
};
