export type Lang = 'ar' | 'fr';

export type TabId =
  | 'dash'
  | 'sites'
  | 'services'
  | 'emp'
  | 'att'
  | 'absence'
  | 'mission'
  | 'contracts'
  | 'awards'
  | 'demographics'
  | 'users'
  | 'backup';

export type AttendanceCode = 'P' | 'A' | 'AJ' | 'CA' | 'CM' | 'CE' | 'MAT' | 'M';

export type SiteType = 'service' | 'complex' | 'unit' | 'center' | 'station' | 'pos' | 'site';

export interface Site {
  id: string;
  name: string;
  type: SiteType;
}

export interface Employee {
  id: string;
  mat: string;
  name: string;
  site: string;
  role: string;
  ccp: string;
  phone: string;
  hire: string;
  birth: string;
  gender?: 'male' | 'female';
  maritalStatus?: 'married' | 'single';
  childrenCount?: number;
  notes: string[];
  certs: string[];
}

export interface AwardRecord {
  id: string;
  empId?: string;
  name: string;
  site: string;
  years: number;
  medal: string;
  retYear: string;
  note?: string;
}

export interface AbsenceRecord {
  id: string;
  name: string;
  mat: string;
  site: string;
  code: AttendanceCode;
  from: string;
  to: string;
  reason: string;
}

export interface MissionRecord {
  id: string;
  num: string;
  name: string;
  role: string;
  res: string;
  dest: string;
  acc: string;
  motif: string;
  trans: string;
  plate: string;
  dep: string;
  ret: string;
  time: string;
}

export interface ContractRecord {
  id: string;
  empName: string;
  type: 'CDI' | 'CDD' | 'إدماج' | 'تمهين';
  start: string;
  end: string;
}

export interface UserAccount {
  user: string;
  pass: string;
  role: 'admin' | 'chief';
  scope: string;
}

export interface AuditEntry {
  time: string;
  user: string;
  msg: string;
}

export interface HrisDB {
  sites: Site[];
  employees: Employee[];
  attendance: Record<string, AttendanceCode[]>;
  absences: AbsenceRecord[];
  missions: MissionRecord[];
  contracts: ContractRecord[];
  customAwards: AwardRecord[];
  hiddenAwardEmpIds: string[];
  users: UserAccount[];
  audit: AuditEntry[];
}

export type IconName =
  | 'Users'
  | 'Building2'
  | 'CalendarCheck'
  | 'CalendarX'
  | 'FileText'
  | 'Briefcase'
  | 'Award'
  | 'ShieldCheck'
  | 'TrendingUp'
  | 'BarChart3'
  | 'PieChart'
  | 'Activity'
  | 'Clock'
  | 'MapPin'
  | 'Wheat'
  | 'Sprout'
  | 'Truck'
  | 'Landmark'
  | 'ClipboardList'
  | 'CheckCircle2'
  | 'AlertTriangle'
  | 'Wallet'
  | 'Phone'
  | 'Layers'
  | 'UserCheck'
  | 'Target'
  | 'Compass'
  | 'FileCheck';

export type SoftTone = 'forest' | 'wheat' | 'slate' | 'sky' | 'rose' | 'teal';

export type KpiMetricKey =
  | 'employees_count'
  | 'sites_count'
  | 'absences_count'
  | 'missions_count'
  | 'attendance_rate'
  | 'present_today'
  | 'absent_days'
  | 'contracts_count'
  | 'medals_eligible'
  | 'near_retirement'
  | 'expiring_contracts'
  | 'male_count'
  | 'female_count'
  | 'married_count'
  | 'children_total'
  | 'custom';

export interface DashboardKpiCard {
  id: string;
  kind: 'kpi';
  title: string;
  subtitle: string;
  icon: IconName;
  tone: SoftTone;
  metric: KpiMetricKey;
  customValue?: string;
}

export type ChartSourceKey =
  | 'sites_distribution'
  | 'attendance_breakdown'
  | 'attendance_daily'
  | 'tenure_medals'
  | 'contracts_breakdown'
  | 'sites_matrix';

export type ChartVisualStyle = 'bar' | 'horizontal' | 'area' | 'donut' | 'list';

export interface DashboardChartCard {
  id: string;
  kind: 'chart';
  title: string;
  subtitle: string;
  icon: IconName;
  tone: SoftTone;
  source: ChartSourceKey;
  style: ChartVisualStyle;
  span: 'half' | 'full';
}

export interface DashboardLayout {
  kpis: DashboardKpiCard[];
  charts: DashboardChartCard[];
}

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}
