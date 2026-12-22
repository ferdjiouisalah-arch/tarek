import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttendanceCode,
  ChartSourceKey,
  ChartVisualStyle,
  DashboardChartCard,
  DashboardKpiCard,
  DashboardLayout,
  Employee,
  HrisDB,
  IconName,
  KpiMetricKey,
  Lang,
  SoftTone,
} from '../types';
import {
  ATTENDANCE_CODES,
  DAYS_16_15,
  DEFAULT_DASHBOARD_LAYOUT,
  daysUntilDate,
  yearsBetween,
} from '../data/defaults';
import {
  IconPickerGrid,
  SoftIconBadge,
  TONE_KEYS,
  TONE_STYLES,
} from './IconRegistry';

interface DashboardViewProps {
  db: HrisDB;
  employees: Employee[];
  layout: DashboardLayout;
  lang: Lang;
  activeMonth: string;
  onChangeMonth: (month: string) => void;
  onChangeLayout: (next: DashboardLayout) => void;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const KPI_METRIC_OPTIONS: { key: KpiMetricKey; ar: string; fr: string }[] = [
  { key: 'employees_count', ar: 'إجمالي العمال ضمن النطاق', fr: 'Total employés' },
  { key: 'sites_count', ar: 'عدد المواقع والمصالح', fr: 'Sites & services' },
  { key: 'attendance_rate', ar: 'نسبة الحضور (%)', fr: 'Taux de présence (%)' },
  { key: 'present_today', ar: 'أيام الحضور المسجلة (P)', fr: 'Jours présents (P)' },
  { key: 'absent_days', ar: 'أيام الغياب غير المبرر (A)', fr: 'Jours absents (A)' },
  { key: 'absences_count', ar: 'عدد أذونات الغياب', fr: "Autorisations d'absence" },
  { key: 'missions_count', ar: 'عدد تكاليف المهام', fr: 'Ordres de mission' },
  { key: 'contracts_count', ar: 'عدد العقود المسجلة', fr: 'Contrats enregistrés' },
  { key: 'medals_eligible', ar: 'مستحقو الميداليات (+20 سنة)', fr: 'Éligibles médailles' },
  { key: 'near_retirement', ar: 'قريبون من التقاعد (≤ 5 سنوات)', fr: 'Proche retraite' },
  { key: 'expiring_contracts', ar: 'عقود تنتهي خلال 15 يوماً', fr: 'Contrats ≤ 15 jours' },
  { key: 'male_count', ar: 'عدد العمال (رجال)', fr: 'Hommes' },
  { key: 'female_count', ar: 'عدد العاملات (نساء)', fr: 'Femmes' },
  { key: 'married_count', ar: 'عدد المتزوجين', fr: 'Mariés' },
  { key: 'children_total', ar: 'إجمالي عدد الأطفال', fr: 'Total enfants' },
  { key: 'custom', ar: 'قيمة مخصصة يدوية', fr: 'Valeur personnalisée' },
];

const CHART_SOURCE_OPTIONS: {
  key: ChartSourceKey;
  ar: string;
  fr: string;
  defaultStyle: ChartVisualStyle;
  allowedStyles: ChartVisualStyle[];
}[] = [
  {
    key: 'sites_distribution',
    ar: 'توزيع العمال حسب المواقع',
    fr: 'Employés par site',
    defaultStyle: 'bar',
    allowedStyles: ['bar', 'horizontal', 'area', 'list'],
  },
  {
    key: 'attendance_breakdown',
    ar: 'تحليل حالات الحضور والغياب',
    fr: 'Répartition présence',
    defaultStyle: 'donut',
    allowedStyles: ['donut', 'bar', 'horizontal'],
  },
  {
    key: 'attendance_daily',
    ar: 'منحنى الحضور اليومي (16←15)',
    fr: 'Tendance quotidienne (16←15)',
    defaultStyle: 'area',
    allowedStyles: ['area', 'bar'],
  },
  {
    key: 'tenure_medals',
    ar: 'توزيع الأقدمية والميداليات',
    fr: 'Ancienneté & médailles',
    defaultStyle: 'bar',
    allowedStyles: ['bar', 'horizontal', 'donut'],
  },
  {
    key: 'contracts_breakdown',
    ar: 'توزيع العقود المهنية',
    fr: 'Types de contrats',
    defaultStyle: 'horizontal',
    allowedStyles: ['horizontal', 'bar', 'donut'],
  },
  {
    key: 'sites_matrix',
    ar: 'ملخص التعداد في المواقع',
    fr: 'Synthèse des sites',
    defaultStyle: 'list',
    allowedStyles: ['list', 'horizontal', 'bar'],
  },
];

const CHART_STYLE_LABELS: Record<ChartVisualStyle, { ar: string; fr: string }> = {
  bar: { ar: 'أعمدة عمودية', fr: 'Barres' },
  horizontal: { ar: 'أعمدة أفقية', fr: 'Barres horiz.' },
  area: { ar: 'مساحة ومنحنى', fr: 'Courbe' },
  donut: { ar: 'دائري مجوف', fr: 'Anneau' },
  list: { ar: 'قائمة نسبية', fr: 'Liste' },
};

const PALETTE = ['#1e4d2b', '#2b7a78', '#b8821c', '#3b6d94', '#6d7f71', '#b43232', '#7a5fa1'];

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      className="rounded-xl px-3 py-2 text-xs text-[#172319]"
      style={{
        background: 'rgba(248, 250, 248, 0.96)',
        boxShadow: '0 8px 24px rgba(23,38,26,0.14)',
        border: '1px solid rgba(255,255,255,0.85)',
      }}
    >
      {label && <div className="font-semibold mb-1 text-[#1e4d2b]">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-[#495a4c]">
            <span
              className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: entry.color || '#1e4d2b' }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold tabular-nums">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

function shortSiteName(name: string): string {
  return name
    .replace(' (الإدارة)', '')
    .replace('مركب ', '')
    .replace('مصلحة ', '')
    .replace('وحدة ', '')
    .replace('مركز ', '')
    .replace('محطة البذور ', '')
    .replace('محطة ', '')
    .replace('نقطة البيع ', 'ن.ب ');
}

export default function DashboardView({
  db,
  employees,
  layout,
  lang,
  activeMonth,
  onChangeMonth,
  onChangeLayout,
  onNotify,
}: DashboardViewProps) {
  const isAr = lang === 'ar';
  const [editMode, setEditMode] = useState(false);

  // Drag & drop state
  const [dragItem, setDragItem] = useState<{ kind: 'kpi' | 'chart'; id: string } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Edit modal state
  const [editingKpi, setEditingKpi] = useState<DashboardKpiCard | null>(null);
  const [editingChart, setEditingChart] = useState<DashboardChartCard | null>(null);
  const [swapTargetId, setSwapTargetId] = useState<string>('');

  // Add card modal state
  const [addOpen, setAddOpen] = useState(false);
  const [addKind, setAddKind] = useState<'kpi' | 'chart'>('kpi');
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newIcon, setNewIcon] = useState<IconName>('Wheat');
  const [newTone, setNewTone] = useState<SoftTone>('forest');
  const [newMetric, setNewMetric] = useState<KpiMetricKey>('attendance_rate');
  const [newCustomVal, setNewCustomVal] = useState('');
  const [newSource, setNewSource] = useState<ChartSourceKey>('sites_distribution');
  const [newStyle, setNewStyle] = useState<ChartVisualStyle>('bar');
  const [newSpan, setNewSpan] = useState<'half' | 'full'>('half');

  // Computed analytics from live DB
  const analytics = useMemo(() => {
    const codeTotals: Record<AttendanceCode, number> = {
      P: 0,
      A: 0,
      AJ: 0,
      CA: 0,
      CM: 0,
      CE: 0,
      MAT: 0,
      M: 0,
    };

    const dailySeries = DAYS_16_15.map((day) => ({
      day: String(day),
      P: 0,
      A: 0,
      M: 0,
      leave: 0,
    }));

    employees.forEach((emp) => {
      const key = `${activeMonth}_${emp.id}`;
      const row = db.attendance[key] || DAYS_16_15.map(() => 'P' as AttendanceCode);
      row.forEach((code, idx) => {
        if (codeTotals[code] !== undefined) codeTotals[code]++;
        const d = dailySeries[idx];
        if (!d) return;
        if (code === 'P') d.P++;
        else if (code === 'A') d.A++;
        else if (code === 'M') d.M++;
        else d.leave++;
      });
    });

    const totalDays = Object.values(codeTotals).reduce((acc, v) => acc + v, 0);
    const activePresence = codeTotals.P + codeTotals.M;
    const attendanceRate = totalDays > 0 ? Math.round((activePresence / totalDays) * 100) : 0;

    const sitesData = db.sites
      .map((s) => ({
        name: shortSiteName(s.name),
        fullName: s.name,
        count: employees.filter((e) => e.site === s.name).length,
      }))
      .sort((a, b) => b.count - a.count);

    const activeSitesData = sitesData.filter((s) => s.count > 0);
    const siteChartData = activeSitesData.length > 0 ? activeSitesData : sitesData.slice(0, 8);

    const attendancePie = ATTENDANCE_CODES.map((c) => ({
      name: isAr ? `${c.code} - ${c.ar}` : `${c.code} - ${c.fr}`,
      code: c.code,
      value: codeTotals[c.code],
      color: c.color,
    })).filter((item) => item.value > 0);

    const tenureBuckets = [
      { label: isAr ? 'أقل من 5 سنوات' : '< 5 ans', min: 0, max: 4, count: 0, color: '#6d8a75' },
      { label: isAr ? '5 - 19 سنة' : '5 - 19 ans', min: 5, max: 19, count: 0, color: '#3b6d94' },
      { label: isAr ? 'برونزية (20-24)' : 'Bronze (20-24)', min: 20, max: 24, count: 0, color: '#b8821c' },
      { label: isAr ? 'فضية (25-31)' : 'Argent (25-31)', min: 25, max: 31, count: 0, color: '#5b7285' },
      { label: isAr ? 'ذهبية (+32)' : 'Or (32+)', min: 32, max: 100, count: 0, color: '#1e4d2b' },
    ];
    let medalsEligible = 0;
    let nearRetirement = 0;
    const currentYear = new Date().getFullYear();

    employees.forEach((emp) => {
      const y = yearsBetween(emp.hire);
      if (y >= 20) medalsEligible++;
      const bucket = tenureBuckets.find((b) => y >= b.min && y <= b.max);
      if (bucket) bucket.count++;
      if (emp.birth) {
        const retYear = new Date(emp.birth).getFullYear() + 60;
        if (retYear - currentYear <= 5 && retYear >= currentYear - 2) {
          nearRetirement++;
        }
      }
    });

    const contractCounts: Record<string, number> = {};
    db.contracts.forEach((c) => {
      contractCounts[c.type] = (contractCounts[c.type] || 0) + 1;
    });
    const contractsData = Object.entries(contractCounts).map(([type, count], idx) => ({
      name: type,
      count,
      color: PALETTE[idx % PALETTE.length],
    }));

    const expiringContracts = db.contracts.filter((c) => {
      const d = daysUntilDate(c.end);
      return d !== null && d <= 15;
    }).length;
    const maleCount = employees.filter((e) => (e.gender || 'male') === 'male').length;
    const femaleCount = employees.filter((e) => e.gender === 'female').length;
    const marriedCount = employees.filter((e) => (e.maritalStatus || 'married') === 'married').length;
    const childrenTotal = employees.reduce((sum, e) => sum + (e.childrenCount || 0), 0);

    return {
      codeTotals,
      totalDays,
      attendanceRate,
      sitesData,
      siteChartData,
      attendancePie,
      dailySeries,
      tenureBuckets,
      medalsEligible,
      nearRetirement,
      contractsData,
      expiringContracts,
      maleCount,
      femaleCount,
      marriedCount,
      childrenTotal,
    };
  }, [db, employees, activeMonth, isAr]);

  const getKpiValue = (card: DashboardKpiCard): string => {
    switch (card.metric) {
      case 'employees_count':
        return String(employees.length);
      case 'sites_count':
        return String(db.sites.length);
      case 'attendance_rate':
        return `${analytics.attendanceRate}%`;
      case 'present_today':
        return String(analytics.codeTotals.P);
      case 'absent_days':
        return String(analytics.codeTotals.A);
      case 'absences_count':
        return String(db.absences.length);
      case 'missions_count':
        return String(db.missions.length);
      case 'contracts_count':
        return String(db.contracts.length);
      case 'medals_eligible':
        return String(analytics.medalsEligible);
      case 'near_retirement':
        return String(analytics.nearRetirement);
      case 'expiring_contracts':
        return String(analytics.expiringContracts);
      case 'male_count':
        return String(analytics.maleCount);
      case 'female_count':
        return String(analytics.femaleCount);
      case 'married_count':
        return String(analytics.marriedCount);
      case 'children_total':
        return String(analytics.childrenTotal);
      case 'custom':
        return card.customValue || '0';
      default:
        return '0';
    }
  };

  // Swap/reorder helpers
  const swapItems = <T extends { id: string }>(arr: T[], idA: string, idB: string): T[] => {
    const idxA = arr.findIndex((i) => i.id === idA);
    const idxB = arr.findIndex((i) => i.id === idB);
    if (idxA === -1 || idxB === -1 || idxA === idxB) return arr;
    const copy = [...arr];
    const tmp = copy[idxA];
    copy[idxA] = copy[idxB];
    copy[idxB] = tmp;
    return copy;
  };

  const moveItem = <T extends { id: string }>(arr: T[], id: string, dir: -1 | 1): T[] => {
    const idx = arr.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= arr.length) return arr;
    return swapItems(arr, id, arr[target].id);
  };

