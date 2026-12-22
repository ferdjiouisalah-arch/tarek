import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  Archive,
  Award,
  Briefcase,
  Building2,
  CalendarCheck,
  Cloud,
  CloudUpload,
  FileCheck,
  Globe,
  Heart,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  ShieldCheck,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import type {
  DashboardLayout,
  HrisDB,
  Lang,
  TabId,
  ToastMessage,
  UserAccount,
} from './types';
import {
  DAYS_16_15,
  NAV_LABELS,
  daysUntilDate,
  getNextDayIso,
  loadDb,
  loadLayout,
  saveDb,
  saveLayout,
} from './data/defaults';
import { auth, signInWithGoogle, signOutFirebase } from './firebase';
import {
  loadCloudWorkspace,
  syncDiffToCloud,
  syncWorkspaceMeta,
  updateWorkspaceMonth,
  uploadLocalWorkspaceToCloud,
} from './lib/firestoreSync';
import { ErrorBoundary } from './components/ErrorBoundary';
import DashboardView from './components/DashboardView';
import {
  AbsenceModule,
  AttendanceModule,
  AwardsModule,
  BackupAuditModule,
  ContractsModule,
  DemographicsModule,
  EmployeesModule,
  MissionModule,
  ServicesModule,
  SitesModule,
  UsersModule,
} from './components/HrisModules';

const NAV_ITEMS: { id: TabId; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dash', icon: LayoutDashboard },
  { id: 'sites', icon: Building2 },
  { id: 'services', icon: Layers },
  { id: 'emp', icon: Users },
  { id: 'demographics', icon: Heart },
  { id: 'att', icon: CalendarCheck },
  { id: 'absence', icon: FileCheck },
  { id: 'mission', icon: Plane },
  { id: 'contracts', icon: Briefcase },
  { id: 'awards', icon: Award },
  { id: 'users', icon: ShieldCheck },
  { id: 'backup', icon: Archive },
];

