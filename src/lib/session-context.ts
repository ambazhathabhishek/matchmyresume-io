import { createContext, useContext } from "react";
import type { Session } from "./session";
export type SessionContextValue = {
  session: Session;
  update: (patch: Partial<Session>) => void;
  clear: () => void;
};
export const SessionContext = createContext<SessionContextValue | null>(null);
export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("Session provider missing");
  return context;
}
