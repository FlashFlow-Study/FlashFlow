// The name a person chooses for themselves wins over the fixed account name.
export function personName(p) {
  return (p?.display_name || "").trim() || (p?.full_name || "").trim() || "";
}