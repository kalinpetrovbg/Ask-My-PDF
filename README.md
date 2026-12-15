# PDF RAG - Chat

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
