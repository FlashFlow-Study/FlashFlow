import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { deckOwnerId } from "@/lib/deckOwnership";
import { personName } from "@/lib/personName";

// The owning account: a reassigned owner wins over the original creator.
const ownerIds = (decks) => [...new Set(decks.map((d) => deckOwnerId(d)).filter(Boolean))];

export function useCreators(decks) {
  const [creators, setCreators] = useState({});
  const [badgeRecords, setBadgeRecords] = useState({});

  const userKey = JSON.stringify(ownerIds(decks).sort());

  useEffect(() => {
    const userIds = ownerIds(decks);
    if (!userIds.length) return;

    let cancelled = false;
    (async () => {
      try {
        // Profiles and creator badges are fetched in one batched pass, never per card.
        const [profiles, badgeRecs] = await Promise.all([
          base44.entities.Profile.filter({ user_id: { $in: userIds } }),
          base44.entities.CreatorBadge.filter({ user_id: { $in: userIds } }).catch(() => []),
        ]);
        if (cancelled) return;
        const map = {};
        profiles.forEach((p) => { map[p.user_id] = p; });
        setCreators(map);
        const badgeMap = {};
        badgeRecs.forEach((r) => { badgeMap[r.user_id] = r; });
        setBadgeRecords(badgeMap);
      } catch {
        // ignore — creator names simply won't show
      }
    })();
    return () => { cancelled = true; };
  }, [userKey]);

  const creatorName = (deck) => {
    const ownerId = deckOwnerId(deck);
    if (!ownerId) return null;
    const c = creators[ownerId];
    if (!c) return null;
    return personName(c) || null;
  };

  // Same rule as useVerifications: an admin counts as verified.
  const creatorBadges = (deck) => {
    const uid = deckOwnerId(deck);
    if (!uid) return { verified: false, admin: false };
    const r = badgeRecords[uid];
    if (!r) return { verified: false, admin: false };
    const admin = r.is_admin === true;
    return { verified: admin || r.is_verified === true, admin };
  };

  return { creators, creatorName, creatorBadges };
}