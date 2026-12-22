import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  FileCheck,
  FileText,
  Landmark,
  Layers,
  MapPin,
  Phone,
  PieChart,
  ShieldCheck,
  Sprout,
  Target,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Wheat,
} from 'lucide-react';
import type { IconName, SoftTone } from '../types';

export const ICON_MAP: Record<IconName, LucideIcon> = {
  Users,
  Building2,
  CalendarCheck,
  CalendarX,
  FileText,
  Briefcase,
  Award,
  ShieldCheck,
  TrendingUp,
  BarChart3,
  PieChart,
  Activity,
  Clock,
  MapPin,
  Wheat,
  Sprout,
  Truck,
  Landmark,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Phone,
  Layers,
  UserCheck,
  Target,
  Compass,
  FileCheck,
};

export const ICON_NAMES = Object.keys(ICON_MAP) as IconName[];

export const TONE_STYLES: Record<
  SoftTone,
  {
    labelAr: string;
    labelFr: string;
    bg: string;
    text: string;
    swatch: string;
    accentHex: string;
  }
> = {
  forest: {
    labelAr: 'أخضر غابي',
    labelFr: 'Forêt',
    bg: 'bg-[#e3ede5]',
    text: 'text-[#1e4d2b]',
    swatch: '#1e4d2b',
    accentHex: '#1e4d2b',
  },
  wheat: {
    labelAr: 'ذهبي قمح',
    labelFr: 'Blé doré',
    bg: 'bg-[#f4ebd6]',
    text: 'text-[#966510]',
    swatch: '#b8821c',
    accentHex: '#b8821c',
  },
  teal: {
    labelAr: 'أخضر بحري',
    labelFr: 'Sarcelle',
    bg: 'bg-[#e1eeec]',
    text: 'text-[#1e605d]',
    swatch: '#2b7a78',
    accentHex: '#2b7a78',
  },
  sky: {
    labelAr: 'أزرق هادئ',
    labelFr: 'Ciel',
    bg: 'bg-[#e2ecf3]',
    text: 'text-[#28567a]',
    swatch: '#3b6d94',
    accentHex: '#3b6d94',
  },
  slate: {
    labelAr: 'رمادي صخري',
    labelFr: 'Ardoise',
    bg: 'bg-[#e7ebe8]',
    text: 'text-[#394b3e]',
    swatch: '#4a5f50',
    accentHex: '#4a5f50',
  },
  rose: {
    labelAr: 'عنابي ناعم',
    labelFr: 'Rose doux',
    bg: 'bg-[#f3e4e4]',
    text: 'text-[#8f2929]',
    swatch: '#b43232',
    accentHex: '#b43232',
  },
};

export const TONE_KEYS = Object.keys(TONE_STYLES) as SoftTone[];

export function DynamicIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: IconName;
  className?: string;
}) {
  const IconComp = ICON_MAP[name] || BarChart3;
  return <IconComp className={className} />;
}

export function SoftIconBadge({
  icon,
  tone,
  size = 'md',
}: {
  icon: IconName;
  tone: SoftTone;
  size?: 'sm' | 'md' | 'lg';
}) {
  const st = TONE_STYLES[tone] || TONE_STYLES.forest;
  const dims =
    size === 'sm' ? 'w-8 h-8 rounded-xl' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';
  return (
    <div
      className={`${dims} ${st.bg} ${st.text} flex items-center justify-center shrink-0`}
      style={{
        boxShadow:
          'inset 2px 2px 5px rgba(23,38,26,0.06), inset -2px -2px 5px rgba(255,255,255,0.85)',
      }}
    >
      <DynamicIcon name={icon} className={iconSize} />
    </div>
  );
}

export function IconPickerGrid({
  value,
  onChange,
}: {
  value: IconName;
  onChange: (name: IconName) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-2 max-h-44 overflow-y-auto p-2 rounded-2xl soft-inset">
      {ICON_NAMES.map((iconName) => {
        const active = value === iconName;
        return (
          <button
            key={iconName}
            type="button"
            title={iconName}
            onClick={() => onChange(iconName)}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
              active
                ? 'bg-[#1e4d2b] text-white shadow-md scale-105'
                : 'text-[#3f5143] hover:bg-white/70 hover:text-[#1e4d2b]'
            }`}
          >
            <DynamicIcon name={iconName} className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}
