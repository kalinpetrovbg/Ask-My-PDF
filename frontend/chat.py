from html import escape
from time import perf_counter
import streamlit as st

def _render_sources_expander(hits, preview_limit: int):
    with st.expander("Sources"):
        for i, h in enumerate(hits, 1):
            if isinstance(h, tuple) and len(h) == 2:
                score, meta = h
                text = (meta.get("chunk") or meta.get("text") or "").strip()
                source = meta.get("doc_id") or meta.get("source") or meta.get("file") or meta.get("path")
                page = meta.get("page")
            elif isinstance(h, dict):
                meta = h.get("metadata") or h
                score = h.get("score") or h.get("similarity")
                text = (h.get("chunk") or h.get("text") or "").strip()
                source = (meta.get("doc_id") or meta.get("source") or meta.get("file") or meta.get("path")) if isinstance(meta, dict) else None
                page = meta.get("page") if isinstance(meta, dict) else None
            else:
                st.write(f"{i}. Unrecognized hit type: {type(h).__name__}")
                st.code(str(h))
                continue

            header = f"**{i}.** {source or 'Unknown source'}"
            if page is not None:
                header += f" — page {page}"
            if isinstance(score, (int, float)):
                header += f" — score: {score:.4f}"
            elif score is not None:
                header += f" — score: {score}"

            st.markdown(header)
            if text:
                preview_text = text[:preview_limit] + ("..." if len(text) > preview_limit else "")
                st.code(preview_text, language="text")

def render_chat(qa, retriever, top_k: int, debug_mode: bool, preview_limit: int, data_dir, store_dir):
    if "messages" not in st.session_state:
        st.session_state.messages = []

    for msg in st.session_state.messages:
        with st.chat_message(msg["role"]):
            bubble = "user-bubble" if msg["role"] == "user" else "assistant-bubble"
            st.markdown(f'<div class="{bubble}">{escape(msg["content"])}</div>', unsafe_allow_html=True)
            if debug_mode and msg.get("sources"):
                _render_sources_expander(msg["sources"], preview_limit)

    prompt = st.chat_input("Ask about your PDFs…")
    if not prompt:
        return

    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"):
        st.markdown(f'<div class="user-bubble">{escape(prompt)}</div>', unsafe_allow_html=True)

    with st.chat_message("assistant"):
        with st.spinner("Thinking…"):
            try:
                qa.max_context_chunks = int(top_k)
            except Exception:
                pass

            err = None
            answer_text, sources = "", []
            try:
                start = perf_counter()  # start timing
                answer_text, sources = qa.answer(prompt.strip(), cite_sources=debug_mode)
                elapsed = perf_counter() - start  # end timing
            except Exception as e:
                err = e

            if err:
                st.error(f"Q&A failed: {err}")
                st.session_state.messages.append({"role": "assistant", "content": str(err), "sources": []})
                return

            st.markdown(f'<div class="assistant-bubble">{escape(answer_text)}</div>', unsafe_allow_html=True)
            st.caption(f"Answer time: {elapsed:.2f}s")

            try:
                hits = retriever.search(prompt.strip(), top_k=int(top_k)) if hasattr(retriever, "search") else retriever.retrieve(prompt.strip(), top_k=int(top_k))
            except Exception:
                hits = []

            if debug_mode and hits:
                _render_sources_expander(hits, preview_limit)

            st.session_state.messages.append({"role": "assistant", "content": answer_text or "", "sources": hits or []})
