# Part 7 — Tokenization

> Tokenization is the unglamorous, deeply consequential layer between raw text and the model. It decides the model's "alphabet," its sequence lengths, its compute cost, and a surprising number of its failure modes (arithmetic, spelling, non-English performance, the famous `SolidGoldMagikarp` glitch tokens). You'll understand all four major algorithms and **build BPE from scratch**.

```mermaid
flowchart LR
    T["Raw text: 'tokenization'"] --> TK[Tokenizer]
    TK --> IDS["[token, ization] → [30001, 1634]"]
    IDS --> M[(Model: embedding lookup)]
```

---

## 7.1 Why tokenization exists (intuition)

Models operate on integers, not text. We need a reversible mapping `text ↔ list[int]`. Three naive options and their fatal flaws:

| Granularity | Vocab size | Sequence length | Problem |
|---|---|---|---|
| **Characters** | ~tiny (100s) | very long | model wastes capacity relearning spelling; long sequences = $O(n^2)$ attention cost |
| **Words** | huge (millions) | short | out-of-vocabulary words break it; can't handle typos/morphology/new words |
| **Subwords (BPE etc.)** | medium (32k–256k) | medium | **the sweet spot** — common words = 1 token, rare words = a few subword pieces, nothing is ever OOV |

Subword tokenization gives: no OOV (fall back to bytes/chars), efficient sequences, and meaningful units. Every frontier model uses a subword scheme. The art is choosing vocab size and algorithm to maximize **compression** (fewer tokens per text) while keeping units linguistically/semantically useful.

---

## 7.2 Byte-Pair Encoding (BPE) — the dominant algorithm

Used by GPT-2/3/4 (via tiktoken), Llama, most models. Originally a compression algorithm (Gage, 1994), adapted to NLP by Sennrich et al. (2016).

### The algorithm (intuition + steps)

1. Start with a base vocabulary of individual bytes/characters.
2. Count all adjacent pairs in the corpus.
3. **Merge the most frequent pair** into a new token; add it to the vocab.
4. Repeat until you reach the target vocab size.

Frequent sequences (`t`+`h`→`th`, then `th`+`e`→`the`) become single tokens; rare strings stay split. This *automatically* discovers that "the", "ing", "tion" deserve to be single tokens.

```mermaid
flowchart TB
    A["low, lower, lowest, newest, widest"] --> B["count pairs: 'es' x2, 'lo' x3, 'we' ..."]
    B --> C["merge most frequent → new token"]
    C --> D["repeat until vocab = target size"]
    D --> E["final vocab + ordered merge rules"]
```

### Build BPE from scratch (the key exercise of this part)

```python
from collections import Counter

def get_stats(ids):
    """count adjacent pairs"""
    return Counter(zip(ids, ids[1:]))

def merge(ids, pair, new_id):
    """replace every occurrence of `pair` with new_id"""
    out, i = [], 0
    while i < len(ids):
        if i < len(ids)-1 and (ids[i], ids[i+1]) == pair:
            out.append(new_id); i += 2
        else:
            out.append(ids[i]); i += 1
    return out

def train_bpe(text, vocab_size):
    ids = list(text.encode('utf-8'))          # start from raw bytes (0..255) — never OOV
    merges = {}                                # (a,b) -> new_id
    vocab = {i: bytes([i]) for i in range(256)}
    for new_id in range(256, vocab_size):
        stats = get_stats(ids)
        if not stats: break
        pair = max(stats, key=stats.get)       # most frequent adjacent pair
        ids = merge(ids, pair, new_id)
        merges[pair] = new_id
        vocab[new_id] = vocab[pair[0]] + vocab[pair[1]]
    return merges, vocab

def encode(text, merges):
    ids = list(text.encode('utf-8'))
    while len(ids) >= 2:
        stats = get_stats(ids)
        # merge in the order they were learned (lowest new_id first)
        pair = min(stats, key=lambda p: merges.get(p, float('inf')))
        if pair not in merges: break
        ids = merge(ids, pair, merges[pair])
    return ids

def decode(ids, vocab):
    return b''.join(vocab[i] for i in ids).decode('utf-8', errors='replace')

# usage
merges, vocab = train_bpe(open('input.txt').read(), vocab_size=1000)
ids = encode("tokenization is fun", merges)
print(ids, "->", decode(ids, vocab))
```

