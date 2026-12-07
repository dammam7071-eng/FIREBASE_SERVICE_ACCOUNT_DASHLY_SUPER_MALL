export type ConsentDecisionStatus =
  | 'unset'
  | 'accepted'
  | 'rejected'
  | 'customized'
  | 'withdrawn';

export interface ConsentPreferences {
  essential: true;
  locationMemory: boolean;
  offersAndAlerts: boolean;
  status: ConsentDecisionStatus;
  updatedAt: string | null;
}

const CONSENT_STORAGE_KEY = 'dashly_dpdp_consent_v1';
const CONSENT_CHANGE_EVENT = 'dashly:consent-updated';

const DEFAULT_UNSET_PREFS: ConsentPreferences = {
  essential: true,
  locationMemory: false,
  offersAndAlerts: false,
  status: 'unset',
  updatedAt: null,
};

export function getConsentPreferences(): ConsentPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_UNSET_PREFS };
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UNSET_PREFS };
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>;
    const validStatus: ConsentDecisionStatus =
      parsed.status === 'accepted' ||
      parsed.status === 'rejected' ||
      parsed.status === 'customized' ||
      parsed.status === 'withdrawn'
        ? parsed.status
        : 'unset';
    return {
      essential: true,
      locationMemory: Boolean(parsed.locationMemory),
      offersAndAlerts: Boolean(parsed.offersAndAlerts),
      status: validStatus,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_UNSET_PREFS };
  }
}

export function saveConsentPreferences(next: {
  locationMemory: boolean;
  offersAndAlerts: boolean;
  status: Exclude<ConsentDecisionStatus, 'unset'>;
}): ConsentPreferences {
  const normalized: ConsentPreferences = {
    essential: true,
    locationMemory: Boolean(next.locationMemory),
    offersAndAlerts: Boolean(next.offersAndAlerts),
    status: next.status,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: normalized }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return normalized;
}

export function acceptAllConsent(): ConsentPreferences {
  return saveConsentPreferences({
    locationMemory: true,
    offersAndAlerts: true,
    status: 'accepted',
  });
}

export function rejectOptionalConsent(): ConsentPreferences {
  return saveConsentPreferences({
    locationMemory: false,
    offersAndAlerts: false,
    status: 'rejected',
  });
}

export function withdrawOptionalConsent(): ConsentPreferences {
  return saveConsentPreferences({
    locationMemory: false,
    offersAndAlerts: false,
    status: 'withdrawn',
  });
}

export function subscribeConsentChanges(
  listener: (prefs: ConsentPreferences) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => listener(getConsentPreferences());
  window.addEventListener(CONSENT_CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
