/** Rôles système depuis la migration 016 de l'API ; un rôle propre à une organisation garde son code libre. */
export type RoleCode = "super_admin" | "admin" | "operator" | (string & {});

/** GET /roles — champs en snake_case pour `is_system`, tel que renvoyé par l'API. */
export interface Role {
  id: string;
  code: RoleCode;
  name: string;
  description: string | null;
  permissions: string[];
  is_system: boolean;
  /** Attribuable par le compte connecté (règle de non-escalade de l'API). */
  assignable?: boolean;
}

/** Rôle embarqué dans GET /users/:id */
export interface UserRole {
  id: string;
  code: RoleCode;
  name: string;
  permissions: string[];
}

/* ------------------------------------------------------- rôles personnalisés */

/** Action CRUD d'une ressource du catalogue. */
export type PermissionAction = "read" | "create" | "update" | "delete";

/** GET /roles/catalog — ressources et actions attribuables à un rôle personnalisé. */
export interface PermissionCatalogResource {
  resource: string;
  label: string;
  hint: string;
  actions: { action: PermissionAction; permission: string; label: string }[];
}

/** GET /admin/roles — rôle enrichi (organisation, comptes, modifiable, attribuable). */
export interface ManagedRole {
  id: string;
  code: RoleCode;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  organizationId: string | null;
  organization: { id: string; code: string; name: string; isActive: boolean; kind: string } | null;
  /** `null` quand l'API ne le fournit pas (liste `/roles` d'une organisation). */
  usersCount: number | null;
  /** Rôle personnalisé : modifiable et supprimable. Les rôles système sont en lecture seule. */
  editable: boolean;
  /** Attribuable dans l'organisation affichée (non-escalade) ; `null` sans organisation choisie. */
  assignable: boolean | null;
}

/** POST / PATCH d'un rôle personnalisé. */
export interface RolePayload {
  name: string;
  description?: string | null;
  permissions: string[];
}
