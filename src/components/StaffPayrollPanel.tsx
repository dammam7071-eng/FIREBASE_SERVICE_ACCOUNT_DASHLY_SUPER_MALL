import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  IndianRupee,
  Lock,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  PayrollPaymentMethod,
  StaffAttendanceRecord,
  StaffPayrollRecord,
  StaffUser,
  STAFF_ROLE_OPTIONS,
  User,
} from '../types';
import { MallStore } from '../services/store';
import { useLanguage } from '../services/languageContext';
import { SalarySlipModal, formatPayrollMonthLabel } from './SalarySlipModal';

interface StaffPayrollPanelProps {
  staffUsers: StaffUser[];
  riders: User[];
  attendanceLogs: StaffAttendanceRecord[];
  payrollRecords: StaffPayrollRecord[];
  branchScope: 'ALL' | string;
  canEdit: boolean;
  isMasterAdmin: boolean;
  actorName: string;
}

function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr || new Date().getFullYear());
  const m = Number(mStr || new Date().getMonth() + 1);
  return new Date(y, m, 0).getDate();
}

function buildPayrollId(monthKey: string, staffUserId: string): string {
  const safeMonth = monthKey.replace(/[^0-9]/g, '_');
  const safeStaff = staffUserId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `PAY_${safeMonth}_${safeStaff}`.slice(0, 128);
}

function buildSlipNumber(monthKey: string, staffUserId: string): string {
  const ym = monthKey.replace(/[^0-9]/g, '');
  const tail = staffUserId.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase() || '001';
  return `SAL-${ym}-${tail}`.slice(0, 64);
}

function getDefaultSalaryForRole(role: string): number {
  switch (role) {
    case 'GeneralManager':
      return 30000;
    case 'BranchManager':
      return 22000;
    case 'BranchSupervisor':
      return 16000;
    case 'WarehouseStaff':
      return 14000;
    case 'CashierAccountant':
      return 15000;
    case 'CustomerSupport':
      return 12000;
    case 'InterHubDriver':
      return 14000;
    case 'RiderApp':
      return 12000;
    case 'PackingBoy':
    case 'OrderPicker':
    case 'LoaderHelper':
    case 'QcReturnStaff':
      return 11000;
    case 'SecurityGuard':
    case 'Housekeeping':
      return 10000;
    default:
      return 12000;
  }
}

interface EmployeeDirectoryRow {
  staffUserId: string;
  name: string;
  phone: string;
  role: string;
  roleDisplay: string;
  branchId: string;
  monthlyBasicSalary: number;
  isRider: boolean;
}

