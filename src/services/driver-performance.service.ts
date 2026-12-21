import { adminPath, api, scopedPath } from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type {
  CreateDriverAssignmentPayload,
  DriverActivity,
  DriverAssignment,
  DriverAssignmentList,
  DriverAssignmentListParams,
  DriverMonthlyScore,
  DriverPeriodParams,
  DriverRanking,
  DriverScorePoints,
  DriverScoreRules,
  UpdateDriverAssignmentPayload,
} from "@/types/driver-performance";

/**
 * Affectations datées, activité et score des conducteurs — routes
 * `[/admin]/driver-assignments`, `[/admin]/drivers/:id/{activity,performance}`,
 * `[/admin]/driver-performance`, `[/admin]/driver-score-rules` (migration 052).
 */
export const driverPerformanceService = {
  /** GET [/admin]/driver-assignments — `meta.summary` : compteurs du périmètre. */
  async assignments(params: DriverAssignmentListParams = {}): Promise<DriverAssignmentList> {
    const { data } = await api.get<DriverAssignmentList>(scopedPath("/driver-assignments"), { params });
    return data;
  },

  /** POST [/admin]/driver-assignments — 409 `E_DRIVER_ASSIGNMENT_OVERLAP` si le véhicule est déjà affecté. */
  async createAssignment(payload: CreateDriverAssignmentPayload): Promise<DriverAssignment> {
    const { data } = await api.post<ApiResponse<DriverAssignment>>(scopedPath("/driver-assignments"), payload);
    return data.data;
  },

  /** PATCH [/admin]/driver-assignments/:id — type et dates seulement. */
  async updateAssignment(id: string, payload: UpdateDriverAssignmentPayload): Promise<DriverAssignment> {
    const { data } = await api.patch<ApiResponse<DriverAssignment>>(scopedPath(`/driver-assignments/${id}`), payload);
    return data.data;
  },

  /** DELETE [/admin]/driver-assignments/:id */
  async removeAssignment(id: string): Promise<void> {
    await api.delete(scopedPath(`/driver-assignments/${id}`));
  },

  /** GET [/admin]/drivers/:id/activity ?from=&to= — trajets, événements, mesures et score. */
  async activity(driverId: string, params: Omit<DriverPeriodParams, "organizationId"> = {}): Promise<DriverActivity> {
    const { data } = await api.get<ApiResponse<DriverActivity>>(scopedPath(`/drivers/${driverId}/activity`), {
      params,
    });
    return data.data;
  },

  /** GET [/admin]/drivers/:id/performance ?months= — score mois par mois. */
  async monthly(driverId: string, months = 6): Promise<DriverMonthlyScore[]> {
    const { data } = await api.get<ApiResponse<DriverMonthlyScore[]>>(scopedPath(`/drivers/${driverId}/performance`), {
      params: { months },
    });
    return data.data;
  },

  /** GET [/admin]/driver-performance ?from=&to=[&organizationId=] — classement. */
  async ranking(params: DriverPeriodParams = {}): Promise<DriverRanking> {
    const { data } = await api.get<ApiResponse<DriverRanking>>(scopedPath("/driver-performance"), { params });
    return data.data;
  },

  /** GET [/admin]/driver-score-rules — barème global. */
  async rules(): Promise<DriverScoreRules> {
    const { data } = await api.get<ApiResponse<DriverScoreRules>>(scopedPath("/driver-score-rules"));
    return data.data;
  },

  /** PUT /admin/driver-score-rules — plateforme seulement. */
  async updateRules(points: Partial<DriverScorePoints>): Promise<DriverScoreRules> {
    const { data } = await api.put<ApiResponse<DriverScoreRules>>(adminPath("/driver-score-rules"), { points });
    return data.data;
  },
};
