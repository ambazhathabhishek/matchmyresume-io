import { useEffect, useState, type ReactNode } from "react";
// Presentation-only memory: no browser storage, document data or server-side mutation.
let entranceHasPlayed = false;
export function Entrance({ children }: { children: ReactNode }) {
  const [play] = useState(() => !entranceHasPlayed);
  useEffect(() => {
    entranceHasPlayed = true;
  }, []);
  return <div data-entrance={play ? "true" : "false"}>{children}</div>;
}
