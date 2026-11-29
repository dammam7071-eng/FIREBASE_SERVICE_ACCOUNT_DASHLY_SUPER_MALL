import React, { useState, useEffect } from 'react';
import {
  Bike,
  Navigation,
  MapPin,
  Clock,
  Phone,
  MessageSquare,
  Sparkles,
  Zap,
  ShieldCheck,
  CheckCircle,
} from 'lucide-react';
import { Order } from '../types';
import { useLanguage } from '../services/languageContext';

interface LiveScooterRiderTrackerProps {
  order?: Order | null;
  selectedBranchId: string;
  customerName?: string;
}

export const LiveScooterRiderTracker: React.FC<LiveScooterRiderTrackerProps> = ({
  order,
  selectedBranchId,
  customerName = 'Customer',
}) => {
  const { isHindi, isEnglish } = useLanguage();
  // Dynamic fluctuating speed (35-42 km/h) to simulate realistic live driving
  const [speed, setSpeed] = useState(38);
  const [distanceRemaining, setDistanceRemaining] = useState(1.4);

  useEffect(() => {
    const interval = setInterval(() => {
      setSpeed(Math.floor(36 + Math.random() * 6));
      setDistanceRemaining((prev) => {
        if (prev <= 0.2) return 1.4; // loop for continuous demonstration
        return parseFloat((prev - 0.02).toFixed(2));
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // RJ 03 SB strictly preserved as instructed by user
  const riderName = isHindi ? 'विक्रम मीना' : 'Vikram Meena';
  const riderPhone = '+91-98292-11445';
  const scooterReg = 'RJ-03-SB-4492 (TVS Jupiter Express)';
  const parcelBarcode = order?.riderWorkflow?.parcelBarcode || 'PCK-892100';
  const deliveryOtp = order?.riderWorkflow?.deliveryOtp || '4192';

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white rounded-3xl p-5 sm:p-7 shadow-xl border border-emerald-500/30 overflow-hidden relative space-y-5">
      {/* Background ambient glow */}
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header telemetry & Live Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10 border-b border-slate-700/80 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-full text-xs font-bold uppercase tracking-wider animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>
                {order
                  ? isHindi
                    ? 'लाइव डिलीवरी ट्रैकिंग · स्कूटर रास्ते में है'
                    : 'Live Delivery Tracking · Scooter En Route'
                  : isHindi
                  ? 'लाइव एक्सप्रेस फ्लीट सक्रिय · 24×7 सेवा'
                  : 'Live Express Fleet Active · 24×7 Service'}
              </span>
            </span>
            <span className="text-[11px] font-mono text-slate-300 bg-black/40 px-2.5 py-0.5 rounded-lg border border-slate-700">
              {isHindi ? '⚡ 50 मिनट डोर-टू-डोर डिलीवरी' : '⚡ 50 Mins Door-to-Door'}
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
            <span>
              {order
                ? isHindi
                  ? 'राइडर आपके पते की ओर निकल चुका है'
                  : 'Rider is En Route to Your Address'
                : isHindi
                ? 'डैशली एक्सप्रेस स्कूटर फ्लीट लाइव चल रही है'
                : 'Dashly Express Scooter Fleet Running Live'}
            </span>
          </h3>
          <p className="text-xs text-slate-300">
            {isHindi ? 'शाखा:' : 'Hub:'}{' '}
            <span className="font-semibold text-emerald-300">
              {selectedBranchId} {isHindi ? 'हब' : 'Hub'}
            </span>{' '}
            · {isHindi ? 'वाहन:' : 'Vehicle:'}{' '}
            <span className="font-mono text-amber-300">{scooterReg}</span>
          </p>
        </div>

        {/* Speedometer & Live ETA */}
        <div className="flex items-center gap-3">
          <div className="bg-slate-800/90 border border-slate-700/80 px-4 py-2.5 rounded-2xl text-center shadow-inner">
            <div className="text-[10px] text-slate-400 font-semibold uppercase">
              {isHindi ? 'लाइव गति' : 'Live Speed'}
            </div>
            <div className="text-2xl font-black font-mono text-amber-400 flex items-baseline justify-center gap-1">
              <span>{speed}</span>
              <span className="text-[11px] font-sans font-bold text-slate-400">KM/H</span>
            </div>
          </div>

          <div className="bg-slate-800/90 border border-slate-700/80 px-4 py-2.5 rounded-2xl text-center shadow-inner">
            <div className="text-[10px] text-slate-400 font-semibold uppercase">
              {isHindi ? 'दूरी शेष' : 'Distance Remaining'}
            </div>
            <div className="text-2xl font-black font-mono text-emerald-400 flex items-baseline justify-center gap-1">
              <span>{distanceRemaining}</span>
              <span className="text-[11px] font-sans font-bold text-slate-400">KM</span>
            </div>
          </div>
        </div>
      </div>

      {/* CONTINUOUS MOVING ROAD & RIDING SCOOTER ANIMATION CANVAS */}
      <div className="relative w-full h-44 sm:h-52 bg-gradient-to-b from-sky-950 via-slate-900 to-slate-950 rounded-2xl overflow-hidden border border-slate-700/80 shadow-2xl">
        {/* Distant passing skyline & trees (Scenery movement) */}
        <div className="absolute top-2 left-0 w-[200%] h-16 flex items-end justify-around opacity-25 animate-scenery-move pointer-events-none">
          <span className="text-2xl">🏘️</span>
          <span className="text-xl">🌴</span>
          <span className="text-2xl">🏬</span>
          <span className="text-xl">🌳</span>
          <span className="text-2xl">🛕</span>
          <span className="text-xl">🌴</span>
          <span className="text-2xl">🏘️</span>
          <span className="text-xl">🌳</span>
          <span className="text-2xl">🏬</span>
          <span className="text-xl">🌴</span>
        </div>

        {/* Street lights passing overhead */}
        <div className="absolute top-0 left-0 w-[200%] h-12 flex justify-around opacity-30 animate-scenery-move pointer-events-none">
          <span className="text-yellow-200 text-lg">💡</span>
          <span className="text-yellow-200 text-lg">💡</span>
          <span className="text-yellow-200 text-lg">💡</span>
          <span className="text-yellow-200 text-lg">💡</span>
        </div>

        {/* Road Surface */}
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-b from-slate-800 to-slate-950 border-t-2 border-slate-600">
          {/* Moving Road Center Dashed Line */}
          <div className="absolute top-1/2 -translate-y-1/2 left-0 w-[200%] flex items-center gap-8 animate-road-move">
            {Array.from({ length: 24 }).map((_, i) => (
              <div
                key={i}
                className="w-12 h-1.5 bg-yellow-400/90 rounded-full shadow-[0_0_8px_rgba(250,204,21,0.6)] shrink-0"
              />
            ))}
          </div>

          {/* Road Curb / Sidewalk with moving distance milestone */}
          <div className="absolute bottom-1 left-0 w-[200%] flex items-center justify-around text-[10px] text-slate-400 font-mono animate-road-move opacity-75">
            <span className="bg-slate-800/80 px-2 py-0.5 rounded border border-slate-600">
              बांसवाड़ा हब ➔ सिविल लाइन्स
            </span>
            <span className="bg-slate-800/80 px-2 py-0.5 rounded border border-slate-600">
              {isHindi ? '⚡ एक्सप्रेस डिस्पैच 30 Min' : '⚡ Express Dispatch 30 Min'}
            </span>
            <span className="bg-slate-800/80 px-2 py-0.5 rounded border border-slate-600">
              दूरी: {distanceRemaining} KM
            </span>
          </div>
        </div>

        {/* Headlight illumination cone on road */}
        <div
          className="absolute bottom-5 left-[42%] sm:left-[45%] w-48 sm:w-64 h-16 pointer-events-none opacity-40"
          style={{
            background:
              'radial-gradient(ellipse at left, rgba(254, 240, 138, 0.8) 0%, rgba(254, 240, 138, 0.2) 60%, transparent 100%)',
            transform: 'perspective(200px) rotateX(25deg)',
          }}
        />

        {/* Speed Wind Streaks behind scooter */}
        <div className="absolute bottom-12 left-[12%] sm:left-[22%] space-y-2 pointer-events-none">
          <div className="w-16 h-0.5 bg-gradient-to-l from-white/60 to-transparent rounded-full animate-wind-puff" />
          <div
            className="w-24 h-0.5 bg-gradient-to-l from-emerald-300/60 to-transparent rounded-full animate-wind-puff"
            style={{ animationDelay: '0.2s' }}
          />
          <div
            className="w-12 h-0.5 bg-gradient-to-l from-yellow-300/60 to-transparent rounded-full animate-wind-puff"
            style={{ animationDelay: '0.4s' }}
          />
        </div>

        {/* THE ANIMATED SCOOTER & RIDER (Continuously riding & bobbing) */}
        <div className="absolute bottom-4 left-[24%] sm:left-[32%] z-20 animate-scooter-bob">
          <svg
            className="w-40 sm:w-48 h-auto drop-shadow-[0_10px_15px_rgba(0,0,0,0.8)]"
            viewBox="0 0 200 130"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Rear Delivery Thermal Box (DASHLY Express) */}
            <g id="delivery-box">
              <rect
                x="15"
                y="35"
                width="42"
                height="44"
                rx="6"
                fill="#10B981"
                stroke="#047857"
                strokeWidth="2.5"
              />
              {/* Box Top Flap */}
              <rect x="13" y="31" width="46" height="8" rx="3" fill="#059669" />
              {/* Box Label Text */}
              <rect x="19" y="46" width="34" height="15" rx="3" fill="#064E3B" />
              <text
                x="36"
                y="54"
                fill="#FDE047"
                fontSize="6"
                fontWeight="900"
                textAnchor="middle"
                fontFamily="sans-serif"
              >
                DASHLY
              </text>
              <text
                x="36"
                y="59"
                fill="#FFFFFF"
                fontSize="4.5"
                fontWeight="bold"
                textAnchor="middle"
                fontFamily="sans-serif"
              >
                15 MIN
              </text>
              {/* Box Reflective Strip */}
              <line
                x1="16"
                y1="67"
                x2="56"
                y2="67"
                stroke="#FBBF24"
                strokeWidth="2"
                strokeDasharray="3 2"
              />
              {/* Parcel Barcode Tag peeking */}
              <rect x="24" y="27" width="16" height="7" rx="1.5" fill="#FFFFFF" />
              <line x1="26" y1="29" x2="38" y2="29" stroke="#1E293B" strokeWidth="1" />
              <line x1="26" y1="31" x2="36" y2="31" stroke="#1E293B" strokeWidth="1" />
            </g>

            {/* Rider Body & Clothes */}
            <g id="rider">
              {/* Jacket Torso (Dashly branded) */}
              <path
                d="M 52 48 L 74 44 L 84 72 L 56 75 Z"
                fill="#047857"
                stroke="#065F46"
                strokeWidth="1.5"
              />
              {/* Jacket Back Logo */}
              <circle cx="66" cy="56" r="4.5" fill="#10B981" />
              <path d="M 64 56 L 68 53 L 68 59 Z" fill="#FDE047" />

              {/* Arms reaching to handlebar */}
              <path
                d="M 74 48 L 98 56 L 108 58"
                stroke="#047857"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Hands with gloves */}
              <circle cx="108" cy="58" r="3" fill="#1E293B" />

              {/* Legs in jeans */}
              <path
                d="M 64 72 L 78 92 L 92 92"
                stroke="#1E3A8A"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Shoe */}
              <rect x="90" y="89" width="12" height="6" rx="2" fill="#0F172A" />

              {/* Rider Neck & Head */}
              <rect x="68" y="32" width="6" height="8" fill="#FDBA74" />
              {/* Helmet */}
              <ellipse cx="71" cy="24" rx="11" ry="12" fill="#1E293B" />
              <path
                d="M 62 26 C 62 16 80 16 82 24 C 82 29 78 33 71 33 C 64 33 62 29 62 26 Z"
                fill="#0F172A"
              />
              {/* Helmet Visor with Speed Glare */}
              <path
                d="M 72 20 L 81 22 C 83 25 82 29 77 30 L 72 30 Z"
                fill="#38BDF8"
                opacity="0.9"
              />
              <path d="M 75 22 L 79 24" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
            </g>

            {/* Scooter Frame & Chassis */}
            <g id="scooter-body">
              {/* Floorboard & Footrest */}
              <rect x="65" y="88" width="40" height="6" rx="3" fill="#334155" />
              {/* Main Scooter Body Side Panel */}
              <path
                d="M 38 80 C 40 68 62 66 75 80 L 115 80 L 125 58 L 115 56 L 98 84 L 50 84 Z"
                fill="#059669"
                stroke="#047857"
                strokeWidth="2"
              />
              {/* Scooter Front Apron & Steering Column */}
              <path
                d="M 115 54 L 128 88 L 134 88 L 122 52 Z"
                fill="#10B981"
                stroke="#047857"
                strokeWidth="1.5"
              />
              {/* Front Fender / Mudguard */}
              <path d="M 130 92 C 130 84 154 84 154 94 Z" fill="#059669" />
              {/* Rear Mudguard */}
              <path d="M 24 92 C 24 84 48 84 48 94 Z" fill="#059669" />

              {/* Handlebar & Rearview Mirror */}
              <path d="M 118 52 L 112 44" stroke="#64748B" strokeWidth="3" strokeLinecap="round" />
              <circle cx="111" cy="43" r="3" fill="#0F172A" />
              <ellipse cx="110" cy="42" rx="2" ry="1.5" fill="#38BDF8" />

              {/* Front Headlight (Bright Glowing) */}
              <polygon points="124,53 131,52 131,60 124,59" fill="#FEF08A" />
              <circle cx="129" cy="56" r="3.5" fill="#FFFFFF" />

              {/* Tail light */}
              <rect x="22" y="76" width="4" height="6" rx="1.5" fill="#EF4444" />

              {/* Exhaust Pipe & Smoke Puff */}
              <rect x="28" y="93" width="22" height="4" rx="2" fill="#475569" />
            </g>

            {/* Rear Wheel (Spinning) */}
            <g id="rear-wheel" className="animate-wheel-spin" style={{ transformOrigin: '36px 97px' }}>
              <circle cx="36" cy="97" r="14" fill="#0F172A" stroke="#334155" strokeWidth="2.5" />
              <circle cx="36" cy="97" r="8" fill="#64748B" />
              <circle cx="36" cy="97" r="3" fill="#E2E8F0" />
              {/* Wheel Spokes */}
              <line x1="36" y1="89" x2="36" y2="105" stroke="#E2E8F0" strokeWidth="1.5" />
              <line x1="28" y1="97" x2="44" y2="97" stroke="#E2E8F0" strokeWidth="1.5" />
            </g>

            {/* Front Wheel (Spinning) */}
            <g
              id="front-wheel"
              className="animate-wheel-spin"
              style={{ transformOrigin: '142px 97px' }}
            >
              <circle cx="142" cy="97" r="14" fill="#0F172A" stroke="#334155" strokeWidth="2.5" />
              <circle cx="142" cy="97" r="8" fill="#64748B" />
              <circle cx="142" cy="97" r="3" fill="#E2E8F0" />
              {/* Wheel Spokes */}
              <line x1="142" y1="89" x2="142" y2="105" stroke="#E2E8F0" strokeWidth="1.5" />
              <line x1="134" y1="97" x2="150" y2="97" stroke="#E2E8F0" strokeWidth="1.5" />
            </g>
          </svg>
        </div>
      </div>

      {/* Footer Info: Order-specific OTP/Barcode OR Permanent Fleet Readiness Strip */}
      {order ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
          {/* Rider Profile Card */}
          <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">
                {isHindi ? 'डिलीवरी राइडर' : 'Delivery Rider'}
              </div>
              <div className="font-bold text-slate-100 text-sm mt-0.5">{riderName}</div>
              <div className="text-[11px] text-emerald-400 mt-0.5">
                {isHindi ? 'सत्यापित राइडर' : 'Verified Dashly Rider'}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <a
                href={`tel:${riderPhone}`}
                className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-xs transition-colors"
                title={isHindi ? 'राइडर को कॉल करें' : 'Call Rider'}
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
              <a
                href={`https://wa.me/${riderPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                  isHindi
                    ? `नमस्ते विक्रम जी! मैं ${customerName} बोल रहा/रही हूं। मेरा ऑर्डर कहां पहुंचा है?`
                    : `Hello Vikram! I am ${customerName}. Where has my order reached?`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl shadow-xs transition-colors"
                title={isHindi ? 'व्हाट्सएप पर संपर्क करें' : 'Chat on WhatsApp'}
              >
                <MessageSquare className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Parcel Barcode */}
          <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-2xl">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">
              {isHindi ? 'सील पार्सल बारकोड' : 'Sealed Parcel Barcode'}
            </div>
            <div className="font-mono font-black text-sm text-blue-300 mt-0.5">{parcelBarcode}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isHindi ? 'क्वालिटी चेक सत्यापित' : 'Quality Check Verified'}
            </div>
          </div>

          {/* Delivery OTP */}
          <div className="bg-gradient-to-r from-amber-950/70 to-slate-800 border border-amber-500/30 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <div className="text-[10px] text-amber-300 uppercase font-semibold">
                {isHindi ? 'डिलीवरी सुरक्षा कोड (OTP)' : 'Delivery Security Code (OTP)'}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                {isHindi
                  ? 'राइडर आगमन पर यह कोड बताएं'
                  : 'Share with Rider upon Arrival'}
              </div>
            </div>
            <div className="font-mono text-xl font-black text-amber-400 tracking-widest bg-black/40 px-3 py-1 rounded-xl border border-amber-500/40 shadow-xs">
              {deliveryOtp}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
          <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-2xl">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">
              {isHindi ? 'सक्रिय राइडर फ्लीट' : 'Active Rider Fleet'}
            </div>
            <div className="font-bold text-slate-100 text-sm mt-0.5">{riderName} + फ्लीट टीम</div>
            <div className="text-[11px] text-emerald-400 mt-0.5">
              {isHindi ? 'सड़क पर हर समय तैयार' : 'Always Ready on Road'}
            </div>
          </div>
          <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-2xl">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">
              {isHindi ? 'डिलीवरी गति' : 'Delivery Speed'}
            </div>
            <div className="font-mono font-black text-sm text-amber-300 mt-0.5">⚡ 30-50 मिनट डिलीवरी</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isHindi ? 'ऑर्डर व पेमेंट के तुरंत बाद डिस्पैच' : 'Instant dispatch upon order'}
            </div>
          </div>
          <div className="bg-slate-800/80 border border-slate-700/80 p-3.5 rounded-2xl">
            <div className="text-[10px] text-slate-400 uppercase font-semibold">
              {isHindi ? 'सीलबंद पार्सल सुरक्षा' : 'Sealed Safety'}
            </div>
            <div className="font-bold text-emerald-300 text-sm mt-0.5">100% टेम्पर-प्रूफ व OTP</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isHindi ? 'नीचे ऑर्डर देते ही लाइव टाइमर शुरू' : 'Live countdown starts on order'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
