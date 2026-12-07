import { useEffect, useState } from "react";

// Milliseconds left until a deadline. Ticks locally between server polls and
// freezes (rather than jumping to zero) when `active` turns false.
export function useCountdown(deadline, active = true) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [deadline, active]);

  if (!deadline) return 0;
  return Math.max(0, deadline - now);
}