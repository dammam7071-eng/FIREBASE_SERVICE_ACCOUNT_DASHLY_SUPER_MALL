import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, LogOut } from 'lucide-react';
import { CloudSessionState, FirebaseSyncService } from '../services/firebaseSync';

interface CloudSyncButtonProps {
  compact?: boolean;
}

export const CloudSyncButton: React.FC<CloudSyncButtonProps> = ({ compact = false }) => {
  const [session, setSession] = useState<CloudSessionState>(() =>
    FirebaseSyncService.getSession()
  );

  useEffect(() => {
    return FirebaseSyncService.subscribeSession(setSession);
  }, []);

  if (session.uid) {
    return (
      <div className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-900 shadow-2xs whitespace-nowrap">
        <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span className={compact ? 'hidden xl:inline' : ''}>
          {session.isMasterAdmin ? 'Admin क्लाउड' : 'क्लाउड लाइव'}
        </span>
        <button
          type="button"
          onClick={() => void FirebaseSyncService.signOutFromCloud()}
          className="ml-0.5 p-0.5 rounded hover:bg-emerald-200/70 text-emerald-800 cursor-pointer"
          title={`साइन आउट (${session.email || 'Google'})`}
        >
          <LogOut className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={session.isSyncing}
      onClick={() => void FirebaseSyncService.signInWithGooglePopup()}
      className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 flex items-center gap-1.5 transition-colors shadow-2xs whitespace-nowrap cursor-pointer disabled:opacity-60"
      title="मल्टी-डिवाइस लाइव सिंक के लिए Google से जुड़ें"
    >
      <CloudOff className="w-3.5 h-3.5 text-sky-600 shrink-0" />
      <span className={compact ? 'hidden md:inline' : ''}>
        {session.isSyncing ? 'जुड़ रहा है...' : 'क्लाउड सिंक'}
      </span>
    </button>
  );
};
