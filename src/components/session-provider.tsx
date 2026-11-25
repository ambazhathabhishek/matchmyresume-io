import { useCallback, useEffect, useState, type ReactNode } from "react";
import { SessionContext } from "@/lib/session-context";
import { emptySession, purgeLegacyStorage, SESSION_TTL, type Session } from "@/lib/session";
export function SessionProvider({ children }: { children: ReactNode }) {
  // State belongs to one mounted browser app, never a process-global server singleton.
  const [session, setSession] = useState<Session>(emptySession);
  const update = useCallback(
    (patch: Partial<Session>) => setSession((previous) => ({ ...previous, ...patch })),
    [],
  );
  const clear = useCallback(() => setSession(emptySession()), []);
  useEffect(() => {
    try {
      purgeLegacyStorage(window.sessionStorage);
    } catch {
      /* Denied storage is supported. */
    }
    try {
      purgeLegacyStorage(window.localStorage);
    } catch {
      /* Delete only this app's legacy keys. */
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clear();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [clear]);
  useEffect(() => {
    const timer = setTimeout(clear, SESSION_TTL);
    return () => clearTimeout(timer);
  }, [session, clear]);
  return (
    <SessionContext.Provider value={{ session, update, clear }}>{children}</SessionContext.Provider>
  );
}