That's a real, working BPE tokenizer in ~40 lines. Starting from **bytes** (not Unicode chars) is what GPT-2 does — it guarantees *any* string (emoji, code, other languages) is representable. This is "byte-level BPE." Build it, then `assert decode(encode(s)) == s` for many strings.

### Practical details real tokenizers add

- **Pre-tokenization / regex splitting.** GPT-2 first splits text with a regex (keeping spaces attached to following words, separating punctuation, numbers) *before* BPE, so merges don't cross word boundaries weirdly. This is why ` token` (with a leading space) is often a different token than `token`.
- **Special tokens.** `<|endoftext|>`, `<|im_start|>`, `<|im_end|>`, padding, BOS/EOS, tool-call markers — added to the vocab and given reserved IDs. Chat templates (Part 10) are built from these.
- **Byte fallback.** Unknown bytes always encodable → no OOV ever.

---

## 7.3 WordPiece (BERT)

Similar to BPE but the merge criterion is **likelihood-based**, not raw frequency: it merges the pair that most increases the likelihood of the training corpus under a unigram language model — roughly, it picks the pair $(a,b)$ maximizing $\frac{\text{count}(ab)}{\text{count}(a)\,\text{count}(b)}$ (a pointwise-mutual-information-like score) rather than just $\text{count}(ab)$. Subword continuations are marked with `##` (e.g., `play`, `##ing`). Used by BERT, DistilBERT, and the encoder family.

---

## 7.4 SentencePiece & the Unigram model

**SentencePiece** (Google) is a *library/framework*, not a single algorithm — it implements both BPE and a **Unigram LM** tokenizer, and crucially treats the input as a **raw stream including spaces** (encoding space as the visible `▁` meta-symbol). This makes it **language-agnostic and fully reversible** — no assumption that words are space-separated (vital for Chinese, Japanese, Thai). Used by T5, Llama (Llama uses SentencePiece-BPE), Mistral, Gemma, many multilingual models.

**Unigram tokenization** works *top-down*, opposite to BPE: start with a large candidate vocabulary, then iteratively *remove* tokens that hurt corpus likelihood least, until reaching the target size. At encode time it finds the most probable segmentation via a probabilistic model. It supports **subword regularization** (sampling different segmentations during training as data augmentation). Used by ALBERT, T5, many multilingual models.

---

## 7.5 tiktoken (OpenAI)

OpenAI's fast, open-source **byte-level BPE** tokenizer library used by GPT-3.5/4 (`cl100k_base`, ~100k vocab) and GPT-4o (`o200k_base`, ~200k). It's just BPE (like §7.2) implemented in Rust for speed, with the trained merge rules shipped as data. Larger vocabularies (100k–200k) compress text into fewer tokens — cheaper inference and longer effective context — at the cost of a bigger embedding table.

```python
import tiktoken
enc = tiktoken.get_encoding("cl100k_base")
print(enc.encode("Hello world"))          # [9906, 1917]
print(len(enc.encode("tokenization")))    # see how many pieces a word becomes
```

---

## 7.6 Comparison

| Tokenizer | Algorithm | Merge/selection rule | Reversible/space-aware | Used by |
|---|---|---|---|---|
| BPE | bottom-up merge | most frequent pair | byte-level variants yes | GPT-2, Llama, most |
| WordPiece | bottom-up merge | max corpus likelihood | `##` continuations | BERT |
| Unigram (SentencePiece) | top-down prune | likelihood-based removal | yes (`▁`) | T5, ALBERT, multilingual |
| tiktoken | byte-level BPE | most frequent pair | yes | GPT-3.5/4/4o |

```mermaid
flowchart TB
    BPE[BPE: merge frequent pairs<br/>bottom-up] 
    WP[WordPiece: merge by likelihood<br/>bottom-up]
    UNI[Unigram: prune from big vocab<br/>top-down]
    SP[SentencePiece: framework<br/>raw stream + ▁ space]
    BPE -.most common today.-> GPT[GPT/Llama]
    UNI --> T5[T5/multilingual]
    WP --> BERT[BERT]
```

---

## 7.7 Tradeoffs, compression, and why this matters

