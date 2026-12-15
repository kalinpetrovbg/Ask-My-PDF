<p align="center"><img src="web/public/logo.svg" alt="AskMyPDF" width="300"></p>

# AskMyPDF

**Your PDF. Your questions. Your answers.**

Two implementations of PDF question answering in one repository: a local browser application and the original Python/Streamlit RAG system.

## Browser edition (new)

```sh
cd web
npm install
npm run dev
```

Use **Choose Files** or **Choose Folder** (supported browsers) to load up to five text-based PDFs (30 MB each, 200 pages in total), or try the built-in sample. Folder selection includes subfolders, ignores non-PDF files and preserves relative paths in citations. Selections exceeding the file count limit are rejected without replacing the current library. Free AI — Fast is selected by default. Three modes:

- **Free AI — Fast (default):** Qwen 2.5 0.5B via WebLLM/WebGPU, approximately 0.95–1.1 GB catalog GPU memory depending on precision. Uses keyword retrieval and representative excerpts, no embedding model, a 2K context and at most 180 output tokens. Actual system usage may be higher.
- **Free AI — Advanced:** Qwen 3.5 4B, approximately 3.8 GB GPU memory with FP16 support, more evidence and a longer output budget. Both local models use 4-bit quantization; Advanced uses 4K context. Devices without shader-f16 use the more memory-demanding FP32 variants. Models download on first use and only one generation model stays loaded. Local answers are less reliable than capable cloud models; hybrid retrieval is internal to Advanced; its embedding model is released before generation. Mode switches terminate the previous worker and timed-out local operations are stopped when the browser remains responsive. These measures cannot prevent all driver or GPU stalls. If the device or model fails, explicitly labeled excerpts are shown instead of a generated answer.
- **OpenAI API (hosted edition):** user-owned key stored encrypted in a server-side profile. Sends all extracted pages up to 120,000 characters, with filenames/page numbers, to the Responses API; rejects larger requests instead of silently truncating. Model charges are the user's responsibility. No key is required for free modes.

PDF.js extracts text locally; chunks retain filename and page. Model downloads use third-party hosts; in free modes uploaded text/questions are processed in the browser, not sent to an inference API. OpenAI mode sends extracted text and questions to the hosted server and OpenAI. No persistent document or chat storage. Model assets may be cached by the browser. Scanned PDFs need OCR; encrypted PDFs, very large documents and unsupported hardware may fail. Local models may hallucinate; check passages, do not treat output as authoritative. The heuristic similarity cutoff is not a calibrated confidence score. Browser AI quality, latency and hardware compatibility still require real-device validation.

### Architecture

PDF.js → page-aware overlapping chunks → keyword (Fast) or hybrid keyword / normalized semantic vector retrieval (Advanced) → evidence → Fast or Advanced WebGPU generation (or explicit excerpt fallback).

### Tests and GitHub Pages

