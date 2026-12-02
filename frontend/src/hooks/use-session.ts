import { useEffect, useState } from "react";
import { session } from "@/lib/api";
export function useSession() {
  const [s, set] = useState<{ ready: boolean; signedIn: boolean; sample: boolean }>({
    ready: false,
    signedIn: false,
    sample: false,
  });
  useEffect(() => {
    set({ ready: true, signedIn: session.signedIn(), sample: session.isSample() });
  }, []);
  return s;
}
