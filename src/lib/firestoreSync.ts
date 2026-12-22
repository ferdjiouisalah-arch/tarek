import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DAYS_16_15 } from '../data/defaults';
import { db as firestore, handleFirestoreError, OperationType } from '../firebase';
import type {
  AbsenceRecord,
  AttendanceCode,
  AuditEntry,
  AwardRecord,
  ContractRecord,
  DashboardChartCard,
  DashboardKpiCard,
  DashboardLayout,
  Employee,
  HrisDB,
  MissionRecord,
  Site,
  SiteType,
} from '../types';

const VALID_SITE_TYPES: SiteType[] = ['service', 'complex', 'unit', 'center', 'station', 'pos', 'site'];
const VALID_ATT_CODES: AttendanceCode[] = ['P', 'A', 'AJ', 'CA', 'CM', 'CE', 'MAT', 'M'];
const VALID_CONTRACT_TYPES = ['CDI', 'CDD', 'إدماج', 'تمهين'] as const;

export function sanitizeDocId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function nonEmptyStr(val: unknown, fallback: string, maxLen: number): string {
  const s = String(val ?? '').trim();
  return (s.length > 0 ? s : fallback).slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeAttCodes(codes: unknown): AttendanceCode[] {
  const arr = Array.isArray(codes) ? codes : [];
  return DAYS_16_15.map((_, i) => {
    const c = arr[i] as AttendanceCode;
    return VALID_ATT_CODES.includes(c) ? c : 'P';
  });
}

function serializeSiteFields(ownerId: string, s: Site, order: number) {
  return {
    ownerId,
    name: nonEmptyStr(s.name, 'موقع عمل', 140),
    type: VALID_SITE_TYPES.includes(s.type) ? s.type : 'site',
    order: clampNum(order, 0, 10000),
  };
}

function serializeEmployeeFields(ownerId: string, e: Employee) {
  return {
    ownerId,
    mat: clampStr(e.mat, 40),
    name: nonEmptyStr(e.name, 'عامل', 140),
    site: nonEmptyStr(e.site, 'غير محدد', 140),
    role: clampStr(e.role, 120),
    ccp: clampStr(e.ccp, 60),
    phone: clampStr(e.phone, 40),
    hire: clampStr(e.hire, 20),
    birth: clampStr(e.birth, 20),
    gender: e.gender === 'female' ? 'female' : 'male',
    maritalStatus: e.maritalStatus === 'single' ? 'single' : 'married',
    childrenCount: Math.round(clampNum(e.childrenCount ?? 0, 0, 30)),
    notes: Array.isArray(e.notes) ? e.notes.slice(0, 30).map((n) => clampStr(n, 240)) : [],
    certs: Array.isArray(e.certs) ? e.certs.slice(0, 30).map((c) => clampStr(c, 240)) : [],
  };
}

function serializeAbsenceFields(ownerId: string, a: AbsenceRecord) {
  return {
    ownerId,
    name: nonEmptyStr(a.name, 'عامل', 140),
    mat: clampStr(a.mat, 40),
    site: clampStr(a.site, 140),
    code: VALID_ATT_CODES.includes(a.code) ? a.code : 'AJ',
    from: clampStr(a.from, 20),
    to: clampStr(a.to, 20),
    reason: clampStr(a.reason, 300),
  };
}

function serializeMissionFields(ownerId: string, m: MissionRecord) {
  return {
    ownerId,
    num: nonEmptyStr(m.num, '0000/2026', 60),
    name: nonEmptyStr(m.name, 'عامل', 140),
    role: clampStr(m.role, 120),
    res: clampStr(m.res, 140),
    dest: clampStr(m.dest, 140),
    acc: clampStr(m.acc, 140),
    motif: clampStr(m.motif, 240),
    trans: clampStr(m.trans, 140),
    plate: clampStr(m.plate, 60),
    dep: clampStr(m.dep, 20),
    ret: clampStr(m.ret, 20),
    time: clampStr(m.time, 20),
  };
}

function serializeContractFields(ownerId: string, c: ContractRecord) {
  return {
    ownerId,
    empName: nonEmptyStr(c.empName, 'عامل', 140),
    type: (VALID_CONTRACT_TYPES as readonly string[]).includes(c.type) ? c.type : 'CDD',
    start: clampStr(c.start, 20),
    end: clampStr(c.end, 20),
  };
}

function serializeAwardFields(ownerId: string, a: AwardRecord) {
  return {
    ownerId,
    name: nonEmptyStr(a.name, 'عامل', 140),
    site: clampStr(a.site, 140),
    years: Math.round(clampNum(a.years, 0, 80)),
    medal: clampStr(a.medal, 80),
    retYear: clampStr(a.retYear, 20),
    note: clampStr(a.note, 240),
  };
}

function normalizeMonth(month: string): string {
  return /^\d{4}-\d{2}$/.test(month) ? month : '2026-12';
}

export async function ensureWorkspaceRoot(uid: string, activeMonth: string): Promise<void> {
  const path = `workspaces/${uid}`;
  const ref = doc(firestore, 'workspaces', uid);
  const safeMonth = normalizeMonth(activeMonth);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        title: 'تعاونية الحبوب والبقول الجافة عين مليلة',
        activeMonth: safeMonth,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.activeMonth !== safeMonth) {
      await updateDoc(ref, {
        activeMonth: safeMonth,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWorkspaceMonth(uid: string, activeMonth: string): Promise<void> {
  const path = `workspaces/${uid}`;
  try {
    await updateDoc(doc(firestore, 'workspaces', uid), {
      activeMonth: normalizeMonth(activeMonth),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertSite(uid: string, site: Site, order: number): Promise<void> {
  const id = sanitizeDocId(site.id, 's');
  const path = `workspaces/${uid}/sites/${id}`;
  const ref = doc(firestore, 'workspaces', uid, 'sites', id);
  const fields = serializeSiteFields(uid, site, order);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: fields.name,
        type: fields.type,
        order: fields.order,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSiteDoc(uid: string, siteId: string): Promise<void> {
  const id = sanitizeDocId(siteId, 's');
  const path = `workspaces/${uid}/sites/${id}`;
  try {
    await deleteDoc(doc(firestore, 'workspaces', uid, 'sites', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertEmployee(uid: string, emp: Employee): Promise<void> {
  const id = sanitizeDocId(emp.id, 'e');
  const path = `workspaces/${uid}/employees/${id}`;
  const ref = doc(firestore, 'workspaces', uid, 'employees', id);
  const fields = serializeEmployeeFields(uid, emp);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignored, ...editable } = fields;
      await updateDoc(ref, { ...editable, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEmployeeDoc(uid: string, empId: string): Promise<void> {
  const id = sanitizeDocId(empId, 'e');
  const path = `workspaces/${uid}/employees/${id}`;
  try {
    await deleteDoc(doc(firestore, 'workspaces', uid, 'employees', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAttendanceRow(
  uid: string,
  attKey: string,
  codes: AttendanceCode[],
): Promise<void> {
  const safeKey = sanitizeDocId(attKey, 'att');
  const path = `workspaces/${uid}/attendance/${safeKey}`;
  const parts = attKey.match(/^(\d{4}-\d{2})_(.+)$/);
  const month = parts ? parts[1] : '2026-12';
  const empId = sanitizeDocId(parts ? parts[2] : attKey, 'e');
  try {
    await setDoc(doc(firestore, 'workspaces', uid, 'attendance', safeKey), {
      ownerId: uid,
      month,
      empId,
      codes: sanitizeAttCodes(codes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertAbsence(uid: string, rec: AbsenceRecord): Promise<void> {
  const id = sanitizeDocId(rec.id, 'ab');
  const path = `workspaces/${uid}/absences/${id}`;
  const ref = doc(firestore, 'workspaces', uid, 'absences', id);
  const fields = serializeAbsenceFields(uid, rec);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignored, ...editable } = fields;
      await updateDoc(ref, editable);
    } else {
      await setDoc(ref, { ...fields, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAbsenceDoc(uid: string, absId: string): Promise<void> {
  const id = sanitizeDocId(absId, 'ab');
  const path = `workspaces/${uid}/absences/${id}`;
  try {
    await deleteDoc(doc(firestore, 'workspaces', uid, 'absences', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMission(uid: string, rec: MissionRecord): Promise<void> {
  const id = sanitizeDocId(rec.id, 'ms');
  const path = `workspaces/${uid}/missions/${id}`;
  const ref = doc(firestore, 'workspaces', uid, 'missions', id);
  const fields = serializeMissionFields(uid, rec);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignored, ...editable } = fields;
      await updateDoc(ref, editable);
    } else {
      await setDoc(ref, { ...fields, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMissionDoc(uid: string, misId: string): Promise<void> {
  const id = sanitizeDocId(misId, 'ms');
  const path = `workspaces/${uid}/missions/${id}`;
  try {
    await deleteDoc(doc(firestore, 'workspaces', uid, 'missions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertContract(uid: string, rec: ContractRecord): Promise<void> {
  const id = sanitizeDocId(rec.id, 'c');
  const path = `workspaces/${uid}/contracts/${id}`;
  const ref = doc(firestore, 'workspaces', uid, 'contracts', id);
  const fields = serializeContractFields(uid, rec);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignored, ...editable } = fields;
      await updateDoc(ref, editable);
    } else {
      await setDoc(ref, { ...fields, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteContractDoc(uid: string, contractId: string): Promise<void> {
  const id = sanitizeDocId(contractId, 'c');
  const path = `workspaces/${uid}/contracts/${id}`;
  try {
    await deleteDoc(doc(firestore, 'workspaces', uid, 'contracts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAward(uid: string, rec: AwardRecord): Promise<void> {
  const id = sanitizeDocId(rec.id, 'aw');
  const path = `workspaces/${uid}/awards/${id}`;
  const ref = doc(firestore, 'workspaces', uid, 'awards', id);
  const fields = serializeAwardFields(uid, rec);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignored, ...editable } = fields;
      await updateDoc(ref, editable);
    } else {
      await setDoc(ref, { ...fields, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAwardDoc(uid: string, awardId: string): Promise<void> {
  const id = sanitizeDocId(awardId, 'aw');
  const path = `workspaces/${uid}/awards/${id}`;
  try {
    await deleteDoc(doc(firestore, 'workspaces', uid, 'awards', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncWorkspaceMeta(
  uid: string,
  layout: DashboardLayout,
  hiddenAwardEmpIds: string[],
): Promise<void> {
  const path = `workspaces/${uid}/meta/default`;
  try {
    await setDoc(doc(firestore, 'workspaces', uid, 'meta', 'default'), {
      ownerId: uid,
      hiddenAwardEmpIds: hiddenAwardEmpIds.slice(0, 200).map((s) => clampStr(s, 80)),
      kpis: layout.kpis.slice(0, 30),
      charts: layout.charts.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function appendAuditEntry(uid: string, entry: AuditEntry): Promise<void> {
  const id = sanitizeDocId(`aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, 'aud');
  const path = `workspaces/${uid}/audit/${id}`;
  try {
    await setDoc(doc(firestore, 'workspaces', uid, 'audit', id), {
      ownerId: uid,
      time: clampStr(entry.time, 80),
      user: clampStr(entry.user, 80),
      msg: clampStr(entry.msg, 240),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface LoadedCloudWorkspace {
  exists: boolean;
  activeMonth?: string;
  dbPatch?: Partial<HrisDB>;
  layout?: DashboardLayout;
}

export async function loadCloudWorkspace(uid: string): Promise<LoadedCloudWorkspace> {
  const rootPath = `workspaces/${uid}`;
  try {
    const rootSnap = await getDoc(doc(firestore, 'workspaces', uid));
    if (!rootSnap.exists()) {
      return { exists: false };
    }
    const activeMonth =
      typeof rootSnap.data()?.activeMonth === 'string' ? rootSnap.data().activeMonth : undefined;

    const ownerFilter = where('ownerId', '==', uid);
    const [
      sitesSnap,
      empsSnap,
      attSnap,
      absSnap,
      misSnap,
      conSnap,
      awdSnap,
      metaSnap,
      audSnap,
    ] = await Promise.all([
      getDocs(query(collection(firestore, 'workspaces', uid, 'sites'), ownerFilter, limit(200))),
      getDocs(query(collection(firestore, 'workspaces', uid, 'employees'), ownerFilter, limit(500))),
      getDocs(query(collection(firestore, 'workspaces', uid, 'attendance'), ownerFilter, limit(500))),
      getDocs(query(collection(firestore, 'workspaces', uid, 'absences'), ownerFilter, limit(300))),
      getDocs(query(collection(firestore, 'workspaces', uid, 'missions'), ownerFilter, limit(300))),
      getDocs(query(collection(firestore, 'workspaces', uid, 'contracts'), ownerFilter, limit(300))),
      getDocs(query(collection(firestore, 'workspaces', uid, 'awards'), ownerFilter, limit(200))),
      getDoc(doc(firestore, 'workspaces', uid, 'meta', 'default')),
      getDocs(query(collection(firestore, 'workspaces', uid, 'audit'), ownerFilter, limit(100))),
    ]);

    const sites = sitesSnap.docs
      .map((d) => ({ id: d.id, data: d.data() }))
      .sort((a, b) => Number(a.data.order ?? 0) - Number(b.data.order ?? 0))
      .map(({ id, data }) => ({
        id,
        name: String(data.name ?? ''),
        type: (VALID_SITE_TYPES.includes(data.type as SiteType) ? data.type : 'site') as SiteType,
      }));

    const employees: Employee[] = empsSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        mat: String(data.mat ?? ''),
        name: String(data.name ?? ''),
        site: String(data.site ?? ''),
        role: String(data.role ?? ''),
        ccp: String(data.ccp ?? ''),
        phone: String(data.phone ?? ''),
        hire: String(data.hire ?? ''),
        birth: String(data.birth ?? ''),
        gender: data.gender === 'female' ? 'female' : 'male',
        maritalStatus: data.maritalStatus === 'single' ? 'single' : 'married',
        childrenCount: typeof data.childrenCount === 'number' ? data.childrenCount : 0,
        notes: Array.isArray(data.notes) ? data.notes.map(String) : [],
        certs: Array.isArray(data.certs) ? data.certs.map(String) : [],
      };
    });

    const attendance: Record<string, AttendanceCode[]> = {};
    attSnap.docs.forEach((d) => {
      const data = d.data();
      const key = `${data.month ?? '2026-12'}_${data.empId ?? d.id}`;
      attendance[key] = sanitizeAttCodes(data.codes);
    });

    const absences: AbsenceRecord[] = absSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        mat: String(data.mat ?? ''),
        site: String(data.site ?? ''),
        code: (VALID_ATT_CODES.includes(data.code as AttendanceCode)
          ? data.code
          : 'AJ') as AttendanceCode,
        from: String(data.from ?? ''),
        to: String(data.to ?? ''),
        reason: String(data.reason ?? ''),
      };
    });

    const missions: MissionRecord[] = misSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        num: String(data.num ?? ''),
        name: String(data.name ?? ''),
        role: String(data.role ?? ''),
        res: String(data.res ?? ''),
        dest: String(data.dest ?? ''),
        acc: String(data.acc ?? ''),
        motif: String(data.motif ?? ''),
        trans: String(data.trans ?? ''),
        plate: String(data.plate ?? ''),
        dep: String(data.dep ?? ''),
        ret: String(data.ret ?? ''),
        time: String(data.time ?? ''),
      };
    });

    const contracts: ContractRecord[] = conSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        empName: String(data.empName ?? ''),
        type: ((VALID_CONTRACT_TYPES as readonly string[]).includes(String(data.type))
          ? data.type
          : 'CDD') as ContractRecord['type'],
        start: String(data.start ?? ''),
        end: String(data.end ?? ''),
      };
    });

    const customAwards: AwardRecord[] = awdSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        site: String(data.site ?? ''),
        years: typeof data.years === 'number' ? data.years : 0,
        medal: String(data.medal ?? ''),
        retYear: String(data.retYear ?? ''),
        note: String(data.note ?? ''),
      };
    });

    const audit: AuditEntry[] = audSnap.docs.map((d) => {
      const data = d.data();
      return {
        time: String(data.time ?? ''),
        user: String(data.user ?? ''),
        msg: String(data.msg ?? ''),
      };
    });

    let layout: DashboardLayout | undefined;
    let hiddenAwardEmpIds: string[] = [];
    if (metaSnap.exists()) {
      const m = metaSnap.data();
      hiddenAwardEmpIds = Array.isArray(m.hiddenAwardEmpIds)
        ? m.hiddenAwardEmpIds.map(String)
        : [];
      if (Array.isArray(m.kpis) && Array.isArray(m.charts)) {
        layout = {
          kpis: m.kpis as DashboardKpiCard[],
          charts: m.charts as DashboardChartCard[],
        };
      }
    }

    return {
      exists: true,
      activeMonth,
      dbPatch: {
        sites,
        employees,
        attendance,
        absences,
        missions,
        contracts,
        customAwards,
        hiddenAwardEmpIds,
        audit,
      },
      layout,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, rootPath);
  }
}

export async function uploadLocalWorkspaceToCloud(
  uid: string,
  hrisDb: HrisDB,
  layout: DashboardLayout,
  activeMonth: string,
): Promise<number> {
  await ensureWorkspaceRoot(uid, activeMonth);

  const ops: {
    run: (batch: ReturnType<typeof writeBatch>) => void;
  }[] = [];

  hrisDb.sites.forEach((s, idx) => {
    const id = sanitizeDocId(s.id, 's');
    const ref = doc(firestore, 'workspaces', uid, 'sites', id);
    const fields = serializeSiteFields(uid, s, idx);
    ops.push({
      run: (batch) =>
        batch.set(ref, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    });
  });

  hrisDb.employees.forEach((e) => {
    const id = sanitizeDocId(e.id, 'e');
    const ref = doc(firestore, 'workspaces', uid, 'employees', id);
    const fields = serializeEmployeeFields(uid, e);
    ops.push({
      run: (batch) =>
        batch.set(ref, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    });
  });

  Object.entries(hrisDb.attendance).forEach(([key, codes]) => {
    const safeKey = sanitizeDocId(key, 'att');
    const parts = key.match(/^(\d{4}-\d{2})_(.+)$/);
    const month = parts ? parts[1] : normalizeMonth(activeMonth);
    const empId = sanitizeDocId(parts ? parts[2] : key, 'e');
    const ref = doc(firestore, 'workspaces', uid, 'attendance', safeKey);
    ops.push({
      run: (batch) =>
        batch.set(ref, {
          ownerId: uid,
          month,
          empId,
          codes: sanitizeAttCodes(codes),
          updatedAt: serverTimestamp(),
        }),
    });
  });

  hrisDb.absences.forEach((a) => {
    const id = sanitizeDocId(a.id, 'ab');
    const ref = doc(firestore, 'workspaces', uid, 'absences', id);
    const fields = serializeAbsenceFields(uid, a);
    ops.push({
      run: (batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }),
    });
  });

  hrisDb.missions.forEach((m) => {
    const id = sanitizeDocId(m.id, 'ms');
    const ref = doc(firestore, 'workspaces', uid, 'missions', id);
    const fields = serializeMissionFields(uid, m);
    ops.push({
      run: (batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }),
    });
  });

  hrisDb.contracts.forEach((c) => {
    const id = sanitizeDocId(c.id, 'c');
    const ref = doc(firestore, 'workspaces', uid, 'contracts', id);
    const fields = serializeContractFields(uid, c);
    ops.push({
      run: (batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }),
    });
  });

  hrisDb.customAwards.forEach((a) => {
    const id = sanitizeDocId(a.id, 'aw');
    const ref = doc(firestore, 'workspaces', uid, 'awards', id);
    const fields = serializeAwardFields(uid, a);
    ops.push({
      run: (batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }),
    });
  });

  const metaRef = doc(firestore, 'workspaces', uid, 'meta', 'default');
  ops.push({
    run: (batch) =>
      batch.set(metaRef, {
        ownerId: uid,
        hiddenAwardEmpIds: hrisDb.hiddenAwardEmpIds.slice(0, 200).map((s) => clampStr(s, 80)),
        kpis: layout.kpis.slice(0, 30),
        charts: layout.charts.slice(0, 30),
        updatedAt: serverTimestamp(),
      }),
  });

  hrisDb.audit.slice(0, 25).forEach((entry, i) => {
    const id = sanitizeDocId(`aud_seed_${Date.now()}_${i}`, 'aud');
    const ref = doc(firestore, 'workspaces', uid, 'audit', id);
    ops.push({
      run: (batch) =>
        batch.set(ref, {
          ownerId: uid,
          time: clampStr(entry.time, 80),
          user: clampStr(entry.user, 80),
          msg: clampStr(entry.msg, 240),
          createdAt: serverTimestamp(),
        }),
    });
  });

  // Note: check existing docs first for collections with immutable createdAt so re-uploads never fail rules
  const chunkSize = 400;
  try {
    const existingIds = new Map<string, Set<string>>();
    const checkCols = ['sites', 'employees', 'absences', 'missions', 'contracts', 'awards'];
    await Promise.all(
      checkCols.map(async (colName) => {
        const snap = await getDocs(
          query(collection(firestore, 'workspaces', uid, colName), where('ownerId', '==', uid), limit(500)),
        );
        existingIds.set(
          colName,
          new Set(snap.docs.map((d) => d.id)),
        );
      }),
    );

    const safeOps: ((batch: ReturnType<typeof writeBatch>) => void)[] = [];

    hrisDb.sites.forEach((s, idx) => {
      const id = sanitizeDocId(s.id, 's');
      const ref = doc(firestore, 'workspaces', uid, 'sites', id);
      const fields = serializeSiteFields(uid, s, idx);
      if (existingIds.get('sites')?.has(id)) {
        safeOps.push((batch) =>
          batch.update(ref, {
            name: fields.name,
            type: fields.type,
            order: fields.order,
            updatedAt: serverTimestamp(),
          }),
        );
      } else {
        safeOps.push((batch) =>
          batch.set(ref, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
        );
      }
    });

    hrisDb.employees.forEach((e) => {
      const id = sanitizeDocId(e.id, 'e');
      const ref = doc(firestore, 'workspaces', uid, 'employees', id);
      const fields = serializeEmployeeFields(uid, e);
      if (existingIds.get('employees')?.has(id)) {
        const { ownerId: _ignored, ...editable } = fields;
        safeOps.push((batch) => batch.update(ref, { ...editable, updatedAt: serverTimestamp() }));
      } else {
        safeOps.push((batch) =>
          batch.set(ref, { ...fields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
        );
      }
    });

    Object.entries(hrisDb.attendance).forEach(([key, codes]) => {
      const safeKey = sanitizeDocId(key, 'att');
      const parts = key.match(/^(\d{4}-\d{2})_(.+)$/);
      const month = parts ? parts[1] : normalizeMonth(activeMonth);
      const empId = sanitizeDocId(parts ? parts[2] : key, 'e');
      const ref = doc(firestore, 'workspaces', uid, 'attendance', safeKey);
      safeOps.push((batch) =>
        batch.set(ref, {
          ownerId: uid,
          month,
          empId,
          codes: sanitizeAttCodes(codes),
          updatedAt: serverTimestamp(),
        }),
      );
    });

    hrisDb.absences.forEach((a) => {
      const id = sanitizeDocId(a.id, 'ab');
      const ref = doc(firestore, 'workspaces', uid, 'absences', id);
      const fields = serializeAbsenceFields(uid, a);
      if (existingIds.get('absences')?.has(id)) {
        const { ownerId: _ignored, ...editable } = fields;
        safeOps.push((batch) => batch.update(ref, editable));
      } else {
        safeOps.push((batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }));
      }
    });

    hrisDb.missions.forEach((m) => {
      const id = sanitizeDocId(m.id, 'ms');
      const ref = doc(firestore, 'workspaces', uid, 'missions', id);
      const fields = serializeMissionFields(uid, m);
      if (existingIds.get('missions')?.has(id)) {
        const { ownerId: _ignored, ...editable } = fields;
        safeOps.push((batch) => batch.update(ref, editable));
      } else {
        safeOps.push((batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }));
      }
    });

    hrisDb.contracts.forEach((c) => {
      const id = sanitizeDocId(c.id, 'c');
      const ref = doc(firestore, 'workspaces', uid, 'contracts', id);
      const fields = serializeContractFields(uid, c);
      if (existingIds.get('contracts')?.has(id)) {
        const { ownerId: _ignored, ...editable } = fields;
        safeOps.push((batch) => batch.update(ref, editable));
      } else {
        safeOps.push((batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }));
      }
    });

    hrisDb.customAwards.forEach((a) => {
      const id = sanitizeDocId(a.id, 'aw');
      const ref = doc(firestore, 'workspaces', uid, 'awards', id);
      const fields = serializeAwardFields(uid, a);
      if (existingIds.get('awards')?.has(id)) {
        const { ownerId: _ignored, ...editable } = fields;
        safeOps.push((batch) => batch.update(ref, editable));
      } else {
        safeOps.push((batch) => batch.set(ref, { ...fields, createdAt: serverTimestamp() }));
      }
    });

    safeOps.push((batch) =>
      batch.set(metaRef, {
        ownerId: uid,
        hiddenAwardEmpIds: hrisDb.hiddenAwardEmpIds.slice(0, 200).map((s) => clampStr(s, 80)),
        kpis: layout.kpis.slice(0, 30),
        charts: layout.charts.slice(0, 30),
        updatedAt: serverTimestamp(),
      }),
    );

    for (let i = 0; i < safeOps.length; i += chunkSize) {
      const batch = writeBatch(firestore);
      safeOps.slice(i, i + chunkSize).forEach((fn) => fn(batch));
      await batch.commit();
    }

    return safeOps.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${uid}`);
  }
}

export async function syncDiffToCloud(
  uid: string,
  prevDb: HrisDB,
  nextDb: HrisDB,
  activeMonth: string,
  prevLayout?: DashboardLayout,
  nextLayout?: DashboardLayout,
): Promise<void> {
  await ensureWorkspaceRoot(uid, activeMonth);
  const jobs: Promise<unknown>[] = [];

  // Sites diff
  const prevSitesMap = new Map(prevDb.sites.map((s, i) => [s.id, { s, i }]));
  const nextSitesIds = new Set(nextDb.sites.map((s) => s.id));
  nextDb.sites.forEach((s, i) => {
    const old = prevSitesMap.get(s.id);
    if (!old || old.i !== i || old.s.name !== s.name || old.s.type !== s.type) {
      jobs.push(upsertSite(uid, s, i));
    }
  });
  prevDb.sites.forEach((s) => {
    if (!nextSitesIds.has(s.id)) jobs.push(deleteSiteDoc(uid, s.id));
  });

  // Employees diff
  const prevEmps = new Map(prevDb.employees.map((e) => [e.id, JSON.stringify(e)]));
  const nextEmpIds = new Set(nextDb.employees.map((e) => e.id));
  nextDb.employees.forEach((e) => {
    if (prevEmps.get(e.id) !== JSON.stringify(e)) {
      jobs.push(upsertEmployee(uid, e));
    }
  });
  prevDb.employees.forEach((e) => {
    if (!nextEmpIds.has(e.id)) jobs.push(deleteEmployeeDoc(uid, e.id));
  });

  // Attendance diff
  Object.entries(nextDb.attendance).forEach(([k, codes]) => {
    const old = prevDb.attendance[k];
    if (!old || JSON.stringify(old) !== JSON.stringify(codes)) {
      jobs.push(upsertAttendanceRow(uid, k, codes));
    }
  });

  // Absences diff
  const prevAbs = new Map(prevDb.absences.map((a) => [a.id, JSON.stringify(a)]));
  const nextAbsIds = new Set(nextDb.absences.map((a) => a.id));
  nextDb.absences.forEach((a) => {
    if (prevAbs.get(a.id) !== JSON.stringify(a)) {
      jobs.push(upsertAbsence(uid, a));
    }
  });
  prevDb.absences.forEach((a) => {
    if (!nextAbsIds.has(a.id)) jobs.push(deleteAbsenceDoc(uid, a.id));
  });

  // Missions diff
  const prevMis = new Map(prevDb.missions.map((m) => [m.id, JSON.stringify(m)]));
  const nextMisIds = new Set(nextDb.missions.map((m) => m.id));
  nextDb.missions.forEach((m) => {
    if (prevMis.get(m.id) !== JSON.stringify(m)) {
      jobs.push(upsertMission(uid, m));
    }
  });
  prevDb.missions.forEach((m) => {
    if (!nextMisIds.has(m.id)) jobs.push(deleteMissionDoc(uid, m.id));
  });

  // Contracts diff
  const prevCon = new Map(prevDb.contracts.map((c) => [c.id, JSON.stringify(c)]));
  const nextConIds = new Set(nextDb.contracts.map((c) => c.id));
  nextDb.contracts.forEach((c) => {
    if (prevCon.get(c.id) !== JSON.stringify(c)) {
      jobs.push(upsertContract(uid, c));
    }
  });
  prevDb.contracts.forEach((c) => {
    if (!nextConIds.has(c.id)) jobs.push(deleteContractDoc(uid, c.id));
  });

  // Custom awards diff
  const prevAwd = new Map(prevDb.customAwards.map((a) => [a.id, JSON.stringify(a)]));
  const nextAwdIds = new Set(nextDb.customAwards.map((a) => a.id));
  nextDb.customAwards.forEach((a) => {
    if (prevAwd.get(a.id) !== JSON.stringify(a)) {
      jobs.push(upsertAward(uid, a));
    }
  });
  prevDb.customAwards.forEach((a) => {
    if (!nextAwdIds.has(a.id)) jobs.push(deleteAwardDoc(uid, a.id));
  });

  // Meta (hiddenAwardEmpIds + layout)
  const hiddenChanged =
    JSON.stringify(prevDb.hiddenAwardEmpIds) !== JSON.stringify(nextDb.hiddenAwardEmpIds);
  const layoutChanged =
    prevLayout && nextLayout && JSON.stringify(prevLayout) !== JSON.stringify(nextLayout);
  if ((hiddenChanged || layoutChanged) && (nextLayout || prevLayout)) {
    jobs.push(syncWorkspaceMeta(uid, (nextLayout || prevLayout)!, nextDb.hiddenAwardEmpIds));
  }

  // Newest audit entry (if prepended)
  if (nextDb.audit.length > prevDb.audit.length && nextDb.audit[0]) {
    jobs.push(appendAuditEntry(uid, nextDb.audit[0]));
  }

  await Promise.all(jobs);
}
