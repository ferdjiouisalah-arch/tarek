import type {
  AttendanceCode,
  DashboardLayout,
  HrisDB,
  Lang,
  SiteType,
} from '../types';

export const STORAGE_KEY = 'ccls_hris_full_v1';
export const LAYOUT_STORAGE_KEY = 'ccls_hris_dashboard_layout_v1';

export const DAYS_16_15: number[] = [
  16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
];

export const ATTENDANCE_CODES: {
  code: AttendanceCode;
  ar: string;
  fr: string;
  color: string;
  bgClass: string;
}[] = [
  { code: 'P', ar: 'حاضر', fr: 'Présent', color: '#1e6b3a', bgClass: 'bg-[#e0efe4] text-[#174d2b]' },
  { code: 'A', ar: 'غياب', fr: 'Absent', color: '#b43232', bgClass: 'bg-[#f5e1e1] text-[#801f1f]' },
  { code: 'AJ', ar: 'غياب مبرر', fr: 'Absence justifiée', color: '#3b6d94', bgClass: 'bg-[#e1edf5] text-[#224c6d]' },
  { code: 'CA', ar: 'عطلة سنوية', fr: 'Congé annuel', color: '#2b7a78', bgClass: 'bg-[#dff0ef] text-[#1c5250]' },
  { code: 'CM', ar: 'عطلة مرضية', fr: 'Congé maladie', color: '#7a5fa1', bgClass: 'bg-[#ece6f3] text-[#4b3866]' },
  { code: 'CE', ar: 'عطلة استثنائية', fr: 'Congé exceptionnel', color: '#55728c', bgClass: 'bg-[#e5ecf2] text-[#31485e]' },
  { code: 'MAT', ar: 'عطلة ولادة', fr: 'Congé de maternité', color: '#a8436d', bgClass: 'bg-[#f6e4ec] text-[#782147]' },
  { code: 'M', ar: 'مهمة', fr: 'Mission', color: '#b8821c', bgClass: 'bg-[#f6ebd4] text-[#6d4a07]' },
];

export const SITE_TYPE_LABELS: Record<SiteType, { ar: string; fr: string }> = {
  service: { ar: 'مصلحة إدارية', fr: 'Service' },
  complex: { ar: 'مركب', fr: 'Complexe' },
  unit: { ar: 'وحدة', fr: 'Unité' },
  center: { ar: 'مركز', fr: 'Centre' },
  station: { ar: 'محطة', fr: 'Station' },
  pos: { ar: 'نقطة بيع', fr: 'Point de vente' },
  site: { ar: 'موقع عمل', fr: 'Site' },
};

function inferSiteType(name: string): SiteType {
  if (name.includes('مصلحة')) return 'service';
  if (name.includes('مركب')) return 'complex';
  if (name.includes('وحدة')) return 'unit';
  if (name.includes('مركز')) return 'center';
  if (name.includes('محطة')) return 'station';
  if (name.includes('نقطة')) return 'pos';
  return 'site';
}

function buildSeedAttendance(): Record<string, AttendanceCode[]> {
  const month = '2026-12';
  const makeRow = (overrides: Record<number, AttendanceCode>): AttendanceCode[] =>
    DAYS_16_15.map((day) => overrides[day] ?? 'P');

  return {
    [`${month}_e1`]: makeRow({ 23: 'M', 24: 'M', 5: 'M' }),
    [`${month}_e2`]: makeRow({ 18: 'AJ', 10: 'CA', 11: 'CA' }),
    [`${month}_e3`]: makeRow({ 20: 'A', 21: 'A', 22: 'A', 4: 'CM', 5: 'CM' }),
    [`${month}_e4`]: makeRow({ 28: 'M', 29: 'M', 12: 'AJ' }),
    [`${month}_e5`]: makeRow({ 16: 'CA', 17: 'CA', 18: 'CA', 19: 'CA' }),
    [`${month}_e6`]: makeRow({ 22: 'M', 2: 'CE' }),
    [`${month}_e7`]: makeRow({ 25: 'A', 6: 'CM', 7: 'CM', 8: 'CM' }),
    [`${month}_e8`]: makeRow({ 30: 'M', 14: 'AJ' }),
    [`${month}_e9`]: makeRow({ 19: 'A', 3: 'P' }),
    [`${month}_e10`]: makeRow({ 26: 'CA', 27: 'CA', 9: 'M' }),
    [`${month}_e11`]: makeRow({ 23: 'AJ', 1: 'CE' }),
    [`${month}_e12`]: makeRow({ 17: 'M', 18: 'M', 13: 'A' }),
  };
}