  const handleDrop = (kind: 'kpi' | 'chart', targetId: string) => {
    if (!dragItem || dragItem.kind !== kind || dragItem.id === targetId) {
      setDragItem(null);
      setDragOverId(null);
      return;
    }
    if (kind === 'kpi') {
      onChangeLayout({ ...layout, kpis: swapItems(layout.kpis, dragItem.id, targetId) });
    } else {
      onChangeLayout({ ...layout, charts: swapItems(layout.charts, dragItem.id, targetId) });
    }
    setDragItem(null);
    setDragOverId(null);
    onNotify(isAr ? 'تم تبديل الخانتين بنجاح' : 'Cartes permutées avec succès', 'success');
  };

  const deleteKpi = (id: string) => {
    onChangeLayout({ ...layout, kpis: layout.kpis.filter((k) => k.id !== id) });
    if (editingKpi?.id === id) setEditingKpi(null);
    onNotify(isAr ? 'تم حذف الخانة من اللوحة' : 'Indicateur supprimé', 'info');
  };

  const deleteChart = (id: string) => {
    onChangeLayout({ ...layout, charts: layout.charts.filter((c) => c.id !== id) });
    if (editingChart?.id === id) setEditingChart(null);
    onNotify(isAr ? 'تم حذف الرسم البياني' : 'Graphique supprimé', 'info');
  };

