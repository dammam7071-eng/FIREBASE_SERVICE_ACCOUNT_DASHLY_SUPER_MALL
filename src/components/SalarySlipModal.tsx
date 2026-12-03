import React, { useState } from 'react';
import { Check, Copy, Printer, ShieldCheck, X } from 'lucide-react';
import { StaffPayrollRecord, STAFF_ROLE_OPTIONS } from '../types';
import { BRAND_LOGO_IMAGE, MallStore } from '../services/store';

interface SalarySlipModalProps {
  record: StaffPayrollRecord | null;
  onClose: () => void;
}

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

export function formatPayrollMonthLabel(monthKey: string): { en: string; hi: string } {
  const [yStr, mStr] = String(monthKey || '').split('-');
  const mIdx = Math.max(0, Math.min(11, Number(mStr || 1) - 1));
  const year = yStr || String(new Date().getFullYear());
  return {
    en: `${MONTH_NAMES_EN[mIdx]} ${year}`,
    hi: `${MONTH_NAMES_HI[mIdx]} ${year}`,
  };
}

function numberToIndianWords(amount: number): string {
  const num = Math.max(0, Math.floor(amount));
  if (num === 0) return 'Zero Rupees Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (n: number): string => {
    if (n < 20) return ones[n];
    const t = Math.floor(n / 10);
    const o = n % 10;
    return `${tens[t]}${o ? ` ${ones[o]}` : ''}`;
  };

  const threeDigits = (n: number): string => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    if (h && rem) return `${ones[h]} Hundred ${twoDigits(rem)}`;
    if (h) return `${ones[h]} Hundred`;
    return twoDigits(rem);
  };

  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const remainder = num % 1000;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (remainder) parts.push(threeDigits(remainder));

  return `Rupees ${parts.join(' ')} Only`;
}