export const DEFAULT_DB: HrisDB = {
  sites: [
    'مركب عين مليلة',
    'محطة عين مليلة',
    'مركز عين مليلة (الإدارة)',
    'مصلحة الموارد البشرية',
    'مصلحة المحاسبة',
    'مركب طاقزة',
    'وحدة سيقوس',
    'وحدة عين فكرون',
    'مركز هنشير تومغني',
    'وحدة عين كرشة',
    'مركز بوغرار سعودي',
    'وحدة سوق نعمان',
    'وحدة بئر الشهداء',
    'مركز بئر الشهداء',
    'محطة البذور عين لحمة',
    'نقطة البيع عين مليلة',
  ].map((name, i) => ({ id: 's' + (i + 1), name, type: inferSiteType(name) })),
  employees: [
    {
      id: 'e1',
      mat: '1001',
      name: 'فرجيوي صلاح الدين',
      site: 'مركز عين مليلة (الإدارة)',
      role: 'رئيس مشروع',
      ccp: '0012345678 44',
      phone: '0550112233',
      hire: '2005-03-01',
      birth: '1978-06-12',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 3,
      notes: ['مكلف بمتابعة مشروع الرقمنة'],
      certs: ['شهادة تسيير الموارد البشرية'],
    },
    {
      id: 'e2',
      mat: '1002',
      name: 'بن علي أمينة',
      site: 'مصلحة الموارد البشرية',
      role: 'متصرف إداري',
      ccp: '0098765432 11',
      phone: '0661445566',
      hire: '2014-09-15',
      birth: '1989-02-20',
      gender: 'female',
      maritalStatus: 'married',
      childrenCount: 2,
      notes: [],
      certs: ['تكوين قانون العمل'],
    },
    {
      id: 'e3',
      mat: '1003',
      name: 'سعيدي كريم',
      site: 'وحدة سيقوس',
      role: 'تقني تخزين',
      ccp: '0055667788 22',
      phone: '0555001122',
      hire: '1993-04-10',
      birth: '1968-09-05',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 4,
      notes: [],
      certs: [],
    },
    {
      id: 'e4',
      mat: '1004',
      name: 'بلقاسمي رشيد',
      site: 'مركب عين مليلة',
      role: 'رئيس صوامع',
      ccp: '0033445566 77',
      phone: '0770889900',
      hire: '2000-07-01',
      birth: '1970-11-18',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 3,
      notes: ['وسام العمل الفضي قريباً'],
      certs: ['السلامة الصناعية'],
    },
    {
      id: 'e5',
      mat: '1005',
      name: 'خليفي نادية',
      site: 'مصلحة المحاسبة',
      role: 'محاسبة رئيسية',
      ccp: '0044556677 18',
      phone: '0662334455',
      hire: '2009-02-14',
      birth: '1983-03-22',
      gender: 'female',
      maritalStatus: 'married',
      childrenCount: 1,
      notes: [],
      certs: [],
    },
    {
      id: 'e6',
      mat: '1006',
      name: 'مزياني توفيق',
      site: 'وحدة عين فكرون',
      role: 'سائق شاحنة ثقيلة',
      ccp: '0077889900 31',
      phone: '0551778899',
      hire: '1998-11-01',
      birth: '1969-01-14',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 5,
      notes: [],
      certs: ['رخصة نقل المواد الفلاحية'],
    },
    {
      id: 'e7',
      mat: '1007',
      name: 'حمداني سفيان',
      site: 'مركب عين مليلة',
      role: 'ميكانيكي صيانة',
      ccp: '0022114433 65',
      phone: '0665112244',
      hire: '2018-06-01',
      birth: '1992-08-30',
      gender: 'male',
      maritalStatus: 'single',
      childrenCount: 0,
      notes: [],
      certs: [],
    },
    {
      id: 'e8',
      mat: '1008',
      name: 'قاسمي هشام',
      site: 'محطة البذور عين لحمة',
      role: 'مهندس فلاحي',
      ccp: '0088112233 09',
      phone: '0771556677',
      hire: '2012-03-20',
      birth: '1985-12-07',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 2,
      notes: [],
      certs: ['مراقبة جودة البذور'],
    },
    {
      id: 'e9',
      mat: '1009',
      name: 'عماري يوسف',
      site: 'وحدة عين كرشة',
      role: 'عون أمن',
      ccp: '0066332211 54',
      phone: '0558990011',
      hire: '2022-01-10',
      birth: '1995-04-17',
      gender: 'male',
      maritalStatus: 'single',
      childrenCount: 0,
      notes: [],
      certs: [],
    },
    {
      id: 'e10',
      mat: '1010',
      name: 'زايدي عبد القادر',
      site: 'مركب طاقزة',
      role: 'مسير وحدة',
      ccp: '0011998877 40',
      phone: '0660774411',
      hire: '1992-09-01',
      birth: '1967-05-25',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 4,
      notes: [],
      certs: [],
    },
    {
      id: 'e11',
      mat: '1011',
      name: 'بوزيد مريم',
      site: 'نقطة البيع عين مليلة',
      role: 'أمينة صندوق',
      ccp: '0099441122 83',
      phone: '0553226688',
      hire: '2020-10-05',
      birth: '1994-07-11',
      gender: 'female',
      maritalStatus: 'single',
      childrenCount: 0,
      notes: [],
      certs: [],
    },
    {
      id: 'e12',
      mat: '1012',
      name: 'شريف كمال',
      site: 'وحدة سوق نعمان',
      role: 'سائق آلات ثقيلة',
      ccp: '0033771155 29',
      phone: '0772113355',
      hire: '2004-05-12',
      birth: '1976-10-03',
      gender: 'male',
      maritalStatus: 'married',
      childrenCount: 2,
      notes: [],
      certs: [],
    },
  ],
  attendance: buildSeedAttendance(),
  absences: [
    {
      id: 'ab1',
      name: 'بن علي أمينة',
      mat: '1002',
      site: 'مصلحة الموارد البشرية',
      code: 'AJ',
      from: '2026-12-18',
      to: '2026-12-18',
      reason: 'قضاء شأن إداري',
    },
    {
      id: 'ab2',
      name: 'بلقاسمي رشيد',
      mat: '1004',
      site: 'مركب عين مليلة',
      code: 'AJ',
      from: '2026-12-12',
      to: '2026-12-12',
      reason: 'موعد طبي مبرر',
    },
    {
      id: 'ab3',
      name: 'خليفي نادية',
      mat: '1005',
      site: 'مصلحة المحاسبة',
      code: 'CA',
      from: '2026-12-16',
      to: new Date().toISOString().slice(0, 10),
      reason: 'عطلة سنوية',
    },
  ],
  missions: [
    {
      id: 'ms1',
      num: '0405/2026',
      name: 'فرجيوي صلاح الدين',
      role: 'رئيس مشروع',
      res: 'عين مليلة',
      dest: 'أم البواقي',
      acc: '/',
      motif: 'اجتماع تنسيقي بالمديرية الجهوية',
      trans: 'كل وسائل التعاونية',
      plate: '01245-120-04',
      dep: '2026-12-23',
      ret: '2026-12-24',
      time: '08:00',
    },
    {
      id: 'ms2',
      num: '0406/2026',
      name: 'مزياني توفيق',
      role: 'سائق شاحنة ثقيلة',
      res: 'وحدة عين فكرون',
      dest: 'قسنطينة',
      acc: '/',
      motif: 'نقل شحنة بذور معتمدة',
      trans: 'شاحنة التعاونية',
      plate: '04882-218-04',
      dep: '2026-12-22',
      ret: '2026-12-22',
      time: '06:30',
    },
  ],
  contracts: [
    { id: 'c1', empName: 'فرجيوي صلاح الدين', type: 'CDI', start: '2005-03-01', end: '' },
    { id: 'c2', empName: 'بن علي أمينة', type: 'CDI', start: '2014-09-15', end: '' },
    { id: 'c3', empName: 'بلقاسمي رشيد', type: 'CDI', start: '2000-07-01', end: '' },
    { id: 'c4', empName: 'حمداني سفيان', type: 'CDD', start: '2024-01-01', end: '2027-01-01' },
    { id: 'c5', empName: 'عماري يوسف', type: 'CDD', start: '2025-01-10', end: '2027-01-10' },
    { id: 'c6', empName: 'بوزيد مريم', type: 'إدماج', start: '2023-10-05', end: '2026-12-30' },
  ],
  customAwards: [],
  hiddenAwardEmpIds: [],
  users: [{ user: 'admin', pass: '1234', role: 'admin', scope: 'ALL' }],
  audit: [
    { time: '22/12/2026 09:00', user: 'admin', msg: 'تهيئة البيانات الأساسية ولوحة القيادة' },
  ],
};

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayout = {
  kpis: [
    {
      id: 'kpi-emps',
      kind: 'kpi',
      title: 'العمال ضمن النطاق',
      subtitle: 'إجمالي الموظفين المسجلين',
      icon: 'Users',
      tone: 'forest',
      metric: 'employees_count',
    },
    {
      id: 'kpi-att',
      kind: 'kpi',
      title: 'نسبة الحضور الفعلي',
      subtitle: 'دورة 16 ← 15 النشطة',
      icon: 'CalendarCheck',
      tone: 'teal',
      metric: 'attendance_rate',
    },
    {
      id: 'kpi-sites',
      kind: 'kpi',
      title: 'المواقع والمصالح',
      subtitle: 'المركبات والوحدات والمراكز',
      icon: 'Building2',
      tone: 'slate',
      metric: 'sites_count',
    },
    {
      id: 'kpi-mis',
      kind: 'kpi',
      title: 'تكاليف المهام',
      subtitle: 'الأوامر المسجلة والفعالة',
      icon: 'Truck',
      tone: 'wheat',
      metric: 'missions_count',
    },
    {
      id: 'kpi-abs',
      kind: 'kpi',
      title: 'أذونات الغياب',
      subtitle: 'الأوراق المرتبطة بالحضور',
      icon: 'FileText',
      tone: 'sky',
      metric: 'absences_count',
    },
    {
      id: 'kpi-awards',
      kind: 'kpi',
      title: 'مستحقو الميداليات',
      subtitle: '20 / 25 / 32 سنة أقدمية',
      icon: 'Award',
      tone: 'wheat',
      metric: 'medals_eligible',
    },
  ],
  charts: [
    {
      id: 'chart-sites',
      kind: 'chart',
      title: 'توزيع العمال حسب المواقع والمصالح',
      subtitle: 'مقارنة التعداد الفعلي في كل موقع عمل',
      icon: 'BarChart3',
      tone: 'forest',
      source: 'sites_distribution',
      style: 'bar',
      span: 'full',
    },
    {
      id: 'chart-att-pie',
      kind: 'chart',
      title: 'تحليل حالات الحضور والغياب',
      subtitle: 'توزيع الرموز (P / A / AJ / CA / CM / CE / MAT / M)',
      icon: 'PieChart',
      tone: 'teal',
      source: 'attendance_breakdown',
      style: 'donut',
      span: 'half',
    },
    {
      id: 'chart-tenure',
      kind: 'chart',
      title: 'توزيع الأقدمية واستحقاق الميداليات',
      subtitle: 'تصنيف العمال حسب سنوات العمل',
      icon: 'Award',
      tone: 'wheat',
      source: 'tenure_medals',
      style: 'bar',
      span: 'half',
    },
    {
      id: 'chart-att-daily',
      kind: 'chart',
      title: 'منحنى الحضور اليومي (16 ← 15)',
      subtitle: 'تطور الحضور والمهام والغيابات طيلة الدورة الشهرية',
      icon: 'Activity',
      tone: 'sky',
      source: 'attendance_daily',
      style: 'area',
      span: 'full',
    },
    {
      id: 'chart-contracts',
      kind: 'chart',
      title: 'توزيع العقود المهنية',
      subtitle: 'حالة العقود الدائمة والمؤقتة والإدماج',
      icon: 'Briefcase',
      tone: 'slate',
      source: 'contracts_breakdown',
      style: 'horizontal',
      span: 'half',
    },
    {
      id: 'chart-matrix',
      kind: 'chart',
      title: 'ملخص التعداد في المواقع',
      subtitle: 'عرض نسبي سريع لكل مصلحة ووحدة',
      icon: 'MapPin',
      tone: 'forest',
      source: 'sites_matrix',
      style: 'list',
      span: 'half',
    },
  ],
};

