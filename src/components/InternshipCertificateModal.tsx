import React from 'react';
import { Award, CheckCircle2, Printer, ShieldCheck, X } from 'lucide-react';
import {
  INTERNSHIP_DURATION_OPTIONS,
  JOB_POSITION_OPTIONS,
  JobApplication,
} from '../types';
import { BRAND_LOGO_IMAGE } from '../services/store';

interface InternshipCertificateModalProps {
  application: JobApplication | null;
  onClose: () => void;
}

export const InternshipCertificateModal: React.FC<InternshipCertificateModalProps> = ({
  application,
  onClose,
}) => {
  if (!application) return null;

  const posInfo = JOB_POSITION_OPTIONS.find((p) => p.value === application.positionRole);
  const durInfo = INTERNSHIP_DURATION_OPTIONS.find(
    (d) => d.value === application.internshipDuration
  );

  const isInternship = application.applicationType === 'Internship';
  const branchLabel =
    application.branchId === 'ALL'
      ? 'Banswara, Sagwara & Dungarpur Hubs (Rajasthan)'
      : `${application.branchId} Hub, Rajasthan`;

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const issuedDate = formatDate(application.updatedAt || new Date().toISOString());

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:bg-white print:p-0 print:static">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden my-auto print:shadow-none print:rounded-none print:max-w-none">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-sm font-extrabold">
                Dashly Super Mall — ऑफिशियल {isInternship ? 'इंटर्नशिप' : 'अनुभव (Experience)'} सर्टिफिकेट
              </p>
              <p className="text-[11px] text-slate-300">
                Certificate No: {application.certificateNumber || `CERT-DASHLY-${application.applicationId}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition shadow-md"
            >
              <Printer className="w-4 h-4" />
              प्रिंट / PDF सेव करें
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer transition"
              aria-label="Close certificate"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Certificate Canvas */}
        <div className="p-4 sm:p-8 bg-gradient-to-br from-amber-50/60 via-white to-emerald-50/50 print:p-4 print:bg-white">
          <div className="border-[6px] border-double border-emerald-900 rounded-2xl p-2 bg-white shadow-inner">
            <div className="border-2 border-amber-500/80 rounded-xl p-6 sm:p-10 relative overflow-hidden">
              {/* Subtle Corner Ornaments */}
              <div className="absolute top-3 left-3 w-8 h-8 border-t-4 border-l-4 border-amber-500 rounded-tl-md pointer-events-none" />
              <div className="absolute top-3 right-3 w-8 h-8 border-t-4 border-r-4 border-amber-500 rounded-tr-md pointer-events-none" />
              <div className="absolute bottom-3 left-3 w-8 h-8 border-b-4 border-l-4 border-amber-500 rounded-bl-md pointer-events-none" />
              <div className="absolute bottom-3 right-3 w-8 h-8 border-b-4 border-r-4 border-amber-500 rounded-br-md pointer-events-none" />

              {/* Header */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b-2 border-emerald-100 pb-5 mb-6">
                <div className="flex items-center gap-3.5">
                  <img
                    src={BRAND_LOGO_IMAGE}
                    alt="Dashly Super Mall"
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400 shadow-md"
                  />
                  <div className="text-center sm:text-left">
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-950">
                      DASHLY SUPER MALL
                    </h1>
                    <p className="text-xs font-bold text-emerald-700 uppercase tracking-widest">
                      Regional Hypermarket & Express Logistics Network
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Banswara • Sagwara • Dungarpur (Rajasthan) | www.dashlysupermall.com
                    </p>
                  </div>
                </div>
                <div className="text-center sm:text-right bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Certificate Number
                  </p>
                  <p className="text-xs font-mono font-black text-emerald-950">
                    {application.certificateNumber || `CERT-DASHLY-${application.applicationId}`}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    App ID: {application.applicationId}
                  </p>
                </div>
              </div>

              {/* Certificate Title */}
              <div className="text-center mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black uppercase tracking-widest mb-3">
                  <Award className="w-3.5 h-3.5 text-amber-600" />
                  {isInternship
                    ? 'Certificate of Internship Completion'
                    : 'Certificate of Employment & Experience'}
                </span>
                <h2 className="text-2xl sm:text-4xl font-serif font-black text-slate-900 tracking-wide">
                  {isInternship ? 'इंटर्नशिप पूर्णता प्रमाण-पत्र' : 'कार्य अनुभव प्रमाण-पत्र'}
                </h2>
                <p className="text-xs text-slate-500 mt-1.5 font-semibold">
                  TO WHOMSOEVER IT MAY CONCERN / यह प्रमाणित किया जाता है कि
                </p>
              </div>

              {/* Main Body */}
              <div className="text-center max-w-2xl mx-auto space-y-4 mb-8">
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  This is to certify that
                </p>
                <div className="py-2 border-b-2 border-amber-400/70 inline-block px-8">
                  <p className="text-2xl sm:text-3xl font-black text-emerald-950 tracking-tight">
                    {application.applicantName}
                  </p>
                </div>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {isInternship ? (
                    <>
                      has successfully completed a{' '}
                      <strong className="text-emerald-900">
                        {durInfo ? durInfo.labelEn : 'Structured Internship'}
                      </strong>{' '}
                      as{' '}
                      <strong className="text-emerald-900">
                        {posInfo ? posInfo.labelEn : application.positionRole}
                      </strong>{' '}
                      at <strong className="text-slate-900">Dashly Super Mall ({branchLabel})</strong>
                      {application.startDate || application.endDate ? (
                        <>
                          {' '}
                          from <strong>{formatDate(application.startDate)}</strong> to{' '}
                          <strong>{formatDate(application.endDate)}</strong>
                        </>
                      ) : null}
                      .
                    </>
                  ) : (
                    <>
                      has served with dedication and professionalism as{' '}
                      <strong className="text-emerald-900">
                        {posInfo ? posInfo.labelEn : application.positionRole}
                      </strong>{' '}
                      at <strong className="text-slate-900">Dashly Super Mall ({branchLabel})</strong>
                      {application.startDate || application.endDate ? (
                        <>
                          {' '}
                          from <strong>{formatDate(application.startDate)}</strong> to{' '}
                          <strong>{formatDate(application.endDate)}</strong>
                        </>
                      ) : null}
                      .
                    </>
                  )}
                </p>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  यह प्रमाणित किया जाता है कि <strong>{application.applicantName}</strong> ने{' '}
                  <strong>Dashly Super Mall ({branchLabel})</strong> में{' '}
                  <strong>{posInfo ? posInfo.labelHi : application.positionRole}</strong> के रूप में{' '}
                  {isInternship && durInfo ? (
                    <>
                      <strong>{durInfo.labelHi}</strong> का प्रशिक्षण{' '}
                    </>
                  ) : (
                    'अपनी सेवाएँ '
                  )}
                  पूरी ईमानदारी, अनुशासन और कुशलता के साथ पूर्ण किया। हम उनके उज्ज्वल भविष्य की कामना करते हैं।
                </p>
              </div>

              {/* Verification Details Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 mb-8 text-center">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Program / Type</p>
                  <p className="text-xs font-extrabold text-slate-900">
                    {isInternship ? durInfo?.labelEn || 'Internship' : 'Full-Time Role'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Assigned Hub</p>
                  <p className="text-xs font-extrabold text-slate-900">{application.branchId}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Duration</p>
                  <p className="text-xs font-extrabold text-slate-900">
                    {application.startDate || '—'} → {application.endDate || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Issued Date</p>
                  <p className="text-xs font-extrabold text-slate-900">{issuedDate}</p>
                </div>
              </div>

              {/* Footer Stamp & Signature */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-4 border-t border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-full border-4 border-double border-emerald-800 bg-emerald-50 flex flex-col items-center justify-center text-center shadow-sm">
                    <ShieldCheck className="w-5 h-5 text-emerald-700" />
                    <span className="text-[7px] font-black text-emerald-900 uppercase leading-tight">
                      VERIFIED
                      <br />
                      DASHLY
                    </span>
                  </div>
                  <div className="text-left">
                    <p className="text-[11px] font-extrabold text-emerald-900 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Digitally Verified HR Record
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Jurisdiction: Gadhi Court, Banswara (Rajasthan)
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Email: dammam7071@gmail.com
                    </p>
                  </div>
                </div>

                <div className="text-center sm:text-right">
                  <p className="font-serif italic text-xl font-bold text-emerald-950 tracking-wide">
                    Bharat Kumar Luhar
                  </p>
                  <div className="w-48 h-0.5 bg-slate-800 my-1 ml-auto" />
                  <p className="text-xs font-black text-slate-900">
                    Bharat Kumar Luhar
                  </p>
                  <p className="text-[11px] font-bold text-emerald-800">
                    Founder &amp; Master Admin — Dashly Super Mall
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