  const saveKpiEdit = () => {
    if (!editingKpi) return;
    let nextKpis = layout.kpis.map((k) => (k.id === editingKpi.id ? editingKpi : k));
    if (swapTargetId && swapTargetId !== editingKpi.id) {
      nextKpis = swapItems(nextKpis, editingKpi.id, swapTargetId);
    }
    onChangeLayout({ ...layout, kpis: nextKpis });
    setEditingKpi(null);
    setSwapTargetId('');
    onNotify(isAr ? 'تم حفظ تعديلات الخانة' : 'Modifications enregistrées', 'success');
  };

  const saveChartEdit = () => {
    if (!editingChart) return;
    let nextCharts = layout.charts.map((c) => (c.id === editingChart.id ? editingChart : c));
    if (swapTargetId && swapTargetId !== editingChart.id) {
      nextCharts = swapItems(nextCharts, editingChart.id, swapTargetId);
    }
    onChangeLayout({ ...layout, charts: nextCharts });
    setEditingChart(null);
    setSwapTargetId('');
    onNotify(isAr ? 'تم تحديث الرسم البياني' : 'Graphique mis à jour', 'success');
  };

  const toggleChartSpan = (id: string) => {
    onChangeLayout({
      ...layout,
      charts: layout.charts.map((c) =>
        c.id === id ? { ...c, span: c.span === 'full' ? 'half' : 'full' } : c,
      ),
    });
  };

  const openAddModal = (kind: 'kpi' | 'chart') => {
    setAddKind(kind);
    setNewTitle('');
    setNewSubtitle('');
    setNewIcon(kind === 'kpi' ? 'Wheat' : 'BarChart3');
    setNewTone('forest');
    setNewMetric('attendance_rate');
    setNewCustomVal('');
    setNewSource('sites_distribution');
    setNewStyle('bar');
    setNewSpan('half');
    setAddOpen(true);
  };

