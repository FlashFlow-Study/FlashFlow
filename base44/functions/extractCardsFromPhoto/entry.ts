import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";

const PROMPT = `You are reading a photo of a printed study list — usually a vocabulary list, a definition list, or a glossary table.

Extract every term/definition pair you can genuinely read.

Rules:
- Return pairs only. Ignore headings, titles, page numbers, instructions, exercise letters (a, b, c), marks, unit numbers and any decorative text.
- If the list has two columns, the left column is the term and the right column is the definition. Never swap them.
- Keep accents, umlauts, apostrophes, hyphens and any special characters exactly as printed (café, Größe, l'école). Do not translate, correct spelling, or modernise anything.
- Keep the term's grammatical details if printed with it (e.g. "der Hund", "hablar (v.)").
- If a definition runs onto a second line, join it into one definition.
- Skip any row you cannot read with confidence.
- Return at most 100 pairs.

Return strictly JSON in this shape: {"cards":[{"term":"...","definition":"..."}]}`;

const SCHEMA = {
  type: "object",
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          definition: { type: "string" },
        },
        required: ["term", "definition"],
      },
    },
  },
  required: ["cards"],
};

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const { file_url } = await req.json().catch(() => ({}));
    if (!file_url || typeof file_url !== "string" || !/^https?:\/\//.test(file_url)) {
      return Response.json({ error: "file_url is required" }, { status: 400 });
    }

    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: PROMPT,
      file_urls: [file_url],
      response_json_schema: SCHEMA,
    });

    const raw = Array.isArray(result?.cards) ? result.cards : [];
    const cards = raw
      .filter((c) => c && typeof c.term === "string" && typeof c.definition === "string")
      .map((c) => ({ term: c.term.trim(), definition: c.definition.trim() }))
      .filter((c) => c.term && c.definition)
      .slice(0, 100);

    return Response.json({ cards });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}