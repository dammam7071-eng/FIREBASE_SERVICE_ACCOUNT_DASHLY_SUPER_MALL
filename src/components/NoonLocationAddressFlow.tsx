import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
  useApiLoadingStatus,
  APILoadingStatus,
  MapCameraChangedEvent,
} from '@vis.gl/react-google-maps';
import {
  ChevronLeft,
  Search,
  X,
  MapPin,
  Navigation,
  Home,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { BRANCHES, CITY_LOCAL_ZONES, calculateDistanceKM } from '../services/store';
import { CustomerProfile } from '../types';

export interface SavedNoonAddressPayload {
  addressLabel: 'Home' | 'Work' | 'Other';
  areaName: string;
  houseFloor: string;
  landmark: string;
  directions: string;
  fullAddress: string;
  receiverName: string;
  receiverPhone: string;
  latitude: number;
  longitude: number;
  branchId: string;
  termsAccepted: boolean;
}

interface NoonLocationAddressFlowProps {
  isOpen: boolean;
  initialStep?: 'map' | 'details';
  selectedBranchId: string;
  customerProfile: CustomerProfile;
  isHindi: boolean;
  onClose: () => void;
  onSaveAddress: (payload: SavedNoonAddressPayload) => void;
  onOpenPrivacyPolicy?: () => void;
}

const MAPS_API_KEY: string =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function isQuotaError(err: unknown): boolean {
  const msg = String(err || '');
  return (
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('429')
  );
}

function findClosestBranchAndZone(lat: number, lng: number, fallbackBranchId: string) {
  let closestBranch = BRANCHES.find((b) => b.id === fallbackBranchId) || BRANCHES[0];
  let minBranchDist = Infinity;
  BRANCHES.forEach((b) => {
    const d = calculateDistanceKM(lat, lng, b.lat, b.lon);
    if (d < minBranchDist) {
      minBranchDist = d;
      closestBranch = b;
    }
  });

  const zones = CITY_LOCAL_ZONES[closestBranch.id] || CITY_LOCAL_ZONES.Banswara;
  let closestZone = zones[0];
  let minZoneDist = Infinity;
  zones.forEach((z) => {
    const d = calculateDistanceKM(lat, lng, z.lat, z.lon);
    if (d < minZoneDist) {
      minZoneDist = d;
      closestZone = z;
    }
  });

  return {
    branch: closestBranch,
    branchDistKM: Math.round(minBranchDist * 10) / 10,
    zone: closestZone,
    zoneDistKM: Math.round(minZoneDist * 10) / 10,
  };
}

interface InnerMapViewProps {
  pinCoords: { lat: number; lng: number };
  onPinChange: (coords: { lat: number; lng: number }, customAreaName?: string) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  isHindi: boolean;
  selectedBranchId: string;
  onBack: () => void;
  onRequestGps: () => void;
  isLocatingGps: boolean;
  panRequestRef: React.MutableRefObject<{ lat: number; lng: number; seq: number } | null>;
  panSeq: number;
}

interface GmpPlaceLocation {
  lat: () => number;
  lng: () => number;
}

interface GmpPlaceResult {
  displayName?: string;
  formattedAddress?: string;
  location?: GmpPlaceLocation;
  fetchFields: (opts: { fields: string[] }) => Promise<void>;
}

interface GmpAutocompleteSuggestion {
  placePrediction?: {
    text?: { text?: string };
    toPlace: () => GmpPlaceResult;
  };
}

interface GmpPlacesLibrary {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (req: {
      input: string;
      sessionToken?: unknown;
      includedRegionCodes?: string[];
      locationBias?: { center: { lat: number; lng: number }; radius: number };
    }) => Promise<{ suggestions?: GmpAutocompleteSuggestion[] }>;
  };
}

