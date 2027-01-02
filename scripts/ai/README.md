# Wishora feasibility lab

Baseline `c1fd4ea` (Phase 6). The Node CLI is development-only. No HTTP endpoints, database writes, editor changes, service credentials or production model calls are needed for offline evaluation.

## Observed results

The offline run exported two decoding schemas and rendered all ten **existing registry** invitations to PNG. Royal Heritage was visually checked for artwork and text. These controls establish the local rendering path only.

All seven Google cases stopped at preflight. **GEMINI_API_KEY was unavailable**. The two photo cases also lacked authorized source JPEGs and permission. Zero requests were sent. Provider latency, returned dimensions, cost, error rates, Zod rejection rates, photo likeness, edit fidelity, native transparency and successful rendering of a real generated config remain unmeasured. No model responses were simulated.

## Run

Use Node 22.9+ (tested on Node 24), npm and Chromium. From the repository root run

```sh
npm ci
npx playwright install chromium  # or export CHROMIUM_PATH with a local executable
export NODE_ENV=development
npm run ai:eval -- offline
```

For live trials copy only the final three variables from .env.example into ignored .env.ai.local. Supply a restricted development Gemini key there and check the selected model IDs and billing in your project. Never prefix these variables with NEXT_PUBLIC_. The CLI uses the official [Google Gen AI JS SDK](https://github.com/googleapis/js-genai), Interactions API, no tools, store disabled, a two-minute timeout and no automatic retries. Live runs can incur charges.

| CLI task | Request | Human review after success |
|---|---|---|
| royal | Indian wedding background | Center stays dark, arch and lotus border survive cropping |
| birthday | Floral birthday stationery | Legible ivory center and no unwanted lettering |
| couple | Two authorized adult reference portraits to watercolor | Both likenesses, skin tones, pose and artifacts |
| replace | Change the setting of one source photo | Check hair, edges, faces and clothing against the source |
| decoration | Native transparent gold lotus PNG | Inspect cutouts and halos against light and dark surfaces |
| content | Wedding text and structured event fields | Check spelling, names, date, venue and overflow |
| config | Complete Royal Heritage v1 JSON | Check facts, section order, readability and layout in preview |

```sh
npm run ai:eval -- config
npm run ai:eval -- all
# Only after obtaining explicit permission to transmit these photos to Google
npm run ai:eval -- couple --authorized-photos
npm run ai:eval -- replace --authorized-photos
```

The all command runs eligible tasks sequentially and reports blocked cases. Use .wishora-ai/references/first.jpg and second.jpg for couple and source.jpg for replace. Only use photos authorized for this purpose under the applicable provider data terms. Check retention terms separately even with store disabled. Files pass the existing 5 MiB JPEG decoder and are re-encoded without EXIF at up to 1600 px before transfer. No draft, private asset URL or R2 object is fetched. Keep this directory private and remove inputs and outputs after review. Git ignore is not encryption.

Each run creates a private .wishora-ai subdirectory with task reports, validated JSON, PNGs and static previews where applicable. Nonzero exit indicates a blocked or failed run. Reports include SDK call time (including network), usage, model, estimated USD, decoded dimensions, transparency, failure stage, safe provider status/error class or Zod paths and codes. Missing measurements are null or omitted. Raw failures and rejected JSON are excluded to avoid logging personal data. A nonopaque pixel alone cannot establish good matting.

## Model selection

Google's [catalog](https://ai.google.dev/gemini-api/docs/models), [image guide](https://ai.google.dev/gemini-api/docs/image-generation) and [Imagen notice](https://ai.google.dev/gemini-api/docs/imagen) describe Gemini Developer API availability. Imagen is shut down on that API. Vertex AI and account-specific access were not tested.

- [gemini-nano-banana-3](https://ai.google.dev/gemini-api/docs/models/gemini-nano-banana-3) is the image choice for generation, instruction editing, multiple image references, native transparent PNG and segmentation. The guide lists up to 14 references. The couple case uses two. Alternatives for generation and multi-image editing include gemini-nano-banana-2.1 and gemini-3.1-flash-image. Use the default for the alpha case.
- [gemini-3.5-flash-lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) supports [image understanding](https://ai.google.dev/gemini-api/docs/image-understanding), [structured JSON](https://ai.google.dev/gemini-api/docs/structured-output) and [function calling](https://ai.google.dev/gemini-api/docs/function-calling). Only JSON is requested here. No model can invoke editor commands.
- [Standard pricing](https://ai.google.dev/gemini-api/docs/pricing) used for estimates in USD per million tokens is 1.50 input, 7.50 text/thought and 30 image output for Nano Banana 3 (about $0.0336 for 1K image output alone), and 0.30 input, 2.50 output including thinking for Flash-Lite. Assumes uncached inputs and separate thought counts. Unknown models or insufficient breakdowns yield null. Check prices and [deprecations](https://ai.google.dev/gemini-api/docs/deprecations) before comparing bills.

## Application boundaries

The trial narrows features/invitation/schemas/template.ts to wedding content and a fixed registered artwork path, with three to ten ordered sections for the config trial. JSON Schema guides generation. Local Zod checks enforce full limits, dates, allowed fonts/colors, unique section IDs and visibility of essential content. components/editor/persistence.ts checks the template and occasion. The content case inserts validated fields into the registry template. No generated code or markup is executed.

components/editor/state.ts owns edits, imports and undo history. This lab bypasses all draft mutation. features/invitation/engine/renderer.tsx renders approved configurations via the same Invitation component into static markup in a script-disabled Playwright page. Only bundled fonts and registered artwork are served. The 520px reduced-motion screenshot omits interactive behavior and Tailwind compilation. Image trials remain separate from registered artwork. app/api/media/route.ts and lib/media/r2.ts retain ownership checks and private access. Only lib/media/image.ts decoding is reused.

## Background removal experiment

Measured on shared Linux CPU, Python 3.12, ONNX Runtime CPU with two intra-op threads. Each 320×320 synthetic input has a known binary mask. Values are intersection over union at a normalized threshold of 0.5 and median milliseconds of three warm inferences after one warmup. Peak RSS covers the whole process in a separate run per model.

| Model | Weights MB | Load ms | Peak MiB | Flower IoU / ms | Pale flower | Filigree |
|---|---:|---:|---:|---:|---:|---:|
| U²-NetP | 4.57 | 223 | 550.0 | .9964 / 585 | .9988 / 573 | .1947 / 651 |
| U²-Net | 176.00 | 649 | 925.6 | .9842 / 1455 | .9985 / 1907 | .1884 / 1527 |

Prefer testing native alpha first for decorative artwork. Both segmentation models performed poorly on fine lines. The smaller model is cheaper to package for simple solid shapes, but still requires a native CPU runtime and substantial memory. These tests do not evaluate hair, veils, semitransparent edges or real customer photos.

[U²-Net](https://github.com/xuebinqin/U-2-Net/blob/master/LICENSE) uses Apache 2.0 for code, allowing commercial use subject to its terms including notices. Confirm rights to the specific rembg exports and training data separately before commercial deployment. [BiRefNet](https://huggingface.co/ZhengPeng7/BiRefNet) lists MIT and merits a high-resolution comparison with additional runtime and memory profiling. [BRIA RMBG 2.0](https://huggingface.co/briaai/RMBG-2.0) requires commercial licensing for SaaS and gated model access. Neither alternative was benchmarked or approved for deployment.

Optional reproduction on Linux with isolated Python dependencies and SHA-256 checked [rembg exports](https://github.com/danielgatis/rembg/releases/tag/v0.0.0)

```sh
python3 -m venv /tmp/wishora-mask-env
/tmp/wishora-mask-env/bin/pip install numpy==2.3.5 onnxruntime==1.32.0
mkdir -p .wishora-ai/models
for model in u2netp u2net; do
  curl -fL "https://github.com/danielgatis/rembg/releases/download/v0.0.0/$model.onnx" -o ".wishora-ai/models/$model.onnx"
  NODE_ENV=development /tmp/wishora-mask-env/bin/python scripts/ai/masks.py "$model"
done
```

## Verification at implementation

- npm run typecheck and npm run lint passed.
- npm test passed all 162 desktop/mobile cases in 12.5 minutes with system Chromium, including the new local schema and price calculation tests. Existing HTTP fixtures cover external application services.
- All four SQL suites and both concurrency checks passed on the existing local PostgreSQL test database.
- npm run build passed on Next.js 16.5.3. The production server returned HTTP 200 for / and /studio. The evaluation CLI rejected NODE_ENV=production.
- git diff --check passed. git check-ignore confirmed the evaluation directory and .env.ai.local are excluded.
