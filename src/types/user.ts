import type { OrganizationSummary } from "@/types/admin";
import type { PaginationParams } from "@/types/api";
import type { UserRole } from "@/types/role";

export type UserStatus = "pending" | "active" | "suspended";

export interface User {
  id: string;
  organizationId: string;
  roleId: string;
  email: string;
  fullName: string;
  phone: string | null;
  status: UserStatus;
  locale: "fr" | "en";
  timezone: string;
  lastLoginAt: string | null;
  lastLoginIp: string | null;
  failedAttempts: number;
  lockedUntil: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Organisation propriétaire — ajoutée par les listes et détails `/admin/*`. */
  organization?: OrganizationSummary | null;
  /** Rôle résumé — ajouté par la liste `/admin/users`. */
  role?: { id: string; code: string; name: string } | null;
}

export interface UserDetail extends Omit<User, "role"> {
  role?: UserRole;
}

/** Populations de comptes (GET /admin/users?population=) : type de l'organisation. */
export const USER_POPULATIONS = ["platform", "end_clients", "distributors"] as const;
export type UserPopulation = (typeof USER_POPULATIONS)[number];

export const userPopulationMeta: Record<UserPopulation, { title: string; short: string; description: string }> = {
  platform: {
    title: "Utilisateurs SISBM",
    short: "SISBM",
    description: "Comptes de l'équipe SISBM (organisation plateforme).",
  },
  end_clients: {
    title: "Utilisateurs clients finaux",
    short: "Clients finaux",
    description: "Comptes des clients finaux, directs ou rattachés à un distributeur.",
  },
  distributors: {
    title: "Utilisateurs distributeurs",
    short: "Distributeurs",
    description: "Comptes des distributeurs, qui revendent les offres à leurs clients finaux.",
  },
};

/** Tris côté serveur de GET /admin/users. */
export type UserSortField = "fullName" | "email" | "createdAt" | "lastLoginAt" | "status";

export interface UserListParams extends PaginationParams {
  status?: UserStatus;
  /** Filtres admin. */
  organizationId?: string;
  roleId?: string;
  /** Nom complet, e-mail ou téléphone. */
  search?: string;
  /** Admin : comptes SISBM, clients finaux ou distributeurs. */
  population?: UserPopulation;
  /** Admin : comptes des clients finaux d'un distributeur. */
  distributorId?: string;
  sortBy?: UserSortField;
  sortOrder?: "asc" | "desc";
}

/** `meta` de GET /admin/users : pagination + comptes par population (mêmes filtres, hors population). */
export interface UserListExtraMeta {
  populations?: Record<UserPopulation, number>;
}

export interface CreateUserPayload {
  /** Organisation propriétaire — exigée par les créations `POST /admin/*`. */
  organizationId: string;
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  roleId: string;
  status?: UserStatus;
}

export interface UpdateUserPayload {
  fullName?: string;
  phone?: string;
  roleId?: string;
  status?: UserStatus;
  locale?: "fr" | "en";
  timezone?: string;
}
