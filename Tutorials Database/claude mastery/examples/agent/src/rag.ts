/**
 * Minimal RAG retriever.
 *
 * To keep this example runnable with zero external services, retrieval uses a transparent
 * TF-IDF-ish keyword scorer over an in-memory corpus. The INTERFACE is what matters and is
 * production-shaped: chunk -> score(query) -> top-k. To go to real semantic search, replace
 * `score()` with an embedding similarity (embed chunks once, embed the query, cosine top-k)
 * and add a re-ranking pass. Everything else stays the same.
 *
 * Design choices that carry over to production:
 *  - Chunk by MEANING (here: one chunk per doc section), not fixed byte windows.
 *  - Keep metadata (source path, section) so the agent can CITE.
 *  - Retrieve FEW high-relevance chunks (top-k small) — flooding the window hurts quality.
 */

export interface Chunk {
  id: string;
  source: string; // e.g. "docs/pricing.md" — used for citations
  section: string;
  text: string;
}

export interface ScoredChunk extends Chunk {
  score: number;
}

/** A tiny built-in knowledge base. In a real app, load + chunk your own docs here. */
const CORPUS: Chunk[] = [
  {
    id: "pricing-1",
    source: "docs/pricing.md",
    section: "Plans",
    text: "Acme offers three plans: Free (1 project, community support), Pro ($20/user/month, unlimited projects, email support), and Enterprise (custom pricing, SSO, dedicated support, and a 99.9% uptime SLA).",
  },
  {
    id: "pricing-2",
    source: "docs/pricing.md",
    section: "Billing",
    text: "Billing is monthly or annual. Annual billing gives a 20% discount. All prices are in USD and are charged per active user per month.",
  },
  {
    id: "security-1",
    source: "docs/security.md",
    section: "Data",
    text: "All customer data is encrypted at rest with AES-256 and in transit with TLS 1.3. Acme is SOC 2 Type II certified. Data is stored in US and EU regions; the region is selected at workspace creation and cannot be changed afterward.",
  },
  {
    id: "security-2",
    source: "docs/security.md",
    section: "Auth",
    text: "Authentication supports email/password, Google SSO, and SAML SSO (Enterprise only). Sessions use httpOnly cookies and expire after 14 days of inactivity.",
  },
  {
    id: "support-1",
    source: "docs/support.md",
    section: "SLA",
    text: "Support response targets: Free is best-effort via community forum; Pro is 1 business day via email; Enterprise is 1 hour for critical issues, 24/7, via a dedicated channel.",
  },
];

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "of", "to", "and", "or", "for", "in", "on", "what",
  "how", "does", "do", "i", "my", "with", "can", "it", "this", "that",
]);

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// Precompute document frequencies for a light IDF weighting.
const DF = new Map<string, number>();
for (const c of CORPUS) {
  for (const term of new Set(tokenize(c.text))) {
    DF.set(term, (DF.get(term) ?? 0) + 1);
  }
}
const N = CORPUS.length;

function score(queryTerms: string[], chunk: Chunk): number {
  const tf = new Map<string, number>();
  for (const t of tokenize(chunk.text)) tf.set(t, (tf.get(t) ?? 0) + 1);
  let s = 0;
  for (const q of queryTerms) {
    const termFreq = tf.get(q) ?? 0;
    if (termFreq === 0) continue;
    const idf = Math.log((N + 1) / ((DF.get(q) ?? 0) + 1)) + 1;
    s += termFreq * idf;
  }
  return s;
}

/** Retrieve the top-k most relevant chunks for a query. Returns [] if nothing scores > 0. */
export function retrieve(query: string, topK: number): ScoredChunk[] {
  const queryTerms = tokenize(query);
  return CORPUS.map((c) => ({ ...c, score: score(queryTerms, c) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
