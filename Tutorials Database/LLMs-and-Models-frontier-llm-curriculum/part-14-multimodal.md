# Part 14 — Multimodal AI

> Frontier models increasingly see, hear, and generate across modalities. The unifying trick: **turn everything into tokens/embeddings in a shared space, then apply the Transformer machinery you already know.** This part covers vision understanding (CLIP, ViT), image generation (diffusion, Stable Diffusion), audio (Whisper), and video — enough to understand how Gemini/GPT-4o/Claude handle images and how generative media systems work.

```mermaid
flowchart TB
    IMG[Image] --> VE[Vision encoder<br/>ViT]
    AUD[Audio] --> AE[Audio encoder]
    TXT[Text] --> TE[Token embeddings]
    VE --> SHARED[Shared embedding / token space]
    AE --> SHARED
    TE --> SHARED
    SHARED --> LLM[Transformer / LLM]
    LLM --> OUT[Text out / image out / audio out]
```

---

## 14.1 The unifying principle (intuition)

A Transformer doesn't care what its tokens *mean* — it operates on vectors. So multimodality reduces to: **encode each modality into vectors in a compatible space.** Images become patch tokens; audio becomes spectrogram/frame tokens; all flow into the same attention stack. Two paradigms: (1) **understanding** (encode image → feed to an LLM that reasons/answers about it) and (2) **generation** (produce images/audio/video, usually via diffusion or autoregressive token models).

---

## 14.2 Vision Transformer (ViT) — images as tokens

**Idea (Dosovitskiy et al., 2020):** split an image into fixed patches (e.g., 16×16), linearly embed each patch into a vector (a "visual token"), add positional embeddings, prepend a `[CLS]` token, and run a *standard Transformer encoder*. No convolutions needed — attention over patches learns spatial relationships. At scale, ViT matches/beats CNNs.

```python
import torch, torch.nn as nn
class PatchEmbed(nn.Module):
    def __init__(self, img=224, patch=16, dim=768, ch=3):
        super().__init__()
        self.n = (img // patch) ** 2
        self.proj = nn.Conv2d(ch, dim, kernel_size=patch, stride=patch)  # patchify+embed
    def forward(self, x):                  # x: (B,3,224,224)
        return self.proj(x).flatten(2).transpose(1, 2)   # (B, n_patches=196, dim=768)
# then: prepend CLS token, add pos emb, run nn.TransformerEncoder, classify from CLS
```

```mermaid
flowchart LR
    I[Image 224x224] --> P["Split into 16x16 patches (196)"]
    P --> E[Linear embed each patch]
    E --> PE[+ positional emb + CLS]
    PE --> T[Transformer encoder]
    T --> C[CLS token → class / features]
```

ViT (and variants like SigLIP) is the **vision encoder** inside most multimodal LLMs.

---

## 14.3 CLIP — connecting images and text

**CLIP** (Radford et al., 2021) learns a *shared* image-text embedding space via **contrastive learning**: train an image encoder (ViT) and a text encoder (Transformer) so that matching (image, caption) pairs have high cosine similarity and mismatched pairs low. Trained on 400M web image-text pairs.

$$ \mathcal{L}_{CLIP} = \text{cross-entropy over the } N\times N \text{ similarity matrix (image}_i \leftrightarrow \text{text}_i \text{ are positives)} $$

```mermaid
flowchart TB
    subgraph Batch["Batch of N image-text pairs"]
        IM[N images] --> IE[Image encoder ViT] --> IV[N image vecs]
        TX[N texts] --> TXE[Text encoder] --> TV[N text vecs]
    end
    IV --> SIM["N×N cosine similarity matrix"]
    TV --> SIM
    SIM --> CL["Maximize diagonal (matches),<br/>minimize off-diagonal"]
```

**Why it's foundational:** (1) **zero-shot classification** — classify an image by comparing it to text prompts ("a photo of a {cat/dog}"); (2) it provides the **text-image bridge** that conditions image generators (Stable Diffusion uses CLIP text embeddings); (3) the contrastive recipe powers modern embedding models (Part 12) and multimodal alignment. SigLIP (sigmoid loss) is a popular successor.

---

## 14.4 Multimodal LLMs (how GPT-4o/Gemini/Claude see)

The dominant pattern: **vision encoder → projection → LLM.** Encode the image (ViT/CLIP/SigLIP) into visual tokens, **project** them into the LLM's token-embedding space with a small adapter (an MLP, or a resampler/Q-Former), prepend them to the text tokens, and let the decoder-only LLM attend over both. Train in stages: freeze pieces, align the projector, then instruction-tune on image-text tasks (LLaVA recipe).