export default function App() {
  const [db, setDb] = useState<HrisDB>(() => loadDb());
  const [layout, setLayout] = useState<DashboardLayout>(() => loadLayout());
  const [lang, setLang] = useState<Lang>('ar');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('dash');
  const [activeMonth, setActiveMonth] = useState('2026-12');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Firebase Auth & Cloud Database state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<string | null>(null);
  const cloudWorkspaceExistsRef = useRef(false);

  // Login form state
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');

  // Password modal state
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [pmUser, setPmUser] = useState('');
  const [pmNew, setPmNew] = useState('');

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastCounter = useRef(1);

  const isAr = lang === 'ar';

  useEffect(() => {
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.documentElement.lang = isAr ? 'ar' : 'fr';
  }, [isAr]);

  const notify = (text: string, type: ToastMessage['type'] = 'info') => {
    const id = toastCounter.current++;
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const applyCloudSnapshot = (
    loaded: Awaited<ReturnType<typeof loadCloudWorkspace>>,
  ) => {
    if (!loaded.exists || !loaded.dbPatch) return;
    if (loaded.activeMonth) setActiveMonth(loaded.activeMonth);
    setDb((prev) => {
      const merged: HrisDB = {
        ...prev,
        ...loaded.dbPatch,
        users: prev.users,
      };
      saveDb(merged);
      return merged;
    });
    if (loaded.layout) {
      setLayout(loaded.layout);
      saveLayout(loaded.layout);
    }
    cloudWorkspaceExistsRef.current = true;
    setCloudSyncedAt(new Date().toLocaleTimeString(isAr ? 'ar-DZ' : 'fr-DZ'));
  };

  // Subscribe to Firebase auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        cloudWorkspaceExistsRef.current = false;
        setCloudSyncedAt(null);
        return;
      }
      try {
        const loaded = await loadCloudWorkspace(user.uid);
        if (loaded.exists) {
          applyCloudSnapshot(loaded);
        } else {
          cloudWorkspaceExistsRef.current = false;
        }
      } catch {
        // Structured error already logged by handleFirestoreError
      }
    });
    return unsub;
  }, []);

  const updateDb = (updater: (draft: HrisDB) => void, auditMsg?: string) => {
    let prevSnapshot: HrisDB | null = null;
    let nextSnapshot: HrisDB | null = null;
    setDb((prev) => {
      prevSnapshot = prev;
      const next = structuredClone(prev);
      updater(next);
      if (auditMsg) {
        next.audit.unshift({
          time: new Date().toLocaleString(isAr ? 'ar-DZ' : 'fr-DZ'),
          user: currentUser?.user || firebaseUser?.email || 'system',
          msg: auditMsg,
        });
        next.audit = next.audit.slice(0, 120);
      }
      saveDb(next);
      nextSnapshot = next;
      return next;
    });

    if (
      authReady &&
      firebaseUser &&
      cloudWorkspaceExistsRef.current &&
      prevSnapshot &&
      nextSnapshot
    ) {
      const uid = firebaseUser.uid;
      syncDiffToCloud(uid, prevSnapshot, nextSnapshot, activeMonth, layout, layout)
        .then(() => {
          setCloudSyncedAt(new Date().toLocaleTimeString(isAr ? 'ar-DZ' : 'fr-DZ'));
        })
        .catch(() => {
          notify(
            isAr ? 'تعذّرت مزامنة التغيير مع السحابة، تم الحفظ محلياً' : 'Sync cloud échouée (sauvé localement)',
            'error',
          );
        });
    }
  };

  const handleLayoutChange = (next: DashboardLayout) => {
    setLayout(next);
    saveLayout(next);
    if (authReady && firebaseUser && cloudWorkspaceExistsRef.current) {
      syncWorkspaceMeta(firebaseUser.uid, next, db.hiddenAwardEmpIds)
        .then(() => {
          setCloudSyncedAt(new Date().toLocaleTimeString(isAr ? 'ar-DZ' : 'fr-DZ'));
        })
        .catch(() => {
          notify(isAr ? 'تعذّر حفظ تخطيط اللوحة سحابياً' : 'Erreur sync disposition', 'error');
        });
    }
  };

  const handleMonthChange = (nextMonth: string) => {
    setActiveMonth(nextMonth);
    if (authReady && firebaseUser && cloudWorkspaceExistsRef.current) {
      updateWorkspaceMonth(firebaseUser.uid, nextMonth).catch(() => {
        // Logged via handleFirestoreError
      });
    }
  };

  const replaceDb = (next: HrisDB) => {
    setDb(next);
    saveDb(next);
  };

  const handleCloudSignIn = async (enterApp = false) => {
    setCloudBusy(true);
    try {
      const user = await signInWithGoogle();
      setFirebaseUser(user);
      const loaded = await loadCloudWorkspace(user.uid);
      if (loaded.exists) {
        applyCloudSnapshot(loaded);
        notify(
          isAr ? 'تم الاتصال وتحميل البيانات من قاعدة البيانات السحابية' : 'Données chargées depuis le Cloud',
          'success',
        );
      } else {
        cloudWorkspaceExistsRef.current = false;
        notify(
          isAr
            ? 'تم الربط بنجاح. اضغط "رفع البيانات المحلية" لتهيئة قاعدة البيانات السحابية.'
            : 'Connecté. Cliquez sur « Envoyer vers Cloud » pour initialiser la base.',
          'info',
        );
      }
      if (enterApp) {
        setCurrentUser({
          user: user.displayName || user.email?.split('@')[0] || 'admin',
          pass: '',
          role: 'admin',
          scope: 'ALL',
        });
        setActiveTab('dash');
      }
    } catch {
      notify(isAr ? 'تعذّر تسجيل الدخول بحساب Google' : 'Échec de connexion Google', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudSignOut = async () => {
    setCloudBusy(true);
    try {
      await signOutFirebase();
      setFirebaseUser(null);
      cloudWorkspaceExistsRef.current = false;
      setCloudSyncedAt(null);
      notify(isAr ? 'تم فصل الحساب السحابي' : 'Compte Cloud déconnecté', 'info');
    } catch {
      notify(isAr ? 'تعذّر فصل الحساب' : 'Erreur déconnexion', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudUpload = async () => {
    if (!firebaseUser) return;
    setCloudBusy(true);
    try {
      const count = await uploadLocalWorkspaceToCloud(
        firebaseUser.uid,
        db,
        layout,
        activeMonth,
      );
      cloudWorkspaceExistsRef.current = true;
      setCloudSyncedAt(new Date().toLocaleTimeString(isAr ? 'ar-DZ' : 'fr-DZ'));
      notify(
        isAr ? `تم رفع ${count} سجل بنجاح إلى قاعدة البيانات السحابية` : `${count} enregistrements envoyés`,
        'success',
      );
    } catch {
      notify(isAr ? 'تعذّر رفع البيانات إلى السحابة' : 'Échec de l’envoi Cloud', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudPull = async () => {
    if (!firebaseUser) return;
    setCloudBusy(true);
    try {
      const loaded = await loadCloudWorkspace(firebaseUser.uid);
      if (loaded.exists) {
        applyCloudSnapshot(loaded);
        notify(isAr ? 'تم استرجاع أحدث البيانات من السحابة' : 'Données récupérées du Cloud', 'success');
      } else {
        notify(isAr ? 'لا توجد بيانات محفوظة سحابياً بعد' : 'Aucune donnée Cloud trouvée', 'info');
      }
    } catch {
      notify(isAr ? 'تعذّر استرجاع البيانات من السحابة' : 'Échec de récupération Cloud', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const scopedEmployees = useMemo(() => {
    if (!currentUser || currentUser.scope === 'ALL') return db.employees;
    return db.employees.filter((e) => e.site === currentUser.scope);
  }, [db.employees, currentUser]);

  const expiringContractsCount = useMemo(
    () =>
      db.contracts.filter((c) => {
        const d = daysUntilDate(c.end);
        return d !== null && d <= 15;
      }).length,
    [db.contracts],
  );

  const attendanceAlertsCount = useMemo(() => {
    const overAbsent = scopedEmployees.filter((emp) => {
      const row = db.attendance[`${activeMonth}_${emp.id}`] || DAYS_16_15.map(() => 'P');
      return row.filter((v) => v === 'A').length > 2;
    }).length;
    const leaveReturns = db.absences.filter((rec) => {
      if (rec.code !== 'CA' && rec.code !== 'CM' && rec.code !== 'CE' && rec.code !== 'MAT') {
        return false;
      }
      const daysLeft = daysUntilDate(getNextDayIso(rec.to));
      return daysLeft !== null && daysLeft >= 0 && daysLeft <= 1;
    }).length;
    return overAbsent + leaveReturns;
  }, [scopedEmployees, db.attendance, db.absences, activeMonth]);

  const handleLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const u = loginUser.trim();
    const found = db.users.find((x) => x.user === u && x.pass === loginPass);
    if (!found) {
      setLoginError(isAr ? 'بيانات الدخول غير صحيحة' : 'Identifiants incorrects');
      return;
    }
    setLoginError('');
    setCurrentUser(found);
    setActiveTab('dash');
    setDb((prev) => {
      const next = structuredClone(prev);
      next.audit.unshift({
        time: new Date().toLocaleString(isAr ? 'ar-DZ' : 'fr-DZ'),
        user: found.user,
        msg: 'تسجيل دخول',
      });
      next.audit = next.audit.slice(0, 120);
      saveDb(next);
      return next;
    });
    notify(isAr ? `مرحباً ${found.user}` : `Bienvenue ${found.user}`, 'success');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setLoginUser('');
    setLoginPass('');
    setLoginError('');
    setSidebarOpen(false);
  };

  const openPassModal = (fromLogin: boolean) => {
    setPmUser(fromLogin ? loginUser.trim() : currentUser?.user || '');
    setPmNew('');
    setPassModalOpen(true);
  };

  const saveNewPass = () => {
    const u = pmUser.trim();
    if (!u || !pmNew) {
      notify(isAr ? 'تحقق من اسم المستخدم وكلمة السر' : 'Vérifiez les champs', 'error');
      return;
    }
    const exists = db.users.some((x) => x.user === u);
    if (!exists) {
      notify(isAr ? 'المستخدم غير موجود' : 'Utilisateur introuvable', 'error');
      return;
    }
    updateDb((draft) => {
      const target = draft.users.find((x) => x.user === u);
      if (target) target.pass = pmNew;
    }, `تغيير كلمة السر للمستخدم ${u}`);
    setPassModalOpen(false);
    notify(isAr ? 'تم تحديث كلمة السر بنجاح' : 'Mot de passe mis à jour', 'success');
  };

  const toastLayer = (
    <div className="fixed bottom-5 start-5 z-50 flex flex-col gap-2 pointer-events-none no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-2xl px-4 py-2.5 text-xs font-semibold shadow-lg transition-all ${
            t.type === 'success'
              ? 'bg-[#1e4d2b] text-[#f3f8f4]'
              : t.type === 'error'
              ? 'bg-[#942929] text-white'
              : 'bg-[#f6f9f6] text-[#172319] border border-[#172319]/10'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );

  const passModal = passModalOpen && (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#142016]/35 backdrop-blur-[3px]">
      <div className="soft-surface rounded-3xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-[#172319]">
            {isAr ? 'تغيير كلمة السر' : 'Changer le mot de passe'}
          </h3>
          <button type="button" onClick={() => setPassModalOpen(false)} className="soft-icon-btn">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'اسم المستخدم' : "Nom d'utilisateur"}
            </label>
            <input className="soft-input" value={pmUser} onChange={(e) => setPmUser(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#556658] mb-1">
              {isAr ? 'كلمة السر الجديدة' : 'Nouveau mot de passe'}
            </label>
            <input
              className="soft-input"
              type="password"
              value={pmNew}
              onChange={(e) => setPmNew(e.target.value)}
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={() => setPassModalOpen(false)} className="soft-btn">
            {isAr ? 'إلغاء' : 'Annuler'}
          </button>
          <button type="button" onClick={saveNewPass} className="soft-btn-primary">
            {isAr ? 'حفظ' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );

  // ==================== LOGIN SCREEN ====================
  if (!currentUser) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen flex items-center justify-center p-5">
          <div className="soft-surface rounded-[2rem] w-full max-w-md p-8 space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div
                className="w-14 h-14 rounded-2xl bg-[#e3ede5] text-[#1e4d2b] flex items-center justify-center shrink-0"
                style={{
                  boxShadow:
                    'inset 2px 2px 5px rgba(23,38,26,0.08), inset -2px -2px 5px rgba(255,255,255,0.9)',
                }}
              >
                <Wheat className="w-7 h-7" />
              </div>
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'ar' ? 'fr' : 'ar'))}
                className="soft-btn !py-1.5 !px-3 !text-xs"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{isAr ? 'FR' : 'AR'}</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#172319] leading-snug">
                {isAr
                  ? 'تعاونية الحبوب والبقول الجافة عين مليلة'
                  : "CCLS Aïn M'lila"}
              </h1>
              <p className="text-xs text-[#5d6e60]">
                {isAr
                  ? "CCLS Aïn M'lila · نظام الموارد البشرية"
                  : 'Système de Gestion des Ressources Humaines (HRIS)'}
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1.5">
                  {isAr ? 'اسم المستخدم' : "Nom d'utilisateur"}
                </label>
                <input
                  className="soft-input"
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder={isAr ? 'أدخل اسم المستخدم' : 'Utilisateur'}
                  autoComplete="off"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#556658] mb-1.5">
                  {isAr ? 'كلمة السر' : 'Mot de passe'}
                </label>
                <input
                  className="soft-input"
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder={isAr ? 'أدخل كلمة السر' : '••••'}
                  autoComplete="new-password"
                />
              </div>

              {loginError && (
                <p className="text-xs font-semibold text-[#962626] bg-[#f7e7e7] rounded-xl px-3 py-2">
                  {loginError}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button type="submit" className="soft-btn-primary flex-1 !py-2.5">
                  {isAr ? 'دخول' : 'Connexion'}
                </button>
                <button
                  type="button"
                  onClick={() => openPassModal(true)}
                  className="soft-btn !py-2.5"
                  title={isAr ? 'تغيير كلمة السر' : 'Changer le mot de passe'}
                >
                  <KeyRound className="w-4 h-4" />
                </button>
              </div>
            </form>

            <div className="pt-2 border-t border-[#172319]/8 space-y-2">
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => handleCloudSignIn(true)}
                className="soft-btn w-full !py-2.5 justify-center text-xs font-bold"
              >
                <Cloud className="w-4 h-4 text-[#1e4d2b]" />
                <span>
                  {isAr
                    ? 'الدخول عبر قاعدة البيانات السحابية (Google)'
                    : 'Connexion Cloud (Google)'}
                </span>
              </button>
            </div>
          </div>

          {passModal}
          {toastLayer}
        </div>
      </ErrorBoundary>
    );
  }

  // ==================== MAIN WORKSPACE ====================
  return (
    <ErrorBoundary>
      <div className="min-h-screen flex">
        {/* Mobile backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-[#142016]/30 backdrop-blur-[2px] lg:hidden no-print"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Soft Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 z-40 h-screen w-[272px] shrink-0 p-4 flex flex-col gap-4 transition-transform duration-200 no-print ${
            sidebarOpen
              ? 'translate-x-0'
              : isAr
              ? 'translate-x-full lg:translate-x-0'
              : '-translate-x-full lg:translate-x-0'
          }`}
          style={{
            background: 'linear-gradient(180deg, #eff3ef 0%, #e7ede7 100%)',
            borderInlineEnd: '1px solid rgba(255,255,255,0.75)',
            boxShadow: '4px 0 20px rgba(23,38,26,0.06)',
          }}
        >
          <div className="flex items-center justify-between gap-2 px-2 pb-3 border-b border-[#172319]/8">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl bg-[#e0ece2] text-[#1e4d2b] flex items-center justify-center shrink-0"
                style={{
                  boxShadow:
                    'inset 2px 2px 4px rgba(23,38,26,0.07), inset -2px -2px 4px rgba(255,255,255,0.9)',
                }}
              >
                <Wheat className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#172319] truncate">
                  {isAr ? 'تعاونية الحبوب عين مليلة' : "CCLS Aïn M'lila"}
                </div>
                <div className="text-[11px] text-[#5d6e60] truncate">
                  {isAr ? 'إدارة الموارد البشرية' : 'Gestion RH'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="soft-icon-btn lg:hidden"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto space-y-1.5 px-1">
            {NAV_ITEMS.map(({ id, icon: Icon }) => {
              const active = activeTab === id;
              const label = isAr ? NAV_LABELS[id].ar : NAV_LABELS[id].fr;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setSidebarOpen(false);
                  }}
                  className={`soft-nav-item ${active ? 'soft-nav-item-active' : ''}`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1e4d2b]' : 'text-[#667769]'}`} />
                  <span className="truncate flex-1">{label}</span>
                  {id === 'att' && attendanceAlertsCount > 0 && (
                    <span
                      className="font-mono text-[11px] font-bold text-[#962626] tabular-nums shrink-0"
                      title={isAr ? 'تنبيهات الحضور والعودة من العطلة' : 'Alertes présence'}
                    >
                      ({attendanceAlertsCount})
                    </span>
                  )}
                  {id === 'contracts' && expiringContractsCount > 0 && (
                    <span
                      className="font-mono text-[11px] font-bold text-[#9a6306] tabular-nums shrink-0"
                      title={isAr ? 'عقود تنتهي خلال 15 يوماً' : 'Contrats ≤ 15 j'}
                    >
                      ({expiringContractsCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Clean Top Bar */}
          <header className="sticky top-0 z-20 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 no-print backdrop-blur-md bg-[#edf1ed]/82 border-b border-[#172319]/6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="soft-icon-btn lg:hidden"
                aria-label="Menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0 truncate">
                <strong className="font-bold text-[#172319] whitespace-nowrap">{currentUser.user}</strong>
                <span className="text-[#94a396]" aria-hidden="true">·</span>
                <span className="text-xs text-[#546657] truncate">
                  {currentUser.scope === 'ALL'
                    ? isAr
                      ? 'نطاق شامل'
                      : 'Portée globale'
                    : currentUser.scope}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!firebaseUser ? (
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => handleCloudSignIn(false)}
                  className="soft-btn !py-1.5 !px-3 !text-xs hidden md:inline-flex"
                  title={isAr ? 'ربط قاعدة البيانات السحابية' : 'Connecter Cloud DB'}
                >
                  <Cloud className="w-3.5 h-3.5 text-[#1e4d2b]" />
                  <span>{isAr ? 'ربط السحابة' : 'Cloud DB'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={handleCloudUpload}
                  className="soft-btn !py-1.5 !px-3 !text-xs hidden md:inline-flex"
                  title={firebaseUser.email || ''}
                >
                  <CloudUpload className="w-3.5 h-3.5 text-[#1e4d2b]" />
                  <span>
                    {cloudWorkspaceExistsRef.current
                      ? isAr
                        ? 'مزامنة'
                        : 'Sync'
                      : isAr
                      ? 'رفع للسحابة'
                      : 'Initialiser Cloud'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'ar' ? 'fr' : 'ar'))}
                className="soft-btn !py-1.5 !px-3 !text-xs"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{isAr ? 'AR / FR' : 'FR / AR'}</span>
              </button>
              <button
                type="button"
                onClick={() => openPassModal(false)}
                className="soft-btn !py-1.5 !px-3 !text-xs hidden sm:inline-flex"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{isAr ? 'كلمة السر' : 'Mot de passe'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="soft-btn-danger !py-1.5 !px-3 !text-xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? 'خروج' : 'Sortie'}</span>
              </button>
            </div>
          </header>

          {/* Active Module Viewport */}
          <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
            {activeTab === 'dash' && (
              <DashboardView
                db={db}
                employees={scopedEmployees}
                layout={layout}
                lang={lang}
                activeMonth={activeMonth}
                onChangeMonth={handleMonthChange}
                onChangeLayout={handleLayoutChange}
                onNotify={notify}
              />
            )}

            {activeTab === 'sites' && (
              <SitesModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'services' && (
              <ServicesModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'emp' && (
              <EmployeesModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'demographics' && (
              <DemographicsModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'att' && (
              <AttendanceModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                activeMonth={activeMonth}
                onChangeMonth={handleMonthChange}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'absence' && (
              <AbsenceModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'mission' && (
              <MissionModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'contracts' && (
              <ContractsModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'awards' && (
              <AwardsModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'users' && (
              <UsersModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onNotify={notify}
              />
            )}

            {activeTab === 'backup' && (
              <BackupAuditModule
                db={db}
                employees={scopedEmployees}
                currentUser={currentUser}
                lang={lang}
                onUpdateDb={updateDb}
                onReplaceDb={replaceDb}
                onNotify={notify}
                cloudEmail={firebaseUser?.email || null}
                cloudBusy={cloudBusy}
                cloudSyncedAt={cloudSyncedAt}
                onCloudSignIn={() => handleCloudSignIn(false)}
                onCloudSignOut={handleCloudSignOut}
                onCloudUpload={handleCloudUpload}
                onCloudPull={handleCloudPull}
              />
            )}
          </main>
        </div>

        {passModal}
        {toastLayer}
      </div>
    </ErrorBoundary>
  );
}
