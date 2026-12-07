import { useEffect, useState } from "react";
import { getDueCounts } from "@/lib/srsQueue";

/**
 * Due-today counts per deck for the signed-in user. Shares one cached request
 * across every deck card on the page.
 */
export function useDueCounts(user) {
  const [counts, setCounts] = useState({});

  useEffect(() => {
    if (!user?.email) {
      setCounts({});
      return;
    }
    let cancelled = false;
    getDueCounts(user).then((c) => {
      if (!cancelled) setCounts(c || {});
    });
    return () => {
      cancelled = true;
    };
  }, [user?.email]);

  return counts;
}