const GoogleInteractiveMapLayer: React.FC<InnerMapViewProps> = ({
  pinCoords,
  onPinChange,
  searchQuery,
  onSearchQueryChange,
  isHindi,
  selectedBranchId,
  onBack,
  onRequestGps,
  isLocatingGps,
  panRequestRef,
  panSeq,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places') as unknown as GmpPlacesLibrary | null;
  const apiStatus = useApiLoadingStatus();

  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<GmpAutocompleteSuggestion[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [isDraggingMap, setIsDraggingMap] = useState(false);

  const sessionTokenRef = useRef<unknown>(null);
  const lastProgrammaticPanRef = useRef<number>(0);

  // Imperatively pan map whenever parent updates panSeq (GPS click or local zone selection)
  useEffect(() => {
    if (!map || !panRequestRef.current) return;
    lastProgrammaticPanRef.current = Date.now();
    map.panTo({ lat: panRequestRef.current.lat, lng: panRequestRef.current.lng });
    if ((map.getZoom() || 15) < 15) {
      map.setZoom(16);
    }
  }, [map, panSeq, panRequestRef]);

  // Modern Places API (New) AutocompleteSuggestion with AutocompleteSessionToken
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setIsSearchingPlaces(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        setIsSearchingPlaces(true);
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['in'],
          locationBias: {
            center: { lat: pinCoords.lat, lng: pinCoords.lng },
            radius: 25000,
          },
        });
        if (!cancelled) {
          setSuggestions(res?.suggestions || []);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearchingPlaces(false);
        }
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, searchQuery, pinCoords.lat, pinCoords.lng]);

  const handleSelectPrediction = useCallback(
    async (suggestion: GmpAutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place?.location;
        if (loc) {
          const nextCoords = { lat: loc.lat(), lng: loc.lng() };
          const label =
            place.formattedAddress ||
            place.displayName ||
            suggestion.placePrediction.text?.text ||
            '';
          lastProgrammaticPanRef.current = Date.now();
          if (map) {
            map.panTo(nextCoords);
            map.setZoom(17);
          }
          onPinChange(nextCoords, label);
          onSearchQueryChange('');
          setIsSearchFocused(false);
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      } finally {
        // CRITICAL: Reset session token after Place detail fetch
        sessionTokenRef.current = null;
        setSuggestions([]);
      }
    },
    [map, onPinChange, onSearchQueryChange]
  );

  const handleCameraChanged = useCallback(
    (ev: MapCameraChangedEvent) => {
      // Avoid feedback loop immediately after programmatic panTo
      if (Date.now() - lastProgrammaticPanRef.current < 350) return;
      const center = ev.detail?.center;
      if (center && typeof center.lat === 'number' && typeof center.lng === 'number') {
        onPinChange({ lat: center.lat, lng: center.lng });
      }
    },
    [onPinChange]
  );

  const localZones = CITY_LOCAL_ZONES[selectedBranchId] || CITY_LOCAL_ZONES.Banswara;
  const filteredLocalZones = searchQuery.trim()
    ? localZones.filter((z) => z.label.toLowerCase().includes(searchQuery.toLowerCase().trim()))
    : localZones;

  const mapFailed =
    apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="relative flex-1 w-full min-h-[360px] bg-slate-100 overflow-hidden">
      {/* Top Floating Noon-Style Search Bar */}
      <div className="absolute top-3 left-3 right-3 z-20 max-w-xl mx-auto">
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200/90 flex items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={
              isHindi
                ? 'अपनी बिल्डिंग, कॉलोनी या इलाका खोजें...'
                : 'Search for your building, area...'
            }
            className="flex-1 min-w-0 bg-transparent text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => {
                onSearchQueryChange('');
                setSuggestions([]);
              }}
              aria-label="Clear search"
              className="p-1 text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : isSearchingPlaces ? (
            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </div>

        {/* Autocomplete Dropdown (Modern Places API + Local Wagad Zones) */}
        {isSearchFocused && (suggestions.length > 0 || filteredLocalZones.length > 0) && (
          <div className="mt-1.5 bg-white rounded-2xl shadow-xl border border-slate-200 max-h-60 overflow-y-auto divide-y divide-slate-100">
            {suggestions.map((s, idx) => {
              const primaryText = s.placePrediction?.text?.text || '';
              if (!primaryText) return null;
              return (
                <button
                  key={`gmp-${idx}`}
                  type="button"
                  onClick={() => void handleSelectPrediction(s)}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 flex items-start gap-2.5 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-xs font-semibold text-slate-800 leading-snug">
                    {primaryText}
                  </span>
                </button>
              );
            })}

            {filteredLocalZones.map((zone) => (
              <button
                key={zone.id}
                type="button"
                onClick={() => {
                  const nextCoords = { lat: zone.lat, lng: zone.lon };
                  lastProgrammaticPanRef.current = Date.now();
                  if (map) {
                    map.panTo(nextCoords);
                    map.setZoom(16);
                  }
                  onPinChange(nextCoords, zone.label);
                  onSearchQueryChange('');
                  setIsSearchFocused(false);
                }}
                className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{zone.label}</div>
                    <div className="text-[10.5px] text-slate-500">
                      {selectedBranchId} ·{' '}
                      {Math.round(
                        calculateDistanceKM(
                          zone.lat,
                          zone.lon,
                          (BRANCHES.find((b) => b.id === selectedBranchId) || BRANCHES[0]).lat,
                          (BRANCHES.find((b) => b.id === selectedBranchId) || BRANCHES[0]).lon
                        ) * 10
                      ) / 10}{' '}
                      KM
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Pin
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setIsSearchFocused(false)}
              className="w-full py-2 text-center text-[11px] font-bold text-slate-500 hover:text-slate-800 bg-slate-50 cursor-pointer"
            >
              {isHindi ? 'सूची बंद करें' : 'Close suggestions'}
            </button>
          </div>
        )}
      </div>

      {/* Live Google Map Canvas */}
      {!mapFailed ? (
        <div
          className="w-full h-full"
          onPointerDown={() => {
            setIsDraggingMap(true);
            setIsSearchFocused(false);
          }}
          onPointerUp={() => setIsDraggingMap(false)}
        >
          <GoogleMap
            defaultCenter={pinCoords}
            defaultZoom={16}
            mapId="DEMO_MAP_ID"
            gestureHandling="greedy"
            disableDefaultUI={true}
            onCameraChanged={handleCameraChanged}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          />
        </div>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-emerald-50 via-white to-slate-100">
          <MapPin className="w-10 h-10 text-emerald-600 mb-2" />
          <div className="text-sm font-black text-slate-900">
            {isHindi ? 'लाइव मैप अभी लोड नहीं हुआ' : 'Live Map temporarily unavailable'}
          </div>
          <p className="text-xs text-slate-600 max-w-xs mt-1">
            {isHindi
              ? 'आप नीचे दिए "Current location" GPS बटन या ऊपर सर्च से अपना सही इलाका पिन कर सकते हैं।'
              : 'Use the Current location GPS button below or select your area from the search bar above.'}
          </p>
        </div>
      )}

      {/* Noon-Style Center Floating Pin + Speech Bubble ("Your order will be delivered here") */}
      {!mapFailed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div
            className={`flex flex-col items-center -translate-y-7 transition-transform duration-150 ${
              isDraggingMap ? '-translate-y-9 scale-105' : ''
            }`}
          >
            <div className="bg-white text-slate-900 text-xs font-bold px-3.5 py-2 rounded-xl shadow-lg border border-slate-200/80 whitespace-nowrap relative">
              {isHindi ? 'आपका ऑर्डर यहाँ डिलीवर होगा' : 'Your order will be delivered here'}
              <span className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 bg-white border-r border-b border-slate-200/80 rotate-45" />
            </div>
            <div className="mt-2 relative flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-slate-950 text-white shadow-xl flex items-center justify-center border-2 border-white">
                <div className="w-3 h-3 rounded-full bg-white" />
              </div>
              <div className="w-0.5 h-3 bg-slate-950 -mt-0.5" />
              <div className="w-6 h-6 rounded-full bg-blue-500/25 border-2 border-blue-600/60 -mt-2 animate-pulse" />
            </div>
          </div>
        </div>
      )}

      {/* Noon-Style Floating "Current location" GPS Pill */}
      <div className="absolute bottom-4 left-0 right-0 z-20 flex justify-center pointer-events-none">
        <button
          type="button"
          onClick={onRequestGps}
          disabled={isLocatingGps}
          className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 active:scale-95 text-slate-900 font-bold text-xs shadow-lg border border-slate-200 transition-all cursor-pointer"
        >
          {isLocatingGps ? (
            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
          ) : (
            <Navigation className="w-4 h-4 text-slate-900 fill-slate-900" />
          )}
          <span>{isHindi ? 'वर्तमान लोकेशन (GPS)' : 'Current location'}</span>
        </button>
      </div>
    </div>
  );
};