```mermaid
flowchart LR
    IMG[Image] --> VIT[Vision encoder] --> PROJ[Projector MLP]
    PROJ --> VT[Visual tokens]
    TXT[Text] --> TT[Text tokens]
    VT --> LLM[Decoder-only LLM]
    TT --> LLM
    LLM --> ANS[Text answer about the image]
```

- **LLaVA** (Liu et al., 2023): CLIP encoder + linear/MLP projector + LLM; cheap, effective, the canonical open recipe — reproducible by you.
- **Flamingo** (DeepMind): gated cross-attention to inject vision into a frozen LLM; few-shot multimodal.
- **Natively multimodal** (Gemini, GPT-4o): trained on mixed modalities *from the start* rather than bolted on — better cross-modal reasoning, real-time audio/vision, and image *output*.

---

## 14.5 Diffusion models & image generation

**Intuition.** Diffusion learns to **reverse a noising process**. Forward: gradually add Gaussian noise to an image over $T$ steps until it's pure noise. Reverse: train a neural net (a U-Net or a Diffusion Transformer, **DiT**) to predict and remove the noise step by step. Generate by starting from random noise and iteratively denoising into an image.

```mermaid
flowchart LR
    X0[Clean image] -->|add noise t=1..T| XT[Pure noise]
    XT -->|learned denoise t=T..1| X0b[Generated image]
```

**Math (DDPM, Ho et al., 2020).** Forward step adds noise: $x_t = \sqrt{\bar\alpha_t}\,x_0 + \sqrt{1-\bar\alpha_t}\,\epsilon$, $\epsilon \sim \mathcal{N}(0,I)$. Train a network $\epsilon_\theta(x_t, t)$ to predict the noise; loss is beautifully simple:

$$ \mathcal{L} = \mathbb{E}_{x_0,\epsilon,t}\big[\,\|\epsilon - \epsilon_\theta(x_t, t)\|^2\,\big] $$

Just "predict the noise that was added" — MSE regression. Sampling reverses the chain (DDPM/DDIM samplers; fewer steps = faster).

```python
# training step (conceptual)
t = torch.randint(0, T, (B,))
noise = torch.randn_like(x0)
x_t = sqrt_abar[t]*x0 + sqrt_one_minus_abar[t]*noise   # forward noising
pred = model(x_t, t)                                    # predict the noise (U-Net/DiT)
loss = F.mse_loss(pred, noise)
```

### Stable Diffusion — latent diffusion + text conditioning
Two key efficiencies (Rombach et al., 2022):
1. **Latent diffusion:** don't diffuse in pixel space (expensive); first compress the image with a **VAE** into a small latent, diffuse *there*, then decode. ~8× cheaper.
2. **Text conditioning:** inject **CLIP text embeddings** via cross-attention in the denoiser so generation follows a prompt. **Classifier-free guidance** (run conditional + unconditional, extrapolate) controls prompt adherence strength.

```mermaid
flowchart LR
    PROMPT[Text prompt] --> CLIP[CLIP text encoder]
    NOISE[Latent noise] --> UNET[U-Net/DiT denoiser]
    CLIP -->|cross-attention| UNET
    UNET -->|iterative denoise| LAT[Clean latent]
    LAT --> VAE[VAE decoder] --> IMG[Image]
```

Modern systems (SDXL, SD3, FLUX) replace the U-Net with a **Diffusion Transformer (DiT)** and use better text encoders + flow-matching objectives. DiT scaling underpins state-of-the-art image *and* video generation. Note: some frontier systems generate images **autoregressively** (image as a sequence of tokens, like text) instead of via diffusion — both paradigms are active.

---

## 14.6 Audio — Whisper and speech

**Whisper** (Radford et al., 2022) is an encoder-decoder Transformer for **speech recognition**: convert audio to a **log-Mel spectrogram** (image-like time-frequency representation), encode it, and *decode text* autoregressively — i.e., treat ASR as sequence-to-sequence translation from audio to text. Trained on 680k hours of weakly-supervised multilingual web audio → robust, multilingual, handles accents/noise. The same encoder pattern feeds audio into multimodal LLMs for speech understanding.

```mermaid
flowchart LR
    WAV[Audio waveform] --> MEL[Log-Mel spectrogram]
    MEL --> ENC[Transformer encoder]
    ENC --> DEC[Transformer decoder]
    DEC --> TXT[Transcribed/translated text]
```

