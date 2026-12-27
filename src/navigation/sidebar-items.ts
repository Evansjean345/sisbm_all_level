import {
  Banknote,
  BellRing,
  BuildingComplex,
  CarBattery,
  CarIcon,
  CarTaxiFront,
  Clock3,
  FileSignature,
  Gauge,
  Handshake,
  LayoutDashboard,
  Map as MapIcon,
  MapPinned,
  Network,
  Package,
  ReceiptText,
  ScrollText,
  Send,
  Server,
  ServerCog,
  Settings,
  ShieldCheck,
  TriangleAlert,
  UserGroupIcon,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  Workflow,
  SquareUser,
} from "lucide-react";

import type { NavGroup } from "@/navigation/types";

export const sidebarItems: NavGroup[] = [
  {
    id: 1,
    label: "SuperAdmin",
    items: [
      {
        id: "default",
        title: "Tableau de bord",
        url: "/dashboard/default",
        icon: LayoutDashboard,
      },
      {
        id: "billing",
        permission: "*",
        title: "Facturation",
        icon: Banknote,
        subItems: [
          {
            id: "billing-dashboard",
            title: "Tableau de bord financier",
            url: "/dashboard/billing",
          },
          {
            id: "invoice",
            title: "Factures",
            url: "/dashboard/invoice",
            icon: ReceiptText,
          },
          {
            id: "payments",
            title: "Paiements",
            url: "/dashboard/payments",
            icon: Wallet,
          },
          {
            id: "reminders",
            title: "Relances",
            url: "/dashboard/reminders",
            icon: Send,
          },
        ],
      },
      {
        id: "offers-clients",
        title: "Offres & Clients",
        icon: Handshake,
        subItems: [
          {
            id: "space_clients",
            permission: "vehicle:read",
            title: "Espace clients",
            url: "/dashboard/space_clients",
            icon: UserGroupIcon,
          },
          {
            id: "offers",
            permission: "*",
            title: "Catalogue des offres",
            url: "/dashboard/offers",
            icon: Package,
          },
          {
            id: "entreprises",
            permission: "*",
            title: "Gestion des clients",
            url: "/dashboard/entreprises",
            icon: BuildingComplex,
          },
          // Retour de la direction (12/11/2026) : la supervision rejoint la gestion des clients.
          {
            id: "fleet",
            permission: "vehicle:read",
            title: "Supervision",
            url: "/dashboard/fleet",
            icon: MapPinned,
          },
          /*
          {
            id: "client-offers",
            title: "Attribution des offres",
            url: "/dashboard/client-offers",
            icon: PackagePlus,
          }, */
          {
            id: "subscriptions",
            permission: "*",
            title: "Gestion des souscriptions",
            url: "/dashboard/subscriptions",
            icon: FileSignature,
          },
        ],
      },
      {
        id: "alerts",
        title: "Alertes & Notifications",
        icon: BellRing,
        subItems: [
          {
            id: "alert-center",
            permission: "alert:read",
            title: "Centre des alertes",
            url: "/dashboard/alerts",
          },
          {
            id: "notification-config",
            permission: "*",
            title: "Configuration des notifications",
            url: "/dashboard/notification-config",
          },
          { id: "sms", permission: "*", title: "Gestion des SMS", url: "/dashboard/sms" },
        ],
      },
      {
        id: "incidents",
        permission: "incident:read",
        title: "Gestion des incidents",
        url: "/dashboard/incidents",
        icon: TriangleAlert,
      },
      {
        id: "vehicles",
        permission: "vehicle:read",
        title: "Gestion des véhicules",
        icon: CarIcon,
        subItems: [
          {
            id: "vehicules",
            title: "véhicules",
            url: "/dashboard/vehicles",
          },
          {
            id: "group_vehicle",
            title: "Groupes de véhicules",
            url: "/dashboard/group_vehicle",
            icon: CarTaxiFront,
          },
        ],
      },
      {
        id: "drivers",
        permission: "vehicle:read",
        title: "Gestion des conducteurs",
        icon: UserGroupIcon,
        subItems: [
          {
            id: "driver",
            title: "Conducteurs",
            url: "/dashboard/driver",
            icon: SquareUser,
          },
          {
            id: "group_driver",
            title: "Équipes de conducteurs",
            url: "/dashboard/group_driver",
            icon: UsersRound,
          },
          {
            id: "driver-assignments",
            title: "Affectations",
            url: "/dashboard/driver/assignments",
          },
          {
            id: "driver-activity",
            title: "Activité & événements",
            url: "/dashboard/driver/activity",
          },
          {
            id: "driver-performance",
            title: "Performance & scores",
            url: "/dashboard/driver/performance",
          },
        ],
      },
      {
        id: "administration",
        title: "Administration & Habilitations",
        icon: ShieldCheck,
        subItems: [
          {
            id: "users",
            permission: "user:read",
            title: "Utilisateurs SISBM",
            url: "/dashboard/users?population=platform",
            icon: Users,
          },
          {
            id: "client-users",
            permission: "user:read",
            title: "Utilisateurs clients finaux",
            url: "/dashboard/users?population=end_clients",
            icon: UsersRound,
          },
          {
            id: "distributeurs-users",
            permission: "user:read",
            title: "Utilisateurs distributeurs",
            url: "/dashboard/users?population=distributors",
            icon: Network,
          },
          {
            id: "roles",
            permission: "user:read",
            title: "Rôles et permissions",
            url: "/dashboard/roles",
          },
          {
            id: "audit",
            permission: "audit:read",
            title: "Journal d'audit",
            url: "/dashboard/audit",
            icon: ScrollText,
          },
          {
            id: "profile",
            title: "Mon profil",
            url: "/dashboard/profile",
            icon: UserRound,
          },
        ],
      },
      {
        id: "settings",
        title: "Paramètres",
        icon: Settings,
        subItems: [
          {
            id: "settings-general",
            permission: "*",
            title: "Paramètres généraux",
            url: "/dashboard/settings/general",
          },
          {
            id: "channel",
            permission: "*",
            title: "Intégrations GPS (Flespi)",
            url: "/dashboard/channel",
            icon: Server,
          },
          {
            id: "device",
            permission: "device:read",
            title: "Trackers",
            url: "/dashboard/device",
            icon: CarBattery,
          },
          {
            id: "group_device",
            permission: "device:read",
            title: "Lots de trackers",
            url: "/dashboard/group_device",
            icon: ServerCog,
          },
          {
            id: "sms-gateway",
            permission: "*",
            title: "Passerelle SMS",
            url: "/dashboard/settings/sms-gateway",
          },
          {
            id: "email-settings",
            permission: "*",
            title: "Paramètres e-mail",
            url: "/dashboard/settings/email",
          },
          {
            id: "technical",
            permission: "*",
            title: "Paramètres techniques",
            url: "/dashboard/settings/technical",
          },
        ],
      },
      {
        id: "reports",
        permission: "report:read",
        title: "Rapports",
        icon: FileSignature,
        subItems: [
          {
            id: "report-standards",
            title: "Rapports standards",
            url: "/dashboard/reports/standards",
          },
          {
            id: "report-personnalized",
            title: "Rapports personnalisés",
            url: "/dashboard/reports/personnalized",
          },
        ],
      },
    ],
  },
  /*
  {
    id: 2,
    label: "Rubriques client",
    items: [
      {
        id: "clock",
        title: "Horaires",
        url: "/dashboard/clock",
        icon: Clock3,
      },
      {
        id: "zone",
        title: "Zones géographiques",
        url: "/dashboard/zones",
        icon: MapIcon,
      },
      {
        id: "speed",
        title: "Contrôle de vitesse",
        url: "/dashboard/speed",
        icon: Gauge,
      },
      {
        id: "rules",
        title: "Moteur de règles",
        url: "/dashboard/rules",
        icon: Workflow,
      },
    ],
  },
*/
];
