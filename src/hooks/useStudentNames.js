import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { personName } from "@/lib/personName";

/**
 * Resolves display names for a list of classroom members
 * (each with `user_id` and `student_email`).
 * Falls back to the email only for members with no Profile yet.
 */
export function useStudentNames(members) {
  const [profiles, setProfiles] = useState({});
  const ids = [...new Set((members || []).map((m) => m?.user_id).filter(Boolean))].sort();
  const key = JSON.stringify(ids);

  useEffect(() => {
    if (!ids.length) return;
    let cancelled = false;
    base44.entities.Profile.filter({ user_id: { $in: ids } })
      .then((list) => {
        if (cancelled) return;
        const map = {};
        (list || []).forEach((p) => { map[p.user_id] = p; });
        setProfiles(map);
      })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const nameFor = (member) =>
    personName(profiles[member?.user_id]) || member?.student_email || "";

  return { nameFor };
}