Generation side: **text-to-speech** (neural codecs + autoregressive/diffusion models, e.g., VALL-E, neural audio codecs like EnCodec) and **music/audio generation** use the same "encode audio to tokens, model the tokens" idea. GPT-4o-style **real-time voice** uses a unified model handling audio in and audio out with low latency.

---

## 14.7 Video generation

The current frontier of generative media (Sora, Veo, etc.). Core idea: extend image diffusion to **space + time**. Encode video into **spatiotemporal latent patches** ("tubelets") with a video VAE, then run a **Diffusion Transformer** over those patches with attention across both space and time, conditioned on text. Challenges: temporal consistency (objects persist coherently), enormous compute (a video = many frames), and physical plausibility. These are "world models" in spirit — learning dynamics, not just appearance. Still rapidly evolving; expect the architecture details to keep changing.

```mermaid
flowchart LR
    VID[Video] --> VAE[Video VAE → spatiotemporal latents]
    VAE --> PATCH[Patchify space+time]
    TXT[Prompt] --> COND[Text embedding]
    PATCH --> DIT[Diffusion Transformer<br/>space+time attention]
    COND --> DIT
    DIT --> DEC[Decode] --> OUT[Generated video]
```

---

## 14.8 Industry, mistakes, papers, exercises

**Industry usage.** Multimodal understanding (image+text in, text out) is standard in frontier chat models; document/chart/screenshot understanding powers agents (Part 13 computer use). Image/video generation is a huge separate product category (Midjourney, DALL·E, Stable Diffusion, Sora/Veo). The convergence trend: single models that ingest and emit multiple modalities. DiT-based diffusion is eating both image and video generation.

**Common mistakes.**
- Confusing *understanding* multimodal LLMs (encode→reason) with *generative* diffusion models — different machinery.
- Thinking diffusion "predicts the image" — it predicts the **noise** to remove.
- Forgetting Stable Diffusion works in **latent** space, not pixels.
- Underestimating data/compute for generation — video especially.
- Treating CLIP as a generator — it's an *encoder*/aligner; it conditions generators.

**Research papers.**
- Dosovitskiy et al. (2020), *ViT*; Radford et al. (2021), *CLIP*; Zhai et al. (2023), *SigLIP*.
- Liu et al. (2023), *LLaVA*; Alayrac et al. (2022), *Flamingo*.
- Ho et al. (2020), *DDPM*; Song et al. (2021), *DDIM* / score-based models.
- Rombach et al. (2022), *Latent Diffusion / Stable Diffusion*; Peebles & Xie (2023), *DiT*; Ho & Salimans (2022), *Classifier-Free Guidance*.
- Radford et al. (2022), *Whisper*; OpenAI *Sora* technical report.

**Exercises.**
1. Implement patch embedding + a tiny ViT; train on CIFAR-10; visualize attention over patches.
2. Use CLIP for zero-shot classification on your own images; build an image search ("find photos matching this text").
3. Implement DDPM on MNIST from scratch (forward noising + a small U-Net predicting noise + sampling). Watch digits emerge from noise — magical.
4. Run Stable Diffusion via `diffusers`; sweep classifier-free guidance scale and steps; observe quality/adherence tradeoffs.
5. Transcribe audio with Whisper; measure WER on accented/noisy clips.

**Mini projects.**
1. **Mini-LLaVA.** Wire a frozen CLIP/SigLIP encoder + a trainable MLP projector into a small LLM; fine-tune on an image-instruction dataset; build a visual Q&A demo. The most instructive multimodal build.
2. **From-scratch diffusion.** Train an unconditional then text-conditional diffusion model on a small image dataset; implement DDIM sampling.
3. **Voice assistant.** Whisper (speech→text) → LLM → TTS, end to end.

**Interview questions.**
- "How does a Vision Transformer turn an image into tokens?"
- "Explain CLIP's contrastive objective and why it enables zero-shot classification."
- "How do multimodal LLMs incorporate images? (encoder→projector→LLM)"
- "Explain diffusion: forward and reverse processes, and the training objective."
- "Why does Stable Diffusion operate in latent space, and how is text injected?"
- "What is classifier-free guidance?"
- "How does Whisper frame speech recognition as a seq2seq problem?"
- "What makes video generation harder than image generation?"

**Next:** [Part 15 — Inference Engineering](./part-15-inference.md). Serving these models fast and cheap.
