import React, { useEffect, useState } from 'react';
import {
  Check,
  FileDown,
  ImagePlus,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type { AbsenceRecord, AttendanceCode, Lang, MissionRecord } from '../types';
import { getNextDayIso, triggerDownload } from '../data/defaults';

export const DEFAULT_OFFICIAL_LOGO_URL =
  '/src/assets/images/ccls_official_emblem_1797949361818.jpg';

const OFFICIAL_LOGO_STORAGE_KEY = 'ccls_official_logo_v1';

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function calcInclusiveDays(fromStr: string, toStr: string): number {
  if (!fromStr) return 0;
  const start = new Date(`${fromStr}T00:00:00`);
  const end = new Date(`${toStr || fromStr}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.abs(Math.round((end.getTime() - start.getTime()) / (24 * 3600 * 1000)));
  return diff + 1;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function useOfficialLogo() {
  const [customLogo, setCustomLogo] = useState<string | null>(() => {
    try {
      return localStorage.getItem(OFFICIAL_LOGO_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === OFFICIAL_LOGO_STORAGE_KEY) {
        setCustomLogo(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const uploadLogo = (file: File, onDone?: (ok: boolean, msg: string) => void) => {
    if (!file.type.startsWith('image/')) {
      onDone?.(false, 'يرجى اختيار ملف صورة صالح (PNG / JPG / SVG)');
      return;
    }
    if (file.size > 1_800_000) {
      onDone?.(false, 'حجم الشعار كبير جداً (الحد الأقصى 1.8 ميغابايت)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      try {
        localStorage.setItem(OFFICIAL_LOGO_STORAGE_KEY, dataUrl);
        setCustomLogo(dataUrl);
        onDone?.(true, 'تم اعتماد الشعار الرسمي المخصص لجميع الأوراق المطبوعة');
      } catch {
        onDone?.(false, 'تعذّر حفظ الشعار في المتصفح');
      }
    };
    reader.readAsDataURL(file);
  };

  const resetLogo = () => {
    try {
      localStorage.removeItem(OFFICIAL_LOGO_STORAGE_KEY);
    } catch {
      // ignore
    }
    setCustomLogo(null);
  };

  return {
    logoSrc: customLogo || DEFAULT_OFFICIAL_LOGO_URL,
    isCustom: Boolean(customLogo),
    uploadLogo,
    resetLogo,
  };
}

function FallbackSvgSeal({ size = 84 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="شعار تعاونية الحبوب والبقول الجافة عين مليلة"
    >
      <circle cx="50" cy="50" r="46" stroke="#1e4d2b" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="41" stroke="#b8821c" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="34" stroke="#1e4d2b" strokeWidth="1" strokeDasharray="3 2" />
      <path
        d="M42 66V36L50 28L58 36V66H42Z"
        fill="#f7eed8"
        stroke="#b8821c"
        strokeWidth="2"
      />
      <line x1="47" y1="36" x2="47" y2="66" stroke="#b8821c" strokeWidth="1.2" />
      <line x1="53" y1="36" x2="53" y2="66" stroke="#b8821c" strokeWidth="1.2" />
      <path d="M35 72C26 62 25 46 31 32" stroke="#1e4d2b" strokeWidth="2" strokeLinecap="round" />
      <path d="M65 72C74 62 75 46 69 32" stroke="#1e4d2b" strokeWidth="2" strokeLinecap="round" />
      <circle cx="50" cy="75" r="2.2" fill="#b8821c" />
    </svg>
  );
}

export function OfficialLogoMark({
  src,
  size = 86,
}: {
  src: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div className="shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
        <FallbackSvgSeal size={size} />
      </div>
    );
  }

  return (
    <div
      className="shrink-0 flex items-center justify-center overflow-hidden rounded-full bg-white"
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt="شعار تعاونية الحبوب والبقول الجافة عين مليلة"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function OfficialSheetToolbar({
  lang,
  isCustomLogo,
  onUploadLogo,
  onResetLogo,
  onPrint,
  onDownloadWord,
}: {
  lang: Lang;
  isCustomLogo: boolean;
  onUploadLogo: (file: File) => void;
  onResetLogo: () => void;
  onPrint: () => void;
  onDownloadWord: () => void;
}) {
  const isAr = lang === 'ar';
  return (
    <div className="soft-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
      <div className="text-xs font-semibold text-[#47584a]">
        {isAr
          ? 'معاينة A4 جاهزة للطباعة المباشرة بالشعار الرسمي للتعاونية'
          : 'Aperçu A4 prêt à imprimer avec le logo officiel de la coopérative'}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="soft-btn !py-1.5 !px-3 !text-xs cursor-pointer">
          <ImagePlus className="w-3.5 h-3.5 text-[#1e4d2b]" />
          <span>{isAr ? 'رفع شعار رسمي مخصص' : 'Logo personnalisé'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadLogo(file);
              e.target.value = '';
            }}
          />
        </label>
        {isCustomLogo && (
          <button
            type="button"
            onClick={onResetLogo}
            className="soft-btn !py-1.5 !px-3 !text-xs"
            title={isAr ? 'استعادة الشعار الافتراضي' : 'Réinitialiser le logo'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'الشعار الافتراضي' : 'Défaut'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onDownloadWord}
          className="soft-btn-amber !py-1.5 !px-3 !text-xs"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>{isAr ? 'تحميل Word' : 'Word (.doc)'}</span>
        </button>
        <button
          type="button"
          onClick={onPrint}
          className="soft-btn-primary !py-1.5 !px-3.5 !text-xs"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{isAr ? 'طباعة مباشرة A4' : 'Imprimer A4'}</span>
        </button>
      </div>
    </div>
  );
}

const ABSENCE_TYPES: {
  code: AttendanceCode;
  ar: string;
  fr: string;
}[] = [
  { code: 'AJ', ar: 'غياب مبرر', fr: 'Absence justifiée' },
  { code: 'CA', ar: 'عطلة سنوية', fr: 'Congé annuel' },
  { code: 'CM', ar: 'عطلة مرضية', fr: 'Congé de maladie' },
  { code: 'CE', ar: 'عطلة استثنائية', fr: 'Congé exceptionnel' },
  { code: 'MAT', ar: 'عطلة ولادة', fr: 'Congé de maternité' },
];

export function AbsenceOfficialSheet({
  rec,
  empRole,
  logoSrc,
}: {
  rec: AbsenceRecord;
  empRole?: string;
  logoSrc: string;
}) {
  const isMaternity = rec.code === 'MAT';
  const accentColor = isMaternity ? '#782147' : '#1e4d2b';
  const softTint = isMaternity ? '#faf2f6' : '#f4f8f5';
  const daysCount = calcInclusiveDays(rec.from, rec.to);
  const returnDate = rec.to ? getNextDayIso(rec.to) : '';
  const refCode = `${rec.code}-${rec.mat || '0000'}/${(rec.from || todayIso()).slice(0, 4)}`;

  return (
    <div className="print-area mx-auto w-full max-w-[210mm]">
      <div
        dir="rtl"
        className="official-doc-sheet bg-white text-[#141f16] rounded-xl shadow-[0_12px_40px_rgba(23,38,26,0.14)] p-6 sm:p-9 flex flex-col justify-between gap-6"
        style={{
          border: `2px solid ${accentColor}`,
          outline: '1px solid #b8821c',
          outlineOffset: '-6px',
          minHeight: '250mm',
        }}
      >
        {/* Top Content */}
        <div className="space-y-6">
          {/* Official Letterhead */}
          <header className="pb-4 border-b-2 border-[#1e4d2b]">
            <div className="text-center text-[11px] font-bold tracking-wide text-[#172319] mb-3">
              الجمهورية الجزائرية الديمقراطية الشعبية
              <div className="text-[10px] font-medium text-[#526356] tracking-wider mt-0.5">
                République Algérienne Démocratique et Populaire
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              {/* Official Emblem */}
              <div className="flex flex-col items-center gap-1 shrink-0 min-w-[92px]">
                <OfficialLogoMark src={logoSrc} size={86} />
                <span className="font-mono text-[9.5px] font-bold tracking-widest text-[#1e4d2b]">
                  CCLS · 04
                </span>
              </div>

              {/* Cooperative Identity */}
              <div className="text-center flex-1 space-y-1">
                <div className="text-xs font-bold text-[#2f4033]">
                  وزارة الفلاحة والتنمية الريفية والصيد البحري
                </div>
                <div className="text-xs font-semibold text-[#1e4d2b]">
                  الديوان الجزائري المهني للحبوب (OAIC)
                </div>
                <div className="text-[17px] sm:text-[19px] font-extrabold text-[#112416] leading-snug pt-0.5">
                  تعاونية الحبوب والبقول الجافة عين مليلة
                </div>
                <div className="text-[11px] font-semibold text-[#b8821c]">
                  Coopérative des Céréales et des Légumes Secs — Aïn M&apos;lila
                </div>
                <div className="text-[11px] text-[#4e5f51]">
                  مصلحة الموارد البشرية والشؤون الاجتماعية
                </div>
              </div>

              {/* Reference Box */}
              <div
                className="shrink-0 w-[132px] border border-[#1e4d2b]/35 rounded-md p-2.5 text-[10.5px] space-y-1.5"
                style={{ backgroundColor: '#f8faf8' }}
              >
                <div className="font-bold text-[#1e4d2b] border-b border-[#1e4d2b]/20 pb-1 text-center">
                  مرجع الوثيقة
                </div>
                <div className="flex justify-between gap-1">
                  <span className="text-[#566659]">الرقم:</span>
                  <span className="font-mono font-bold text-[#172319]">{refCode}</span>
                </div>
                <div className="flex justify-between gap-1">
                  <span className="text-[#566659]">التاريخ:</span>
                  <span className="font-mono font-bold text-[#172319]">{todayIso()}</span>
                </div>
              </div>
            </div>
            <div className="h-[2px] w-full bg-[#b8821c] mt-3" />
          </header>

          {/* Document Title Banner */}
          <div
            className="text-center py-3.5 px-6 rounded-md border"
            style={{ backgroundColor: softTint, borderColor: accentColor }}
          >
            <h2
              className="text-[22px] font-extrabold tracking-tight"
              style={{ color: accentColor }}
            >
              {isMaternity ? 'ورقة عطلة ولادة' : 'ورقة إذن بالغياب'}
            </h2>
            <div
              className="text-[11px] font-bold tracking-widest mt-0.5 uppercase"
              style={{ color: '#5c6b60' }}
            >
              {isMaternity
                ? 'AUTORISATION DE CONGÉ DE MATERNITÉ'
                : "AUTORISATION D'ABSENCE / DE CONGÉ"}
            </div>
          </div>

          {/* Employee Information Table */}
          <section className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#1e4d2b] flex items-center justify-between border-b border-[#1e4d2b]/25 pb-1">
              <span>أولاً: بيانات العامل المعني</span>
              <span className="text-[10px] font-semibold text-[#667769]">Identification de l&apos;agent</span>
            </div>
            <table className="w-full border-collapse text-[13px]">
              <tbody>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f] w-[24%]">
                    الاسم واللقب
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-extrabold text-[#111e14] w-[36%]">
                    {rec.name || '................................'}
                  </td>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f] w-[20%]">
                    رقم التسجيل
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-mono font-bold text-[#111e14] tabular-nums w-[20%]">
                    {rec.mat || '—'}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    الوحدة / المصلحة
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-semibold text-[#172319]">
                    {rec.site || '................................'}
                  </td>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    الوظيفة
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-semibold text-[#172319]">
                    {empRole || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Nature of Absence Checklist */}
          <section className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#1e4d2b] flex items-center justify-between border-b border-[#1e4d2b]/25 pb-1">
              <span>ثانياً: طبيعة الغياب / العطلة (نظام 16←15)</span>
              <span className="text-[10px] font-semibold text-[#667769]">Nature de l&apos;absence</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
              {ABSENCE_TYPES.map((item) => {
                const checked = rec.code === item.code;
                const itemColor = item.code === 'MAT' ? '#782147' : '#1e4d2b';
                return (
                  <div
                    key={item.code}
                    className="border rounded-md p-2 flex items-center gap-2"
                    style={{
                      borderColor: checked ? itemColor : 'rgba(30,77,43,0.22)',
                      backgroundColor: checked ? (item.code === 'MAT' ? '#faf2f6' : '#eff6f1') : '#ffffff',
                    }}
                  >
                    <div
                      className="w-5 h-5 rounded-[3px] border flex items-center justify-center shrink-0"
                      style={{
                        borderColor: checked ? itemColor : '#6e7e71',
                        backgroundColor: checked ? itemColor : '#ffffff',
                      }}
                    >
                      {checked && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <div
                        className="text-[11px] font-extrabold truncate"
                        style={{ color: checked ? itemColor : '#2c3d30' }}
                      >
                        {item.ar}
                      </div>
                      <div className="font-mono text-[9.5px] text-[#5e6e61]">{item.code}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Dates & Duration Table */}
          <section className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#1e4d2b] flex items-center justify-between border-b border-[#1e4d2b]/25 pb-1">
              <span>ثالثاً: الفترة الزمنية وتاريخ الاستئناف</span>
              <span className="text-[10px] font-semibold text-[#667769]">Période & reprise</span>
            </div>
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#f4f7f4] text-[#2b3c2f]">
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">من تاريخ (بداية)</th>
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">إلى تاريخ (نهاية)</th>
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">المدة الإجمالية</th>
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">تاريخ استئناف العمل</th>
                </tr>
              </thead>
              <tbody className="text-center">
                <tr>
                  <td className="border border-[#1e4d2b]/30 py-3 px-3 font-mono font-bold tabular-nums text-[#111e14]">
                    {rec.from || '—'}
                  </td>
                  <td className="border border-[#1e4d2b]/30 py-3 px-3 font-mono font-bold tabular-nums text-[#111e14]">
                    {rec.to || '—'}
                  </td>
                  <td
                    className="border border-[#1e4d2b]/30 py-3 px-3 font-extrabold tabular-nums"
                    style={{ color: accentColor }}
                  >
                    {daysCount > 0 ? `${daysCount} ${daysCount === 1 ? 'يوم' : daysCount === 2 ? 'يومان' : daysCount <= 10 ? 'أيام' : 'يوماً'}` : '—'}
                  </td>
                  <td className="border border-[#1e4d2b]/30 py-3 px-3 font-mono font-bold tabular-nums text-[#1e4d2b]">
                    {returnDate || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Justification Box */}
          <section className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#1e4d2b] flex items-center justify-between border-b border-[#1e4d2b]/25 pb-1">
              <span>رابعاً: سبب الغياب والمبررات المرفقة</span>
              <span className="text-[10px] font-semibold text-[#667769]">Motif & justificatifs</span>
            </div>
            <div className="border border-[#1e4d2b]/30 rounded-md p-3.5 min-h-[76px] text-[13px] leading-relaxed bg-[#fcfdfc]">
              <strong className="text-[#172319]">{rec.reason || '................................................................................'}</strong>
              {isMaternity && (
                <div className="text-[11px] text-[#782147] mt-2 pt-2 border-t border-[#782147]/20">
                  تستفيد المعنية من عطلة ولادة قانونية مدفوعة الأجر مدتها 98 يوماً متتالياً (14 أسبوعاً) طبقاً لأحكام القانون رقم 83-11 المؤرخ في 02 جويلية 1983 المتعلق بالتأمينات الاجتماعية.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Bottom Signature & Footer Block */}
        <div className="space-y-5 pt-4">
          <div className="flex justify-end text-xs font-bold text-[#2b3c2f]">
            <span>عين مليلة في: <span className="font-mono tabular-nums">{todayIso()}</span></span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="border border-[#1e4d2b]/30 rounded-md p-3 text-center min-h-[112px] flex flex-col justify-between">
              <div className="text-xs font-extrabold text-[#1e4d2b] border-b border-[#1e4d2b]/15 pb-1.5">
                توقيع المعني بالأمر
              </div>
              <div className="text-[10px] text-[#78877a]">Signature de l&apos;agent</div>
            </div>
            <div className="border border-[#1e4d2b]/30 rounded-md p-3 text-center min-h-[112px] flex flex-col justify-between">
              <div className="text-xs font-extrabold text-[#1e4d2b] border-b border-[#1e4d2b]/15 pb-1.5">
                رئيس الوحدة / المصلحة
              </div>
              <div className="text-[10px] text-[#78877a]">Avis &amp; signature du responsable</div>
            </div>
            <div className="border border-[#1e4d2b]/30 rounded-md p-3 text-center min-h-[112px] flex flex-col justify-between bg-[#f8faf8]">
              <div className="text-xs font-extrabold text-[#1e4d2b] border-b border-[#1e4d2b]/15 pb-1.5">
                مصلحة الموارد البشرية / المدير
              </div>
              <div className="text-[10px] text-[#78877a]">Visa, signature &amp; cachet</div>
            </div>
          </div>

          <footer className="pt-2.5 border-t border-[#1e4d2b]/25 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#556658]">
            <span>تعاونية الحبوب والبقول الجافة عين مليلة — ولاية أم البواقي</span>
            <span>تودع النسخة الأصلية بمصلحة الموارد البشرية مرفقة بالوثائق الثبوتية</span>
          </footer>
        </div>
      </div>
    </div>
  );
}

export function MissionOfficialSheet({
  rec,
  logoSrc,
}: {
  rec: MissionRecord;
  logoSrc: string;
}) {
  const daysCount = calcInclusiveDays(rec.dep, rec.ret || rec.dep);

  return (
    <div className="print-area mx-auto w-full max-w-[210mm]">
      <div
        dir="rtl"
        className="official-doc-sheet bg-white text-[#141f16] rounded-xl shadow-[0_12px_40px_rgba(23,38,26,0.14)] p-6 sm:p-9 flex flex-col justify-between gap-5"
        style={{
          border: '2px solid #1e4d2b',
          outline: '1px solid #b8821c',
          outlineOffset: '-6px',
          minHeight: '258mm',
        }}
      >
        <div className="space-y-5">
          {/* Official Letterhead */}
          <header className="pb-3.5 border-b-2 border-[#1e4d2b]">
            <div className="text-center text-[11px] font-bold tracking-wide text-[#172319] mb-2.5">
              الجمهورية الجزائرية الديمقراطية الشعبية
              <div className="text-[10px] font-medium text-[#526356] tracking-wider mt-0.5">
                République Algérienne Démocratique et Populaire
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col items-center gap-1 shrink-0 min-w-[92px]">
                <OfficialLogoMark src={logoSrc} size={86} />
                <span className="font-mono text-[9.5px] font-bold tracking-widest text-[#1e4d2b]">
                  CCLS · 04
                </span>
              </div>

              <div className="text-center flex-1 space-y-1">
                <div className="text-xs font-bold text-[#2f4033]">
                  وزارة الفلاحة والتنمية الريفية والصيد البحري
                </div>
                <div className="text-xs font-semibold text-[#1e4d2b]">
                  الديوان الجزائري المهني للحبوب (OAIC)
                </div>
                <div className="text-[17px] sm:text-[19px] font-extrabold text-[#112416] leading-snug pt-0.5">
                  تعاونية الحبوب والبقول الجافة عين مليلة
                </div>
                <div className="text-[11px] font-semibold text-[#b8821c]">
                  Coopérative des Céréales et des Légumes Secs — Aïn M&apos;lila
                </div>
                <div className="text-[11px] text-[#4e5f51]">
                  مصلحة الوسائل العامة والموارد البشرية
                </div>
              </div>

              <div className="shrink-0 w-[142px] border border-[#1e4d2b]/40 rounded-md p-2.5 text-[10.5px] space-y-1.5 bg-[#f8faf8]">
                <div className="font-bold text-[#1e4d2b] border-b border-[#1e4d2b]/20 pb-1 text-center">
                  أمر بمهمة رسمي
                </div>
                <div className="flex justify-between gap-1 items-center">
                  <span className="text-[#566659]">الرقم:</span>
                  <span className="font-mono font-extrabold text-[#1e4d2b] tabular-nums">
                    N° {rec.num || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-1">
                  <span className="text-[#566659]">التاريخ:</span>
                  <span className="font-mono font-bold text-[#172319] tabular-nums">
                    {todayIso()}
                  </span>
                </div>
              </div>
            </div>
            <div className="h-[2px] w-full bg-[#b8821c] mt-3" />
          </header>

          {/* Title Banner */}
          <div className="text-center py-3 px-6 rounded-md border border-[#1e4d2b] bg-[#f4f8f5]">
            <h2 className="text-[22px] font-extrabold text-[#1e4d2b] tracking-tight">
              تكليف بمهمة — <span className="font-mono tabular-nums">N° {rec.num}</span>
            </h2>
            <div className="text-[11px] font-bold tracking-widest text-[#566659] mt-0.5 uppercase">
              ORDRE DE MISSION OFFICIEL
            </div>
          </div>

          {/* Core Mission Details Table */}
          <section>
            <table className="w-full border-collapse text-[13px]">
              <tbody>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f] w-[26%]">
                    السيد / السيدة
                    <div className="text-[9.5px] font-medium text-[#68786b]">Nom &amp; Prénom</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-extrabold text-[#111e14] w-[30%]">
                    {rec.name || '—'}
                  </td>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f] w-[20%]">
                    الوظيفة
                    <div className="text-[9.5px] font-medium text-[#68786b]">Fonction</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-semibold text-[#172319] w-[24%]">
                    {rec.role || '—'}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    الإقامة الإدارية
                    <div className="text-[9.5px] font-medium text-[#68786b]">Résidence administrative</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-semibold text-[#172319]">
                    {rec.res || '—'}
                  </td>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    الذهاب إلى (الوجهة)
                    <div className="text-[9.5px] font-medium text-[#68786b]">Destination</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-extrabold text-[#1e4d2b]">
                    {rec.dest || '—'}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    برفقة السيد / السيدة
                    <div className="text-[9.5px] font-medium text-[#68786b]">Accompagné(e) de</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-semibold text-[#172319]" colSpan={3}>
                    {rec.acc || '/'}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    سبب التنقل (المهمة)
                    <div className="text-[9.5px] font-medium text-[#68786b]">Motif du déplacement</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-bold text-[#172319]" colSpan={3}>
                    {rec.motif || '—'}
                  </td>
                </tr>
                <tr>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    وسيلة النقل المستعملة
                    <div className="text-[9.5px] font-medium text-[#68786b]">Moyen de transport</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-semibold text-[#172319]">
                    {rec.trans || '—'}
                  </td>
                  <th className="border border-[#1e4d2b]/30 bg-[#f4f7f4] py-2.5 px-3 text-start font-bold text-[#2b3c2f]">
                    لوحة الترقيم
                    <div className="text-[9.5px] font-medium text-[#68786b]">Matricule véhicule</div>
                  </th>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-mono font-bold text-[#172319] tabular-nums">
                    {rec.plate || '/'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Departure / Return Strip */}
          <section>
            <table className="w-full border-collapse text-[13px] text-center">
              <thead>
                <tr className="bg-[#f4f7f4] text-[#2b3c2f]">
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">تاريخ الذهاب</th>
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">ساعة الانطلاق</th>
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">تاريخ الإياب</th>
                  <th className="border border-[#1e4d2b]/30 py-2 px-3 font-bold">المدة</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-mono font-bold tabular-nums">
                    {rec.dep || '—'}
                  </td>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-mono font-bold tabular-nums">
                    {rec.time || '/'}
                  </td>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-mono font-bold tabular-nums">
                    {rec.ret || '/'}
                  </td>
                  <td className="border border-[#1e4d2b]/30 py-2.5 px-3 font-extrabold text-[#1e4d2b] tabular-nums">
                    {daysCount > 0 ? `${daysCount} ${daysCount === 1 ? 'يوم' : daysCount === 2 ? 'يومان' : daysCount <= 10 ? 'أيام' : 'يوماً'}` : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Official Mandate Note */}
          <div className="border border-[#b8821c]/55 bg-[#fbf9f2] rounded-md px-4 py-3 text-[12px] leading-relaxed text-[#253328] text-center">
            <p className="font-bold">
              على السلطات المدنية والعسكرية أن تسمح لحامل هذا الأمر بمهمة التنقل بحرية وفي كل الظروف، وتقديم المساعدة اللازمة له من أجل أداء مهمته.
            </p>
            <p className="text-[10px] text-[#66604d] mt-1">
              Les autorités civiles et militaires sont priées de laisser circuler librement le porteur du présent ordre de mission et de lui prêter aide et assistance en cas de besoin.
            </p>
          </div>

          {/* Receiving Office Visa Stamps Box */}
          <section className="space-y-1.5">
            <div className="text-xs font-extrabold text-[#1e4d2b] flex items-center justify-between border-b border-[#1e4d2b]/25 pb-1">
              <span>تأشيرات الوصول والمغادرة (تملأ من طرف الجهة المستقبلة)</span>
              <span className="text-[10px] font-semibold text-[#667769]">Visas d&apos;arrivée &amp; de départ</span>
            </div>
            <table className="w-full border-collapse text-[11px] text-center">
              <thead>
                <tr className="bg-[#f4f7f4] text-[#2b3c2f]">
                  <th className="border border-[#1e4d2b]/30 py-1.5 px-2 font-bold w-[30%]">الجهة / الموقع المستقبل</th>
                  <th className="border border-[#1e4d2b]/30 py-1.5 px-2 font-bold w-[22%]">تاريخ وساعة الوصول</th>
                  <th className="border border-[#1e4d2b]/30 py-1.5 px-2 font-bold w-[22%]">تاريخ وساعة المغادرة</th>
                  <th className="border border-[#1e4d2b]/30 py-1.5 px-2 font-bold w-[26%]">الختم والتوقيع</th>
                </tr>
              </thead>
              <tbody>
                <tr className="h-[46px]">
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                </tr>
                <tr className="h-[46px]">
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                  <td className="border border-[#1e4d2b]/30">&nbsp;</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        {/* Bottom Signature & Stamp Block */}
        <div className="space-y-4 pt-2">
          <div className="flex justify-between items-center text-xs font-bold text-[#2b3c2f]">
            <span>حرر بـ: عين مليلة في <span className="font-mono tabular-nums">{todayIso()}</span></span>
            <span className="text-[10px] text-[#667769]">Fait à Aïn M&apos;lila</span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="border border-[#1e4d2b]/30 rounded-md p-3 text-center min-h-[108px] flex flex-col justify-between">
              <div className="text-xs font-extrabold text-[#1e4d2b] border-b border-[#1e4d2b]/15 pb-1.5">
                رئيس مصلحة الوسائل العامة
              </div>
              <div className="text-[10px] text-[#78877a]">Signature &amp; cachet du service</div>
            </div>
            <div className="border border-[#1e4d2b]/30 rounded-md p-3 text-center min-h-[108px] flex flex-col justify-between bg-[#f8faf8]">
              <div className="text-xs font-extrabold text-[#1e4d2b] border-b border-[#1e4d2b]/15 pb-1.5">
                المدير العام للتعاونية (الختم والتأشيرة)
              </div>
              <div className="text-[10px] text-[#78877a]">Le Directeur de la CCLS</div>
            </div>
          </div>

          <footer className="pt-2 border-t border-[#1e4d2b]/25 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#556658]">
            <span>تعاونية الحبوب والبقول الجافة عين مليلة — ولاية أم البواقي</span>
            <span>الديوان الجزائري المهني للحبوب (OAIC) · CCLS Aïn M&apos;lila</span>
          </footer>
        </div>
      </div>
    </div>
  );
}

function resolveWordLogoUrl(logoSrc: string): string {
  if (!logoSrc) return '';
  if (logoSrc.startsWith('data:') || logoSrc.startsWith('http://') || logoSrc.startsWith('https://')) {
    return logoSrc;
  }
  return `${window.location.origin}${logoSrc}`;
}

export function downloadAbsenceWord(
  rec: AbsenceRecord,
  empRole?: string,
  logoSrc = DEFAULT_OFFICIAL_LOGO_URL,
): void {
  const isMaternity = rec.code === 'MAT';
  const accent = isMaternity ? '#782147' : '#1e4d2b';
  const title = isMaternity ? 'ورقة عطلة ولادة' : 'ورقة إذن بالغياب';
  const subTitle = isMaternity
    ? 'AUTORISATION DE CONGÉ DE MATERNITÉ'
    : "AUTORISATION D'ABSENCE / DE CONGÉ";
  const daysCount = calcInclusiveDays(rec.from, rec.to);
  const returnDate = rec.to ? getNextDayIso(rec.to) : '—';
  const refCode = `${rec.code}-${rec.mat || '0000'}/${(rec.from || todayIso()).slice(0, 4)}`;
  const absoluteLogo = resolveWordLogoUrl(logoSrc);
  const logoHtml = absoluteLogo
    ? `<img src="${escapeHtml(absoluteLogo)}" width="76" height="76" style="border-radius:50%;" alt="CCLS" />`
    : 'CCLS';

  const html = `<html dir="rtl" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: Tahoma, Arial, sans-serif; color: #141f16; line-height: 1.65; }
  .frame { border: 2px solid ${accent}; padding: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { border: 1px solid #8ea393; padding: 7px 10px; font-size: 12.5px; }
  th { background: #f2f6f3; text-align: right; color: #243628; }
</style></head>
<body>
<div class="frame">
  <div style="text-align:center;font-weight:bold;font-size:12px;">الجمهورية الجزائرية الديمقراطية الشعبية<br><span style="font-size:10px;color:#556658;">République Algérienne Démocratique et Populaire</span></div>
  <table style="border:none;margin-top:8px;">
    <tr style="border:none;">
      <td style="border:none;width:100px;text-align:center;">${logoHtml}<br><span style="font-size:9px;font-weight:bold;color:#1e4d2b;">CCLS · 04</span></td>
      <td style="border:none;text-align:center;">
        <div style="font-size:12px;font-weight:bold;">وزارة الفلاحة والتنمية الريفية والصيد البحري</div>
        <div style="font-size:11px;color:#1e4d2b;font-weight:bold;">الديوان الجزائري المهني للحبوب (OAIC)</div>
        <div style="font-size:17px;font-weight:bold;margin:3px 0;">تعاونية الحبوب والبقول الجافة عين مليلة</div>
        <div style="font-size:10.5px;color:#b8821c;font-weight:bold;">CCLS — Aïn M'lila · مصلحة الموارد البشرية</div>
      </td>
      <td style="border:1px solid #8ea393;width:140px;font-size:11px;background:#f7f9f7;">
        <b>الرقم:</b> ${escapeHtml(refCode)}<br>
        <b>التاريخ:</b> ${escapeHtml(todayIso())}
      </td>
    </tr>
  </table>
  <hr style="border:none;border-top:2px solid #1e4d2b;border-bottom:1.5px solid #b8821c;height:3px;margin:10px 0 14px;" />
  <div style="text-align:center;background:${isMaternity ? '#faf2f6' : '#f4f8f5'};border:1.5px solid ${accent};padding:10px;">
    <div style="font-size:20px;font-weight:bold;color:${accent};">${escapeHtml(title)}</div>
    <div style="font-size:10px;color:#5c6b60;font-weight:bold;">${escapeHtml(subTitle)}</div>
  </div>
  <h4 style="color:#1e4d2b;margin:14px 0 4px;">أولاً: بيانات العامل</h4>
  <table>
    <tr><th style="width:22%;">الاسم واللقب</th><td style="width:36%;"><b>${escapeHtml(rec.name)}</b></td><th style="width:20%;">رقم التسجيل</th><td style="width:22%;">${escapeHtml(rec.mat || '—')}</td></tr>
    <tr><th>الوحدة / المصلحة</th><td>${escapeHtml(rec.site)}</td><th>الوظيفة</th><td>${escapeHtml(empRole || '—')}</td></tr>
  </table>
  <h4 style="color:#1e4d2b;margin:14px 0 4px;">ثانياً: طبيعة الغياب والفترة</h4>
  <table>
    <tr><th>الرمز</th><th>من تاريخ</th><th>إلى تاريخ</th><th>المدة</th><th>استئناف العمل</th></tr>
    <tr style="text-align:center;">
      <td><b>${escapeHtml(isMaternity ? 'MAT (عطلة ولادة)' : rec.code)}</b></td>
      <td>${escapeHtml(rec.from)}</td>
      <td>${escapeHtml(rec.to)}</td>
      <td><b>${daysCount} يوم</b></td>
      <td>${escapeHtml(returnDate)}</td>
    </tr>
  </table>
  <h4 style="color:#1e4d2b;margin:14px 0 4px;">ثالثاً: السبب والمبررات</h4>
  <div style="border:1px solid #8ea393;padding:12px;min-height:60px;font-size:13px;">
    <b>${escapeHtml(rec.reason)}</b>
    ${isMaternity ? '<br><span style="font-size:11px;color:#782147;">عطلة ولادة قانونية مدتها 98 يوماً متتالياً طبقاً للقانون 83-11.</span>' : ''}
  </div>
  <div style="text-align:left;font-size:12px;font-weight:bold;margin:18px 0 10px;">عين مليلة في: ${escapeHtml(todayIso())}</div>
  <table>
    <tr style="height:95px;text-align:center;vertical-align:top;">
      <td style="width:33%;"><b>توقيع المعني بالأمر</b></td>
      <td style="width:33%;"><b>رئيس الوحدة / المصلحة</b></td>
      <td style="width:34%;background:#f7f9f7;"><b>مصلحة الموارد البشرية / المدير</b><br><span style="font-size:10px;color:#68786b;">(الختم والتأشيرة)</span></td>
    </tr>
  </table>
  <div style="margin-top:14px;border-top:1px solid #8ea393;padding-top:6px;font-size:10px;color:#556658;text-align:center;">
    تعاونية الحبوب والبقول الجافة عين مليلة — ولاية أم البواقي · الديوان الجزائري المهني للحبوب (OAIC)
  </div>
</div>
</body></html>`;
  triggerDownload(
    html,
    `${isMaternity ? 'conge_maternite' : 'autorisation_absence'}_${rec.mat || 'doc'}.doc`,
    'application/msword',
  );
}

export function downloadMissionWord(
  rec: MissionRecord,
  logoSrc = DEFAULT_OFFICIAL_LOGO_URL,
): void {
  const safeNum = (rec.num || 'doc').replace(/[\\/]/g, '-');
  const daysCount = calcInclusiveDays(rec.dep, rec.ret || rec.dep);
  const absoluteLogo = resolveWordLogoUrl(logoSrc);
  const logoHtml = absoluteLogo
    ? `<img src="${escapeHtml(absoluteLogo)}" width="76" height="76" style="border-radius:50%;" alt="CCLS" />`
    : 'CCLS';

  const html = `<html dir="rtl" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: Tahoma, Arial, sans-serif; color: #141f16; line-height: 1.65; }
  .frame { border: 2px solid #1e4d2b; padding: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 9px; }
  th, td { border: 1px solid #8ea393; padding: 6.5px 9px; font-size: 12px; }
  th { background: #f2f6f3; text-align: right; color: #243628; }
</style></head>
<body>
<div class="frame">
  <div style="text-align:center;font-weight:bold;font-size:12px;">الجمهورية الجزائرية الديمقراطية الشعبية<br><span style="font-size:10px;color:#556658;">République Algérienne Démocratique et Populaire</span></div>
  <table style="border:none;margin-top:8px;">
    <tr style="border:none;">
      <td style="border:none;width:100px;text-align:center;">${logoHtml}<br><span style="font-size:9px;font-weight:bold;color:#1e4d2b;">CCLS · 04</span></td>
      <td style="border:none;text-align:center;">
        <div style="font-size:12px;font-weight:bold;">وزارة الفلاحة والتنمية الريفية والصيد البحري</div>
        <div style="font-size:11px;color:#1e4d2b;font-weight:bold;">الديوان الجزائري المهني للحبوب (OAIC)</div>
        <div style="font-size:17px;font-weight:bold;margin:3px 0;">تعاونية الحبوب والبقول الجافة عين مليلة</div>
        <div style="font-size:10.5px;color:#b8821c;font-weight:bold;">CCLS — Aïn M'lila · مصلحة الوسائل العامة</div>
      </td>
      <td style="border:1px solid #8ea393;width:148px;font-size:11px;background:#f7f9f7;">
        <b>رقم التكليف:</b> N° ${escapeHtml(rec.num)}<br>
        <b>التاريخ:</b> ${escapeHtml(todayIso())}
      </td>
    </tr>
  </table>
  <hr style="border:none;border-top:2px solid #1e4d2b;border-bottom:1.5px solid #b8821c;height:3px;margin:10px 0 12px;" />
  <div style="text-align:center;background:#f4f8f5;border:1.5px solid #1e4d2b;padding:9px;">
    <div style="font-size:20px;font-weight:bold;color:#1e4d2b;">تكليف بمهمة — N° ${escapeHtml(rec.num)}</div>
    <div style="font-size:10px;color:#5c6b60;font-weight:bold;">ORDRE DE MISSION OFFICIEL</div>
  </div>
  <table>
    <tr><th style="width:24%;">السيد / السيدة</th><td style="width:30%;"><b>${escapeHtml(rec.name)}</b></td><th style="width:20%;">الوظيفة</th><td style="width:26%;">${escapeHtml(rec.role)}</td></tr>
    <tr><th>الإقامة الإدارية</th><td>${escapeHtml(rec.res)}</td><th>الذهاب إلى</th><td><b>${escapeHtml(rec.dest)}</b></td></tr>
    <tr><th>برفقة السيد / السيدة</th><td colspan="3">${escapeHtml(rec.acc || '/')}</td></tr>
    <tr><th>سبب التنقل</th><td colspan="3"><b>${escapeHtml(rec.motif)}</b></td></tr>
    <tr><th>وسيلة النقل</th><td>${escapeHtml(rec.trans)}</td><th>لوحة الترقيم</th><td>${escapeHtml(rec.plate || '/')}</td></tr>
  </table>
  <table>
    <tr style="text-align:center;"><th>تاريخ الذهاب</th><th>ساعة الانطلاق</th><th>تاريخ الإياب</th><th>المدة</th></tr>
    <tr style="text-align:center;">
      <td><b>${escapeHtml(rec.dep)}</b></td>
      <td>${escapeHtml(rec.time || '/')}</td>
      <td><b>${escapeHtml(rec.ret || '/')}</b></td>
      <td><b>${daysCount} يوم</b></td>
    </tr>
  </table>
  <div style="border:1px solid #b8821c;background:#fbf9f2;padding:9px;margin-top:11px;font-size:11.5px;text-align:center;">
    <b>على السلطات المدنية والعسكرية أن تسمح لحامل هذا الأمر بمهمة التنقل بحرية وفي كل الظروف، وتقديم المساعدة اللازمة له من أجل أداء مهمته.</b>
  </div>
  <h4 style="color:#1e4d2b;margin:12px 0 4px;">تأشيرات الوصول والمغادرة</h4>
  <table>
    <tr style="text-align:center;"><th>الجهة المستقبلة</th><th>تاريخ وساعة الوصول</th><th>تاريخ وساعة المغادرة</th><th>الختم والتوقيع</th></tr>
    <tr style="height:40px;"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
    <tr style="height:40px;"><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
  </table>
  <div style="text-align:left;font-size:12px;font-weight:bold;margin:14px 0 8px;">حرر بـ: عين مليلة في ${escapeHtml(todayIso())}</div>
  <table>
    <tr style="height:92px;text-align:center;vertical-align:top;">
      <td style="width:50%;"><b>رئيس مصلحة الوسائل العامة</b></td>
      <td style="width:50%;background:#f7f9f7;"><b>المدير العام للتعاونية (الختم والتأشيرة)</b></td>
    </tr>
  </table>
  <div style="margin-top:12px;border-top:1px solid #8ea393;padding-top:6px;font-size:10px;color:#556658;text-align:center;">
    تعاونية الحبوب والبقول الجافة عين مليلة — ولاية أم البواقي · الديوان الجزائري المهني للحبوب (OAIC)
  </div>
</div>
</body></html>`;
  triggerDownload(html, `ordre_mission_${safeNum}.doc`, 'application/msword');
}