export function loadDb(): HrisDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DB);
    const parsed = JSON.parse(raw) as Partial<HrisDB>;
    return {
      sites: Array.isArray(parsed.sites) && parsed.sites.length ? parsed.sites : structuredClone(DEFAULT_DB.sites),
      employees: Array.isArray(parsed.employees)
        ? parsed.employees.map((e) => ({
            ...e,
            gender: e.gender === 'female' ? 'female' : 'male',
            maritalStatus: e.maritalStatus === 'single' ? 'single' : 'married',
            childrenCount: typeof e.childrenCount === 'number' ? e.childrenCount : 0,
            notes: Array.isArray(e.notes) ? e.notes : [],
            certs: Array.isArray(e.certs) ? e.certs : [],
          }))
        : structuredClone(DEFAULT_DB.employees),
      attendance: parsed.attendance && typeof parsed.attendance === 'object' ? parsed.attendance : {},
      absences: Array.isArray(parsed.absences)
        ? parsed.absences.map((a, i) => ({ ...a, id: a.id || `ab_old_${i}` }))
        : [],
      missions: Array.isArray(parsed.missions)
        ? parsed.missions.map((m, i) => ({ ...m, id: m.id || `ms_old_${i}` }))
        : [],
      contracts: Array.isArray(parsed.contracts)
        ? parsed.contracts.map((c, i) => ({ ...c, id: c.id || `c_old_${i}` }))
        : [],
      customAwards: Array.isArray(parsed.customAwards) ? parsed.customAwards : [],
      hiddenAwardEmpIds: Array.isArray(parsed.hiddenAwardEmpIds) ? parsed.hiddenAwardEmpIds : [],
      users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : structuredClone(DEFAULT_DB.users),
      audit: Array.isArray(parsed.audit) ? parsed.audit : [],
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

export function saveDb(db: HrisDB): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function loadLayout(): DashboardLayout {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DASHBOARD_LAYOUT);
    const parsed = JSON.parse(raw) as Partial<DashboardLayout>;
    if (!Array.isArray(parsed.kpis) || !Array.isArray(parsed.charts)) {
      return structuredClone(DEFAULT_DASHBOARD_LAYOUT);
    }
    return { kpis: parsed.kpis, charts: parsed.charts };
  } catch {
    return structuredClone(DEFAULT_DASHBOARD_LAYOUT);
  }
}

