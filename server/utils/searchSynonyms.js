/**
 * Local words customers in Purnia actually type, mapped to the words our
 * product names use. "shadi card" found nothing while "wedding" found every
 * wedding card; a search now also tries the catalogue's own words.
 *
 * Each entry: a pattern matched anywhere in the lowercased query, and the
 * extra search terms to try alongside the query as typed.
 */
const SYNONYMS = [
  [/\b(shaa?di|vivaa?h|byaah?|nimantran|lagan|kankotri|nikaa?h|walima|marriage)\b|शादी|विवाह|निमंत्रण/, ["wedding", "invitation"]],
  [/\b(engagement|sagai|mangni|tilak)\b|सगाई/, ["engagement", "invitation"]],
  [/\b(invite|invitation card|card for party|birthday card)\b/, ["invitation"]],
  [/\b(flex|hoarding|poster|standee|banner)\b|फ्लेक्स|बैनर/, ["banner"]],
  [/\b(bill ?book|invoice ?book|receipt ?book|challan|cash memo)\b|बिल/, ["bill book", "receipt", "invoice"]],
  [/\b(i ?card|id ?card|identity ?card|identity)\b|आई कार्ड/, ["ID card"]],
  [/\b(visiting|business ?card|vcard)\b|विजिटिंग|विज़िटिंग/, ["visiting card"]],
  [/\b(letter ?pad|letter ?head)\b/, ["letterhead"]],
  [/\b(note ?pad|writing pad|memo pad|slip pad)\b/, ["notepad"]],
  [/\b(envelopes?|lifafa)\b|लिफाफा|लिफ़ाफ़ा/, ["envelope"]],
  [/\b(voucher|raseed|rasid)\b|रसीद/, ["voucher", "receipt"]],
  [/\b(file cover|office file|folder)\b/, ["folder"]],
  [/\b(t ?-?shirt|tee|tshirt)\b|टी शर्ट/, ["t-shirt"]],
  [/\b(cup|coffee mug)\b/, ["mug"]],
  [/\b(label|sticker)\b/, ["sticker", "label"]],
  [/\b(register|copy|notebook|kapi)\b|रजिस्टर/, ["register", "notebook"]],
  [/\b(packaging|box|carton)\b/, ["box", "packaging"]],
  [/\b(photo frame|frame)\b/, ["frame", "wall art"]],
];

/** The query as typed plus any catalogue words it stands for, de-duplicated. */
export function expandSearchTerms(query) {
  const typed = String(query ?? "").trim();
  if (!typed) return [];
  const lower = typed.toLowerCase();
  const terms = [typed];
  for (const [pattern, extra] of SYNONYMS) {
    if (pattern.test(lower)) {
      for (const term of extra) {
        if (!terms.some((existing) => existing.toLowerCase() === term.toLowerCase())) terms.push(term);
      }
    }
  }
  return terms;
}
