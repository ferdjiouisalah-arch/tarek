import React, { useMemo, useState } from 'react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Baby,
  Building2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  FileDown,
  FileSpreadsheet,
  Heart,
  LogIn,
  LogOut,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AbsenceRecord,
  AttendanceCode,
  AwardRecord,
  ContractRecord,
  Employee,
  HrisDB,
  Lang,
  MissionRecord,
  Site,
  SiteType,
  UserAccount,
} from '../types';
import {
  ATTENDANCE_CODES,
  DAYS_16_15,
  SITE_TYPE_LABELS,
  applyDateRangeToAttendance,
  daysUntilDate,
  getMedalLabel,
  getNextDayIso,
  triggerDownload,
  yearsBetween,
} from '../data/defaults';
import {
  AbsenceOfficialSheet,
  MissionOfficialSheet,
  OfficialSheetToolbar,
  downloadAbsenceWord,
  downloadMissionWord,
  useOfficialLogo,
} from './OfficialDocuments';

type NotifyFn = (text: string, type?: 'success' | 'error' | 'info') => void;

interface CommonProps {
  db: HrisDB;
  employees: Employee[];
  currentUser: UserAccount;
  lang: Lang;
  onUpdateDb: (updater: (draft: HrisDB) => void, auditMsg?: string) => void;
  onNotify: NotifyFn;
}