export function saveLayout(layout: DashboardLayout): void {
  localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
}

export function yearsBetween(dateStr: string): number {
  if (!dateStr) return 0;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 0;
  const now = new Date();
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000)));
}

export function getMedalLabel(years: number, lang: Lang): string {
  if (years >= 32) return lang === 'ar' ? 'ذهبية (32 سنة)' : 'Or (32 ans)';
  if (years >= 25) return lang === 'ar' ? 'فضية (25 سنة)' : 'Argent (25 ans)';
  if (years >= 20) return lang === 'ar' ? 'برونزية (20 سنة)' : 'Bronze (20 ans)';
  return '—';
}

export function triggerDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Given a date string (YYYY-MM-DD), return the reference month (YYYY-MM) and day index in the 16←15 cycle.
 * In CCLS 16←15 cycle: days 16..31 belong to the previous calendar month mapped into reference month `M`,
 * and days 1..15 belong to reference month `M`.
 */
export function dateToCycleSlot(dateStr: string): { monthKey: string; dayIndex: number } | null {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  const day = d.getDate();
  let year = d.getFullYear();
  let month = d.getMonth() + 1; // 1..12
  if (day >= 16) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  const dayIndex = DAYS_16_15.indexOf(day);
  if (dayIndex === -1) return null;
  return {
    monthKey: `${year}-${String(month).padStart(2, '0')}`,
    dayIndex,
  };
}

