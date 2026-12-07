import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

/** Whether the signed-in user carries the verified badge. Admins count as verified. */
export function useVerifiedCreator(user) {
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setVerified(false);
      return;
    }
    if (user.role === "admin") {
      setVerified(true);
      return;
    }
    let cancelled = false;
    base44.entities.CreatorBadge.filter({ user_id: user.id })
      .then((recs) => {
        if (cancelled) return;
        const r = recs[0];
        setVerified(r?.is_verified === true || r?.is_admin === true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, user?.role]);

  return { verified: verified || user?.role === "admin" };
}