```sh
cd web
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The CI workflow runs unit tests and desktop/mobile Chromium E2E tests against the built site before deployment. E2E exercises actual text PDF extraction, sample, invalid file, nested folder selection, folder limits, no-match and viewport; the model worker is stubbed for deterministic UI routing and fallback tests, not downloaded or benchmarked in CI. Real WebGPU inference, hardware compatibility and answer quality require a device test. Configure Settings → Pages → Source → GitHub Actions for the workflow to publish. The production URL will be https://kalinpetrovbg.github.io/Ask-My-PDF/ after a successful deployment.

## Hosted account edition

GitHub Pages is static: the Settings page explains that account storage is unavailable there. To enable real profiles, build and serve the frontend and API on the same HTTPS origin:

```sh
cd web
npm install
VITE_PROFILE_API=enabled npm run build
cd ..
python -m venv .venv
source .venv/bin/activate
pip install -r profile_api/requirements.txt
# Generate a deployment secret once; store it securely, never commit it.
python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'
# Set ASKMYPDF_ENCRYPTION_KEY to the generated value via your secret manager.
uvicorn profile_api.app:from_env --factory --host 127.0.0.1 --port 8000
```

Behind an HTTPS reverse proxy, use a persistent private volume for `ASKMYPDF_DB` (defaults to profile-data/accounts.sqlite3), back up the encryption secret separately, set request limits and proxy timeouts, disable request body logging and configure trusted proxies. For localhost HTTP only, `ASKMYPDF_INSECURE_DEV=1` disables the Secure cookie flag. Never set this in production.

Account passwords are scrypt-hashed; session tokens are hashed in SQLite, held in Secure/HttpOnly/SameSite cookies; API keys are encrypted with Fernet and never returned to the browser. The operator controls the decryption secret and server and must be trusted. No API key is stored in browser storage, source code, or build variables. Basic validation, per-process throttling and CSRF protection are included. Before public launch: review security, backups, account recovery/deletion, abuse limits, privacy policy, and operational monitoring. This is an initial implementation, not a production security certification. Live OpenAI calls require a real key and are not exercised by CI.

```sh
pip install -r profile_api/requirements.txt httpx
python -m unittest profile_api.test_app
```

## Original Python edition

## Overview

This project is a **Retrieval-Augmented Generation (RAG)** system for
interacting with PDFs.\
It uses **Streamlit** for the frontend and a modular backend with FAISS,
embeddings, and OpenAI's API.

------------------------------------------------------------------------

## Architecture

-   **Frontend (Streamlit):** chat screen, sidebar settings &
    uploads, progress/status, styles, footer.
-   **Backend:** PDF load → split → embed → FAISS search →
    retrieve → LLM answer.
-   **Config layer:** `.configs.json` + helpers for read/update; paths
    normalized.

------------------------------------------------------------------------

## Data flow (end‑to‑end)

1.  **Upload PDF** in Sidebar → saved to `DATA_DIR`.
2.  **Pipeline build** on rerun:
    -   Index freshness check (hash of all PDFs) → delete stale index.
    -   Load PDFs → split into word‑chunks.
    -   Embed chunks (normalized vectors).
    -   FAISS store build/load (cosine via inner product on normalized
        vecs).
3.  **Chat:** user question → retrieve top‑K → compose prompt from
    context → OpenAI Responses API → answer + (optional) source
    previews.

------------------------------------------------------------------------

## Files & responsibilities

### Frontend

-   `app.py` -- page setup, builds pipeline, renders chat & footer.
-   `sidebar.py` -- settings, uploader, debug controls, safe
    rerun/flash/CSS.
-   `pipeline.py` -- visible progress statuses; builds retriever + QA;
    cached embedder.
-   `chat.py` -- chat loop, bubbles, debug "Sources" expander (hits
    list).
-   `styles.py` -- chat bubble and layout CSS.
-   `footer.py` -- shows current model/top‑k/chunk/tokens.
-   `utils.py` -- ensure dirs; delete index files.

### Backend

-   `pdf_processor.py` -- text extraction via `pypdf`.
-   `text_splitter.py` -- word‑window chunking with overlap.
-   `embedder.py` -- SentenceTransformers encoder (L2‑normalized
    output).
-   `vector_store.py` -- FAISS (IndexFlatIP), save/load, search.
-   `index_manager.py` -- manifest hash over PDFs; resets index on any
    change.
-   `retriever.py` -- query → embedding → FAISS search.
-   `qa.py` -- assemble context & prompt; call OpenAI Responses API;
    optional source tag stripping.
-   `main.py` -- CLI demo loop (non‑UI entrypoint).

### Settings

-   `settings.py` / `.configs.json` -- central config, getters &
    persistent updates; exposes model options.

------------------------------------------------------------------------

## Runtime behavior & state

-   **Session state keys**: `main:uploader`, `main:flash`,
    `main:clear_uploader`, etc. prevent duplicate saves and control
    one‑shot CSS.
-   **Cache**: `@st.cache_resource` on embedder to avoid reloading
    model.
-   **Index freshness**: `IndexManager.ensure_fresh_index()` deletes
    FAISS/meta when PDFs change, guaranteeing rebuilds.

------------------------------------------------------------------------

## Getting Started

``` bash
# install dependencies
pip install -r requirements.txt

# run streamlit app
streamlit run app.py
```

Make sure you set your OpenAI API key in the environment:

``` bash
export OPENAI_API_KEY="sk-..."
```

Then upload some PDFs and start asking questions. The legacy Streamlit single-user authentication and shared settings are not suitable for a public multi-user deployment; use the hosted account edition instead.
