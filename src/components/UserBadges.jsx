import React from "react";
import { BadgeCheck, ShieldCheck } from "lucide-react";

export default function UserBadges({ verified, admin, className = "", size = "h-5 w-5" }) {
  if (!verified && !admin) return null;
  return (
    <span className={`inline-flex items-center gap-1 align-middle ${className}`}>
      {admin &&
        <span title="Admin">
          <ShieldCheck
            className={`text-indigo-500 shrink-0 ${size}`}
            aria-label="Admin"
          />
        </span>
      }
      {verified &&
        <BadgeCheck className={`text-primary shrink-0 ${size}`} aria-label="Verified" />
      }
    </span>);

}