  const handleAddCard = () => {
    if (addKind === 'kpi') {
      const meta = KPI_METRIC_OPTIONS.find((m) => m.key === newMetric);
      const card: DashboardKpiCard = {
        id: `kpi-${Date.now()}`,
        kind: 'kpi',
        title: newTitle.trim() || (isAr ? meta?.ar || 'مؤشر جديد' : meta?.fr || 'Nouvel indicateur'),
        subtitle: newSubtitle.trim() || (isAr ? 'خانة مخصصة' : 'Indicateur personnalisé'),
        icon: newIcon,
        tone: newTone,
        metric: newMetric,
        customValue: newMetric === 'custom' ? newCustomVal.trim() || '0' : undefined,
      };
      onChangeLayout({ ...layout, kpis: [...layout.kpis, card] });
    } else {
      const meta = CHART_SOURCE_OPTIONS.find((s) => s.key === newSource);
      const card: DashboardChartCard = {
        id: `chart-${Date.now()}`,
        kind: 'chart',
        title: newTitle.trim() || (isAr ? meta?.ar || 'رسم بياني' : meta?.fr || 'Graphique'),
        subtitle: newSubtitle.trim() || (isAr ? 'عرض تفاعلي مباشر' : 'Données en direct'),
        icon: newIcon,
        tone: newTone,
        source: newSource,
        style: newStyle,
        span: newSpan,
      };
      onChangeLayout({ ...layout, charts: [...layout.charts, card] });
    }
    setAddOpen(false);
    onNotify(isAr ? 'تمت إضافة الخانة إلى لوحة التحكم' : 'Carte ajoutée au tableau de bord', 'success');
  };

  const resetLayout = () => {
    onChangeLayout(structuredClone(DEFAULT_DASHBOARD_LAYOUT));
    onNotify(isAr ? 'تمت استعادة التصميم الافتراضي للوحة' : 'Disposition par défaut restaurée', 'info');
  };