export function applyDateRangeToAttendance(
  db: HrisDB,
  empId: string,
  fromStr: string,
  toStr: string,
  code: AttendanceCode,
): number {
  const start = new Date(fromStr + 'T00:00:00');
  const end = new Date((toStr || fromStr) + 'T00:00:00');
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  let updated = 0;
  const cur = new Date(Math.min(start.getTime(), end.getTime()));
  const last = new Date(Math.max(start.getTime(), end.getTime()));
  let guard = 0;
  while (cur <= last && guard < 180) {
    const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    const slot = dateToCycleSlot(iso);
    if (slot) {
      const key = `${slot.monthKey}_${empId}`;
      if (!db.attendance[key]) {
        db.attendance[key] = DAYS_16_15.map(() => 'P' as AttendanceCode);
      }
      db.attendance[key][slot.dayIndex] = code;
      updated++;
    }
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return updated;
}

export function daysUntilDate(dateStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (24 * 3600 * 1000));
}

export function getNextDayIso(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const NAV_LABELS: Record<string, { ar: string; fr: string }> = {
  dash: { ar: 'لوحة القيادة', fr: 'Tableau de bord' },
  sites: { ar: 'الهيكل والمواقع والمصالح', fr: 'Sites & Structure' },
  services: { ar: 'المصالح الإدارية', fr: 'Services administratifs' },
  emp: { ar: 'العمال والاستيراد', fr: 'Employés & CSV' },
  demographics: { ar: 'الإحصائيات الاجتماعية', fr: 'Données sociales' },
  att: { ar: 'الحضور والغياب (16←15)', fr: 'Présence (16←15)' },
  absence: { ar: 'ورقة الإذن بالغياب', fr: "Autorisation d'absence" },
  mission: { ar: 'تكليف بمهمة', fr: 'Ordre de mission' },
  contracts: { ar: 'العقود', fr: 'Contrats' },
  awards: { ar: 'الميداليات والتقاعد', fr: 'Médailles & Retraite' },
  users: { ar: 'المستخدمون والصلاحيات', fr: 'Utilisateurs' },
  backup: { ar: 'النسخ الاحتياطي والتدقيق', fr: 'Sauvegarde & Audit' },
};