/* ==================== SITES MODULE ==================== */
export function SitesModule({ db, currentUser, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const [name, setName] = useState('');
  const [type, setType] = useState<SiteType>('service');

  // Quick add worker to a specific site
  const [addWorkerSite, setAddWorkerSite] = useState<Site | null>(null);
  const [wMat, setWMat] = useState('');
  const [wName, setWName] = useState('');
  const [wRole, setWRole] = useState('');
  const [wGender, setWGender] = useState<'male' | 'female'>('male');
  const [wMarital, setWMarital] = useState<'married' | 'single'>('married');
  const [wChildren, setWChildren] = useState(0);

  // Swap / Transfer modal for a site
  const [swapSite, setSwapSite] = useState<Site | null>(null);
  const [editSiteName, setEditSiteName] = useState('');
  const [editSiteType, setEditSiteType] = useState<SiteType>('unit');
  const [swapWithId, setSwapWithId] = useState('');
  const [transferEmpId, setTransferEmpId] = useState('');
  const [transferTargetSite, setTransferTargetSite] = useState('');

  const totalEmps = db.employees.length;

  const typeStats = useMemo(() => {
    const types: SiteType[] = ['complex', 'unit', 'center', 'station', 'service', 'pos'];
    return types.map((t) => {
      const sitesOfType = db.sites.filter((s) => s.type === t || (t === 'unit' && s.type === 'site'));
      const names = new Set(sitesOfType.map((s) => s.name));
      const count = db.employees.filter((e) => names.has(e.site)).length;
      const pct = totalEmps > 0 ? Math.round((count / totalEmps) * 1000) / 10 : 0;
      return {
        type: t,
        label: isAr ? SITE_TYPE_LABELS[t].ar : SITE_TYPE_LABELS[t].fr,
        sitesCount: sitesOfType.length,
        empCount: count,
        pct,
      };
    });
  }, [db.sites, db.employees, totalEmps, isAr]);

  const handleAdd = () => {
    const clean = name.trim();
    if (!clean) {
      onNotify(isAr ? 'أدخل اسم الموقع أو المصلحة' : 'Entrez un nom de site', 'error');
      return;
    }
    if (db.sites.some((s) => s.name === clean)) {
      onNotify(isAr ? 'الموقع مسجل مسبقاً' : 'Ce site existe déjà', 'info');
      return;
    }
    onUpdateDb((draft) => {
      draft.sites.push({ id: `s_${Date.now()}`, name: clean, type });
    }, `إضافة موقع/مصلحة: ${clean}`);
    setName('');
    onNotify(isAr ? 'تمت إضافة الموقع وحفظه آلياً' : 'Site ajouté et sauvegardé', 'success');
  };

  const handleRemove = (id: string, siteName: string) => {
    if (currentUser.role !== 'admin') {
      onNotify(isAr ? 'هذا الإجراء للمدير فقط' : 'Action réservée à l’administrateur', 'error');
      return;
    }
    onUpdateDb((draft) => {
      draft.sites = draft.sites.filter((s) => s.id !== id);
    }, `حذف موقع/مصلحة: ${siteName}`);
    onNotify(isAr ? 'تم حذف الموقع وحفظه آلياً' : 'Site supprimé', 'info');
  };

  const moveSiteOrder = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= db.sites.length) return;
    onUpdateDb((draft) => {
      const tmp = draft.sites[idx];
      draft.sites[idx] = draft.sites[target];
      draft.sites[target] = tmp;
    }, 'تبديل ترتيب المواقع');
    onNotify(isAr ? 'تم تبديل الترتيب والحفظ آلياً' : 'Ordre permuté', 'success');
  };

  const openSwapModal = (site: Site) => {
    setSwapSite(site);
    setEditSiteName(site.name);
    setEditSiteType(site.type);
    setSwapWithId('');
    const empHere = db.employees.find((e) => e.site === site.name);
    setTransferEmpId(empHere?.id || '');
    setTransferTargetSite(db.sites.find((s) => s.id !== site.id)?.name || '');
  };

  const saveSwapModal = () => {
    if (!swapSite) return;
    const oldName = swapSite.name;
    const newName = editSiteName.trim() || oldName;

    onUpdateDb((draft) => {
      const target = draft.sites.find((s) => s.id === swapSite.id);
      if (target) {
        target.name = newName;
        target.type = editSiteType;
      }
      if (newName !== oldName) {
        draft.employees.forEach((e) => {
          if (e.site === oldName) e.site = newName;
        });
      }
      if (swapWithId && swapWithId !== swapSite.id) {
        const idxA = draft.sites.findIndex((s) => s.id === swapSite.id);
        const idxB = draft.sites.findIndex((s) => s.id === swapWithId);
        if (idxA !== -1 && idxB !== -1) {
          const tmp = draft.sites[idxA];
          draft.sites[idxA] = draft.sites[idxB];
          draft.sites[idxB] = tmp;
        }
      }
    }, `تبديل/تحديث موقع: ${newName}`);
    setSwapSite(null);
    onNotify(isAr ? 'تم التبديل والتحديث والحفظ آلياً' : 'Modifications sauvegardées', 'success');
  };

  const handleTransferWorker = () => {
    if (!transferEmpId || !transferTargetSite) return;
    onUpdateDb((draft) => {
      const emp = draft.employees.find((e) => e.id === transferEmpId);
      if (emp) emp.site = transferTargetSite;
    }, `تحويل عامل إلى ${transferTargetSite}`);
    onNotify(isAr ? `تم نقل العامل إلى ${transferTargetSite} وحفظه آلياً` : 'Employé transféré', 'success');
    const nextHere = db.employees.find((e) => e.id !== transferEmpId && e.site === swapSite?.name);
    setTransferEmpId(nextHere?.id || '');
  };

  const handleAddWorkerToSite = () => {
    if (!addWorkerSite || !wName.trim()) {
      onNotify(isAr ? 'أدخل اسم العامل أولاً' : 'Entrez le nom de l’employé', 'error');
      return;
    }
    const emp: Employee = {
      id: `e_${Date.now()}`,
      mat: wMat.trim() || String(1000 + db.employees.length + 1),
      name: wName.trim(),
      site: addWorkerSite.name,
      role: wRole.trim() || (isAr ? 'عون' : 'Agent'),
      ccp: '',
      phone: '',
      hire: new Date().toISOString().slice(0, 10),
      birth: '1988-01-01',
      gender: wGender,
      maritalStatus: wMarital,
      childrenCount: wMarital === 'single' ? 0 : Math.max(0, Number(wChildren) || 0),
      notes: [],
      certs: [],
    };
    onUpdateDb((draft) => {
      draft.employees.push(emp);
    }, `إضافة عامل (${emp.name}) إلى ${addWorkerSite.name}`);
    setWMat('');
    setWName('');
    setWRole('');
    setWChildren(0);
    setAddWorkerSite(null);
    onNotify(isAr ? `تمت إضافة ${emp.name} إلى ${addWorkerSite.name} وحفظه آلياً` : 'Employé ajouté', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Overall Percentage & Per-Type Breakdown */}
      <div className="soft-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#172319]">
              {isAr ? 'النسبة المئوية الإجمالية وتوزيع الهيكل' : 'Répartition globale de la structure'}
            </h3>
            <p className="text-xs text-[#5d6e60] mt-0.5">
              {isAr
                ? `إجمالي العمال المسجلين: ${totalEmps} عامل · النسبة الإجمالية: 100%`
                : `Effectif total : ${totalEmps} employés · Total : 100%`}
            </p>
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#1e4d2b]">
            {totalEmps > 0 ? '100%' : '0%'}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {typeStats.map((st) => (
            <div key={st.type} className="soft-inset rounded-2xl p-3 space-y-1.5">
              <div className="text-xs font-semibold text-[#3f5143] truncate">{st.label}</div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="font-mono text-lg font-bold tabular-nums text-[#1e4d2b]">
                  {st.pct}%
                </span>
                <span className="font-mono text-[11px] text-[#607163] tabular-nums">
                  {st.empCount} {isAr ? 'عامل' : 'emp.'}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1e4d2b] transition-all duration-300"
                  style={{ width: `${Math.min(100, st.pct)}%` }}
                />
              </div>
              <div className="text-[10px] text-[#6d7d70]">
                {st.sitesCount} {isAr ? 'موقع' : 'sites'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Site Form */}
      <div className="soft-surface rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#172319] mb-4 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#1e4d2b]" />
          <span>{isAr ? 'إضافة موقع أو مصلحة إدارية' : 'Ajouter un site ou service'}</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'اسم الموقع أو المصلحة' : 'Nom'}
            </label>
            <input
              className="soft-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isAr ? 'مثال: مصلحة الأرشيف' : 'Ex : Service Archives'}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'النوع' : 'Type'}
            </label>
            <select
              className="soft-input"
              value={type}
              onChange={(e) => setType(e.target.value as SiteType)}
            >
              {(['service', 'complex', 'unit', 'center', 'station', 'pos'] as SiteType[]).map((t) => (
                <option key={t} value={t}>
                  {isAr ? SITE_TYPE_LABELS[t].ar : SITE_TYPE_LABELS[t].fr}
                </option>
              ))}
            </select>
          </div>
          <div>
            <button type="button" onClick={handleAdd} className="soft-btn-primary w-full md:w-auto">
              <Plus className="w-4 h-4" />
              <span>{isAr ? 'إضافة الموقع' : 'Ajouter'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sites Table with % share, Swap, Add Worker, Delete */}
      <div className="soft-surface rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2.5 px-3 text-start font-semibold">{isAr ? 'الاسم' : 'Nom'}</th>
              <th className="py-2.5 px-3 text-start font-semibold">{isAr ? 'النوع' : 'Type'}</th>
              <th className="py-2.5 px-3 text-start font-semibold">{isAr ? 'عدد العمال' : 'Effectif'}</th>
              <th className="py-2.5 px-3 text-start font-semibold">{isAr ? 'النسبة المئوية' : '% Global'}</th>
              <th className="py-2.5 px-3 text-end font-semibold">{isAr ? 'إجراءات (تبديل / إضافة عمال / حذف)' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {db.sites.map((s, idx) => {
              const cnt = db.employees.filter((e) => e.site === s.name).length;
              const pct = totalEmps > 0 ? Math.round((cnt / totalEmps) * 1000) / 10 : 0;
              return (
                <tr key={s.id} className="border-b border-[#172319]/6 hover:bg-white/40 transition-colors">
                  <td className="py-2.5 px-3 font-medium text-[#1b2b1e] whitespace-nowrap">{s.name}</td>
                  <td className="py-2.5 px-3 text-xs text-[#556658] whitespace-nowrap">
                    {isAr ? SITE_TYPE_LABELS[s.type]?.ar || s.type : SITE_TYPE_LABELS[s.type]?.fr || s.type}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#1e4d2b] font-semibold">
                    {cnt}
                  </td>
                  <td className="py-2.5 px-3 min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#172319] w-11">
                        {pct}%
                      </span>
                      <div className="flex-1 h-2 rounded-full soft-inset overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1e4d2b] transition-all duration-300"
                          style={{ width: `${cnt > 0 ? Math.max(pct, 4) : 0}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSiteOrder(idx, -1)}
                        className="soft-icon-btn disabled:opacity-30"
                        title={isAr ? 'تحريك للأعلى' : 'Monter'}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === db.sites.length - 1}
                        onClick={() => moveSiteOrder(idx, 1)}
                        className="soft-icon-btn disabled:opacity-30"
                        title={isAr ? 'تحريك للأسفل' : 'Descendre'}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openSwapModal(s)}
                        className="soft-btn !py-1.5 !px-2.5 !text-xs"
                        title={isAr ? 'تبديل الموقع أو نقل عمال' : 'Permuter / Transférer'}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تبديل' : 'Permuter'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddWorkerSite(s);
                          setWMat('');
                          setWName('');
                          setWRole('');
                        }}
                        className="soft-btn-amber !py-1.5 !px-2.5 !text-xs"
                        title={isAr ? 'إضافة عامل إلى هذا الموقع' : 'Ajouter un employé'}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{isAr ? 'إضافة عمال' : 'Ajouter'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(s.id, s.name)}
                        className="soft-icon-btn soft-icon-btn-danger"
                        title={isAr ? 'حذف' : 'Supprimer'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Swap / Edit / Transfer Modal */}
      {swapSite && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? `تبديل وإدارة: ${swapSite.name}` : `Permuter : ${swapSite.name}`}
              </h3>
              <button type="button" onClick={() => setSwapSite(null)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'تبديل الاسم' : 'Renommer'}
                </label>
                <input
                  className="soft-input"
                  value={editSiteName}
                  onChange={(e) => setEditSiteName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'النوع' : 'Type'}
                </label>
                <select
                  className="soft-input"
                  value={editSiteType}
                  onChange={(e) => setEditSiteType(e.target.value as SiteType)}
                >
                  {(['service', 'complex', 'unit', 'center', 'station', 'pos'] as SiteType[]).map((t) => (
                    <option key={t} value={t}>
                      {isAr ? SITE_TYPE_LABELS[t].ar : SITE_TYPE_LABELS[t].fr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'تبديل الترتيب مع موقع آخر' : 'Permuter la position avec'}
                </label>
                <select
                  className="soft-input"
                  value={swapWithId}
                  onChange={(e) => setSwapWithId(e.target.value)}
                >
                  <option value="">{isAr ? 'بدون تبديل ترتيب' : 'Aucune permutation'}</option>
                  {db.sites
                    .filter((s) => s.id !== swapSite.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="soft-inset rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-[#1e4d2b]">
                {isAr ? 'تحويل / تبديل عامل من هذا الموقع إلى موقع آخر' : 'Transférer un employé'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  className="soft-input"
                  value={transferEmpId}
                  onChange={(e) => setTransferEmpId(e.target.value)}
                >
                  <option value="">{isAr ? 'اختر عاملاً' : 'Choisir'}</option>
                  {db.employees
                    .filter((e) => e.site === swapSite.name)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.mat})
                      </option>
                    ))}
                </select>
                <select
                  className="soft-input"
                  value={transferTargetSite}
                  onChange={(e) => setTransferTargetSite(e.target.value)}
                >
                  {db.sites
                    .filter((s) => s.id !== swapSite.id)
                    .map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="button"
                disabled={!transferEmpId || !transferTargetSite}
                onClick={handleTransferWorker}
                className="soft-btn !py-1.5 !px-3 !text-xs disabled:opacity-40"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{isAr ? 'نقل العامل الآن (حفظ آلي)' : 'Transférer'}</span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSwapSite(null)} className="soft-btn">
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="button" onClick={saveSwapModal} className="soft-btn-primary">
                {isAr ? 'حفظ التبديل' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Worker to Site Modal */}
      {addWorkerSite && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? `إضافة عامل إلى: ${addWorkerSite.name}` : `Ajouter à : ${addWorkerSite.name}`}
              </h3>
              <button type="button" onClick={() => setAddWorkerSite(null)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'الماتريكول' : 'Matricule'}
                </label>
                <input className="soft-input font-mono" value={wMat} onChange={(e) => setWMat(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'الوظيفة' : 'Poste'}
                </label>
                <input className="soft-input" value={wRole} onChange={(e) => setWRole(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'الاسم واللقب' : 'Nom complet'}
                </label>
                <input className="soft-input" value={wName} onChange={(e) => setWName(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'الجنس' : 'Sexe'}
                </label>
                <select className="soft-input" value={wGender} onChange={(e) => setWGender(e.target.value as 'male' | 'female')}>
                  <option value="male">{isAr ? 'رجل' : 'Homme'}</option>
                  <option value="female">{isAr ? 'امرأة' : 'Femme'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'الحالة الاجتماعية' : 'Situation'}
                </label>
                <select className="soft-input" value={wMarital} onChange={(e) => setWMarital(e.target.value as 'married' | 'single')}>
                  <option value="married">{isAr ? 'متزوج' : 'Marié(e)'}</option>
                  <option value="single">{isAr ? 'أعزب' : 'Célibataire'}</option>
                </select>
              </div>
              {wMarital === 'married' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#556658] mb-1">
                    {isAr ? 'عدد الأطفال' : 'Nombre d’enfants'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="soft-input font-mono"
                    value={wChildren}
                    onChange={(e) => setWChildren(Number(e.target.value))}
                  />
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddWorkerSite(null)} className="soft-btn">
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="button" onClick={handleAddWorkerToSite} className="soft-btn-primary">
                <UserPlus className="w-4 h-4" />
                <span>{isAr ? 'إضافة وحفظ آلي' : 'Ajouter'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== EMPLOYEES MODULE ==================== */
export function EmployeesModule({ db, employees, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const [mat, setMat] = useState('');
  const [name, setName] = useState('');
  const [site, setSite] = useState(db.sites[0]?.name || '');
  const [role, setRole] = useState('');
  const [ccp, setCcp] = useState('');
  const [phone, setPhone] = useState('');
  const [hire, setHire] = useState('2015-01-01');
  const [birth, setBirth] = useState('1982-05-10');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [maritalStatus, setMaritalStatus] = useState<'married' | 'single'>('married');
  const [childrenCount, setChildrenCount] = useState(0);

  const [search, setSearch] = useState('');
  const [filterSite, setFilterSite] = useState('');
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [certInput, setCertInput] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter(
      (e) =>
        (!filterSite || e.site === filterSite) &&
        (!q || [e.name, e.mat, e.ccp, e.role].some((v) => String(v || '').toLowerCase().includes(q))),
    );
  }, [employees, search, filterSite]);

  const activeDossier = db.employees.find((e) => e.id === dossierId) || null;

  const handleAdd = () => {
    if (!name.trim()) {
      onNotify(isAr ? 'يرجى إدخال الاسم واللقب' : 'Veuillez saisir le nom', 'error');
      return;
    }
    const targetSite = site || db.sites[0]?.name || 'مركب عين مليلة';
    const emp: Employee = {
      id: `e_${Date.now()}`,
      mat: mat.trim() || String(1000 + db.employees.length + 1),
      name: name.trim(),
      site: targetSite,
      role: role.trim() || (isAr ? 'عون' : 'Agent'),
      ccp: ccp.trim(),
      phone: phone.trim(),
      hire,
      birth,
      gender,
      maritalStatus,
      childrenCount: maritalStatus === 'single' ? 0 : Math.max(0, Number(childrenCount) || 0),
      notes: [],
      certs: [],
    };
    onUpdateDb((draft) => {
      draft.employees.push(emp);
    }, `إضافة عامل: ${emp.name}`);
    setMat('');
    setName('');
    setRole('');
    setCcp('');
    setPhone('');
    setChildrenCount(0);
    onNotify(isAr ? 'تم إضافة العامل وحفظه آلياً' : 'Employé enregistré', 'success');
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
      let added = 0;
      onUpdateDb((draft) => {
        lines.forEach((line) => {
          const [m, n, s, r, c, p, h, b] = line
            .split(',')
            .map((v) => v?.replace(/^"|"$/g, '').trim() || '');
          if (!n) return;
          const targetSite = s || 'مركب عين مليلة';
          if (!draft.sites.some((st) => st.name === targetSite)) {
            draft.sites.push({ id: `s_${Date.now()}_${Math.random()}`, name: targetSite, type: 'site' });
          }
          draft.employees.push({
            id: `e_${Date.now()}_${Math.random()}`,
            mat: m,
            name: n,
            site: targetSite,
            role: r,
            ccp: c,
            phone: p,
            hire: h || '2020-01-01',
            birth: b || '1985-01-01',
            gender: 'male',
            maritalStatus: 'married',
            childrenCount: 0,
            notes: [],
            certs: [],
          });
          added++;
        });
      }, `استيراد وتوزيع آلي للعمال (${added})`);
      onNotify(
        isAr ? `تم استيراد ${added} عامل وتوزيعهم وحفظهم آلياً` : `${added} employés importés`,
        'success',
      );
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const downloadTemplate = () => {
    const csv =
      '\uFEFFmatricule,name,site,role,ccp,phone,hire,birth\n1020,بن عمر خالد,وحدة سيقوس,تقني,0055667788 22,0555001122,2012-05-01,1984-03-10\n';
    triggerDownload(csv, 'template_employees.csv', 'text/csv;charset=utf-8;');
  };

  const exportCsv = () => {
    const rows = [['matricule', 'name', 'site', 'role', 'ccp', 'phone', 'hire', 'birth', 'gender', 'maritalStatus', 'children']].concat(
      employees.map((emp) => [
        emp.mat,
        emp.name,
        emp.site,
        emp.role,
        emp.ccp,
        emp.phone,
        emp.hire,
        emp.birth,
        emp.gender || 'male',
        emp.maritalStatus || 'married',
        String(emp.childrenCount || 0),
      ]),
    );
    const csv =
      '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    triggerDownload(csv, 'employees_ccls.csv', 'text/csv;charset=utf-8;');
    onNotify(isAr ? 'تم تصدير ملف CSV' : 'CSV exporté', 'success');
  };

  const saveDossier = () => {
    if (!activeDossier) return;
    const n = noteInput.trim();
    const c = certInput.trim();
    if (!n && !c) return;
    onUpdateDb((draft) => {
      const target = draft.employees.find((x) => x.id === activeDossier.id);
      if (!target) return;
      if (n) target.notes.push(n);
      if (c) target.certs.push(c);
    }, `تحديث ملف العامل ${activeDossier.name}`);
    setNoteInput('');
    setCertInput('');
    onNotify(isAr ? 'تم تحديث السيرة الذاتية وحفظها آلياً' : 'Dossier mis à jour', 'success');
  };

  const updateEmpField = (id: string, patch: Partial<Employee>) => {
    onUpdateDb((draft) => {
      const target = draft.employees.find((e) => e.id === id);
      if (!target) return;
      Object.assign(target, patch);
    });
    onNotify(isAr ? 'تم التحديث والحفظ آلياً' : 'Sauvegarde auto', 'success');
  };

  const removeEmployee = (emp: Employee) => {
    onUpdateDb((draft) => {
      draft.employees = draft.employees.filter((x) => x.id !== emp.id);
    }, `حذف العامل: ${emp.name}`);
    if (dossierId === emp.id) setDossierId(null);
    onNotify(isAr ? `تم حذف العامل ${emp.name} وحفظه آلياً` : 'Employé supprimé', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="soft-surface rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#172319] mb-4 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#1e4d2b]" />
          <span>{isAr ? 'إضافة عامل أو استيراد وتوزيع آلي (CSV / Excel)' : 'Ajouter / Importer des employés'}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الماتريكول' : 'Matricule'}
            </label>
            <input className="soft-input font-mono" value={mat} onChange={(e) => setMat(e.target.value)} placeholder="1015" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الاسم واللقب' : 'Nom complet'}
            </label>
            <input className="soft-input" value={name} onChange={(e) => setName(e.target.value)} placeholder={isAr ? 'بن سالم مراد' : 'Nom Prénom'} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الموقع / الوحدة / المركز' : 'Site / Unité'}
            </label>
            <select className="soft-input" value={site} onChange={(e) => setSite(e.target.value)}>
              {db.sites.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الوظيفة' : 'Poste'}
            </label>
            <input className="soft-input" value={role} onChange={(e) => setRole(e.target.value)} placeholder={isAr ? 'تقني / متصرف' : 'Technicien'} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">CCP / RIB</label>
            <input className="soft-input font-mono" value={ccp} onChange={(e) => setCcp(e.target.value)} placeholder="0012345678 99" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الهاتف' : 'Téléphone'}
            </label>
            <input className="soft-input font-mono" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0550000000" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'تاريخ التوظيف' : "Date d'embauche"}
            </label>
            <input className="soft-input font-mono" type="date" value={hire} onChange={(e) => setHire(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'تاريخ الميلاد' : 'Date de naissance'}
            </label>
            <input className="soft-input font-mono" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الجنس' : 'Sexe'}
            </label>
            <select className="soft-input" value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female')}>
              <option value="male">{isAr ? 'رجل' : 'Homme'}</option>
              <option value="female">{isAr ? 'امرأة' : 'Femme'}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الحالة الاجتماعية' : 'Situation'}
            </label>
            <select className="soft-input" value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value as 'married' | 'single')}>
              <option value="married">{isAr ? 'متزوج' : 'Marié(e)'}</option>
              <option value="single">{isAr ? 'أعزب' : 'Célibataire'}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'عدد الأطفال' : "Nombre d'enfants"}
            </label>
            <input
              type="number"
              min={0}
              disabled={maritalStatus === 'single'}
              className="soft-input font-mono disabled:opacity-50"
              value={maritalStatus === 'single' ? 0 : childrenCount}
              onChange={(e) => setChildrenCount(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 mt-4">
          <button type="button" onClick={handleAdd} className="soft-btn-primary">
            <UserPlus className="w-4 h-4" />
            <span>{isAr ? 'إضافة وحفظ العامل' : 'Ajouter'}</span>
          </button>
          <label className="soft-btn cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{isAr ? 'استيراد CSV / Excel' : 'Importer CSV'}</span>
            <input type="file" accept=".csv,.txt" className="hidden" onChange={handleImportCsv} />
          </label>
          <button type="button" onClick={downloadTemplate} className="soft-btn">
            <FileSpreadsheet className="w-4 h-4" />
            <span>{isAr ? 'تحميل نموذج CSV' : 'Modèle CSV'}</span>
          </button>
          <button type="button" onClick={exportCsv} className="soft-btn-amber">
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تصدير العمال CSV' : 'Exporter CSV'}</span>
          </button>
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6d7d70] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              className="soft-input ps-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو الماتريكول أو CCP...' : 'Rechercher...'}
            />
          </div>
          <select className="soft-input" value={filterSite} onChange={(e) => setFilterSite(e.target.value)}>
            <option value="">{isAr ? 'كل المواقع والمصالح' : 'Tous les sites'}</option>
            {db.sites.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">{isAr ? 'الماتريكول' : 'Mat.'}</th>
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">{isAr ? 'الاسم واللقب' : 'Nom'}</th>
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">{isAr ? 'الموقع' : 'Site'}</th>
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">{isAr ? 'الوظيفة' : 'Poste'}</th>
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">{isAr ? 'الجنس / الحالة' : 'État'}</th>
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">CCP / RIB</th>
                <th className="py-2.5 px-3 text-start font-semibold whitespace-nowrap">{isAr ? 'الأقدمية' : 'Anc.'}</th>
                <th className="py-2.5 px-3 text-end font-semibold whitespace-nowrap">{isAr ? 'إجراءات (سيرة / حذف)' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((emp) => (
                <tr key={emp.id} className="border-b border-[#172319]/6 hover:bg-white/40 transition-colors">
                  <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#4b5c4e] whitespace-nowrap">{emp.mat}</td>
                  <td className="py-2.5 px-3 font-semibold text-[#172319] whitespace-nowrap">{emp.name}</td>
                  <td className="py-2.5 px-3 text-xs text-[#445648] whitespace-nowrap">{emp.site}</td>
                  <td className="py-2.5 px-3 text-xs text-[#445648] whitespace-nowrap">{emp.role}</td>
                  <td className="py-2.5 px-3 text-xs text-[#556658] whitespace-nowrap">
                    {emp.gender === 'female' ? (isAr ? 'امرأة' : 'F') : (isAr ? 'رجل' : 'H')}
                    {' · '}
                    {emp.maritalStatus === 'single' ? (isAr ? 'أعزب' : 'Cél.') : (isAr ? 'متزوج' : 'Mar.')}
                    {(emp.childrenCount || 0) > 0 && ` (${emp.childrenCount})`}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-[#4b5c4e] whitespace-nowrap">{emp.ccp}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-xs font-semibold text-[#1e4d2b] whitespace-nowrap">
                    {yearsBetween(emp.hire)} {isAr ? 'سنة' : 'ans'}
                  </td>
                  <td className="py-2.5 px-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDossierId(emp.id)}
                        className="soft-btn !py-1.5 !px-3 !text-xs"
                      >
                        {isAr ? 'السيرة' : 'Dossier'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeEmployee(emp)}
                        className="soft-btn-danger !py-1.5 !px-2.5 !text-xs"
                        title={isAr ? 'حذف عامل' : 'Supprimer'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حذف' : 'Suppr.'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-[#607163]">
                    {isAr ? 'لا توجد نتائج مطابقة للبحث' : 'Aucun résultat'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activeDossier && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? 'السيرة الذاتية' : 'Dossier employé'} — {activeDossier.name} ({activeDossier.mat})
              </h3>
              <button type="button" onClick={() => setDossierId(null)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#3b4c3e] soft-inset rounded-2xl p-4">
              <div><strong>{isAr ? 'الموقع:' : 'Site :'}</strong> {activeDossier.site}</div>
              <div><strong>{isAr ? 'الوظيفة:' : 'Poste :'}</strong> {activeDossier.role}</div>
              <div><strong>CCP / RIB:</strong> <span className="font-mono">{activeDossier.ccp}</span></div>
              <div><strong>{isAr ? 'الهاتف:' : 'Tél :'}</strong> <span className="font-mono">{activeDossier.phone}</span></div>
              <div><strong>{isAr ? 'التوظيف:' : 'Embauche :'}</strong> <span className="font-mono">{activeDossier.hire}</span></div>
              <div><strong>{isAr ? 'الأقدمية:' : 'Ancienneté :'}</strong> <span className="font-mono">{yearsBetween(activeDossier.hire)}</span></div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#556658] mb-1">{isAr ? 'الجنس' : 'Sexe'}</label>
                <select
                  className="soft-input !py-1.5 text-xs"
                  value={activeDossier.gender || 'male'}
                  onChange={(e) => updateEmpField(activeDossier.id, { gender: e.target.value as 'male' | 'female' })}
                >
                  <option value="male">{isAr ? 'رجل' : 'Homme'}</option>
                  <option value="female">{isAr ? 'امرأة' : 'Femme'}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556658] mb-1">{isAr ? 'الحالة' : 'Situation'}</label>
                <select
                  className="soft-input !py-1.5 text-xs"
                  value={activeDossier.maritalStatus || 'married'}
                  onChange={(e) => {
                    const m = e.target.value as 'married' | 'single';
                    updateEmpField(activeDossier.id, {
                      maritalStatus: m,
                      childrenCount: m === 'single' ? 0 : activeDossier.childrenCount || 0,
                    });
                  }}
                >
                  <option value="married">{isAr ? 'متزوج' : 'Marié(e)'}</option>
                  <option value="single">{isAr ? 'أعزب' : 'Célibataire'}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556658] mb-1">{isAr ? 'عدد الأطفال' : 'Enfants'}</label>
                <input
                  type="number"
                  min={0}
                  disabled={activeDossier.maritalStatus === 'single'}
                  className="soft-input !py-1.5 text-xs font-mono disabled:opacity-50"
                  value={activeDossier.childrenCount || 0}
                  onChange={(e) => updateEmpField(activeDossier.id, { childrenCount: Math.max(0, Number(e.target.value) || 0) })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#1e4d2b]">
                {isAr ? 'إضافة إنذار / ملاحظة أو شهادة تكوين' : 'Ajouter note ou certificat'}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  className="soft-input"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={isAr ? 'إنذار أو ترقية أو ملاحظة...' : 'Note / promotion...'}
                />
                <input
                  className="soft-input"
                  value={certInput}
                  onChange={(e) => setCertInput(e.target.value)}
                  placeholder={isAr ? 'شهادة تكوين...' : 'Certificat...'}
                />
              </div>
              <button type="button" onClick={saveDossier} className="soft-btn-primary">
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'حفظ في الملف' : 'Ajouter au dossier'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="soft-inset rounded-xl p-3">
                <div className="font-semibold text-[#172319] mb-1.5">{isAr ? 'الملاحظات والإنذارات' : 'Notes'}</div>
                {(activeDossier.notes || []).length === 0 ? (
                  <p className="text-[#728275]">{isAr ? 'لا توجد ملاحظات' : 'Aucune note'}</p>
                ) : (
                  <ul className="space-y-1 list-disc list-inside text-[#314234]">
                    {activeDossier.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="soft-inset rounded-xl p-3">
                <div className="font-semibold text-[#172319] mb-1.5">{isAr ? 'الشهادات والتكوين' : 'Certificats'}</div>
                {(activeDossier.certs || []).length === 0 ? (
                  <p className="text-[#728275]">{isAr ? 'لا توجد شهادات' : 'Aucun certificat'}</p>
                ) : (
                  <ul className="space-y-1 list-disc list-inside text-[#314234]">
                    {activeDossier.certs.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== DEMOGRAPHICS / SOCIAL STATS MODULE ==================== */
export function DemographicsModule({ employees, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';

  const stats = useMemo(() => {
    const total = employees.length;
    const males = employees.filter((e) => (e.gender || 'male') === 'male').length;
    const females = employees.filter((e) => e.gender === 'female').length;
    const married = employees.filter((e) => (e.maritalStatus || 'married') === 'married').length;
    const single = employees.filter((e) => e.maritalStatus === 'single').length;
    const children = employees.reduce((sum, e) => sum + (e.childrenCount || 0), 0);
    const pct = (val: number) => (total > 0 ? Math.round((val / total) * 1000) / 10 : 0);

    return {
      total,
      males,
      females,
      malePct: pct(males),
      femalePct: pct(females),
      married,
      single,
      marriedPct: pct(married),
      singlePct: pct(single),
      children,
    };
  }, [employees]);

  const genderChart = [
    { name: isAr ? 'رجال' : 'Hommes', value: stats.males, color: '#1e4d2b' },
    { name: isAr ? 'نساء' : 'Femmes', value: stats.females, color: '#b8821c' },
  ].filter((x) => x.value > 0);

  const maritalChart = [
    { name: isAr ? 'متزوج' : 'Marié(e)', value: stats.married, color: '#2b7a78' },
    { name: isAr ? 'أعزب' : 'Célibataire', value: stats.single, color: '#3b6d94' },
  ].filter((x) => x.value > 0);

  const updateEmp = (id: string, patch: Partial<Employee>) => {
    onUpdateDb((draft) => {
      const target = draft.employees.find((e) => e.id === id);
      if (!target) return;
      Object.assign(target, patch);
    });
    onNotify(isAr ? 'تم التعديل والحفظ آلياً' : 'Sauvegardé automatiquement', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172319]">
          {isAr ? 'الإحصائيات الاجتماعية للعمال' : 'Données sociales des employés'}
        </h2>
        <p className="text-xs text-[#5d6e60] mt-0.5">
          {isAr
            ? 'عدد الرجال والنساء، المتزوجين والعزاب، وإجمالي عدد الأطفال — مع تعديل وحفظ آلي فوري'
            : 'Hommes / Femmes, Mariés / Célibataires, et nombre total d’enfants'}
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="soft-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#556658]">
            <span>{isAr ? 'العمال (رجال)' : 'Hommes'}</span>
            <Users className="w-4 h-4 text-[#1e4d2b]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#1e4d2b]">{stats.males}</div>
          <div className="text-xs font-mono text-[#607163] tabular-nums">{stats.malePct}%</div>
        </div>
        <div className="soft-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#556658]">
            <span>{isAr ? 'العاملات (نساء)' : 'Femmes'}</span>
            <Users className="w-4 h-4 text-[#b8821c]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#966510]">{stats.females}</div>
          <div className="text-xs font-mono text-[#607163] tabular-nums">{stats.femalePct}%</div>
        </div>
        <div className="soft-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#556658]">
            <span>{isAr ? 'المتزوجون' : 'Mariés'}</span>
            <Heart className="w-4 h-4 text-[#2b7a78]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#1e605d]">{stats.married}</div>
          <div className="text-xs font-mono text-[#607163] tabular-nums">{stats.marriedPct}%</div>
        </div>
        <div className="soft-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#556658]">
            <span>{isAr ? 'العزاب' : 'Célibataires'}</span>
            <Users className="w-4 h-4 text-[#3b6d94]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#28567a]">{stats.single}</div>
          <div className="text-xs font-mono text-[#607163] tabular-nums">{stats.singlePct}%</div>
        </div>
        <div className="soft-surface rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#556658]">
            <span>{isAr ? 'إجمالي الأطفال' : 'Total enfants'}</span>
            <Baby className="w-4 h-4 text-[#1e4d2b]" />
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#172319]">{stats.children}</div>
          <div className="text-xs text-[#607163]">
            {isAr ? 'لكل العمال المسجلين' : 'Pour tous les employés'}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="soft-surface rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#172319] mb-3">
            {isAr ? 'توزيع الرجال والنساء' : 'Répartition Hommes / Femmes'}
          </h3>
          <div className="h-[240px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={genderChart} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={4}>
                  {genderChart.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="soft-surface rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#172319] mb-3">
            {isAr ? 'توزيع المتزوجين والعزاب' : 'Répartition Mariés / Célibataires'}
          </h3>
          <div className="h-[240px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={maritalChart} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={4}>
                  {maritalChart.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Inline Editable Social Records Table */}
      <div className="soft-surface rounded-2xl p-5 overflow-x-auto space-y-3">
        <h3 className="text-sm font-bold text-[#172319]">
          {isAr ? 'تعديل الحالة الاجتماعية وعدد الأطفال لكل عامل (حفظ آلي)' : 'Édition directe (sauvegarde auto)'}
        </h3>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2.5 px-3 text-start">{isAr ? 'العامل' : 'Employé'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'الموقع' : 'Site'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'الجنس' : 'Sexe'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'الحالة الاجتماعية' : 'Situation'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'عدد الأطفال' : 'Enfants'}</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((e) => {
              const g = e.gender || 'male';
              const m = e.maritalStatus || 'married';
              const ch = e.childrenCount || 0;
              return (
                <tr key={e.id} className="border-b border-[#172319]/6 hover:bg-white/40">
                  <td className="py-2 px-3 font-medium whitespace-nowrap">{e.name}</td>
                  <td className="py-2 px-3 text-xs text-[#556658] whitespace-nowrap">{e.site}</td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => updateEmp(e.id, { gender: g === 'male' ? 'female' : 'male' })}
                      className="soft-btn !py-1 !px-3 !text-xs"
                    >
                      {g === 'male' ? (isAr ? 'رجل' : 'Homme') : (isAr ? 'امرأة' : 'Femme')}
                    </button>
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        const next = m === 'married' ? 'single' : 'married';
                        updateEmp(e.id, {
                          maritalStatus: next,
                          childrenCount: next === 'single' ? 0 : ch,
                        });
                      }}
                      className="soft-btn !py-1 !px-3 !text-xs"
                    >
                      {m === 'married' ? (isAr ? 'متزوج' : 'Marié(e)') : (isAr ? 'أعزب' : 'Célibataire')}
                    </button>
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={m === 'single' || ch <= 0}
                        onClick={() => updateEmp(e.id, { childrenCount: Math.max(0, ch - 1) })}
                        className="soft-icon-btn !w-7 !h-7 disabled:opacity-35"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono font-bold tabular-nums w-6 text-center">{ch}</span>
                      <button
                        type="button"
                        disabled={m === 'single'}
                        onClick={() => updateEmp(e.id, { childrenCount: ch + 1 })}
                        className="soft-icon-btn !w-7 !h-7 disabled:opacity-35"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== SERVICES MODULE (المصالح الإدارية) ==================== */
export function ServicesModule({ db, currentUser, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const [newName, setNewName] = useState('');
  const [editingService, setEditingService] = useState<Site | null>(null);
  const [editName, setEditName] = useState('');
  const [swapWithId, setSwapWithId] = useState('');
  const [transferEmpId, setTransferEmpId] = useState('');
  const [transferTarget, setTransferTarget] = useState('');

  const services = useMemo(
    () => db.sites.filter((s) => s.type === 'service' || s.name.includes('مصلحة')),
    [db.sites],
  );

  const totalEmps = db.employees.length;
  const totalServiceEmps = useMemo(() => {
    const names = new Set(services.map((s) => s.name));
    return db.employees.filter((e) => names.has(e.site)).length;
  }, [services, db.employees]);

  const handleAdd = () => {
    const clean = newName.trim();
    if (!clean) {
      onNotify(isAr ? 'أدخل اسم المصلحة' : 'Entrez le nom du service', 'error');
      return;
    }
    if (db.sites.some((s) => s.name === clean)) {
      onNotify(isAr ? 'المصلحة موجودة مسبقاً' : 'Ce service existe déjà', 'info');
      return;
    }
    onUpdateDb((draft) => {
      draft.sites.push({ id: `srv_${Date.now()}`, name: clean, type: 'service' });
    }, `إضافة مصلحة: ${clean}`);
    setNewName('');
    onNotify(isAr ? 'تمت إضافة المصلحة وحفظها آلياً' : 'Service ajouté', 'success');
  };

  const handleDelete = (srv: Site) => {
    if (currentUser.role !== 'admin') {
      onNotify(isAr ? 'للمدير الشامل فقط' : 'Administrateur uniquement', 'error');
      return;
    }
    onUpdateDb((draft) => {
      draft.sites = draft.sites.filter((s) => s.id !== srv.id);
    }, `حذف مصلحة: ${srv.name}`);
    onNotify(isAr ? 'تم حذف المصلحة وحفظ التغيير آلياً' : 'Service supprimé', 'info');
  };

  const moveService = (srv: Site, dir: -1 | 1) => {
    const idxInList = services.findIndex((s) => s.id === srv.id);
    const neighbor = services[idxInList + dir];
    if (!neighbor) return;
    onUpdateDb((draft) => {
      const a = draft.sites.findIndex((s) => s.id === srv.id);
      const b = draft.sites.findIndex((s) => s.id === neighbor.id);
      if (a !== -1 && b !== -1) {
        const tmp = draft.sites[a];
        draft.sites[a] = draft.sites[b];
        draft.sites[b] = tmp;
      }
    }, 'تبديل ترتيب المصالح');
    onNotify(isAr ? 'تم تبديل الترتيب والحفظ آلياً' : 'Ordre permuté', 'success');
  };

  const openEdit = (srv: Site) => {
    setEditingService(srv);
    setEditName(srv.name);
    setSwapWithId('');
    const empHere = db.employees.find((e) => e.site === srv.name);
    setTransferEmpId(empHere?.id || '');
    setTransferTarget(services.find((s) => s.id !== srv.id)?.name || db.sites.find((s) => s.id !== srv.id)?.name || '');
  };

  const saveEdit = () => {
    if (!editingService) return;
    const oldName = editingService.name;
    const nextName = editName.trim() || oldName;
    onUpdateDb((draft) => {
      const target = draft.sites.find((s) => s.id === editingService.id);
      if (target) {
        target.name = nextName;
        target.type = 'service';
      }
      if (nextName !== oldName) {
        draft.employees.forEach((e) => {
          if (e.site === oldName) e.site = nextName;
        });
      }
      if (swapWithId && swapWithId !== editingService.id) {
        const a = draft.sites.findIndex((s) => s.id === editingService.id);
        const b = draft.sites.findIndex((s) => s.id === swapWithId);
        if (a !== -1 && b !== -1) {
          const tmp = draft.sites[a];
          draft.sites[a] = draft.sites[b];
          draft.sites[b] = tmp;
        }
      }
    }, `تبديل/تحديث مصلحة: ${nextName}`);
    setEditingService(null);
    onNotify(isAr ? 'تم تبديل المصلحة وحفظ التغييرات آلياً' : 'Service mis à jour', 'success');
  };

  const handleTransfer = () => {
    if (!transferEmpId || !transferTarget) return;
    onUpdateDb((draft) => {
      const emp = draft.employees.find((e) => e.id === transferEmpId);
      if (emp) emp.site = transferTarget;
    }, `تحويل عامل إلى ${transferTarget}`);
    onNotify(isAr ? `تم نقل العامل إلى ${transferTarget} وحفظه آلياً` : 'Employé transféré', 'success');
    setTransferEmpId('');
  };

  const serviceSharePct = totalEmps > 0 ? Math.round((totalServiceEmps / totalEmps) * 1000) / 10 : 0;

  return (
    <div className="space-y-5">
      <div className="soft-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172319]">
            {isAr ? 'إدارة المصالح الإدارية' : 'Services administratifs'}
          </h2>
          <p className="text-xs text-[#5d6e60] mt-0.5">
            {isAr
              ? `عدد المصالح: ${services.length} · إجمالي العمال في المصالح: ${totalServiceEmps} (${serviceSharePct}% من الكل)`
              : `${services.length} services · ${totalServiceEmps} employés (${serviceSharePct}%)`}
          </p>
        </div>
        <div className="font-mono text-2xl font-bold tabular-nums text-[#1e4d2b]">
          {serviceSharePct}%
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#172319] mb-4 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#1e4d2b]" />
          <span>{isAr ? 'إضافة مصلحة جديدة' : 'Ajouter un service'}</span>
        </h3>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'اسم المصلحة' : 'Nom du service'}
            </label>
            <input
              className="soft-input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isAr ? 'مثال: مصلحة الوسائل العامة' : 'Ex : Service Moyens Généraux'}
            />
          </div>
          <button type="button" onClick={handleAdd} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة مصلحة' : 'Ajouter'}</span>
          </button>
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2.5 px-3 text-start">{isAr ? 'اسم المصلحة' : 'Service'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'عدد العمال' : 'Effectif'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'النسبة من الكل' : '% Global'}</th>
              <th className="py-2.5 px-3 text-end">{isAr ? 'إجراءات (تبديل / حذف)' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {services.map((srv, idx) => {
              const cnt = db.employees.filter((e) => e.site === srv.name).length;
              const pct = totalEmps > 0 ? Math.round((cnt / totalEmps) * 1000) / 10 : 0;
              return (
                <tr key={srv.id} className="border-b border-[#172319]/6 hover:bg-white/40">
                  <td className="py-2.5 px-3 font-semibold text-[#172319] whitespace-nowrap">{srv.name}</td>
                  <td className="py-2.5 px-3 font-mono font-bold tabular-nums text-[#1e4d2b]">{cnt}</td>
                  <td className="py-2.5 px-3 min-w-[150px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs tabular-nums w-11">{pct}%</span>
                      <div className="flex-1 h-2 rounded-full soft-inset overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#1e4d2b] transition-all duration-300"
                          style={{ width: `${cnt > 0 ? Math.max(pct, 5) : 0}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveService(srv, -1)}
                        className="soft-icon-btn disabled:opacity-30"
                        title={isAr ? 'للأعلى' : 'Monter'}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === services.length - 1}
                        onClick={() => moveService(srv, 1)}
                        className="soft-icon-btn disabled:opacity-30"
                        title={isAr ? 'للأسفل' : 'Descendre'}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(srv)}
                        className="soft-btn !py-1.5 !px-2.5 !text-xs"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تبديل' : 'Permuter'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(srv)}
                        className="soft-btn-danger !py-1.5 !px-2.5 !text-xs"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'حذف' : 'Suppr.'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {services.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-sm text-[#607163]">
                  {isAr ? 'لا توجد مصالح مسجلة حالياً' : 'Aucun service'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editingService && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
          <div className="soft-surface rounded-3xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#172319]">
                {isAr ? `تبديل مصلحة: ${editingService.name}` : `Permuter : ${editingService.name}`}
              </h3>
              <button type="button" onClick={() => setEditingService(null)} className="soft-icon-btn">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'اسم المصلحة' : 'Nom'}
                </label>
                <input className="soft-input" value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1">
                  {isAr ? 'تبديل الموضع مع مصلحة أخرى' : 'Permuter avec'}
                </label>
                <select className="soft-input" value={swapWithId} onChange={(e) => setSwapWithId(e.target.value)}>
                  <option value="">{isAr ? 'بدون تبديل ترتيب' : 'Aucune permutation'}</option>
                  {services
                    .filter((s) => s.id !== editingService.id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="soft-inset rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-[#1e4d2b]">
                {isAr ? 'تحويل عامل من هذه المصلحة إلى أخرى' : 'Transférer un employé'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select className="soft-input" value={transferEmpId} onChange={(e) => setTransferEmpId(e.target.value)}>
                  <option value="">{isAr ? 'اختر عاملاً' : 'Choisir'}</option>
                  {db.employees
                    .filter((e) => e.site === editingService.name)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                </select>
                <select className="soft-input" value={transferTarget} onChange={(e) => setTransferTarget(e.target.value)}>
                  {db.sites
                    .filter((s) => s.id !== editingService.id)
                    .map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="button"
                disabled={!transferEmpId || !transferTarget}
                onClick={handleTransfer}
                className="soft-btn !py-1.5 !px-3 !text-xs disabled:opacity-40"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>{isAr ? 'تحويل العامل الآن' : 'Transférer'}</span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingService(null)} className="soft-btn">
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="button" onClick={saveEdit} className="soft-btn-primary">
                {isAr ? 'حفظ التبديل' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== ATTENDANCE MODULE ==================== */
type AttCategory = 'all' | 'unit' | 'center' | 'complex' | 'station' | 'pos' | 'service';

export function AttendanceModule({
  db,
  employees,
  lang,
  activeMonth,
  onChangeMonth,
  onUpdateDb,
  onNotify,
}: CommonProps & { activeMonth: string; onChangeMonth: (m: string) => void }) {
  const isAr = lang === 'ar';
  const [brush, setBrush] = useState<AttendanceCode>('P');
  const [category, setCategory] = useState<AttCategory>('all');
  const [siteFilter, setSiteFilter] = useState('');

  const CATEGORIES: { id: AttCategory; ar: string; fr: string }[] = [
    { id: 'all', ar: 'الكل', fr: 'Tous' },
    { id: 'unit', ar: 'الوحدات', fr: 'Unités' },
    { id: 'center', ar: 'المراكز', fr: 'Centres' },
    { id: 'complex', ar: 'المركب', fr: 'Complexe' },
    { id: 'station', ar: 'محطة البذور', fr: 'Station semences' },
    { id: 'pos', ar: 'نقطة البيع', fr: 'Point de vente' },
    { id: 'service', ar: 'المصالح', fr: 'Services' },
  ];

  const matchingSites = useMemo(() => {
    if (category === 'all') return db.sites;
    return db.sites.filter((s) => {
      if (category === 'unit') return s.type === 'unit' || s.name.includes('وحدة');
      if (category === 'center') return s.type === 'center' || s.name.includes('مركز');
      if (category === 'complex') return s.type === 'complex' || s.name.includes('مركب');
      if (category === 'station') return s.type === 'station' || s.name.includes('محطة');
      if (category === 'pos') return s.type === 'pos' || s.name.includes('نقطة');
      if (category === 'service') return s.type === 'service' || s.name.includes('مصلحة');
      return true;
    });
  }, [db.sites, category]);

  const filteredEmployees = useMemo(() => {
    const allowedSiteNames = new Set(matchingSites.map((s) => s.name));
    return employees.filter((e) => {
      if (category !== 'all' && !allowedSiteNames.has(e.site)) return false;
      if (siteFilter && e.site !== siteFilter) return false;
      return true;
    });
  }, [employees, matchingSites, category, siteFilter]);

  // Alert 1: Workers with > 2 unexcused absences (A) in the active cycle
  const absenceAlerts = useMemo(() => {
    return employees
      .map((emp) => {
        const row = db.attendance[`${activeMonth}_${emp.id}`] || DAYS_16_15.map(() => 'P' as AttendanceCode);
        const aDays = row.filter((v) => v === 'A').length;
        return { emp, aDays };
      })
      .filter((x) => x.aDays > 2)
      .sort((a, b) => b.aDays - a.aDays);
  }, [employees, db.attendance, activeMonth]);

  const absenceAlertEmpIds = useMemo(() => new Set(absenceAlerts.map((x) => x.emp.id)), [absenceAlerts]);

  // Alert 2: Workers returning from leave (CA / CM / CE / MAT) within 1 day (return date = to + 1)
  const returnAlerts = useMemo(() => {
    return db.absences
      .filter((rec) => rec.code === 'CA' || rec.code === 'CM' || rec.code === 'CE' || rec.code === 'MAT')
      .map((rec) => {
        const returnDate = getNextDayIso(rec.to);
        const daysLeft = daysUntilDate(returnDate);
        return { rec, returnDate, daysLeft };
      })
      .filter((item) => item.daysLeft !== null && item.daysLeft >= 0 && item.daysLeft <= 1)
      .sort((a, b) => (a.daysLeft ?? 99) - (b.daysLeft ?? 99));
  }, [db.absences]);

  const setCell = (empId: string, dayIdx: number) => {
    const key = `${activeMonth}_${empId}`;
    onUpdateDb((draft) => {
      if (!draft.attendance[key]) {
        draft.attendance[key] = DAYS_16_15.map(() => 'P' as AttendanceCode);
      }
      draft.attendance[key][dayIdx] = brush;
    });
  };

  const exportCsv = () => {
    const rows = [['name', 'site', ...DAYS_16_15.map(String)]];
    filteredEmployees.forEach((emp) => {
      const arr = db.attendance[`${activeMonth}_${emp.id}`] || DAYS_16_15.map(() => 'P');
      rows.push([emp.name, emp.site, ...arr]);
    });
    triggerDownload(
      '\uFEFF' + rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n'),
      `attendance_${activeMonth}.csv`,
      'text/csv;charset=utf-8;',
    );
    onNotify(isAr ? 'تم تصدير جدول الحضور CSV' : 'Présence exportée en CSV', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Alert Banners: Absences > 2 days & Return from Leave (1 day before) */}
      {(absenceAlerts.length > 0 || returnAlerts.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {absenceAlerts.length > 0 && (
            <div className="rounded-2xl p-4 bg-[#f8eaea] border border-[#b43232]/30 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#882020]">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#b43232]" />
                <span>
                  {isAr
                    ? `تنبيه غيابات فوق يومين (${absenceAlerts.length})`
                    : `Alerte absences > 2 jours (${absenceAlerts.length})`}
                </span>
              </div>
              <ul className="space-y-1 text-xs text-[#691c1c] ps-6 list-disc">
                {absenceAlerts.map(({ emp, aDays }) => (
                  <li key={emp.id}>
                    <strong>{emp.name}</strong> · {emp.site} —{' '}
                    <span className="font-mono font-bold">
                      {aDays} {isAr ? 'أيام غياب (A)' : 'jours (A)'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {returnAlerts.length > 0 && (
            <div className="rounded-2xl p-4 bg-[#eaf2f8] border border-[#3b6d94]/30 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-[#214b6b]">
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#3b6d94]" />
                <span>
                  {isAr
                    ? `تنبيه دخول العمال من العطلة قبل يوم (${returnAlerts.length})`
                    : `Retour de congé imminent (${returnAlerts.length})`}
                </span>
              </div>
              <ul className="space-y-1 text-xs text-[#1c3d57] ps-6 list-disc">
                {returnAlerts.map(({ rec, returnDate, daysLeft }) => (
                  <li key={rec.id}>
                    <strong>{rec.name}</strong> ({rec.code === 'MAT' ? (isAr ? 'MAT · عطلة ولادة' : 'MAT · Maternité') : rec.code}) · {rec.site} —{' '}
                    <span className="font-mono font-bold">{returnDate}</span>{' '}
                    {daysLeft === 0
                      ? isAr
                        ? '(موعد الدخول اليوم)'
                        : "(reprise aujourd'hui)"
                      : isAr
                      ? '(موعد الدخول غداً — قبل يوم)'
                      : '(reprise demain)'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="soft-surface rounded-2xl p-5 space-y-4">
        {/* Category Filter Bar: الوحدات، المراكز، المركب، محطة البذور، نقطة البيع، المصالح */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl soft-inset">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id);
                    setSiteFilter('');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'bg-[#f8faf8] text-[#1e4d2b] shadow-sm'
                      : 'text-[#546657] hover:text-[#1e4d2b]'
                  }`}
                >
                  {isAr ? cat.ar : cat.fr}
                </button>
              );
            })}
          </div>

          <select
            className="soft-input !w-auto min-w-[200px] !py-2 text-xs"
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            aria-label={isAr ? 'تحديد الموقع' : 'Filtrer par site'}
          >
            <option value="">
              {isAr ? `كل المواقع ضمن الفئة (${matchingSites.length})` : `Tous (${matchingSites.length})`}
            </option>
            {matchingSites.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-1">
                {isAr ? 'الشهر المرجعي' : 'Mois de référence'}
              </label>
              <input
                type="month"
                className="soft-input font-mono"
                value={activeMonth}
                onChange={(e) => onChangeMonth(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#556658] mb-1">
                {isAr ? 'الفرشاة / الرمز السريع' : 'Code actif'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ATTENDANCE_CODES.map((c) => {
                  const active = brush === c.code;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setBrush(c.code)}
                      title={isAr ? c.ar : c.fr}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                        active
                          ? `${c.bgClass} ring-2 ring-[#1e4d2b] scale-[1.03]`
                          : 'bg-white/60 text-[#4c5e50] hover:bg-white'
                      }`}
                    >
                      {c.code}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <button type="button" onClick={exportCsv} className="soft-btn-amber">
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تصدير الحضور CSV' : 'Exporter CSV'}</span>
          </button>
        </div>

        <p className="text-xs text-[#607163]">
          {isAr
            ? `عرض ${filteredEmployees.length} عامل · اختر رمزاً أعلاه ثم انقر على أي يوم (16←15) للتحديث والحفظ الآلي.`
            : `${filteredEmployees.length} employés affichés`}
        </p>

        <div className="overflow-auto max-h-[520px] rounded-2xl soft-inset p-2">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-[#eaeFEA]">
              <tr className="text-[#1e4d2b] border-b border-[#172319]/10">
                <th className="py-2 px-2.5 text-start font-semibold whitespace-nowrap sticky start-0 bg-[#eaeFEA]">
                  {isAr ? 'العامل' : 'Employé'}
                </th>
                <th className="py-2 px-2.5 text-start font-semibold whitespace-nowrap">
                  {isAr ? 'الموقع / المصلحة' : 'Site / Service'}
                </th>
                {DAYS_16_15.map((d) => (
                  <th key={d} className="py-2 px-1 text-center font-mono tabular-nums min-w-[30px]">
                    {d}
                  </th>
                ))}
                <th className="py-2 px-2 text-center font-mono text-[#174d2b]">P</th>
                <th className="py-2 px-2 text-center font-mono text-[#801f1f]">A</th>
                <th className="py-2 px-2 text-center font-mono text-[#6d4a07]">M</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp) => {
                const row = db.attendance[`${activeMonth}_${emp.id}`] || DAYS_16_15.map(() => 'P' as AttendanceCode);
                let pCount = 0;
                let aCount = 0;
                let mCount = 0;
                row.forEach((v) => {
                  if (v === 'P') pCount++;
                  else if (v === 'A') aCount++;
                  else if (v === 'M') mCount++;
                });
                const isOverAbsent = absenceAlertEmpIds.has(emp.id);
                return (
                  <tr
                    key={emp.id}
                    className={`border-b border-[#172319]/6 ${isOverAbsent ? 'bg-[#f8eaea]/60' : ''}`}
                  >
                    <td className="py-1.5 px-2.5 font-medium text-[#1b2b1e] whitespace-nowrap sticky start-0 bg-[#f0f4f0]">
                      {emp.name}
                      {isOverAbsent && (
                        <span
                          className="ms-1.5 text-[10px] font-bold text-[#962626]"
                          title={isAr ? 'تجاوز يومين غياب' : '> 2 j absence'}
                        >
                          (!)
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-[11px] text-[#556658] whitespace-nowrap">
                      {emp.site}
                    </td>
                    {row.map((val, idx) => {
                      const meta = ATTENDANCE_CODES.find((c) => c.code === val) || ATTENDANCE_CODES[0];
                      return (
                        <td key={idx} className="p-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => setCell(emp.id, idx)}
                            className={`w-7 h-7 rounded-lg font-mono text-[10px] font-bold cursor-pointer transition-transform active:scale-90 ${meta.bgClass}`}
                          >
                            {val}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-1.5 px-2 text-center font-mono font-bold tabular-nums text-[#174d2b]">
                      {pCount}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-center font-mono font-bold tabular-nums ${
                        aCount > 2 ? 'text-[#962626] underline' : 'text-[#801f1f]'
                      }`}
                    >
                      {aCount}
                    </td>
                    <td className="py-1.5 px-2 text-center font-mono font-bold tabular-nums text-[#6d4a07]">
                      {mCount}
                    </td>
                  </tr>
                );
              })}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan={36} className="py-8 text-center text-sm text-[#607163]">
                    {isAr ? 'لا يوجد عمال في هذه الفئة أو الموقع' : 'Aucun employé'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ==================== ABSENCE MODULE ==================== */
export function AbsenceModule({ db, employees, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const { logoSrc, isCustom, uploadLogo, resetLogo } = useOfficialLogo();
  const first = employees[0];
  const [empId, setEmpId] = useState(first?.id || '');
  const [name, setName] = useState(first?.name || '');
  const [mat, setMat] = useState(first?.mat || '');
  const [site, setSite] = useState(first?.site || '');
  const [code, setCode] = useState<AttendanceCode>('AJ');
  const [from, setFrom] = useState('2026-12-23');
  const [to, setTo] = useState('2026-12-23');
  const [reason, setReason] = useState('قضاء شأن إداري');
  const [preview, setPreview] = useState<AbsenceRecord | null>(db.absences[0] || null);

  const getRoleForRecord = (rec: AbsenceRecord) =>
    employees.find((e) => (rec.mat && e.mat === rec.mat) || e.name === rec.name)?.role;

  const pickEmployee = (id: string) => {
    setEmpId(id);
    const e = employees.find((x) => x.id === id);
    if (!e) return;
    setName(e.name);
    setMat(e.mat);
    setSite(e.site);
  };

  const handleSave = () => {
    if (!name.trim()) {
      onNotify(isAr ? 'اختر العامل أو أدخل اسمه' : 'Veuillez indiquer l’employé', 'error');
      return;
    }
    const rec: AbsenceRecord = {
      id: `ab_${Date.now()}`,
      name: name.trim(),
      mat: mat.trim(),
      site: site.trim(),
      code,
      from,
      to,
      reason: reason.trim(),
    };
    const matchedEmp = employees.find((e) => e.id === empId || e.name === rec.name);
    let linkedDays = 0;
    onUpdateDb((draft) => {
      draft.absences.unshift(rec);
      if (matchedEmp) {
        linkedDays = applyDateRangeToAttendance(draft, matchedEmp.id, rec.from, rec.to, rec.code);
      }
    }, `إصدار إذن بالغياب: ${rec.name}`);
    setPreview(rec);
    onNotify(
      isAr
        ? `تم حفظ الإذن وربط ${linkedDays} يوم تلقائياً بجدول الحضور (${rec.code})`
        : `Autorisation enregistrée (${linkedDays} j liés)`,
      'success',
    );
  };

  const removeAbsence = (id: string) => {
    onUpdateDb((draft) => {
      draft.absences = draft.absences.filter((a) => a.id !== id);
    }, 'حذف ورقة إذن بالغياب');
    if (preview?.id === id) setPreview(null);
    onNotify(isAr ? 'تم حذف الورقة وحفظ التغيير آلياً' : 'Supprimé', 'info');
  };

  const downloadCsv = () => {
    const rows = [
      ['name', 'mat', 'site', 'code', 'from', 'to', 'reason'],
      ...db.absences.map((r) => [r.name, r.mat, r.site, r.code, r.from, r.to, r.reason]),
    ];
    triggerDownload(
      '\uFEFF' + rows.map((r) => r.map((v) => `"${v || ''}"`).join(',')).join('\n'),
      'absences.csv',
      'text/csv;charset=utf-8;',
    );
  };

  return (
    <div className="space-y-5">
      <div className="soft-surface rounded-2xl p-5 no-print">
        <h3 className="text-base font-bold text-[#172319] mb-4">
          {isAr ? "ورقة الإذن بالغياب (Autorisation d'Absence)" : "Autorisation d'absence"}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'اختيار العامل' : 'Employé'}
            </label>
            <select className="soft-input" value={empId} onChange={(e) => pickEmployee(e.target.value)}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.mat})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الاسم واللقب' : 'Nom'}
            </label>
            <input className="soft-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الماتريكول' : 'Matricule'}
            </label>
            <input className="soft-input font-mono" value={mat} onChange={(e) => setMat(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الموقع' : 'Site'}
            </label>
            <input className="soft-input" value={site} onChange={(e) => setSite(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'الرمز (16←15)' : 'Code'}
            </label>
            <select
              className="soft-input"
              value={code}
              onChange={(e) => {
                const nextCode = e.target.value as AttendanceCode;
                setCode(nextCode);
                if (nextCode === 'MAT') {
                  if (!reason || reason === 'قضاء شأن إداري' || reason === 'عطلة سنوية') {
                    setReason(isAr ? 'عطلة ولادة قانونية (98 يوماً)' : 'Congé de maternité (98 jours)');
                  }
                  const startD = new Date(`${from}T00:00:00`);
                  if (!Number.isNaN(startD.getTime())) {
                    startD.setDate(startD.getDate() + 97);
                    const endIso = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-${String(startD.getDate()).padStart(2, '0')}`;
                    setTo(endIso);
                  }
                }
              }}
            >
              <option value="AJ">{isAr ? 'AJ — غياب مبرر' : 'AJ — Absence justifiée'}</option>
              <option value="CA">{isAr ? 'CA — عطلة سنوية' : 'CA — Congé annuel'}</option>
              <option value="CM">{isAr ? 'CM — عطلة مرضية' : 'CM — Congé maladie'}</option>
              <option value="CE">{isAr ? 'CE — عطلة استثنائية' : 'CE — Congé exceptionnel'}</option>
              <option value="MAT">{isAr ? 'MAT — عطلة ولادة (98 يوماً)' : 'MAT — Congé de maternité (98 j)'}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'من تاريخ' : 'Du'}
            </label>
            <input className="soft-input font-mono" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'إلى تاريخ' : 'Au'}
            </label>
            <input className="soft-input font-mono" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'السبب' : 'Motif'}
            </label>
            <input className="soft-input" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
        </div>
        {code === 'MAT' && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 bg-[#f6e4ec]/70 border border-[#a8436d]/25 text-xs text-[#691c3e]">
            <div className="flex items-center gap-2 font-semibold">
              <Baby className="w-4 h-4 text-[#a8436d] shrink-0" />
              <span>
                {isAr
                  ? 'عطلة الولادة القانونية: 98 يوماً متتالياً (14 أسبوعاً) مع إدراج تلقائي في جدول الحضور وتنبيه قبل يوم من الدخول.'
                  : 'Congé de maternité légal : 98 jours consécutifs (14 semaines) avec liaison automatique à la présence.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const startD = new Date(`${from}T00:00:00`);
                if (Number.isNaN(startD.getTime())) return;
                startD.setDate(startD.getDate() + 97);
                const endIso = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-${String(startD.getDate()).padStart(2, '0')}`;
                setTo(endIso);
                onNotify(isAr ? `تم ضبط تاريخ النهاية تلقائياً (98 يوماً): ${endIso}` : `Fin calculée: ${endIso}`, 'info');
              }}
              className="soft-btn !py-1 !px-3 !text-xs !text-[#782147]"
            >
              {isAr ? 'ضبط 98 يوماً تلقائياً' : 'Appliquer 98 j'}
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-2.5 mt-4">
          <button type="button" onClick={handleSave} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'حفظ وربط بالحضور + معاينة' : 'Enregistrer & Lier'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              preview
                ? downloadAbsenceWord(preview, getRoleForRecord(preview), logoSrc)
                : onNotify(isAr ? 'قم بالحفظ والمعاينة أولاً' : 'Enregistrez d’abord', 'info')
            }
            className="soft-btn-amber"
          >
            <FileDown className="w-4 h-4" />
            <span>{isAr ? 'تحميل الورقة (Word)' : 'Télécharger Word'}</span>
          </button>
          <button type="button" onClick={downloadCsv} className="soft-btn">
            <Download className="w-4 h-4" />
            <span>Excel (.csv)</span>
          </button>
          <button type="button" onClick={() => window.print()} className="soft-btn">
            <Printer className="w-4 h-4" />
            <span>{isAr ? 'طباعة مباشرة A4' : 'Imprimer A4'}</span>
          </button>
        </div>
      </div>

      {preview && (
        <div className="space-y-3">
          <OfficialSheetToolbar
            lang={lang}
            isCustomLogo={isCustom}
            onUploadLogo={(file) =>
              uploadLogo(file, (ok, msg) => onNotify(msg, ok ? 'success' : 'error'))
            }
            onResetLogo={() => {
              resetLogo();
              onNotify(isAr ? 'تمت استعادة الشعار الرسمي الافتراضي للتعاونية' : 'Logo par défaut restauré', 'info');
            }}
            onPrint={() => window.print()}
            onDownloadWord={() => downloadAbsenceWord(preview, getRoleForRecord(preview), logoSrc)}
          />
          <AbsenceOfficialSheet
            rec={preview}
            empRole={getRoleForRecord(preview)}
            logoSrc={logoSrc}
          />
        </div>
      )}

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto no-print">
        <h4 className="text-sm font-bold text-[#172319] mb-3">
          {isAr ? 'سجل أذونات الغياب' : 'Historique des autorisations'}
        </h4>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2 px-3 text-start">{isAr ? 'العامل' : 'Employé'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'الموقع' : 'Site'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'الرمز' : 'Code'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'الفترة' : 'Période'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'السبب' : 'Motif'}</th>
              <th className="py-2 px-3 text-end">{isAr ? 'تحميل الورقة / حذف' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {db.absences.map((r) => (
              <tr
                key={r.id}
                onClick={() => setPreview(r)}
                className="border-b border-[#172319]/6 hover:bg-white/45 cursor-pointer"
              >
                <td className="py-2 px-3 font-medium whitespace-nowrap">{r.name}</td>
                <td className="py-2 px-3 text-xs text-[#556658] whitespace-nowrap">{r.site}</td>
                <td className="py-2 px-3 font-mono font-semibold">
                  <span className={r.code === 'MAT' ? 'text-[#782147]' : 'text-[#1e4d2b]'}>
                    {r.code === 'MAT' ? (isAr ? 'MAT · ولادة' : 'MAT · Mat.') : r.code}
                  </span>
                </td>
                <td className="py-2 px-3 font-mono text-xs whitespace-nowrap">{r.from} → {r.to}</td>
                <td className="py-2 px-3 text-xs text-[#435547] whitespace-nowrap">{r.reason}</td>
                <td className="py-2 px-3 text-end whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(r);
                        setTimeout(() => window.print(), 120);
                      }}
                      className="soft-icon-btn"
                      title={isAr ? 'طباعة مباشرة' : 'Imprimer'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadAbsenceWord(r, getRoleForRecord(r), logoSrc)}
                      className="soft-btn-amber !py-1 !px-2.5 !text-xs"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تحميل Word' : 'Word'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAbsence(r.id)}
                      className="soft-icon-btn soft-icon-btn-danger"
                      title={isAr ? 'حذف' : 'Supprimer'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== MISSION MODULE ==================== */
export function MissionModule({ db, employees, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const { logoSrc, isCustom, uploadLogo, resetLogo } = useOfficialLogo();
  const first = employees[0];
  const [empId, setEmpId] = useState(first?.id || '');
  const [num, setNum] = useState(`040${db.missions.length + 5}/2026`);
  const [name, setName] = useState(first?.name || '');
  const [role, setRole] = useState(first?.role || '');
  const [res, setRes] = useState('عين مليلة');
  const [dest, setDest] = useState('أم البواقي');
  const [acc, setAcc] = useState('/');
  const [motif, setMotif] = useState('مهمة عمل');
  const [trans, setTrans] = useState('كل وسائل التعاونية');
  const [plate, setPlate] = useState('/');
  const [dep, setDep] = useState('2026-12-23');
  const [ret, setRet] = useState('2026-12-23');
  const [time, setTime] = useState('08:00');
  const [preview, setPreview] = useState<MissionRecord | null>(db.missions[0] || null);

  const pickEmployee = (id: string) => {
    setEmpId(id);
    const e = employees.find((x) => x.id === id);
    if (!e) return;
    setName(e.name);
    setRole(e.role);
    setRes(e.site);
  };

  const handleSave = () => {
    if (!name.trim()) {
      onNotify(isAr ? 'اختر العامل أولاً' : 'Sélectionnez un employé', 'error');
      return;
    }
    const rec: MissionRecord = {
      id: `ms_${Date.now()}`,
      num: num.trim(),
      name: name.trim(),
      role: role.trim(),
      res: res.trim(),
      dest: dest.trim(),
      acc: acc.trim() || '/',
      motif: motif.trim(),
      trans: trans.trim(),
      plate: plate.trim() || '/',
      dep,
      ret: ret || dep,
      time,
    };
    const matchedEmp = employees.find((e) => e.id === empId || e.name === rec.name);
    let linked = 0;
    onUpdateDb((draft) => {
      draft.missions.unshift(rec);
      if (matchedEmp) {
        linked = applyDateRangeToAttendance(draft, matchedEmp.id, rec.dep, rec.ret || rec.dep, 'M');
      }
    }, `إصدار تكليف بمهمة N° ${rec.num}`);
    setPreview(rec);
    onNotify(
      isAr ? `تم حفظ التكليف وربط ${linked} يوم بالرمز (M)` : `Ordre enregistré (${linked} j marqués M)`,
      'success',
    );
  };

  const removeMission = (id: string) => {
    onUpdateDb((draft) => {
      draft.missions = draft.missions.filter((m) => m.id !== id);
    }, 'حذف أمر تكليف بمهمة');
    if (preview?.id === id) setPreview(null);
    onNotify(isAr ? 'تم حذف التكليف وحفظ التغيير آلياً' : 'Supprimé', 'info');
  };

  const downloadCsv = () => {
    const rows = [
      ['num', 'name', 'role', 'res', 'dest', 'acc', 'motif', 'trans', 'plate', 'dep', 'ret', 'time'],
      ...db.missions.map((r) => [r.num, r.name, r.role, r.res, r.dest, r.acc, r.motif, r.trans, r.plate, r.dep, r.ret, r.time]),
    ];
    triggerDownload(
      '\uFEFF' + rows.map((r) => r.map((v) => `"${v || ''}"`).join(',')).join('\n'),
      'missions.csv',
      'text/csv;charset=utf-8;',
    );
  };

  return (
    <div className="space-y-5">
      <div className="soft-surface rounded-2xl p-5 no-print">
        <h3 className="text-base font-bold text-[#172319] mb-4">
          {isAr ? 'تكليف بمهمة — النموذج الرسمي للتعاونية' : 'Ordre de mission officiel'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'اختيار العامل' : 'Employé'}</label>
            <select className="soft-input" value={empId} onChange={(e) => pickEmployee(e.target.value)}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.mat})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'رقم التكليف (N°)' : 'N°'}</label>
            <input className="soft-input font-mono" value={num} onChange={(e) => setNum(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'السيد / السيدة' : 'Nom'}</label>
            <input className="soft-input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الوظيفة' : 'Fonction'}</label>
            <input className="soft-input" value={role} onChange={(e) => setRole(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الإقامة الإدارية' : 'Résidence'}</label>
            <input className="soft-input" value={res} onChange={(e) => setRes(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الذهاب إلى' : 'Destination'}</label>
            <input className="soft-input" value={dest} onChange={(e) => setDest(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'برفقة السيد' : 'Accompagné de'}</label>
            <input className="soft-input" value={acc} onChange={(e) => setAcc(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'سبب التنقل' : 'Motif'}</label>
            <input className="soft-input" value={motif} onChange={(e) => setMotif(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'وسيلة النقل' : 'Transport'}</label>
            <input className="soft-input" value={trans} onChange={(e) => setTrans(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'لوحة الترقيم' : 'Matricule véhicule'}</label>
            <input className="soft-input font-mono" value={plate} onChange={(e) => setPlate(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'تاريخ الذهاب' : 'Départ'}</label>
            <input className="soft-input font-mono" type="date" value={dep} onChange={(e) => setDep(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'تاريخ الإياب' : 'Retour'}</label>
            <input className="soft-input font-mono" type="date" value={ret} onChange={(e) => setRet(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الساعة' : 'Heure'}</label>
            <input className="soft-input font-mono" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 mt-4">
          <button type="button" onClick={handleSave} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'حفظ وربط (M) + معاينة' : 'Enregistrer (M)'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              preview
                ? downloadMissionWord(preview, logoSrc)
                : onNotify(isAr ? 'قم بالحفظ والمعاينة أولاً' : 'Enregistrez d’abord', 'info')
            }
            className="soft-btn-amber"
          >
            <FileDown className="w-4 h-4" />
            <span>{isAr ? 'تحميل الورقة (Word)' : 'Télécharger Word'}</span>
          </button>
          <button type="button" onClick={downloadCsv} className="soft-btn">
            <Download className="w-4 h-4" />
            <span>Excel (.csv)</span>
          </button>
          <button type="button" onClick={() => window.print()} className="soft-btn">
            <Printer className="w-4 h-4" />
            <span>{isAr ? 'طباعة مباشرة A4' : 'Imprimer A4'}</span>
          </button>
        </div>
      </div>

      {preview && (
        <div className="space-y-3">
          <OfficialSheetToolbar
            lang={lang}
            isCustomLogo={isCustom}
            onUploadLogo={(file) =>
              uploadLogo(file, (ok, msg) => onNotify(msg, ok ? 'success' : 'error'))
            }
            onResetLogo={() => {
              resetLogo();
              onNotify(isAr ? 'تمت استعادة الشعار الرسمي الافتراضي للتعاونية' : 'Logo par défaut restauré', 'info');
            }}
            onPrint={() => window.print()}
            onDownloadWord={() => downloadMissionWord(preview, logoSrc)}
          />
          <MissionOfficialSheet rec={preview} logoSrc={logoSrc} />
        </div>
      )}

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto no-print">
        <h4 className="text-sm font-bold text-[#172319] mb-3">{isAr ? 'سجل التكاليف بالمهام' : 'Historique des missions'}</h4>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2 px-3 text-start">{isAr ? 'الرقم' : 'N°'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'العامل' : 'Employé'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'الوجهة' : 'Destination'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'الذهاب' : 'Départ'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'النقل' : 'Transport'}</th>
              <th className="py-2 px-3 text-end">{isAr ? 'تحميل الورقة / حذف' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody>
            {db.missions.map((r) => (
              <tr
                key={r.id}
                onClick={() => setPreview(r)}
                className="border-b border-[#172319]/6 hover:bg-white/45 cursor-pointer"
              >
                <td className="py-2 px-3 font-mono font-semibold text-[#1e4d2b]">{r.num}</td>
                <td className="py-2 px-3 font-medium whitespace-nowrap">{r.name}</td>
                <td className="py-2 px-3 text-xs whitespace-nowrap">{r.dest}</td>
                <td className="py-2 px-3 font-mono text-xs whitespace-nowrap">{r.dep}</td>
                <td className="py-2 px-3 text-xs text-[#556658] whitespace-nowrap">{r.trans}</td>
                <td className="py-2 px-3 text-end whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(r);
                        setTimeout(() => window.print(), 120);
                      }}
                      className="soft-icon-btn"
                      title={isAr ? 'طباعة مباشرة' : 'Imprimer'}
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadMissionWord(r, logoSrc)}
                      className="soft-btn-amber !py-1 !px-2.5 !text-xs"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تحميل Word' : 'Word'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMission(r.id)}
                      className="soft-icon-btn soft-icon-btn-danger"
                      title={isAr ? 'حذف' : 'Supprimer'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== CONTRACTS MODULE (WITH 15-DAY ALERT + ADD/DELETE) ==================== */
export function ContractsModule({ db, employees, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const [empName, setEmpName] = useState(employees[0]?.name || '');
  const [type, setType] = useState<ContractRecord['type']>('CDD');
  const [start, setStart] = useState('2025-01-01');
  const [end, setEnd] = useState('2027-01-01');

  const alerts = useMemo(() => {
    return db.contracts
      .map((c) => {
        const days = daysUntilDate(c.end);
        return { contract: c, days };
      })
      .filter((x) => x.days !== null && x.days <= 15)
      .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
  }, [db.contracts]);

  const handleAdd = () => {
    if (!empName) {
      onNotify(isAr ? 'اختر العامل أولاً' : 'Sélectionnez un employé', 'error');
      return;
    }
    onUpdateDb((draft) => {
      draft.contracts.unshift({ id: `c_${Date.now()}`, empName, type, start, end: type === 'CDI' ? '' : end });
    }, `إضافة عقد ${type} للعامل ${empName}`);
    onNotify(isAr ? 'تمت إضافة العقد وحفظه آلياً' : 'Contrat ajouté', 'success');
  };

  const handleRemove = (c: ContractRecord) => {
    onUpdateDb((draft) => {
      draft.contracts = draft.contracts.filter((item) => item.id !== c.id);
    }, `حذف عقد ${c.empName}`);
    onNotify(isAr ? 'تم حذف العقد وحفظ التغيير آلياً' : 'Contrat supprimé', 'info');
  };

  return (
    <div className="space-y-5">
      {/* 15-Day Expiry Alert Banner */}
      {alerts.length > 0 && (
        <div className="rounded-2xl p-4 bg-[#f9efe0] border border-[#b8821c]/35 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#7d5106]">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#b8821c]" />
            <span>
              {isAr
                ? `تنبيه العقود (${alerts.length}): عقود منتهية أو تنتهي خلال 15 يوماً أو أقل`
                : `Alerte contrats (${alerts.length}) : expirés ou échéance ≤ 15 jours`}
            </span>
          </div>
          <ul className="space-y-1 text-xs text-[#5d3d07] ps-7 list-disc">
            {alerts.map(({ contract, days }) => (
              <li key={contract.id}>
                <strong>{contract.empName}</strong> ({contract.type}) —{' '}
                <span className="font-mono">{contract.end}</span>{' '}
                {days !== null && days < 0
                  ? isAr
                    ? `(منتهي منذ ${Math.abs(days)} يوم)`
                    : `(expiré depuis ${Math.abs(days)} j)`
                  : days === 0
                  ? isAr
                    ? '(ينتهي اليوم)'
                    : "(expire aujourd'hui)"
                  : isAr
                  ? `(يتبقى ${days} يوم للتجديد)`
                  : `(${days} jours restants)`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="soft-surface rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#172319] mb-4">{isAr ? 'إدارة العقود المهنية' : 'Gestion des contrats'}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'العامل' : 'Employé'}</label>
            <select className="soft-input" value={empName} onChange={(e) => setEmpName(e.target.value)}>
              {employees.map((e) => (
                <option key={e.id} value={e.name}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'النوع' : 'Type'}</label>
            <select className="soft-input" value={type} onChange={(e) => setType(e.target.value as ContractRecord['type'])}>
              <option value="CDI">CDI</option>
              <option value="CDD">CDD</option>
              <option value="إدماج">إدماج</option>
              <option value="تمهين">تمهين</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'تاريخ البداية' : 'Début'}</label>
            <input className="soft-input font-mono" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'تاريخ النهاية' : 'Fin'}</label>
            <input
              className="soft-input font-mono disabled:opacity-50"
              type="date"
              disabled={type === 'CDI'}
              value={type === 'CDI' ? '' : end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
          <button type="button" onClick={handleAdd} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة عقد' : 'Ajouter'}</span>
          </button>
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2.5 px-3 text-start">{isAr ? 'العامل' : 'Employé'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'نوع العقد' : 'Type'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'البداية' : 'Début'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'النهاية' : 'Fin'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'التنبيه / الحالة' : 'Statut'}</th>
              <th className="py-2.5 px-3 text-end">{isAr ? 'حذف' : 'Supprimer'}</th>
            </tr>
          </thead>
          <tbody>
            {db.contracts.map((c) => {
              const days = daysUntilDate(c.end);
              let statusLabel = isAr ? 'عقد دائم' : 'Permanent';
              let statusClass = 'text-[#1e4d2b]';
              if (c.end) {
                if (days !== null && days < 0) {
                  statusLabel = isAr ? `منتهي (${Math.abs(days)} يوم)` : `Expiré (${Math.abs(days)} j)`;
                  statusClass = 'text-[#962626] font-bold';
                } else if (days !== null && days <= 15) {
                  statusLabel =
                    days === 0
                      ? isAr
                        ? 'تنبيه: ينتهي اليوم'
                        : "Expire aujourd'hui"
                      : isAr
                      ? `تنبيه: يتبقى ${days} يوم`
                      : `Alerte: ${days} j`;
                  statusClass = 'text-[#9a6306] font-bold';
                } else {
                  statusLabel = isAr ? `ساري (يتبقى ${days ?? '—'} يوم)` : `Actif (${days ?? '—'} j)`;
                  statusClass = 'text-[#1e605d]';
                }
              }
              return (
                <tr key={c.id} className="border-b border-[#172319]/6 hover:bg-white/40">
                  <td className="py-2.5 px-3 font-medium whitespace-nowrap">{c.empName}</td>
                  <td className="py-2.5 px-3 font-semibold text-[#1e4d2b]">{c.type}</td>
                  <td className="py-2.5 px-3 font-mono text-xs">{c.start}</td>
                  <td className="py-2.5 px-3 font-mono text-xs text-[#607163]">{c.end || '—'}</td>
                  <td className={`py-2.5 px-3 text-xs whitespace-nowrap ${statusClass}`}>{statusLabel}</td>
                  <td className="py-2.5 px-3 text-end">
                    <button
                      type="button"
                      onClick={() => handleRemove(c)}
                      className="soft-btn-danger !py-1 !px-2.5 !text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف' : 'Suppr.'}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== AWARDS & RETIREMENT MODULE (WITH ADD & DELETE) ==================== */
export function AwardsModule({ db, employees, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const [name, setName] = useState('');
  const [site, setSite] = useState(db.sites[0]?.name || '');
  const [years, setYears] = useState(20);
  const [medal, setMedal] = useState('برونزية (20 سنة)');
  const [retYear, setRetYear] = useState('2035');
  const [note, setNote] = useState('');

  const hiddenSet = useMemo(() => new Set(db.hiddenAwardEmpIds || []), [db.hiddenAwardEmpIds]);

  const autoRows = useMemo(
    () =>
      employees
        .filter((e) => !hiddenSet.has(e.id))
        .map((e) => {
          const y = yearsBetween(e.hire);
          return {
            id: `auto_${e.id}`,
            empId: e.id,
            name: e.name,
            site: e.site,
            years: y,
            medal: getMedalLabel(y, lang),
            retYear: e.birth ? String(new Date(e.birth).getFullYear() + 60) : '—',
            isCustom: false,
          };
        }),
    [employees, hiddenSet, lang],
  );

  const customRows = useMemo(
    () => (db.customAwards || []).map((a) => ({ ...a, isCustom: true })),
    [db.customAwards],
  );

  const handleAdd = () => {
    if (!name.trim()) {
      onNotify(isAr ? 'أدخل اسم العامل' : 'Entrez un nom', 'error');
      return;
    }
    const rec: AwardRecord = {
      id: `aw_${Date.now()}`,
      name: name.trim(),
      site: site || db.sites[0]?.name || '',
      years: Math.max(0, Number(years) || 0),
      medal: medal.trim() || getMedalLabel(Number(years) || 0, lang),
      retYear: retYear.trim() || '—',
      note: note.trim(),
    };
    onUpdateDb((draft) => {
      if (!draft.customAwards) draft.customAwards = [];
      draft.customAwards.unshift(rec);
    }, `إضافة سجل ميدالية/تقاعد: ${rec.name}`);
    setName('');
    setNote('');
    onNotify(isAr ? 'تمت إضافة السجل وحفظه آلياً' : 'Enregistrement ajouté', 'success');
  };

  const handleDelete = (row: { id: string; empId?: string; name: string; isCustom: boolean }) => {
    onUpdateDb((draft) => {
      if (row.isCustom) {
        draft.customAwards = (draft.customAwards || []).filter((a) => a.id !== row.id);
      } else if (row.empId) {
        if (!draft.hiddenAwardEmpIds) draft.hiddenAwardEmpIds = [];
        if (!draft.hiddenAwardEmpIds.includes(row.empId)) {
          draft.hiddenAwardEmpIds.push(row.empId);
        }
      }
    }, `حذف سجل ميدالية/تقاعد: ${row.name}`);
    onNotify(isAr ? 'تم الحذف والحفظ آلياً' : 'Supprimé', 'info');
  };

  const restoreHidden = () => {
    onUpdateDb((draft) => {
      draft.hiddenAwardEmpIds = [];
    }, 'استعادة سجلات الميداليات المخفية');
    onNotify(isAr ? 'تمت استعادة جميع السجلات' : 'Liste restaurée', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="soft-surface rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#172319] mb-4 flex items-center gap-2">
          <Award className="w-5 h-5 text-[#b8821c]" />
          <span>{isAr ? 'إضافة سجل ميدالية عمل أو تقاعد' : 'Ajouter médaille / retraite'}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'العامل' : 'Nom'}</label>
            <input className="soft-input" value={name} onChange={(e) => setName(e.target.value)} placeholder={isAr ? 'الاسم واللقب' : 'Nom complet'} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الموقع' : 'Site'}</label>
            <select className="soft-input" value={site} onChange={(e) => setSite(e.target.value)}>
              {db.sites.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'سنوات العمل' : 'Années'}</label>
            <input
              type="number"
              min={0}
              className="soft-input font-mono"
              value={years}
              onChange={(e) => {
                const v = Number(e.target.value) || 0;
                setYears(v);
                setMedal(getMedalLabel(v, lang));
              }}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الميدالية' : 'Médaille'}</label>
            <input className="soft-input" value={medal} onChange={(e) => setMedal(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'سنة التقاعد' : 'Retraite'}</label>
            <input className="soft-input font-mono" value={retYear} onChange={(e) => setRetYear(e.target.value)} />
          </div>
          <button type="button" onClick={handleAdd} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة' : 'Ajouter'}</span>
          </button>
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#172319]">
            {isAr
              ? 'ميداليات العمل (20 / 25 / 32 سنة) والتقاعد (60 سنة تقديري)'
              : 'Médailles du travail (20 / 25 / 32 ans) & Retraite (60 ans)'}
          </h3>
          {hiddenSet.size > 0 && (
            <button type="button" onClick={restoreHidden} className="soft-btn !py-1.5 !px-3 !text-xs">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isAr ? `استعادة المحذوف (${hiddenSet.size})` : `Restaurer (${hiddenSet.size})`}</span>
            </button>
          )}
        </div>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2.5 px-3 text-start">{isAr ? 'العامل' : 'Employé'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'الموقع' : 'Site'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'سنوات العمل' : 'Ancienneté'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'الميدالية المستحقة' : 'Médaille'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'سنة التقاعد التقديرية' : 'Retraite est.'}</th>
              <th className="py-2.5 px-3 text-end">{isAr ? 'حذف' : 'Supprimer'}</th>
            </tr>
          </thead>
          <tbody>
            {[...customRows, ...autoRows].map((row) => (
              <tr key={row.id} className="border-b border-[#172319]/6 hover:bg-white/40">
                <td className="py-2.5 px-3 font-medium whitespace-nowrap">{row.name}</td>
                <td className="py-2.5 px-3 text-xs text-[#556658] whitespace-nowrap">{row.site}</td>
                <td className="py-2.5 px-3 font-mono font-semibold tabular-nums">{row.years}</td>
                <td className="py-2.5 px-3 text-xs font-semibold text-[#966510] whitespace-nowrap">{row.medal}</td>
                <td className="py-2.5 px-3 font-mono tabular-nums">{row.retYear}</td>
                <td className="py-2.5 px-3 text-end">
                  <button
                    type="button"
                    onClick={() => handleDelete(row)}
                    className="soft-btn-danger !py-1 !px-2.5 !text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'حذف' : 'Suppr.'}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== USERS MODULE ==================== */
export function UsersModule({ db, currentUser, lang, onUpdateDb, onNotify }: CommonProps) {
  const isAr = lang === 'ar';
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [role, setRole] = useState<'admin' | 'chief'>('chief');
  const [scope, setScope] = useState('ALL');

  const handleAdd = () => {
    if (currentUser.role !== 'admin') {
      onNotify(isAr ? 'للمدير الشامل فقط' : 'Administrateur uniquement', 'error');
      return;
    }
    if (!user.trim() || !pass) {
      onNotify(isAr ? 'أدخل اسم المستخدم وكلمة السر' : 'Champs obligatoires', 'error');
      return;
    }
    onUpdateDb((draft) => {
      draft.users.push({ user: user.trim(), pass, role, scope });
    }, `إضافة مستخدم ${user.trim()}`);
    setUser('');
    setPass('');
    onNotify(isAr ? 'تمت إضافة المستخدم وحفظه آلياً' : 'Utilisateur ajouté', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="soft-surface rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#172319] mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#1e4d2b]" />
          <span>{isAr ? 'المستخدمون وتحديد نطاق الصلاحيات' : 'Utilisateurs & Portée'}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'اسم المستخدم' : 'Utilisateur'}</label>
            <input className="soft-input" value={user} onChange={(e) => setUser(e.target.value)} placeholder="chef_sigus" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'كلمة السر' : 'Mot de passe'}</label>
            <input className="soft-input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الدور' : 'Rôle'}</label>
            <select className="soft-input" value={role} onChange={(e) => setRole(e.target.value as 'admin' | 'chief')}>
              <option value="admin">{isAr ? 'مدير شامل' : 'Administrateur'}</option>
              <option value="chief">{isAr ? 'رئيس وحدة / مركز' : 'Chef de site'}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">{isAr ? 'الموقع المحدود' : 'Portée'}</label>
            <select className="soft-input" value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="ALL">{isAr ? 'نطاق شامل (ALL)' : 'Global (ALL)'}</option>
              {db.sites.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={handleAdd} className="soft-btn-primary">
            <Plus className="w-4 h-4" />
            <span>{isAr ? 'إضافة مستخدم' : 'Ajouter'}</span>
          </button>
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2.5 px-3 text-start">{isAr ? 'المستخدم' : 'Utilisateur'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'الدور' : 'Rôle'}</th>
              <th className="py-2.5 px-3 text-start">{isAr ? 'النطاق' : 'Portée'}</th>
            </tr>
          </thead>
          <tbody>
            {db.users.map((u, idx) => (
              <tr key={idx} className="border-b border-[#172319]/6">
                <td className="py-2.5 px-3 font-mono font-semibold">{u.user}</td>
                <td className="py-2.5 px-3 text-xs">{u.role === 'admin' ? (isAr ? 'مدير شامل' : 'Admin') : (isAr ? 'رئيس موقع' : 'Chef')}</td>
                <td className="py-2.5 px-3 text-xs text-[#556658]">{u.scope === 'ALL' ? (isAr ? 'نطاق شامل' : 'Global') : u.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== BACKUP & AUDIT MODULE ==================== */
export function BackupAuditModule({
  db,
  lang,
  onReplaceDb,
  onNotify,
  cloudEmail,
  cloudBusy,
  cloudSyncedAt,
  onCloudSignIn,
  onCloudSignOut,
  onCloudUpload,
  onCloudPull,
}: CommonProps & {
  onReplaceDb: (next: HrisDB) => void;
  cloudEmail?: string | null;
  cloudBusy?: boolean;
  cloudSyncedAt?: string | null;
  onCloudSignIn?: () => void;
  onCloudSignOut?: () => void;
  onCloudUpload?: () => void;
  onCloudPull?: () => void;
}) {
  const isAr = lang === 'ar';

  const exportBackup = () => {
    triggerDownload(JSON.stringify(db, null, 2), 'ccls_hris_backup.json', 'application/json');
    onNotify(isAr ? 'تم تحميل النسخة الاحتياطية JSON' : 'Sauvegarde JSON téléchargée', 'success');
  };

  const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as HrisDB;
        if (!Array.isArray(parsed.sites) || !Array.isArray(parsed.employees)) {
          throw new Error('Invalid format');
        }
        onReplaceDb(parsed);
        onNotify(isAr ? 'تمت استعادة البيانات وحفظها آلياً' : 'Données restaurées', 'success');
      } catch {
        onNotify(isAr ? 'ملف النسخة الاحتياطية غير صالح' : 'Fichier JSON invalide', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Cloud Database (Firebase Firestore) */}
      <div className="soft-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border border-[#1e4d2b]/15">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[#e0efe4] text-[#1e4d2b] shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#172319]">
              {isAr ? 'قاعدة البيانات السحابية (Firestore)' : 'Base de données Cloud (Firestore)'}
            </h3>
            <p className="text-xs text-[#607163] mt-0.5">
              {cloudEmail
                ? isAr
                  ? `متصل بحساب: ${cloudEmail}${cloudSyncedAt ? ` · آخر مزامنة: ${cloudSyncedAt}` : ''}`
                  : `Connecté : ${cloudEmail}${cloudSyncedAt ? ` · Sync: ${cloudSyncedAt}` : ''}`
                : isAr
                ? 'سجّل الدخول بحساب Google لحفظ جميع بيانات التعاونية بشكل دائم ومزامنتها عبر الأجهزة.'
                : 'Connectez-vous avec Google pour stocker et synchroniser vos données dans le Cloud.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!cloudEmail ? (
            <button
              type="button"
              onClick={onCloudSignIn}
              disabled={cloudBusy}
              className="soft-btn-primary"
            >
              <LogIn className="w-4 h-4" />
              <span>{isAr ? 'ربط بحساب Google' : 'Connexion Google'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onCloudUpload}
                disabled={cloudBusy}
                className="soft-btn-primary"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{isAr ? 'رفع البيانات المحلية' : 'Envoyer vers Cloud'}</span>
              </button>
              <button
                type="button"
                onClick={onCloudPull}
                disabled={cloudBusy}
                className="soft-btn"
              >
                <CloudDownload className="w-4 h-4" />
                <span>{isAr ? 'استرجاع من السحابة' : 'Charger du Cloud'}</span>
              </button>
              <button
                type="button"
                onClick={onCloudSignOut}
                disabled={cloudBusy}
                className="soft-btn-danger"
              >
                <LogOut className="w-4 h-4" />
                <span>{isAr ? 'فصل الحساب' : 'Déconnecter'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#172319]">
            {isAr ? 'النسخ الاحتياطي والاستعادة' : 'Sauvegarde & Restauration'}
          </h3>
          <p className="text-xs text-[#607163] mt-0.5">
            {isAr ? 'يتم الحفظ الآلي لكل تعديل في المتصفح (وفي السحابة عند الربط)، ويمكنك تحميل نسخة JSON في أي وقت.' : 'Exportez ou restaurez la base JSON.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={exportBackup} className="soft-btn-primary">
            <Download className="w-4 h-4" />
            <span>{isAr ? 'تحميل نسخة JSON' : 'Exporter JSON'}</span>
          </button>
          <label className="soft-btn cursor-pointer">
            <RotateCcw className="w-4 h-4" />
            <span>{isAr ? 'استعادة JSON' : 'Restaurer JSON'}</span>
            <input type="file" accept=".json" className="hidden" onChange={importBackup} />
          </label>
        </div>
      </div>

      <div className="soft-surface rounded-2xl p-5 overflow-x-auto">
        <h3 className="text-base font-bold text-[#172319] mb-3">
          {isAr ? 'سجل التدقيق والعمليات' : "Journal d'audit"}
        </h3>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#172319]/10 text-[#1e4d2b] text-xs">
              <th className="py-2 px-3 text-start">{isAr ? 'الوقت' : 'Date'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'المستخدم' : 'Utilisateur'}</th>
              <th className="py-2 px-3 text-start">{isAr ? 'الحدث' : 'Action'}</th>
            </tr>
          </thead>
          <tbody>
            {db.audit.map((a, idx) => (
              <tr key={idx} className="border-b border-[#172319]/6">
                <td className="py-2 px-3 font-mono text-xs text-[#556658] whitespace-nowrap">{a.time}</td>
                <td className="py-2 px-3 font-mono font-semibold text-xs">{a.user}</td>
                <td className="py-2 px-3 text-xs">{a.msg}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
