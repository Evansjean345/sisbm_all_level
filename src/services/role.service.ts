import { adminPath, api, isPlatformScope } from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type { ManagedRole, PermissionCatalogResource, Role, RolePayload } from "@/types/role";

/** Rôle de `GET /roles` (snake_case) vers le format de gestion. */
function fromOrganizationList(role: Role): ManagedRole {
  return {
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    permissions: role.permissions,
    isSystem: role.is_system,
    organizationId: null,
    organization: null,
    usersCount: null,
    editable: !role.is_system,
    assignable: role.assignable ?? null,
  };
}

export const roleService = {
  /** GET /roles */
  async list(): Promise<Role[]> {
    const { data } = await api.get<ApiResponse<Role[]>>("/roles");
    return data.data;
  },

  /** GET /roles/catalog — ressources et actions CRUD des rôles personnalisés. */
  async catalog(): Promise<PermissionCatalogResource[]> {
    const path = isPlatformScope() ? adminPath("/roles/catalog") : "/roles/catalog";
    const { data } = await api.get<ApiResponse<PermissionCatalogResource[]>>(path);
    return data.data;
  },

  /**
   * Rôles à gérer :
   *  - plateforme : `/admin/roles?organizationId=` (rôles système + ceux de l'organisation) ;
   *  - organisation : `/roles` (rôles système + les siens).
   */
  async managed(organizationId?: string): Promise<ManagedRole[]> {
    if (!isPlatformScope()) return (await roleService.list()).map(fromOrganizationList);
    const { data } = await api.get<ApiResponse<ManagedRole[]>>(adminPath("/roles"), {
      params: organizationId ? { organizationId } : undefined,
    });
    return data.data;
  },

  /** POST /roles (son organisation) ou POST /admin/roles (organisation désignée). */
  async create(payload: RolePayload & { organizationId?: string }): Promise<ManagedRole> {
    const platform = isPlatformScope();
    const { organizationId, ...role } = payload;
    const { data } = await api.post<ApiResponse<ManagedRole>>(
      platform ? adminPath("/roles") : "/roles",
      platform ? { ...role, organizationId } : role,
    );
    return data.data;
  },

  /** PATCH /roles/:id */
  async update(id: string, payload: Partial<RolePayload>): Promise<ManagedRole> {
    const path = isPlatformScope() ? adminPath(`/roles/${id}`) : `/roles/${id}`;
    const { data } = await api.patch<ApiResponse<ManagedRole>>(path, payload);
    return data.data;
  },

  /** DELETE /roles/:id — refusé (409) tant que des comptes portent le rôle. */
  async remove(id: string): Promise<void> {
    await api.delete(isPlatformScope() ? adminPath(`/roles/${id}`) : `/roles/${id}`);
  },
};