export const SalarySlipModal: React.FC<SalarySlipModalProps> = ({ record, onClose }) => {
  const [copiedSummary, setCopiedSummary] = useState(false);

  if (!record) return null;

  const monthLabel = formatPayrollMonthLabel(record.monthKey);
  const branchSetting = MallStore.getBranchSetting(
    record.branchId === 'ALL' ? 'Banswara' : record.branchId
  );
  const roleOption = STAFF_ROLE_OPTIONS.find((r) => r.value === record.staffRole);
  const displayRole = roleOption ? roleOption.labelEn : record.staffRole;

  const totalEarnings = Math.round(record.earnedBasic + record.overtimeBonus);
  const totalDeductions = Math.round(record.advanceDeduction + record.lateOtherDeduction);

  const paymentMethodLabel =
    record.paymentMethod === 'UPI'
      ? 'UPI Transfer'
      : record.paymentMethod === 'BANK_TRANSFER'
      ? 'Bank Transfer (NEFT / IMPS)'
      : record.paymentMethod === 'CASH'
      ? 'Cash Payment'
      : 'Pending Settlement';

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleCopySummary = async () => {
    const lines = [
      `DASHLY SUPER MALL — SALARY SLIP (${monthLabel.en})`,
      `Slip No: ${record.slipNumber}`,
      `Employee: ${record.staffName} (${displayRole})`,
      `Branch: ${record.branchId === 'ALL' ? 'All 3 Hubs' : `${record.branchId} Hub`}`,
      `Attendance: ${record.presentDays} Present + ${record.paidOffDays} Paid Off = ${record.payableDays}/${record.totalDaysInMonth} Payable Days`,
      `Earned Basic: Rs. ${record.earnedBasic.toLocaleString('en-IN')}`,
      ...(record.overtimeBonus > 0
        ? [`Overtime / Bonus: +Rs. ${record.overtimeBonus.toLocaleString('en-IN')}`]
        : []),
      ...(record.advanceDeduction > 0
        ? [`Advance Deduction: -Rs. ${record.advanceDeduction.toLocaleString('en-IN')}`]
        : []),
      ...(record.lateOtherDeduction > 0
        ? [`Late / Other Deduction: -Rs. ${record.lateOtherDeduction.toLocaleString('en-IN')}`]
        : []),
      `NET PAYABLE SALARY: Rs. ${record.netPayableSalary.toLocaleString('en-IN')}`,
      `Status: ${record.status === 'Paid' ? `PAID (${paymentMethodLabel})` : 'DRAFT / PENDING'}`,
      ...(record.paymentReference ? [`Ref / UTR: ${record.paymentReference}`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Clipboard blocked in restricted browser context
    }
  };

  return (
    <div className="fixed inset-0 z-[95] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:bg-white print:p-0 print:static">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto print:shadow-none print:rounded-none print:border-0 print:max-w-none">
        {/* Top Action Bar (Hidden when Printing) */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <p className="text-sm font-bold text-white">
              Dashly Super Mall — ऑफिशियल सैलरी स्लिप (Salary Slip)
            </p>
            <p className="text-xs text-slate-300 font-mono tabular-nums">
              {record.slipNumber} · {monthLabel.hi} ({monthLabel.en})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  कॉपी हो गया
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  WhatsApp समरी कॉपी
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              प्रिंट / PDF सेव करें
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer transition"
              aria-label="Close salary slip"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Payslip Sheet */}
        <div className="p-5 sm:p-8 bg-white text-slate-900 print:p-6">
          <div className="border border-slate-300 rounded-xl overflow-hidden">
            {/* Company Letterhead */}
            <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70">
              <div className="flex items-center gap-3.5">
                <img
                  src={BRAND_LOGO_IMAGE}
                  alt="Dashly Super Mall"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                />
                <div>
                  <h1 className="text-xl font-black tracking-tight text-slate-950">
                    {branchSetting.billingFirmName || 'DASHLY SUPER MALL'}
                  </h1>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Regional Hypermarket & Express Logistics · Banswara · Sagwara · Dungarpur (RJ)
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                    GSTIN: {branchSetting.gstin || '08AABCD1234E1Z5'} · www.dashlysupermall.com
                  </p>
                </div>
              </div>
              <div className="sm:text-right">
                <p className="text-sm font-bold text-slate-900">
                  PAY SLIP · वेतन पर्ची
                </p>
                <p className="text-xs font-semibold text-slate-700 mt-0.5">
                  {monthLabel.en} ({monthLabel.hi})
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                  Slip No: {record.slipNumber}
                </p>
              </div>
            </div>

            {/* Employee & Settlement Meta Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 text-xs">
              <div className="p-5 space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">कर्मचारी का नाम (Employee Name)</span>
                  <span className="font-bold text-slate-900 text-right">{record.staffName}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">स्टाफ आईडी (Staff ID)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800">{record.staffUserId}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">पद (Designation)</span>
                  <span className="font-semibold text-slate-800 text-right">{displayRole}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">शाखा (Branch Hub)</span>
                  <span className="font-semibold text-slate-800">
                    {record.branchId === 'ALL' ? 'All 3 Branches (HQ)' : `${record.branchId} Hub`}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">मोबाइल नंबर (Phone)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800">{record.staffPhone}</span>
                </div>
              </div>

              <div className="p-5 space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">भुगतान स्थिति (Status)</span>
                  <span
                    className={`font-bold ${
                      record.status === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {record.status === 'Paid' ? 'PAID (भुगतान पूर्ण)' : 'DRAFT / PENDING'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">भुगतान माध्यम (Pay Mode)</span>
                  <span className="font-semibold text-slate-800">{paymentMethodLabel}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">भुगतान दिनांक (Paid Date)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800">
                    {record.status === 'Paid' ? formatDate(record.paidAt || record.updatedAt) : '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">UTR / वाउचर नं (Ref)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 text-right">
                    {record.paymentReference || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">स्वीकृतकर्ता (Approved By)</span>
                  <span className="font-semibold text-slate-800 text-right">
                    {record.paidBy || 'Bharat Kumar Luhar (Master Admin)'}
                  </span>
                </div>
              </div>
            </div>

            {/* Attendance Strip */}
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 grid grid-cols-3 sm:grid-cols-6 gap-3 text-center">
              <div>
                <p className="text-[11px] text-slate-500">माह के दिन</p>
                <p className="text-sm font-mono tabular-nums font-bold text-slate-900">
                  {record.totalDaysInMonth}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">उपस्थित (Present)</p>
                <p className="text-sm font-mono tabular-nums font-bold text-emerald-700">
                  {record.presentDays}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">पेड छुट्टी (Off)</p>
                <p className="text-sm font-mono tabular-nums font-bold text-slate-800">
                  {record.paidOffDays}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">देय दिन (Payable)</p>
                <p className="text-sm font-mono tabular-nums font-bold text-slate-950">
                  {record.payableDays}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">लेट दिन (Late)</p>
                <p className="text-sm font-mono tabular-nums font-bold text-amber-700">
                  {record.lateDays}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">कुल घंटे (Hrs)</p>
                <p className="text-sm font-mono tabular-nums font-bold text-slate-800">
                  {record.totalHoursWorked}h
                </p>
              </div>
            </div>

            {/* Two-Column Earnings & Deductions Ledger */}
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200">
              {/* Earnings */}
              <div>
                <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>कमाई विवरण (Earnings)</span>
                  <span>राशि (₹)</span>
                </div>
                <div className="p-5 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2 text-slate-500">
                    <span>तय मासिक सैलरी (Monthly Basic Rate)</span>
                    <span className="font-mono tabular-nums">
                      ₹{record.monthlyBasicSalary.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-800 font-medium">
                      अर्जित बेसिक सैलरी ({record.payableDays}/{record.totalDaysInMonth} दिन)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      ₹{record.earnedBasic.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-800 font-medium">
                      ओवरटाइम / बोनस / इंसेंटिव (Overtime & Bonus)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-emerald-700">
                      ₹{record.overtimeBonus.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="pt-2.5 mt-2 border-t border-slate-200 flex justify-between gap-2 text-slate-950 font-bold">
                    <span>कुल कमाई (Gross Earnings)</span>
                    <span className="font-mono tabular-nums">
                      ₹{totalEarnings.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Deductions */}
              <div>
                <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>कटौती विवरण (Deductions)</span>
                  <span>राशि (₹)</span>
                </div>
                <div className="p-5 space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-800 font-medium">
                      अग्रिम / उधार कटौती (Salary Advance)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-rose-700">
                      ₹{record.advanceDeduction.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-800 font-medium">
                      लेट / अन्य कटौती (Late & Other Deductions)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-rose-700">
                      ₹{record.lateOtherDeduction.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 text-slate-400">
                    <span>अन्य वैधानिक कटौती (PF / ESI)</span>
                    <span className="font-mono tabular-nums">₹0</span>
                  </div>
                  <div className="pt-2.5 mt-2 border-t border-slate-200 flex justify-between gap-2 text-slate-950 font-bold">
                    <span>कुल कटौती (Total Deductions)</span>
                    <span className="font-mono tabular-nums text-rose-700">
                      ₹{totalDeductions.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Payable Banner */}
            <div className="px-6 py-4 bg-emerald-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-emerald-900">
                  शुद्ध देय वेतन (Net Payable Salary)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {numberToIndianWords(record.netPayableSalary)}
                </p>
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-emerald-950">
                ₹{record.netPayableSalary.toLocaleString('en-IN')}
              </div>
            </div>

            {record.notes && (
              <div className="px-6 py-3 bg-white border-b border-slate-200 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">टिप्पणी (Notes): </span>
                {record.notes}
              </div>
            )}

            {/* Signature Footer */}
            <div className="px-6 py-6 bg-white flex flex-col sm:flex-row items-start sm:items-end justify-between gap-8">
              <div className="w-full sm:w-52">
                <div className="h-10 border-b border-slate-300" />
                <p className="text-xs font-semibold text-slate-800 mt-1.5">
                  कर्मचारी हस्ताक्षर (Employee Signature)
                </p>
                <p className="text-[11px] text-slate-500">{record.staffName}</p>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>System Verified · Gadhi Court Jurisdiction</span>
              </div>

              <div className="w-full sm:w-60 sm:text-right">
                <div className="h-10 border-b border-slate-300 flex items-end sm:justify-end pb-1">
                  <span className="text-sm font-serif italic font-bold text-slate-800">
                    Bharat Kumar Luhar
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800 mt-1.5">
                  अधिकृत हस्ताक्षर (Authorized Signatory)
                </p>
                <p className="text-[11px] text-slate-500">
                  Master Admin · Dashly Super Mall
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
