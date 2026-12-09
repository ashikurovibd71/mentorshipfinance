import type {
  CourierProviderId,
  SanitizedCourierConfigs,
} from "@/lib/courier/types";

export interface SettingsData {
  companyName: string;
  tagline: string;
  currencySymbol: string;
  currencyCode: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  preventNegativeBalance: boolean;
  fiscalYearStartMonth: number;
  smtpEnabled?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string | null;
  smtpPass?: string | null;
  smtpFromName?: string | null;
  hasSmtpPass?: boolean;
  backupEnabled?: boolean;
  backupEmail?: string | null;
  lastBackupAt?: string | Date | null;
  activeCourierProvider?: CourierProviderId;
  autoDispatchOnScan?: boolean;
  courierConfigs?: SanitizedCourierConfigs;
}

export interface CategoryItem {
  id: string;
  code?: string | null;
  name: string;
  type: "income" | "expense" | "purchase";
  color: string;
  isSystem: boolean;
}

export interface UserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
}

export interface AuditLogItem {
  id: string;
  userEmail: string | null;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
}
