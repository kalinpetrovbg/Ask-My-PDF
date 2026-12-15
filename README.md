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

Use **Choose Files** or **Choose Folder** (supported browsers) to load up to five text-based PDFs (30 MB each, 200 pages in total), or try the built-in sample. Folder selection includes subfolders, ignores non-PDF files and preserves relative paths in citations. Selections exceeding the file count limit are rejected without replacing the current library. Three modes:

- **Quick search:** weighted keyword retrieval, no model download.
- **Semantic search:** multilingual MiniLM embeddings with Transformers.js/ONNX WASM, cosine retrieval and page-level excerpts.
- **AI answer:** optional Qwen2.5 0.5B via WebLLM/WebGPU, grounded in retrieved excerpts. If model initialization fails, retrieval remains available. No OpenAI key is required for this edition.

PDF.js extracts text locally; chunks retain filename and page. Model downloads use third-party hosts; uploaded text/questions are processed in the browser, not sent to an inference API. No persistent document or chat storage. Model assets may be cached by the browser. Scanned PDFs need OCR; encrypted PDFs, very large documents and unsupported hardware may fail. Local models may hallucinate; check passages, do not treat output as authoritative. The heuristic similarity cutoff is not a calibrated confidence score. Browser AI quality, latency and hardware compatibility still require real-device validation.

### Architecture

PDF.js → page-aware overlapping chunks → keyword / normalized semantic vector retrieval → excerpts → optional WebGPU generation.

### Tests and GitHub Pages

```sh
cd web
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The CI workflow runs unit tests and desktop/mobile Chromium E2E tests against the built site before deployment. E2E exercises actual text PDF extraction, sample, invalid file, nested folder selection, folder limits, no-match and viewport; it does not download the models or establish real-device inference quality. Configure Settings → Pages → Source → GitHub Actions for the workflow to publish. The production URL will be https://kalinpetrovbg.github.io/Ask-My-PDF/ after a successful deployment.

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

Then upload some PDFs and start asking questions 🚀