- **Vocab size tradeoff.** Bigger vocab → fewer tokens per text (better compression, shorter sequences, cheaper attention) but larger embedding + softmax matrices (more params, more memory) and rarer tokens are seen less during training. Typical modern choices: 32k (Llama 2), 128k (Llama 3), 100k–200k (GPT-4 family). The trend is **upward** as models get bigger and multilingual.
- **Compression = efficiency.** Tokens-per-byte directly sets your context budget and inference cost. A better tokenizer is "free" model improvement.
- **Tokenization causes real failures:**
  - **Arithmetic:** if "327" tokenizes inconsistently (sometimes `3`,`27`; sometimes `327`), digit math is hard. Modern tokenizers often split numbers into single digits to help.
  - **Spelling/character tasks:** "how many r's in strawberry" is hard because the model sees tokens, not letters.
  - **Non-English penalty:** under English-centric tokenizers, other languages use many more tokens → costlier, shorter effective context. Larger multilingual vocabs fix this.
  - **Glitch tokens:** rare tokens (e.g., `SolidGoldMagikarp`) that appeared in the tokenizer corpus but barely in training data → bizarre model behavior when invoked.
- **Tokenizer is frozen.** You train it once (Stage 0, Part 1.3) before pretraining; changing it later means retraining the model. Choose carefully.

---

## 7.8 Industry usage

- Train the tokenizer on a representative sample of the *actual* pretraining mix (web + code + multilingual), not just English, or you'll over-tokenize underrepresented domains.
- Code models reserve tokens for whitespace runs (indentation) and common syntax to compress code well.
- Chat models add structured special tokens for roles/turns/tool calls — the tokenizer and the chat template co-design the interface (Part 10, 13).
- The HuggingFace `tokenizers` library (Rust) is the standard production tool; SentencePiece for multilingual; tiktoken for OpenAI-compatible.

## 7.9 Common mistakes

- Building a char-level tokenizer over Unicode code points instead of bytes → can't represent everything; use byte-level.
- Forgetting to apply the same pre-tokenization regex at encode time → inconsistent tokenization.
- Comparing model losses across different tokenizers (not comparable — use bits-per-byte).
- Tokenizing numbers/code with a prose-only tokenizer → poor compression and arithmetic.
- Adding special tokens after pretraining without resizing/initializing embeddings.

## 7.10 Research papers

- Sennrich, Haddow, Birch (2016), *Neural Machine Translation of Rare Words with Subword Units* — BPE for NLP.
- Kudo (2018), *Subword Regularization* and Kudo & Richardson (2018), *SentencePiece*.
- Schuster & Nakajima (2012) — WordPiece.
- Karpathy, *minbpe* (repo) and his *"Let's build the GPT Tokenizer"* video — the perfect companion; build along.
- The GPT-2 paper appendix (byte-level BPE) and tiktoken repo.

## 7.11 Exercises

1. Build BPE from scratch (§7.2) and verify `decode(encode(s)) == s` on 100 random strings incl. emoji and code.
2. Train your BPE at vocab sizes 256, 1k, 8k on the same corpus; measure average tokens-per-character (compression) for each. Plot it.
3. Tokenize "The cat sat", " The cat sat", and "THE CAT SAT" with tiktoken; explain the differences (leading space, casing).
4. Find how many tokens "strawberry", "123456789", and a sentence of Hindi/Chinese take in `cl100k_base` vs `o200k_base`. Explain the non-English penalty.
5. Implement the GPT-2 pre-tokenization regex split and show how it changes merges.

## 7.12 Mini projects

1. **minbpe clone.** Build a full BPE tokenizer with training, encoding, decoding, special tokens, and save/load. Train it on a code corpus and a prose corpus; compare the learned vocabularies.
2. **Tokenizer analyzer.** Build a tool that, given any HuggingFace/tiktoken tokenizer and a text, shows the token boundaries (colored), token count, compression ratio, and flags suspiciously rare tokens.
3. **Multilingual fairness audit.** Measure tokens-per-sentence for the same meaning across 5 languages under 3 tokenizers; quantify the inequity.

## 7.13 Interview questions

- "Why subword tokenization instead of words or characters?"
- "Walk me through the BPE training algorithm."
- "How does WordPiece differ from BPE? Unigram from both?"
- "Why does GPT use *byte-level* BPE?"
- "How does tokenization explain LLMs' arithmetic and spelling weaknesses?"
- "What are the tradeoffs of a larger vocabulary?"
- "What's a glitch token and how does it arise?"

**Next:** [Part 8 — Training Pipeline](./part-08-training-pipeline.md). Data is where models are really made — collection, cleaning, dedup, and the infra to feed GPUs.