export const NoonLocationAddressFlow: React.FC<NoonLocationAddressFlowProps> = ({
  isOpen,
  initialStep = 'map',
  selectedBranchId,
  customerProfile,
  isHindi,
  onClose,
  onSaveAddress,
  onOpenPrivacyPolicy,
}) => {
  const defaultBranch = BRANCHES.find((b) => b.id === selectedBranchId) || BRANCHES[0];
  const initialLat = customerProfile.homeLocation?.latitude ?? defaultBranch.lat;
  const initialLng = customerProfile.homeLocation?.longitude ?? defaultBranch.lon;

  const [step, setStep] = useState<'map' | 'details'>(initialStep);
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>({
    lat: initialLat,
    lng: initialLng,
  });
  const [customAreaLabel, setCustomAreaLabel] = useState<string>(customerProfile.homeTown || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [panSeq, setPanSeq] = useState(0);
  const panRequestRef = useRef<{ lat: number; lng: number; seq: number } | null>(null);

  // Step 2 Address Details state
  const [addressLabel, setAddressLabel] = useState<'Home' | 'Work' | 'Other'>(
    customerProfile.addressLabel || 'Home'
  );
  const [houseFloor, setHouseFloor] = useState<string>(customerProfile.houseFloor || '');
  const [landmark, setLandmark] = useState<string>(customerProfile.address || '');
  const [directions, setDirections] = useState<string>(customerProfile.directions || '');
  const [receiverName, setReceiverName] = useState<string>(customerProfile.name || '');
  const [receiverPhone, setReceiverPhone] = useState<string>(customerProfile.phone || '');
  const [termsAccepted, setTermsAccepted] = useState<boolean>(
    Boolean(customerProfile.termsAccepted)
  );
  const [ageConsentConfirmed, setAgeConsentConfirmed] = useState<boolean>(
    Boolean(customerProfile.termsAccepted)
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Sync whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setStep(initialStep);
    const branchObj = BRANCHES.find((b) => b.id === selectedBranchId) || BRANCHES[0];
    const startLat = customerProfile.homeLocation?.latitude ?? branchObj.lat;
    const startLng = customerProfile.homeLocation?.longitude ?? branchObj.lon;
    setPinCoords({ lat: startLat, lng: startLng });
    setCustomAreaLabel(customerProfile.homeTown || '');
    setAddressLabel(customerProfile.addressLabel || 'Home');
    setHouseFloor(customerProfile.houseFloor || '');
    setLandmark(customerProfile.address || '');
    setDirections(customerProfile.directions || '');
    setReceiverName(customerProfile.name || '');
    setReceiverPhone(customerProfile.phone || '');
    setTermsAccepted(Boolean(customerProfile.termsAccepted));
    setAgeConsentConfirmed(Boolean(customerProfile.termsAccepted));
    setFormError(null);
    setGpsNotice(null);
  }, [isOpen, initialStep, selectedBranchId, customerProfile]);

  const handlePinChange = useCallback(
    (coords: { lat: number; lng: number }, areaLabel?: string) => {
      setPinCoords(coords);
      if (areaLabel !== undefined) {
        setCustomAreaLabel(areaLabel);
      } else {
        setCustomAreaLabel('');
      }
    },
    []
  );

  const handleRequestGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsNotice(
        isHindi ? 'इस फ़ोन में GPS उपलब्ध नहीं है।' : 'GPS is unavailable on this device.'
      );
      return;
    }
    setIsLocatingGps(true);
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPinCoords(nextCoords);
        setCustomAreaLabel('');
        panRequestRef.current = { ...nextCoords, seq: Date.now() };
        setPanSeq((s) => s + 1);
        setIsLocatingGps(false);
      },
      () => {
        setIsLocatingGps(false);
        setGpsNotice(
          isHindi
            ? 'GPS लोकेशन अनुमति बंद है। आप मैप खिसकाकर या सर्च से अपना घर पिन करें।'
            : 'Location permission denied. Drag the map or search your area above.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  }, [isHindi]);

  if (!isOpen) return null;

  const geoSummary = findClosestBranchAndZone(pinCoords.lat, pinCoords.lng, selectedBranchId);
  const isWithinHub15Km = geoSummary.branchDistKM <= 15;
  const resolvedAreaTitle =
    customAreaLabel.trim() ||
    (isWithinHub15Km
      ? geoSummary.zone.label
      : `${pinCoords.lat.toFixed(4)}, ${pinCoords.lng.toFixed(4)}`);

  const resolvedHubSubtitle = isWithinHub15Km
    ? `${geoSummary.branch.name.split(' ')[0]} · ${geoSummary.branchDistKM} KM (${
        isHindi ? '15 KM एक्सप्रेस ज़ोन' : 'Within 15 KM Express Zone'
      })`
    : isHindi
    ? `बांसवाड़ा/सागवाड़ा/डूंगरपुर हब से ${geoSummary.branchDistKM} KM दूर (आउट ऑफ सर्कल)`
    : `${geoSummary.branchDistKM} KM from nearest Dashly Hub (Out of 15 KM circle)`;

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanedPhone = receiverPhone.replace(/\D/g, '').slice(-10);
    if (!houseFloor.trim() && !landmark.trim()) {
      setFormError(
        isHindi
          ? 'कृपया मकान / फ्लैट नंबर या मोहल्ले का नाम लिखें ताकि राइडर सही दरवाज़े पर पहुँच सके।'
          : 'Please enter House / Flat No. or Building / Street name.'
      );
      return;
    }
    if (!receiverName.trim()) {
      setFormError(isHindi ? 'कृपया प्राप्तकर्ता का नाम लिखें।' : 'Please enter receiver name.');
      return;
    }
    if (cleanedPhone.length < 10) {
      setFormError(
        isHindi
          ? 'कृपया 10 अंकों का सही मोबाइल नंबर लिखें।'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }
    if (!termsAccepted) {
      setFormError(
        isHindi
          ? 'आगे बढ़ने के लिए नियम व शर्तें स्वीकार करें।'
          : 'Please accept Terms & Conditions to save.'
      );
      return;
    }
    if (!ageConsentConfirmed) {
      setFormError(
        isHindi
          ? 'आगे बढ़ने के लिए 18+ आयु की पुष्टि (या अभिभावक की सहमति) स्वीकार करें।'
          : 'Please confirm you are 18+ or using with parent/guardian consent.'
      );
      return;
    }

    const addressParts = [houseFloor.trim(), landmark.trim(), resolvedAreaTitle].filter(Boolean);
    const fullAddress = Array.from(new Set(addressParts)).join(', ');

    onSaveAddress({
      addressLabel,
      areaName: resolvedAreaTitle,
      houseFloor: houseFloor.trim(),
      landmark: landmark.trim(),
      directions: directions.trim(),
      fullAddress,
      receiverName: receiverName.trim(),
      receiverPhone: cleanedPhone,
      latitude: pinCoords.lat,
      longitude: pinCoords.lng,
      branchId: isWithinHub15Km ? geoSummary.branch.id : selectedBranchId,
      termsAccepted: true,
    });
  };

  const localZones = CITY_LOCAL_ZONES[selectedBranchId] || CITY_LOCAL_ZONES.Banswara;

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col w-full max-w-full h-dvh overflow-hidden animate-in fade-in duration-150">
      {step === 'map' ? (
        <>
          {/* Step 1: Full-Screen Noon-Style Google Map Pin Picker */}
          {MAPS_API_KEY ? (
            <APIProvider apiKey={MAPS_API_KEY} language="en" region="IN">
              <GoogleInteractiveMapLayer
                pinCoords={pinCoords}
                onPinChange={handlePinChange}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                isHindi={isHindi}
                selectedBranchId={selectedBranchId}
                onBack={onClose}
                onRequestGps={handleRequestGps}
                isLocatingGps={isLocatingGps}
                panRequestRef={panRequestRef}
                panSeq={panSeq}
              />
            </APIProvider>
          ) : (
            /* Clean Interactive Fallback if Maps Key is not configured on custom external build */
            <div className="flex-1 flex flex-col bg-slate-50 overflow-y-auto">
              <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-3 py-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="font-black text-sm text-slate-900">
                  {isHindi ? 'अपना डिलीवरी इलाका चुनें / GPS पिन करें' : 'Pin Delivery Area / GPS'}
                </div>
              </div>
              <div className="p-4 space-y-3 max-w-lg mx-auto w-full">
                <button
                  type="button"
                  onClick={handleRequestGps}
                  disabled={isLocatingGps}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  {isLocatingGps ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Navigation className="w-4 h-4" />
                  )}
                  <span>{isHindi ? 'मेरी लाइव GPS लोकेशन पिन करें' : 'Pin My Current GPS Location'}</span>
                </button>
                <div className="grid grid-cols-1 gap-2">
                  {localZones.map((zone) => {
                    const isSelected =
                      Math.abs(pinCoords.lat - zone.lat) < 0.002 &&
                      Math.abs(pinCoords.lng - zone.lon) < 0.002;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() =>
                          handlePinChange({ lat: zone.lat, lng: zone.lon }, zone.label)
                        }
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50 border-emerald-600 ring-1 ring-emerald-500/30'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {zone.label}
                            </div>
                            <div className="text-[10.5px] text-slate-500">
                              {selectedBranchId} ·{' '}
                              {Math.round(
                                calculateDistanceKM(
                                  zone.lat,
                                  zone.lon,
                                  defaultBranch.lat,
                                  defaultBranch.lon
                                ) * 10
                              ) / 10}{' '}
                              KM
                            </div>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Noon-Style Bottom Location Summary Card + Primary CTA */}
          <div className="bg-white border-t border-slate-200 shadow-[0_-8px_24px_rgba(15,23,42,0.1)] px-4 pt-4 pb-5 shrink-0">
            <div className="max-w-xl mx-auto space-y-3">
              {gpsNotice && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{gpsNotice}</span>
                </div>
              )}

              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-slate-900 leading-snug line-clamp-2">
                    {resolvedAreaTitle}
                  </div>
                  <div
                    className={`text-xs font-semibold mt-0.5 flex items-center gap-1 ${
                      isWithinHub15Km ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {isWithinHub15Km ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{resolvedHubSubtitle}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-black text-sm shadow-md transition-all cursor-pointer"
              >
                {isHindi ? 'पता विवरण जोड़ें (Add address details)' : 'Add address details'}
              </button>
            </div>
          </div>
        </>
      ) : (
        /* Step 2: Noon-Style Address Details Form */
        <div className="flex-1 flex flex-col bg-slate-50 h-full overflow-hidden">
          {/* Header */}
          <div className="bg-white border-b border-slate-200 px-3 py-3 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setStep('map')}
              className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-800 cursor-pointer"
              aria-label="Back to map"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base font-black text-slate-900">
              {isHindi ? 'पता विवरण (Address Details)' : 'Address Details'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Form */}
          <form
            onSubmit={handleSaveDetails}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-4 max-w-xl w-full mx-auto"
          >
            {/* Pinned Location Summary Card with Edit Button */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 line-clamp-2">
                    {resolvedAreaTitle}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {resolvedHubSubtitle}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep('map')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs shrink-0 cursor-pointer"
              >
                {isHindi ? 'बदलें' : 'Edit'}
              </button>
            </div>

            {/* Noon-Style Address Label Selector (Home / Work / Other) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5 shadow-2xs">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      key: 'Home',
                      labelHi: 'घर (Home)',
                      labelEn: 'Home',
                      icon: <Home className="w-4 h-4" />,
                    },
                    {
                      key: 'Work',
                      labelHi: 'ऑफिस (Work)',
                      labelEn: 'Work',
                      icon: <Briefcase className="w-4 h-4" />,
                    },
                    {
                      key: 'Other',
                      labelHi: 'अन्य (Other)',
                      labelEn: 'Other',
                      icon: <MapPin className="w-4 h-4" />,
                    },
                  ] as const
                ).map((item) => {
                  const active = addressLabel === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setAddressLabel(item.key)}
                      className={`py-2.5 px-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate">{isHindi ? item.labelHi : item.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {isHindi
                      ? 'मकान / फ्लैट / मंजिल नंबर (House / Flat & Floor No.)'
                      : 'House / Flat & Floor No.'}
                  </label>
                  <input
                    type="text"
                    value={houseFloor}
                    onChange={(e) => setHouseFloor(e.target.value)}
                    placeholder={isHindi ? 'जैसे: मकान नं. 12, प्रथम तल' : 'e.g. House 12, 1st Floor'}
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {isHindi
                      ? 'कॉलोनी / मोहल्ला / पास का निशान (Building / Street / Landmark)'
                      : 'Building / Street / Landmark'}
                  </label>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder={
                      isHindi
                        ? 'जैसे: खांदू कॉलोनी, मंदिर के पास'
                        : 'e.g. Near College Road / Temple'
                    }
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {isHindi
                      ? 'राइडर के लिए निर्देश (वैकल्पिक)'
                      : 'Directions to reach (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={directions}
                    onChange={(e) => setDirections(e.target.value)}
                    placeholder={
                      isHindi
                        ? 'जैसे: गेट पर घंटी बजाएँ / नीला मकान'
                        : 'e.g. Ring bell at main gate'
                    }
                    className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Receiver Details (Name & +91 Phone) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs">
              <div className="text-xs font-black text-slate-900">
                {isHindi
                  ? 'प्राप्तकर्ता विवरण (Receiver details for this address)'
                  : 'Receiver details for this address'}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isHindi ? 'पूरा नाम (Full Name)' : 'Full Name'}
                </label>
                <input
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder={isHindi ? 'अपना पूरा नाम लिखें' : 'Enter your full name'}
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-base sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {isHindi ? 'मोबाइल नंबर (डिलीवरी OTP के लिए)' : 'Mobile Number (for Delivery OTP)'}
                </label>
                <div className="flex items-center rounded-xl bg-slate-50 border border-slate-200 focus-within:bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/20 overflow-hidden">
                  <span className="px-3 py-3 text-xs font-black text-slate-700 bg-slate-100 border-r border-slate-200 shrink-0">
                    🇮🇳 +91
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10 अंकों का मोबाइल नंबर"
                    className="flex-1 min-w-0 px-3 py-3 bg-transparent text-base sm:text-sm font-mono font-semibold text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Terms Acceptance (Needed once for order legal compliance) */}
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-emerald-600 rounded shrink-0"
                />
                <span className="text-[11px] text-slate-600 leading-relaxed">
                  {isHindi
                    ? 'मैं Dashly Super Mall के नियम, रिटर्न पॉलिसी व गढ़ी / बांसवाड़ा कोर्ट क्षेत्राधिकार से सहमत हूँ।'
                    : 'I agree to Dashly Super Mall Terms, Return Policy & Gadhi / Banswara Court jurisdiction.'}{' '}
                  {onOpenPrivacyPolicy && (
                    <button
                      type="button"
                      onClick={onOpenPrivacyPolicy}
                      className="text-emerald-700 font-bold underline cursor-pointer"
                    >
                      {isHindi ? 'पढ़ें' : 'Read'}
                    </button>
                  )}
                </span>
              </label>

              {/* 18+ / Parental Consent Confirmation (DPDP Act Section 9) */}
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ageConsentConfirmed}
                  onChange={(e) => setAgeConsentConfirmed(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-emerald-600 rounded shrink-0"
                />
                <span className="text-[11px] text-slate-600 leading-relaxed">
                  {isHindi
                    ? 'मैं पुष्टि करता/करती हूँ कि मेरी आयु 18+ वर्ष है (या 18 वर्ष से कम होने पर अभिभावक की सहमति से उपयोग कर रहा/रही हूँ)।'
                    : 'I confirm I am 18+ years old (or using with parent/legal guardian consent under DPDP Act).'}
                </span>
              </label>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Save Button */}
            <div className="pb-6">
              <button
                type="submit"
                className="w-full min-h-[48px] py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isHindi ? 'पता सेव करें (Save)' : 'Save'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