  // Render chart visualization based on source + style
  const renderChartBody = (card: DashboardChartCard) => {
    const accent = TONE_STYLES[card.tone]?.accentHex || '#1e4d2b';

    if (card.source === 'sites_distribution' || card.source === 'sites_matrix') {
      const data = analytics.siteChartData;
      const maxVal = Math.max(1, ...analytics.sitesData.map((s) => s.count));

      if (card.style === 'list') {
        return (
          <div className="space-y-3 max-h-[300px] overflow-y-auto pe-1">
            {analytics.sitesData.map((item) => {
              const pct = Math.round((item.count / maxVal) * 100);
              return (
                <div key={item.fullName} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-[#243427] truncate">{item.fullName}</span>
                    <span className="font-mono font-semibold text-[#1e4d2b] tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full soft-inset overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.count > 0 ? Math.max(pct, 6) : 0}%`,
                        backgroundColor: accent,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      if (card.style === 'horizontal') {
        return (
          <div className="h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 6, right: 20, left: 10, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={95}
                  tick={{ fontSize: 11, fill: '#2c3d30' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="count"
                  name={isAr ? 'عدد العمال' : 'Employés'}
                  fill={accent}
                  radius={[0, 8, 8, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );
      }

      if (card.style === 'area') {
        return (
          <div className="h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 26 }}>
                <defs>
                  <linearGradient id={`grad-${card.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accent} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={accent} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" />
                <XAxis
                  dataKey="name"
                  angle={-18}
                  textAnchor="end"
                  height={48}
                  tick={{ fontSize: 11, fill: '#455749' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="count"
                  name={isAr ? 'عدد العمال' : 'Employés'}
                  stroke={accent}
                  strokeWidth={2.5}
                  fill={`url(#grad-${card.id})`}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );
      }

      return (
        <div className="h-[290px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" vertical={false} />
              <XAxis
                dataKey="name"
                angle={-18}
                textAnchor="end"
                height={52}
                tick={{ fontSize: 11, fill: '#3f5143' }}
              />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="count"
                name={isAr ? 'عدد العمال' : 'Employés'}
                radius={[8, 8, 0, 0]}
                maxBarSize={42}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={idx === 0 ? accent : PALETTE[idx % PALETTE.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (card.source === 'attendance_breakdown') {
      const data = analytics.attendancePie;
      if (data.length === 0) {
        return (
          <div className="h-[260px] flex items-center justify-center text-sm text-[#607063]">
            {isAr ? 'لا توجد بيانات حضور مسجلة لهذا الشهر' : 'Aucune donnée de présence'}
          </div>
        );
      }

      if (card.style === 'donut') {
        return (
          <div className="h-[280px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="46%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={3}
                  stroke="rgba(244,247,244,0.9)"
                  strokeWidth={2}
                >
                  {data.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: '11px', color: '#394b3e' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        );
      }

      if (card.style === 'horizontal') {
        return (
          <div className="h-[280px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 6, right: 20, left: 20, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
                <YAxis type="category" dataKey="code" width={40} tick={{ fontSize: 11, fill: '#2c3d30' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="value" name={isAr ? 'عدد الأيام' : 'Jours'} radius={[0, 8, 8, 0]} barSize={20}>
                  {data.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );
      }

      return (
        <div className="h-[280px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" vertical={false} />
              <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#3f5143' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="value" name={isAr ? 'عدد الأيام' : 'Jours'} radius={[8, 8, 0, 0]} maxBarSize={40}>
                {data.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (card.source === 'attendance_daily') {
      const data = analytics.dailySeries;
      if (card.style === 'bar') {
        return (
          <div className="h-[290px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#455749' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="P" stackId="a" name={isAr ? 'حاضر (P)' : 'Présent (P)'} fill="#1e6b3a" />
                <Bar dataKey="M" stackId="a" name={isAr ? 'مهمة (M)' : 'Mission (M)'} fill="#b8821c" />
                <Bar dataKey="leave" stackId="a" name={isAr ? 'عطلة/مبرر' : 'Congé/AJ'} fill="#3b6d94" />
                <Bar dataKey="A" stackId="a" name={isAr ? 'غياب (A)' : 'Absent (A)'} fill="#b43232" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        );
      }

      return (
        <div className="h-[290px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
              <defs>
                <linearGradient id={`pGrad-${card.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1e6b3a" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#1e6b3a" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id={`mGrad-${card.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#b8821c" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#b8821c" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#455749' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="P"
                name={isAr ? 'حاضر (P)' : 'Présent (P)'}
                stroke="#1e6b3a"
                strokeWidth={2.3}
                fill={`url(#pGrad-${card.id})`}
              />
              <Area
                type="monotone"
                dataKey="M"
                name={isAr ? 'مهمة (M)' : 'Mission (M)'}
                stroke="#b8821c"
                strokeWidth={2}
                fill={`url(#mGrad-${card.id})`}
              />
              <Area
                type="monotone"
                dataKey="A"
                name={isAr ? 'غياب (A)' : 'Absent (A)'}
                stroke="#b43232"
                strokeWidth={2}
                fill="rgba(180,50,50,0.08)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (card.source === 'tenure_medals') {
      const data = analytics.tenureBuckets;
      if (card.style === 'donut') {
        const filtered = data.filter((d) => d.count > 0);
        return (
          <div className="h-[280px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={filtered}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="46%"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {filtered.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        );
      }

      if (card.style === 'horizontal') {
        return (
          <div className="h-[280px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ top: 6, right: 20, left: 20, bottom: 6 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
                <YAxis type="category" dataKey="label" width={105} tick={{ fontSize: 11, fill: '#2c3d30' }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="count" name={isAr ? 'عدد العمال' : 'Employés'} radius={[0, 8, 8, 0]} barSize={20}>
                  {data.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );
      }

      return (
        <div className="h-[280px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#3f5143' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name={isAr ? 'عدد العمال' : 'Employés'} radius={[8, 8, 0, 0]} maxBarSize={44}>
                {data.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    // contracts_breakdown
    const cData = analytics.contractsData;
    if (cData.length === 0) {
      return (
        <div className="h-[240px] flex items-center justify-center text-sm text-[#607063]">
          {isAr ? 'لا توجد عقود مسجلة بعد' : 'Aucun contrat enregistré'}
        </div>
      );
    }

    if (card.style === 'donut') {
      return (
        <div className="h-[260px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={cData}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="46%"
                innerRadius={50}
                outerRadius={86}
                paddingAngle={4}
              >
                {cData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      );
    }

    if (card.style === 'horizontal') {
      return (
        <div className="h-[260px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cData} layout="vertical" margin={{ top: 8, right: 20, left: 10, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
              <YAxis type="category" dataKey="name" width={70} tick={{ fontSize: 12, fill: '#2c3d30' }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" name={isAr ? 'عدد العقود' : 'Contrats'} radius={[0, 8, 8, 0]} barSize={24}>
                {cData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    return (
      <div className="h-[260px] w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={cData} margin={{ top: 10, right: 16, left: 0, bottom: 12 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,38,26,0.08)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#3f5143' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#556658' }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="count" name={isAr ? 'عدد العقود' : 'Contrats'} radius={[8, 8, 0, 0]} maxBarSize={48}>
              {cData.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172319]">
            {isAr ? 'لوحة القيادة والتحليلات' : 'Tableau de bord & Analyses'}
          </h2>
          <p className="text-xs text-[#5b6c5e] mt-0.5">
            {isAr
              ? `الدورة النشطة (16 ← 15): ${activeMonth} · تحكم كامل في كل خانة (تبديل، حذف، أو إضافة أيقونة)`
              : `Cycle actif (16 ← 15) : ${activeMonth} · Contrôle total de chaque carte`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <input
            type="month"
            value={activeMonth}
            onChange={(e) => onChangeMonth(e.target.value)}
            aria-label={isAr ? 'الشهر المرجعي' : 'Mois de référence'}
            className="soft-input !w-auto !py-2 !px-3 text-xs font-mono tabular-nums"
          />
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={editMode ? 'soft-btn-primary' : 'soft-btn'}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>
              {editMode
                ? isAr
                  ? 'إنهاء التخصيص'
                  : 'Terminer'
                : isAr
                ? 'تخصيص اللوحة'
                : 'Personnaliser'}
            </span>
          </button>
          <button type="button" onClick={() => openAddModal('kpi')} className="soft-btn-amber">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة خانة' : 'Ajouter'}</span>
          </button>
          {editMode && (
            <button type="button" onClick={resetLayout} className="soft-btn" title={isAr ? 'استعادة الافتراضي' : 'Réinitialiser'}>
              <RotateCcw className="w-4 h-4" />
              <span>{isAr ? 'استعادة' : 'Réinitialiser'}</span>
            </button>
          )}
        </div>
      </div>

      {editMode && (
        <div className="rounded-2xl px-4 py-3 text-xs text-[#24422c] flex flex-wrap items-center justify-between gap-2 soft-inset">
          <span>
            {isAr
              ? 'وضع التحكم مفعّل: اسحب أي خانة لإفلاتها مكان أخرى، أو استخدم أزرار التبديل وتغيير الأيقونة والحذف مباشرة على كل بطاقة.'
              : 'Mode édition actif : glissez-déposez les cartes ou utilisez les boutons pour permuter, changer l’icône ou supprimer.'}
          </span>
          <button
            type="button"
            onClick={() => openAddModal('chart')}
            className="soft-btn !py-1.5 !px-3 !text-xs"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة رسم بياني' : 'Ajouter un graphique'}</span>
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      {layout.kpis.length === 0 ? (
        <div className="soft-surface rounded-2xl p-8 text-center">
          <p className="text-sm text-[#58695b] mb-3">
            {isAr ? 'تم حذف جميع خانات المؤشرات.' : 'Toutes les cartes KPI ont été supprimées.'}
          </p>
          <button type="button" onClick={() => openAddModal('kpi')} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة أول خانة' : 'Ajouter un indicateur'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {layout.kpis.map((card, index) => {
            const isOver = dragOverId === card.id && dragItem?.kind === 'kpi';
            return (
              <div
                key={card.id}
                draggable
                onDragStart={() => setDragItem({ kind: 'kpi', id: card.id })}
                onDragOver={(e) => {
                  if (dragItem?.kind === 'kpi') {
                    e.preventDefault();
                    setDragOverId(card.id);
                  }
                }}
                onDragLeave={() => setDragOverId(null)}
                onDrop={() => handleDrop('kpi', card.id)}
                onDragEnd={() => {
                  setDragItem(null);
                  setDragOverId(null);
                }}
                className={`group soft-surface rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all duration-150 ${
                  isOver ? 'ring-2 ring-[#1e4d2b] scale-[1.015]' : ''
                } ${editMode ? 'ring-1 ring-[#1e4d2b]/15' : ''}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSwapTargetId('');
                        setEditingKpi({ ...card });
                      }}
                      title={isAr ? 'تغيير الأيقونة أو اللون' : "Changer l'icône"}
                      className="cursor-pointer transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#1e4d2b] rounded-xl"
                    >
                      <SoftIconBadge icon={card.icon} tone={card.tone} size="md" />
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#1b2b1e] truncate">{card.title}</h3>
                      <p className="text-xs text-[#617264] truncate mt-0.5">{card.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 cursor-grab text-[#7c8c7f] opacity-60 group-hover:opacity-100">
                    <GripVertical className="w-4 h-4" />
                  </div>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div className="text-3xl font-bold font-mono tabular-nums text-[#172319] tracking-tight">
                    {getKpiValue(card)}
                  </div>

                  {/* Card quick controls (always visible in edit mode, soft-revealed on hover otherwise) */}
                  <div
                    className={`flex items-center gap-1.5 no-print transition-opacity duration-150 ${
                      editMode ? 'opacity-100' : 'opacity-70 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() =>
                        onChangeLayout({ ...layout, kpis: moveItem(layout.kpis, card.id, -1) })
                      }
                      className="soft-icon-btn disabled:opacity-35"
                      title={isAr ? 'تبديل للخلف' : 'Déplacer avant'}
                    >
                      {isAr ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      disabled={index === layout.kpis.length - 1}
                      onClick={() =>
                        onChangeLayout({ ...layout, kpis: moveItem(layout.kpis, card.id, 1) })
                      }
                      className="soft-icon-btn disabled:opacity-35"
                      title={isAr ? 'تبديل للأمام' : 'Déplacer après'}
                    >
                      {isAr ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSwapTargetId('');
                        setEditingKpi({ ...card });
                      }}
                      className="soft-icon-btn"
                      title={isAr ? 'تعديل / إضافة أيقونة / تبديل' : 'Modifier / Icône / Permuter'}
                    >
                      <SmilePlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteKpi(card.id)}
                      className="soft-icon-btn soft-icon-btn-danger"
                      title={isAr ? 'حذف الخانة' : 'Supprimer'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {layout.charts.map((card, index) => {
          const isOver = dragOverId === card.id && dragItem?.kind === 'chart';
          const sourceMeta = CHART_SOURCE_OPTIONS.find((s) => s.key === card.source);
          return (
            <div
              key={card.id}
              draggable
              onDragStart={() => setDragItem({ kind: 'chart', id: card.id })}
              onDragOver={(e) => {
                if (dragItem?.kind === 'chart') {
                  e.preventDefault();
                  setDragOverId(card.id);
                }
              }}
              onDragLeave={() => setDragOverId(null)}
              onDrop={() => handleDrop('chart', card.id)}
              onDragEnd={() => {
                setDragItem(null);
                setDragOverId(null);
              }}
              className={`group soft-surface rounded-2xl p-5 flex flex-col gap-4 transition-all duration-150 ${
                card.span === 'full' ? 'lg:col-span-2' : 'lg:col-span-1'
              } ${isOver ? 'ring-2 ring-[#1e4d2b] scale-[1.005]' : ''} ${
                editMode ? 'ring-1 ring-[#1e4d2b]/15' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSwapTargetId('');
                      setEditingChart({ ...card });
                    }}
                    title={isAr ? 'تغيير الأيقونة' : "Changer l'icône"}
                    className="cursor-pointer transition-transform hover:scale-105 rounded-xl"
                  >
                    <SoftIconBadge icon={card.icon} tone={card.tone} size="md" />
                  </button>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[#172319] truncate">{card.title}</h3>
                    <p className="text-xs text-[#607163] truncate">{card.subtitle}</p>
                  </div>
                </div>

                {/* Soft per-chart controls */}
                <div className="flex flex-wrap items-center gap-1.5 no-print">
                  {sourceMeta && sourceMeta.allowedStyles.length > 1 && (
                    <div className="flex items-center gap-0.5 p-1 rounded-xl soft-inset">
                      {sourceMeta.allowedStyles.map((st) => {
                        const active = card.style === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              onChangeLayout({
                                ...layout,
                                charts: layout.charts.map((c) =>
                                  c.id === card.id ? { ...c, style: st } : c,
                                ),
                              })
                            }
                            className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-all ${
                              active
                                ? 'bg-[#f8faf8] text-[#1e4d2b] shadow-sm font-semibold'
                                : 'text-[#5b6c5e] hover:text-[#1e4d2b]'
                            }`}
                          >
                            {isAr ? CHART_STYLE_LABELS[st].ar : CHART_STYLE_LABELS[st].fr}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() =>
                      onChangeLayout({ ...layout, charts: moveItem(layout.charts, card.id, -1) })
                    }
                    className="soft-icon-btn disabled:opacity-35"
                    title={isAr ? 'تبديل للخلف' : 'Déplacer avant'}
                  >
                    {isAr ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    disabled={index === layout.charts.length - 1}
                    onClick={() =>
                      onChangeLayout({ ...layout, charts: moveItem(layout.charts, card.id, 1) })
                    }
                    className="soft-icon-btn disabled:opacity-35"
                    title={isAr ? 'تبديل للأمام' : 'Déplacer après'}
                  >
                    {isAr ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleChartSpan(card.id)}
                    className="soft-icon-btn hidden lg:inline-flex"
                    title={isAr ? 'تبديل العرض (نصف / كامل)' : 'Changer la largeur'}
                  >
                    {card.span === 'full' ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwapTargetId('');
                      setEditingChart({ ...card });
                    }}
                    className="soft-icon-btn"
                    title={isAr ? 'تعديل / أيقونة / تبديل' : 'Configurer'}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteChart(card.id)}
                    className="soft-icon-btn soft-icon-btn-danger"
                    title={isAr ? 'حذف الرسم' : 'Supprimer'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-1">{renderChartBody(card)}</div>
            </div>
          );
        })}
      </div>

      {layout.charts.length === 0 && (
        <div className="soft-surface rounded-2xl p-10 text-center">
          <p className="text-sm text-[#58695b] mb-3">
            {isAr ? 'لا توجد رسوم بيانية حالياً في لوحة القيادة.' : 'Aucun graphique affiché.'}
          </p>
          <button type="button" onClick={() => openAddModal('chart')} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة رسم بياني' : 'Ajouter un graphique'}</span>
          </button>
        </div>
      )}

      {/* Edit KPI Modal */}
      {editingKpi && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? 'تخصيص خانة المؤشر' : 'Configurer la carte'}
              </h3>
              <button type="button" onClick={() => setEditingKpi(null)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'عنوان الخانة' : 'Titre'}
                </label>
                <input
                  className="soft-input"
                  value={editingKpi.title}
                  onChange={(e) => setEditingKpi({ ...editingKpi, title: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'وصف مختصر' : 'Sous-titre'}
                </label>
                <input
                  className="soft-input"
                  value={editingKpi.subtitle}
                  onChange={(e) => setEditingKpi({ ...editingKpi, subtitle: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'مصدر البيانات' : 'Source de données'}
                </label>
                <select
                  className="soft-input"
                  value={editingKpi.metric}
                  onChange={(e) =>
                    setEditingKpi({ ...editingKpi, metric: e.target.value as KpiMetricKey })
                  }
                >
                  {KPI_METRIC_OPTIONS.map((m) => (
                    <option key={m.key} value={m.key}>
                      {isAr ? m.ar : m.fr}
                    </option>
                  ))}
                </select>
              </div>
              {editingKpi.metric === 'custom' ? (
                <div>
                  <label className="block text-xs font-semibold text-[#556658] mb-1">
                    {isAr ? 'القيمة اليدوية' : 'Valeur'}
                  </label>
                  <input
                    className="soft-input font-mono"
                    value={editingKpi.customValue || ''}
                    onChange={(e) => setEditingKpi({ ...editingKpi, customValue: e.target.value })}
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-[#556658] mb-1 flex items-center gap-1">
                    <ArrowLeftRight className="w-3 h-3" />
                    {isAr ? 'تبديل الموضع مع خانة أخرى' : 'Permuter avec'}
                  </label>
                  <select
                    className="soft-input"
                    value={swapTargetId}
                    onChange={(e) => setSwapTargetId(e.target.value)}
                  >
                    <option value="">{isAr ? 'بدون تبديل' : 'Aucune permutation'}</option>
                    {layout.kpis
                      .filter((k) => k.id !== editingKpi.id)
                      .map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-2">
                {isAr ? 'اختر أيقونة الخانة' : 'Choisir une icône'}
              </label>
              <IconPickerGrid
                value={editingKpi.icon}
                onChange={(icon) => setEditingKpi({ ...editingKpi, icon })}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-2">
                {isAr ? 'لون الأيقونة الناعم' : "Couleur douce"}
              </label>
              <div className="flex flex-wrap gap-2">
                {TONE_KEYS.map((tone) => {
                  const st = TONE_STYLES[tone];
                  const active = editingKpi.tone === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setEditingKpi({ ...editingKpi, tone })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 cursor-pointer transition-all ${
                        active ? 'ring-2 ring-[#1e4d2b] bg-white' : 'bg-white/55 hover:bg-white/80'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: st.swatch }}
                      />
                      <span>{isAr ? st.labelAr : st.labelFr}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#172319]/10">
              <button
                type="button"
                onClick={() => deleteKpi(editingKpi.id)}
                className="soft-btn-danger"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isAr ? 'حذف الخانة' : 'Supprimer'}</span>
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditingKpi(null)} className="soft-btn">
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button type="button" onClick={saveKpiEdit} className="soft-btn-primary">
                  {isAr ? 'حفظ التغييرات' : 'Enregistrer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Chart Modal */}
      {editingChart && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? 'تخصيص الرسم البياني' : 'Configurer le graphique'}
              </h3>
              <button type="button" onClick={() => setEditingChart(null)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'عنوان الرسم' : 'Titre'}
                </label>
                <input
                  className="soft-input"
                  value={editingChart.title}
                  onChange={(e) => setEditingChart({ ...editingChart, title: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'وصف مختصر' : 'Sous-titre'}
                </label>
                <input
                  className="soft-input"
                  value={editingChart.subtitle}
                  onChange={(e) => setEditingChart({ ...editingChart, subtitle: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'البيانات المعروضة' : 'Source'}
                </label>
                <select
                  className="soft-input"
                  value={editingChart.source}
                  onChange={(e) => {
                    const src = e.target.value as ChartSourceKey;
                    const meta = CHART_SOURCE_OPTIONS.find((s) => s.key === src);
                    setEditingChart({
                      ...editingChart,
                      source: src,
                      style: meta?.defaultStyle || 'bar',
                    });
                  }}
                >
                  {CHART_SOURCE_OPTIONS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {isAr ? s.ar : s.fr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'تبديل الموضع مع رسم آخر' : 'Permuter avec'}
                </label>
                <select
                  className="soft-input"
                  value={swapTargetId}
                  onChange={(e) => setSwapTargetId(e.target.value)}
                >
                  <option value="">{isAr ? 'بدون تبديل' : 'Aucune permutation'}</option>
                  {layout.charts
                    .filter((c) => c.id !== editingChart.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-2">
                {isAr ? 'اختر الأيقونة' : 'Icône'}
              </label>
              <IconPickerGrid
                value={editingChart.icon}
                onChange={(icon) => setEditingChart({ ...editingChart, icon })}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-2">
                {isAr ? 'اللون الرئيسي للرسم' : 'Couleur'}
              </label>
              <div className="flex flex-wrap gap-2">
                {TONE_KEYS.map((tone) => {
                  const st = TONE_STYLES[tone];
                  const active = editingChart.tone === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setEditingChart({ ...editingChart, tone })}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 cursor-pointer ${
                        active ? 'ring-2 ring-[#1e4d2b] bg-white' : 'bg-white/55 hover:bg-white/80'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: st.swatch }}
                      />
                      <span>{isAr ? st.labelAr : st.labelFr}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#172319]/10">
              <button
                type="button"
                onClick={() => deleteChart(editingChart.id)}
                className="soft-btn-danger"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isAr ? 'حذف الرسم' : 'Supprimer'}</span>
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setEditingChart(null)} className="soft-btn">
                  {isAr ? 'إلغاء' : 'Annuler'}
                </button>
                <button type="button" onClick={saveChartEdit} className="soft-btn-primary">
                  {isAr ? 'حفظ التغييرات' : 'Enregistrer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Card Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? 'إضافة خانة جديدة للوحة القيادة' : 'Ajouter une nouvelle carte'}
              </h3>
              <button type="button" onClick={() => setAddOpen(false)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl soft-inset">
              <button
                type="button"
                onClick={() => setAddKind('kpi')}
                className={`py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                  addKind === 'kpi'
                    ? 'bg-[#f8faf8] text-[#1e4d2b] shadow-sm'
                    : 'text-[#5b6c5e] hover:text-[#1e4d2b]'
                }`}
              >
                {isAr ? 'خانة مؤشر رقمي (KPI)' : 'Indicateur KPI'}
              </button>
              <button
                type="button"
                onClick={() => setAddKind('chart')}
                className={`py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                  addKind === 'chart'
                    ? 'bg-[#f8faf8] text-[#1e4d2b] shadow-sm'
                    : 'text-[#5b6c5e] hover:text-[#1e4d2b]'
                }`}
              >
                {isAr ? 'خانة رسم بياني' : 'Graphique'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'العنوان (اختياري)' : 'Titre (optionnel)'}
                </label>
                <input
                  className="soft-input"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={isAr ? 'مثال: إحصائية الميداليات' : 'Ex : Médailles'}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'وصف مختصر' : 'Sous-titre'}
                </label>
                <input
                  className="soft-input"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder={isAr ? 'وصف توضيحي' : 'Description'}
                />
              </div>

              {addKind === 'kpi' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#556658] mb-1">
                      {isAr ? 'المؤشر' : 'Métrique'}
                    </label>
                    <select
                      className="soft-input"
                      value={newMetric}
                      onChange={(e) => setNewMetric(e.target.value as KpiMetricKey)}
                    >
                      {KPI_METRIC_OPTIONS.map((m) => (
                        <option key={m.key} value={m.key}>
                          {isAr ? m.ar : m.fr}
                        </option>
                      ))}
                    </select>
                  </div>
                  {newMetric === 'custom' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#556658] mb-1">
                        {isAr ? 'القيمة اليدوية' : 'Valeur'}
                      </label>
                      <input
                        className="soft-input font-mono"
                        value={newCustomVal}
                        onChange={(e) => setNewCustomVal(e.target.value)}
                        placeholder="420"
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#556658] mb-1">
                      {isAr ? 'نوع الرسم والبيانات' : 'Source'}
                    </label>
                    <select
                      className="soft-input"
                      value={newSource}
                      onChange={(e) => {
                        const s = e.target.value as ChartSourceKey;
                        const meta = CHART_SOURCE_OPTIONS.find((x) => x.key === s);
                        setNewSource(s);
                        setNewStyle(meta?.defaultStyle || 'bar');
                      }}
                    >
                      {CHART_SOURCE_OPTIONS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {isAr ? s.ar : s.fr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#556658] mb-1">
                      {isAr ? 'العرض' : 'Largeur'}
                    </label>
                    <select
                      className="soft-input"
                      value={newSpan}
                      onChange={(e) => setNewSpan(e.target.value as 'half' | 'full')}
                    >
                      <option value="half">{isAr ? 'نصف عرض' : 'Demi-largeur'}</option>
                      <option value="full">{isAr ? 'عرض كامل' : 'Pleine largeur'}</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-2">
                {isAr ? 'اختر أيقونة الخانة' : 'Icône'}
              </label>
              <IconPickerGrid value={newIcon} onChange={setNewIcon} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-2">
                {isAr ? 'لون ناعم' : 'Couleur douce'}
              </label>
              <div className="flex flex-wrap gap-2">
                {TONE_KEYS.map((tone) => {
                  const st = TONE_STYLES[tone];
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setNewTone(tone)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2 cursor-pointer ${
                        newTone === tone ? 'ring-2 ring-[#1e4d2b] bg-white' : 'bg-white/55'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: st.swatch }}
                      />
                      <span>{isAr ? st.labelAr : st.labelFr}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#172319]/10">
              <button type="button" onClick={() => setAddOpen(false)} className="soft-btn">
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="button" onClick={handleAddCard} className="soft-btn-primary">
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة الآن' : 'Ajouter'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