export const StaffPayrollPanel: React.FC<StaffPayrollPanelProps> = ({
  staffUsers,
  riders,
  attendanceLogs,
  payrollRecords,
  branchScope,
  canEdit,
  isMasterAdmin,
  actorName,
}) => {
  const { isHindi } = useLanguage();
  const currentMonthDefault = new Date().toISOString().slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthDefault);
  const [branchFilter, setBranchFilter] = useState<string>(branchScope === 'ALL' ? 'ALL' : branchScope);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Draft'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeRiders, setIncludeRiders] = useState(false);

  // Auto-calculation rule settings
  const [defaultPaidOffs, setDefaultPaidOffs] = useState<number>(4);
  const [perLateFine, setPerLateFine] = useState<number>(0);

  // Feedback banner
  const [notice, setNotice] = useState<string | null>(null);

  // Modals
  const [slipModalRecord, setSlipModalRecord] = useState<StaffPayrollRecord | null>(null);
  const [editingRecord, setEditingRecord] = useState<StaffPayrollRecord | null>(null);
  const [payingRecord, setPayingRecord] = useState<StaffPayrollRecord | null>(null);
  const [payMethod, setPayMethod] = useState<PayrollPaymentMethod>('CASH');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const effectiveBranchFilter = branchScope === 'ALL' ? branchFilter : branchScope;
  const totalDaysInMonth = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);
  const monthLabel = useMemo(() => formatPayrollMonthLabel(selectedMonth), [selectedMonth]);

  // Build active employee roster (excluding MasterAdmin owner; optionally including Riders)
  const employeeList = useMemo<EmployeeDirectoryRow[]>(() => {
    const rows: EmployeeDirectoryRow[] = [];

    staffUsers
      .filter((s) => s.role !== 'MasterAdmin' && s.status === 'active')
      .forEach((s) => {
        const opt = STAFF_ROLE_OPTIONS.find((r) => r.value === s.role);
        rows.push({
          staffUserId: s.userId,
          name: s.name,
          phone: s.phone,
          role: s.customRoleTitle || s.role,
          roleDisplay: s.customRoleTitle || (opt ? opt.labelEn : s.role),
          branchId: s.branchId || 'Banswara',
          monthlyBasicSalary:
            typeof s.monthlyBasicSalary === 'number'
              ? s.monthlyBasicSalary
              : getDefaultSalaryForRole(s.role),
          isRider: false,
        });
      });

    if (includeRiders) {
      riders
        .filter((r) => !r.isBlockedByAdmin)
        .forEach((r) => {
          if (!rows.some((x) => x.staffUserId === r.userId)) {
            rows.push({
              staffUserId: r.userId,
              name: r.name,
              phone: r.phone,
              role: 'DeliveryRider',
              roleDisplay: 'Delivery Rider',
              branchId: r.branchId || 'Banswara',
              monthlyBasicSalary: getDefaultSalaryForRole('RiderApp'),
              isRider: true,
            });
          }
        });
    }

    return rows.filter((e) =>
      effectiveBranchFilter === 'ALL' ? true : e.branchId === effectiveBranchFilter || e.branchId === 'ALL'
    );
  }, [staffUsers, riders, includeRiders, effectiveBranchFilter]);

  // Pre-aggregate attendance logs for selectedMonth keyed by staffUserId
  const attendanceStatsByStaff = useMemo(() => {
    const map = new Map<string, { presentDays: number; lateDays: number; totalHours: number }>();
    const uniqueDatesByStaff = new Map<string, Set<string>>();

    (attendanceLogs || []).forEach((log) => {
      if (!log.dateStr || !log.dateStr.startsWith(selectedMonth)) return;
      const sid = log.staffUserId;
      if (!uniqueDatesByStaff.has(sid)) {
        uniqueDatesByStaff.set(sid, new Set());
      }
      const dateSet = uniqueDatesByStaff.get(sid)!;
      const prev = map.get(sid) || { presentDays: 0, lateDays: 0, totalHours: 0 };

      if (!dateSet.has(log.dateStr)) {
        dateSet.add(log.dateStr);
        prev.presentDays += 1;
        if (log.isLate) prev.lateDays += 1;
      }
      prev.totalHours = Math.round((prev.totalHours + Number(log.totalHoursWorked || 0)) * 100) / 100;
      map.set(sid, prev);
    });

    return map;
  }, [attendanceLogs, selectedMonth]);

  // Existing saved payroll records for selectedMonth
  const savedRecordsForMonthMap = useMemo(() => {
    const map = new Map<string, StaffPayrollRecord>();
    (payrollRecords || [])
      .filter((r) => r.monthKey === selectedMonth)
      .forEach((r) => map.set(r.staffUserId, r));
    return map;
  }, [payrollRecords, selectedMonth]);

  // Build unified display rows (persisted records + live preview drafts for staff without a saved record yet)
  const displayRows = useMemo(() => {
    const combined: { record: StaffPayrollRecord; isSaved: boolean }[] = [];
    const seenStaffIds = new Set<string>();

    // 1. Include all saved payroll records for this month matching branch scope
    (payrollRecords || [])
      .filter((r) => r.monthKey === selectedMonth)
      .filter((r) =>
        effectiveBranchFilter === 'ALL' ? true : r.branchId === effectiveBranchFilter
      )
      .forEach((rec) => {
        seenStaffIds.add(rec.staffUserId);
        combined.push({ record: rec, isSaved: true });
      });

    // 2. Include unsaved active employees as ready-to-save live drafts calculated from attendance
    employeeList.forEach((emp) => {
      if (seenStaffIds.has(emp.staffUserId)) return;
      const att = attendanceStatsByStaff.get(emp.staffUserId) || {
        presentDays: 0,
        lateDays: 0,
        totalHours: 0,
      };
      const paidOffs = att.presentDays > 0 ? defaultPaidOffs : 0;
      const payableDays = Math.min(totalDaysInMonth, att.presentDays + paidOffs);
      const earnedBasic = Math.round((emp.monthlyBasicSalary / totalDaysInMonth) * payableDays);
      const lateDeduction = Math.round(att.lateDays * perLateFine);
      const netPayable = Math.max(0, earnedBasic - lateDeduction);
      const nowIso = new Date().toISOString();

      combined.push({
        isSaved: false,
        record: {
          payrollId: buildPayrollId(selectedMonth, emp.staffUserId),
          monthKey: selectedMonth,
          slipNumber: buildSlipNumber(selectedMonth, emp.staffUserId),
          staffUserId: emp.staffUserId,
          staffName: emp.name,
          staffPhone: emp.phone,
          staffRole: emp.role,
          branchId: emp.branchId,
          monthlyBasicSalary: emp.monthlyBasicSalary,
          totalDaysInMonth,
          paidOffDays: paidOffs,
          presentDays: att.presentDays,
          lateDays: att.lateDays,
          totalHoursWorked: att.totalHours,
          payableDays,
          earnedBasic,
          overtimeBonus: 0,
          advanceDeduction: 0,
          lateOtherDeduction: lateDeduction,
          netPayableSalary: netPayable,
          status: 'Draft',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      });
    });

    // Apply status filter & search filter
    const q = searchQuery.trim().toLowerCase();
    return combined
      .filter((item) => {
        if (statusFilter !== 'ALL' && item.record.status !== statusFilter) return false;
        if (q) {
          const hay = `${item.record.staffName} ${item.record.staffPhone} ${item.record.staffRole} ${item.record.branchId} ${item.record.slipNumber}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.record.staffName.localeCompare(b.record.staffName));
  }, [
    payrollRecords,
    selectedMonth,
    effectiveBranchFilter,
    employeeList,
    attendanceStatsByStaff,
    defaultPaidOffs,
    totalDaysInMonth,
    perLateFine,
    statusFilter,
    searchQuery,
  ]);

  // 4-Column KPI Metrics
  const kpis = useMemo(() => {
    let totalGross = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let paidCount = 0;

    displayRows.forEach(({ record }) => {
      totalGross += record.netPayableSalary;
      if (record.status === 'Paid') {
        totalPaid += record.netPayableSalary;
        paidCount += 1;
      } else {
        totalPending += record.netPayableSalary;
      }
    });

    return {
      staffCount: displayRows.length,
      paidCount,
      totalGross,
      totalPaid,
      totalPending,
    };
  }, [displayRows]);

  // Auto-generate / refresh all Draft slips for the selected month from Face Attendance logs
  const handleAutoGenerateMonthSheet = () => {
    if (!canEdit) return;
    let createdOrUpdated = 0;

    employeeList.forEach((emp) => {
      const existing = savedRecordsForMonthMap.get(emp.staffUserId);
      // Never overwrite an already Paid slip during bulk sync
      if (existing && existing.status === 'Paid') return;

      const att = attendanceStatsByStaff.get(emp.staffUserId) || {
        presentDays: 0,
        lateDays: 0,
        totalHours: 0,
      };
      const monthlyBasic = existing ? existing.monthlyBasicSalary : emp.monthlyBasicSalary;
      const paidOffs = att.presentDays > 0 ? defaultPaidOffs : existing?.paidOffDays ?? 0;
      const presentDays = att.presentDays > 0 ? att.presentDays : existing?.presentDays ?? 0;
      const payableDays = Math.min(totalDaysInMonth, presentDays + paidOffs);
      const earnedBasic = Math.round((monthlyBasic / totalDaysInMonth) * payableDays);
      const overtimeBonus = existing?.overtimeBonus ?? 0;
      const advanceDeduction = existing?.advanceDeduction ?? 0;
      const lateOtherDeduction =
        att.lateDays > 0 && perLateFine > 0
          ? Math.round(att.lateDays * perLateFine)
          : existing?.lateOtherDeduction ?? 0;
      const netPayableSalary = Math.max(
        0,
        Math.round(earnedBasic + overtimeBonus - advanceDeduction - lateOtherDeduction)
      );
      const nowIso = new Date().toISOString();

      MallStore.upsertPayrollRecord(
        {
          payrollId: buildPayrollId(selectedMonth, emp.staffUserId),
          monthKey: selectedMonth,
          slipNumber: existing?.slipNumber || buildSlipNumber(selectedMonth, emp.staffUserId),
          staffUserId: emp.staffUserId,
          staffName: emp.name,
          staffPhone: emp.phone,
          staffRole: emp.role,
          branchId: emp.branchId,
          monthlyBasicSalary: monthlyBasic,
          totalDaysInMonth,
          paidOffDays: paidOffs,
          presentDays,
          lateDays: att.lateDays,
          totalHoursWorked: att.totalHours,
          payableDays,
          earnedBasic,
          overtimeBonus,
          advanceDeduction,
          lateOtherDeduction,
          netPayableSalary,
          status: 'Draft',
          notes: existing?.notes,
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso,
        },
        false
      );
      createdOrUpdated += 1;
    });

    setNotice(
      isHindi
        ? `${monthLabel.hi} के लिए ${createdOrUpdated} कर्मचारियों की सैलरी शीट अटेंडेंस से अपडेट और क्लाउड में सेव कर दी गई है।`
        : `Updated and synced ${createdOrUpdated} draft payroll entries for ${monthLabel.en} from attendance logs.`
    );
  };

  // Recompute derived salary fields inside the edit modal
  const recalculateEditDraft = (
    draft: StaffPayrollRecord,
    patch: Partial<StaffPayrollRecord>
  ): StaffPayrollRecord => {
    const next: StaffPayrollRecord = { ...draft, ...patch };
    const totalDays = Math.max(28, Math.min(31, next.totalDaysInMonth || totalDaysInMonth));
    const present = Math.max(0, Math.min(totalDays, Number(next.presentDays || 0)));
    const paidOff = Math.max(0, Math.min(totalDays, Number(next.paidOffDays || 0)));
    const payable = Math.min(totalDays, present + paidOff);
    const basic = Math.max(0, Math.min(500000, Math.round(Number(next.monthlyBasicSalary || 0))));
    const earned = Math.round((basic / totalDays) * payable);
    const bonus = Math.max(0, Math.min(200000, Math.round(Number(next.overtimeBonus || 0))));
    const advance = Math.max(0, Math.min(500000, Math.round(Number(next.advanceDeduction || 0))));
    const lateDed = Math.max(0, Math.min(200000, Math.round(Number(next.lateOtherDeduction || 0))));
    const net = Math.max(0, Math.round(earned + bonus - advance - lateDed));

    return {
      ...next,
      totalDaysInMonth: totalDays,
      presentDays: present,
      paidOffDays: paidOff,
      payableDays: payable,
      monthlyBasicSalary: basic,
      earnedBasic: earned,
      overtimeBonus: bonus,
      advanceDeduction: advance,
      lateOtherDeduction: lateDed,
      netPayableSalary: net,
    };
  };

  const handleSaveEditModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord || !canEdit) return;
    const finalized = recalculateEditDraft(editingRecord, {});
    MallStore.upsertPayrollRecord(finalized, false);
    setEditingRecord(null);
    setNotice(
      isHindi
        ? `${finalized.staffName} की ${monthLabel.hi} सैलरी (₹${finalized.netPayableSalary.toLocaleString('en-IN')}) सेव कर दी गई है।`
        : `Saved ${finalized.staffName}'s salary (₹${finalized.netPayableSalary.toLocaleString('en-IN')}) for ${monthLabel.en}.`
    );
  };

  const handleConfirmMarkPaid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingRecord || !canEdit) return;
    const nowIso = new Date().toISOString();
    const updated: StaffPayrollRecord = {
      ...payingRecord,
      status: 'Paid',
      paymentMethod: payMethod,
      paymentReference: payRef.trim().slice(0, 120) || undefined,
      notes: payNotes.trim().slice(0, 300) || payingRecord.notes,
      paidAt: nowIso,
      paidBy: actorName || 'Bharat Kumar Luhar (Master Admin)',
      updatedAt: nowIso,
    };
    MallStore.upsertPayrollRecord(updated, true);
    setPayingRecord(null);
    setPayRef('');
    setPayNotes('');
    setSlipModalRecord(updated);
    setNotice(
      isHindi
        ? `${updated.staffName} को ₹${updated.netPayableSalary.toLocaleString('en-IN')} (${payMethod}) Paid मार्क किया गया और सैलरी स्लिप तैयार है।`
        : `Marked ${updated.staffName} as Paid (₹${updated.netPayableSalary.toLocaleString('en-IN')}) via ${payMethod}.`
    );
  };

  const handleExportCsv = () => {
    const headers = [
      'Slip No',
      'Month',
      'Staff ID',
      'Employee Name',
      'Role',
      'Branch',
      'Phone',
      'Monthly Basic (INR)',
      'Present Days',
      'Paid Off Days',
      'Payable Days',
      'Late Days',
      'Hours Worked',
      'Earned Basic (INR)',
      'Overtime/Bonus (INR)',
      'Advance Deduction (INR)',
      'Late/Other Deduction (INR)',
      'Net Payable (INR)',
      'Status',
      'Payment Mode',
      'Payment Ref',
    ];
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '');
      const safe =
        typeof val === 'number'
          ? str
          : /^[=+\-@\t\r]/.test(str)
          ? `'${str}`
          : str;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = displayRows.map(({ record: r }) => [
      r.slipNumber,
      r.monthKey,
      r.staffUserId,
      r.staffName,
      r.staffRole,
      r.branchId,
      r.staffPhone,
      r.monthlyBasicSalary,
      r.presentDays,
      r.paidOffDays,
      r.payableDays,
      r.lateDays,
      r.totalHoursWorked,
      r.earnedBasic,
      r.overtimeBonus,
      r.advanceDeduction,
      r.lateOtherDeduction,
      r.netPayableSalary,
      r.status,
      r.paymentMethod || '',
      r.paymentReference || '',
    ]);

    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Dashly_Staff_Payroll_${selectedMonth}_${effectiveBranchFilter}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {isHindi
                ? 'स्टाफ सैलरी व पेरोल स्लिप (Staff Salary & Payroll)'
                : 'Staff Salary & Monthly Payroll Register'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {monthLabel.hi} ({monthLabel.en}) · {totalDaysInMonth} दिन ·{' '}
              {effectiveBranchFilter === 'ALL'
                ? 'बांसवाड़ा · सागवाड़ा · डूंगरपुर (सभी शाखाएं)'
                : `${effectiveBranchFilter} हब`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || currentMonthDefault)}
              className="px-3 py-2 text-xs font-mono tabular-nums font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              aria-label="Select payroll month"
            />
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {isHindi ? 'CSV डाउनलोड' : 'Export CSV'}
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={handleAutoGenerateMonthSheet}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {isHindi ? 'अटेंडेंस से शीट अपडेट करें' : 'Sync from Attendance'}
              </button>
            )}
          </div>
        </div>

        {/* Read-Only Notice for Branch Managers */}
        {!canEdit && (
          <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              {isHindi
                ? 'ब्रांच मैनेजर व्यू: आप अपनी शाखा की सभी सैलरी शीट देख सकते हैं और सैलरी स्लिप प्रिंट कर सकते हैं। सैलरी अमाउंट बदलने या Paid मार्क करने का अधिकार केवल Master Admin / General Manager के पास है।'
                : 'Branch Manager Read-Only View: You can review your branch payroll and print salary slips. Only Master Admin or General Manager can edit amounts or mark Paid.'}
            </span>
          </div>
        )}

        {/* Attendance Calculation Rules + Filters */}
        <div className="pt-3 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isHindi ? 'नाम, फोन या स्लिप नं खोजें...' : 'Search staff, phone, slip...'}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 w-52 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {/* Branch Filter (Only for Global Managers) */}
            {branchScope === 'ALL' && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['ALL', 'Banswara', 'Sagwara', 'Dungarpur'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBranchFilter(b)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                      branchFilter === b
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {b === 'ALL' ? (isHindi ? 'सभी' : 'All') : b}
                  </button>
                ))}
              </div>
            )}

            {/* Status Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'ALL', label: isHindi ? 'सभी' : 'All' },
                  { id: 'Paid', label: isHindi ? 'Paid (भुगतान पूर्ण)' : 'Paid' },
                  { id: 'Draft', label: isHindi ? 'बाकी (Pending)' : 'Pending' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                    statusFilter === st.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Calculation Settings (Global Managers) */}
          {canEdit && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
              <label className="flex items-center gap-1.5">
                <span className="text-slate-500">पेड छुट्टी (Paid Off):</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={defaultPaidOffs}
                  onChange={(e) =>
                    setDefaultPaidOffs(Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                  }
                  className="w-14 px-2 py-1 border border-slate-300 rounded-md font-mono tabular-nums text-center text-slate-900"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-slate-500">लेट फाइन/दिन (₹):</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={10}
                  value={perLateFine}
                  onChange={(e) =>
                    setPerLateFine(Math.max(0, Math.min(1000, Number(e.target.value) || 0)))
                  }
                  className="w-16 px-2 py-1 border border-slate-300 rounded-md font-mono tabular-nums text-center text-slate-900"
                />
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeRiders}
                  onChange={(e) => setIncludeRiders(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>{isHindi ? 'राइडर्स भी दिखाएँ' : 'Include Riders'}</span>
              </label>
            </div>
          )}
        </div>

        {notice && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 4-Column KPI Summary Strip (Flat hairline borders, tabular numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">{isHindi ? 'कुल स्टाफ (शीट में)' : 'Total Staff on Sheet'}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.staffCount}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {kpis.paidCount} Paid · {kpis.staffCount - kpis.paidCount} Pending
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">{isHindi ? 'मासिक कुल पेरोल' : 'Total Monthly Payroll'}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            ₹{kpis.totalGross.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-500 mt-1">{monthLabel.hi}</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">{isHindi ? 'भुगतान हो चुका (Paid)' : 'Paid Disbursed'}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            ₹{kpis.totalPaid.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-emerald-700 mt-1 font-mono tabular-nums">
            {kpis.paidCount} {isHindi ? 'स्लिप जारी' : 'slips settled'}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">{isHindi ? 'बकाया भुगतान (Pending)' : 'Pending Balance'}</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            ₹{kpis.totalPending.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.staffCount - kpis.paidCount} {isHindi ? 'कर्मचारी बाकी' : 'employees pending'}
          </p>
        </div>
      </div>

      {/* Main Payroll Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {displayRows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Calculator className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              {isHindi
                ? 'इस फ़िल्टर या शाखा में अभी कोई सक्रिय स्टाफ नहीं मिला।'
                : 'No active staff members matched the current filters.'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {isHindi
                ? 'पहले "नया स्टाफ जोड़ें" टैब से कर्मचारी जोड़ें या ऊपर से फ़िल्टर बदलें, फिर एक क्लिक में सैलरी शीट तैयार करें।'
                : 'Add active staff members from the Add Staff tab or clear your filters to build the monthly salary sheet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">{isHindi ? 'कर्मचारी व पद' : 'Employee & Role'}</th>
                  <th className="py-3 px-3 text-right">{isHindi ? 'मासिक बेसिक' : 'Monthly Basic'}</th>
                  <th className="py-3 px-3 text-right">{isHindi ? 'हाज़िरी (दिन)' : 'Attendance'}</th>
                  <th className="py-3 px-3 text-right">{isHindi ? 'अर्जित + बोनस' : 'Earned + Bonus'}</th>
                  <th className="py-3 px-3 text-right">{isHindi ? 'एडवांस / कटौती' : 'Advance / Ded.'}</th>
                  <th className="py-3 px-3 text-right">{isHindi ? 'नेट सैलरी (₹)' : 'Net Payable'}</th>
                  <th className="py-3 px-3">{isHindi ? 'स्थिति' : 'Status'}</th>
                  <th className="py-3 px-4 text-right">{isHindi ? 'कार्रवाई' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {displayRows.map(({ record, isSaved }) => {
                  const canEditRow = canEdit && (record.status === 'Draft' || isMasterAdmin);
                  const totalDed = record.advanceDeduction + record.lateOtherDeduction;
                  return (
                    <tr
                      key={record.payrollId}
                      className="hover:bg-slate-50/80 transition-colors align-middle"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{record.staffName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {record.staffRole} · {record.branchId} · {record.staffPhone}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                        ₹{record.monthlyBasicSalary.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {record.payableDays}/{record.totalDaysInMonth} दिन
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {record.presentDays}P + {record.paidOffDays}Off
                          {record.lateDays > 0 ? ` · ${record.lateDays}L` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          ₹{record.earnedBasic.toLocaleString('en-IN')}
                        </div>
                        {record.overtimeBonus > 0 && (
                          <div className="text-[11px] font-mono tabular-nums text-emerald-700">
                            +₹{record.overtimeBonus.toLocaleString('en-IN')} बोनस
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div
                          className={`font-mono tabular-nums font-semibold ${
                            totalDed > 0 ? 'text-rose-700' : 'text-slate-400'
                          }`}
                        >
                          {totalDed > 0 ? `-₹${totalDed.toLocaleString('en-IN')}` : '₹0'}
                        </div>
                        {record.advanceDeduction > 0 && (
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            Adv ₹{record.advanceDeduction.toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-sm font-bold text-slate-950 whitespace-nowrap">
                        ₹{record.netPayableSalary.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {record.status === 'Paid' ? (
                          <div>
                            <div className="font-bold text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Paid</span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {record.paymentMethod || 'CASH'}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-semibold text-amber-700">
                              {isSaved ? 'Saved Draft' : 'Auto Preview'}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {isHindi ? 'भुगतान बाकी' : 'Unpaid'}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canEditRow && (
                            <button
                              type="button"
                              onClick={() => setEditingRecord({ ...record })}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap shrink-0"
                            >
                              <Edit3 className="w-3 h-3" />
                              {isHindi ? 'एडिट' : 'Edit'}
                            </button>
                          )}

                          {canEdit && record.status !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayingRecord({ ...record });
                                setPayMethod(record.paymentMethod || 'CASH');
                                setPayRef(record.paymentReference || '');
                                setPayNotes(record.notes || '');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap shrink-0"
                            >
                              <IndianRupee className="w-3 h-3" />
                              {isHindi ? 'Paid करें' : 'Mark Paid'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSlipModalRecord(record)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap shrink-0"
                          >
                            <FileText className="w-3 h-3" />
                            {isHindi ? 'स्लिप' : 'Slip'}
                          </button>

                          {isMasterAdmin && isSaved && (
                            <button
                              type="button"
                              onClick={() => MallStore.deletePayrollRecord(record.payrollId)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-700 hover:border-rose-200 cursor-pointer transition"
                              title={isHindi ? 'रिकॉर्ड हटाएँ' : 'Delete record'}
                              aria-label="Delete payroll record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EDIT SALARY / ATTENDANCE / ADVANCE MODAL */}
      {editingRecord && (
        <div className="fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">
                  {editingRecord.staffName} — {monthLabel.hi} सैलरी समायोजन
                </h3>
                <p className="text-xs text-slate-300 font-mono tabular-nums">
                  {editingRecord.staffRole} · {editingRecord.branchId} · {editingRecord.slipNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                aria-label="Close editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditModal} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">
                    तय मासिक बेसिक सैलरी (₹ Monthly Basic)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    required
                    value={editingRecord.monthlyBasicSalary}
                    onChange={(e) =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, {
                              monthlyBasicSalary: Number(e.target.value) || 0,
                            })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums font-bold border border-slate-300 rounded-lg text-slate-900"
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, {
                              presentDays: Math.max(0, prev.totalDaysInMonth - defaultPaidOffs),
                              paidOffDays: defaultPaidOffs,
                            })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer transition"
                  >
                    पूरा महीना सेट करें ({editingRecord.totalDaysInMonth}/{editingRecord.totalDaysInMonth} दिन)
                  </button>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">
                    उपस्थित दिन (Present Days)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={editingRecord.totalDaysInMonth}
                    step={0.5}
                    value={editingRecord.presentDays}
                    onChange={(e) =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, { presentDays: Number(e.target.value) || 0 })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-slate-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">
                    साप्ताहिक / पेड छुट्टी (Paid Off Days)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={editingRecord.totalDaysInMonth}
                    step={0.5}
                    value={editingRecord.paidOffDays}
                    onChange={(e) =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, { paidOffDays: Number(e.target.value) || 0 })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-slate-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-emerald-800">
                    ओवरटाइम / बोनस / इंसेंटिव (+₹)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={200000}
                    value={editingRecord.overtimeBonus}
                    onChange={(e) =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, { overtimeBonus: Number(e.target.value) || 0 })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-emerald-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-rose-800">
                    अग्रिम / उधार कटौती (-₹ Advance)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={editingRecord.advanceDeduction}
                    onChange={(e) =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, {
                              advanceDeduction: Number(e.target.value) || 0,
                            })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-rose-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-rose-800">
                    लेट / अन्य कटौती (-₹ Late / Other)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={200000}
                    value={editingRecord.lateOtherDeduction}
                    onChange={(e) =>
                      setEditingRecord((prev) =>
                        prev
                          ? recalculateEditDraft(prev, {
                              lateOtherDeduction: Number(e.target.value) || 0,
                            })
                          : null
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg text-rose-900"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">
                    टिप्पणी (Optional Notes)
                  </span>
                  <input
                    type="text"
                    maxLength={300}
                    value={editingRecord.notes || ''}
                    onChange={(e) =>
                      setEditingRecord((prev) => (prev ? { ...prev, notes: e.target.value } : null))
                    }
                    placeholder="जैसे: 15 तारीख को ₹2000 एडवांस दिया"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900"
                  />
                </label>
              </div>

              {/* Live Calculation Preview */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-600 space-y-0.5 font-mono tabular-nums">
                  <div>
                    देय दिन: <strong>{editingRecord.payableDays}/{editingRecord.totalDaysInMonth}</strong> · अर्जित बेसिक:{' '}
                    <strong>₹{editingRecord.earnedBasic.toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    बोनस: +₹{editingRecord.overtimeBonus.toLocaleString('en-IN')} · कुल कटौती: -₹
                    {(editingRecord.advanceDeduction + editingRecord.lateOtherDeduction).toLocaleString(
                      'en-IN'
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold text-slate-500">नेट देय सैलरी</div>
                  <div className="text-xl font-black font-mono tabular-nums text-emerald-800">
                    ₹{editingRecord.netPayableSalary.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer transition"
                >
                  सैलरी सेव करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MARK AS PAID SETTLEMENT MODAL */}
      {payingRecord && (
        <div className="fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-emerald-800 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">सैलरी भुगतान कन्फर्म करें (Mark Paid)</h3>
                <p className="text-xs text-emerald-100">
                  {payingRecord.staffName} · {monthLabel.hi}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayingRecord(null)}
                className="p-1.5 rounded-lg bg-emerald-900/60 hover:bg-emerald-900 text-white cursor-pointer"
                aria-label="Close payment modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmMarkPaid} className="p-5 space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">कुल भुगतान राशि (Net Payable)</span>
                <span className="text-2xl font-black font-mono tabular-nums text-emerald-800">
                  ₹{payingRecord.netPayableSalary.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  भुगतान का माध्यम चुनें (Payment Mode)
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'CASH', label: 'नकद (Cash)' },
                      { id: 'UPI', label: 'UPI / PhonePe' },
                      { id: 'BANK_TRANSFER', label: 'बैंक ट्रांसफर' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPayMethod(mode.id)}
                      className={`px-3 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        payMethod === mode.id
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  UTR / वाउचर / रेफरेंस नंबर (Optional)
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="जैसे: UTR4321987654 या Cash Voucher #12"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg text-slate-900"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  अतिरिक्त नोट (Optional)
                </span>
                <input
                  type="text"
                  maxLength={300}
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="जैसे: सैलरी हाथों-हाथ दी गई"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingRecord(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer transition"
                >
                  Paid मार्क करें और स्लिप खोलें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OFFICIAL PRINTABLE SALARY SLIP MODAL */}
      <SalarySlipModal
        record={slipModalRecord}
        onClose={() => setSlipModalRecord(null)}
      />
    </div>
  );
};
