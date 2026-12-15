import os
from pathlib import Path
import streamlit as st

from frontend.login import ensure_login
from frontend.utils import delete_index_files, ensure_dirs
from settings import get_settings, update_config, GPT_MODEL_OPTIONS

def render_sidebar(
    data_dir: Path, store_dir: Path, default_top_k: int, key_prefix: str = "main"
):
    def k(name: str) -> str:
        return f"{key_prefix}:{name}"

    st.sidebar.header("⚙️ Settings & Data")
    S = get_settings()

    # Flash message (no CSS here)
    if msg := st.session_state.pop(k("flash"), None):
        st.sidebar.success(msg)

    debug_mode = st.sidebar.toggle(
        "🐞 Debugger mode",
        value=False,
        help="Show & edit advanced retrieval settings",
        key=k("debug_toggle"),
    )

    current_data_dir = data_dir
    current_store_dir = store_dir

    # versioned key so the widget is brand-new after each save
    ver_key = k("uploader_ver")
    uploader_version = st.session_state.setdefault(ver_key, 0)

    uploader_key = f"{k('uploader')}:{uploader_version}"
    hide_preview_once_k = k("hide_preview_once")
    preview_css_slot = st.sidebar.empty()

    # -------- Settings form --------
    with st.sidebar.form(key=k("settings_form")):
        data_dir_in = st.text_input(
            "Data folder",
            value=str(data_dir),
            help="Folder containing your PDFs.",
            key=k("data_dir_input"),
        )

        gpt_options = list(GPT_MODEL_OPTIONS.values())
        try:
            current_idx = gpt_options.index(S["GPT_MODEL"])
        except ValueError:
            current_idx = 0

        gpt_model_in = st.selectbox(
            "Chat model",
            options=gpt_options,
            index=current_idx,
            key=k("gpt_model_select"),
            help="Select the chat model.",
        )

        if debug_mode:
            top_k_in = st.slider(
                "Context chunks", 1, 10, default_top_k,
                key=k("top_k_slider"),
                help="How many top-ranked chunks to include as context for the model.",
            )
            chunk_size_in = st.number_input(
                "Chunk size", min_value=32, max_value=4096, step=8, value=int(S["CHUNK_SIZE"]),
                key=k("chunk_size_in"),
                help="Approx. tokens per chunk before overlap. Larger = more context, fewer chunks.",
            )
            chunk_overlap_in = st.number_input(
                "Chunk overlap", min_value=0, max_value=1024, step=8, value=int(S["CHUNK_OVERLAP"]),
                key=k("chunk_overlap_in"),
                help="Tokens duplicated between adjacent chunks to preserve continuity.",
            )
            preview_limit_in = st.number_input(
                "Preview limit", min_value=100, max_value=50000, step=100, value=int(S["PREVIEW_LIMIT"]),
                key=k("preview_limit_in"),
                help="Max characters to display from each chunk in the UI (does not affect retrieval).",
            )
            max_tokens_in = st.number_input(
                "Max tokens", min_value=64, max_value=32768, step=64, value=int(S["MAX_TOKENS"]),
                key=k("max_tokens_in"),
                help="Maximum tokens the model can generate per answer. Higher = longer answers.",
            )
        else:
            st.sidebar.write(f"**Context chunks:** `{default_top_k}`")
            st.sidebar.write(f"**Chunk size:** `{S['CHUNK_SIZE']}`")
            st.sidebar.write(f"**Chunk overlap:** `{S['CHUNK_OVERLAP']}`")
            st.sidebar.write(f"**Preview limit:** `{S['PREVIEW_LIMIT']}`")
            st.sidebar.write(f"**Max tokens:** `{S['MAX_TOKENS']}`")

        save = st.form_submit_button(
            "🛠 Save settings",
            use_container_width=True,
            help="Persist settings and rebuild components if needed."
        )

    # Persist values (when debug is OFF, keep current settings for advanced knobs)
    top_k_val = int(top_k_in) if debug_mode else default_top_k
    chunk_size_val = int(chunk_size_in) if debug_mode else int(S["CHUNK_SIZE"])
    chunk_overlap_val = int(chunk_overlap_in) if debug_mode else int(S["CHUNK_OVERLAP"])
    preview_limit_val = int(preview_limit_in) if debug_mode else int(S["PREVIEW_LIMIT"])
    max_tokens_val = int(max_tokens_in) if debug_mode else int(S["MAX_TOKENS"])

    if save:
        update_config(
            data_dir=data_dir_in,
            gpt=gpt_model_in,
            default_top_k=top_k_val,
            chunk_size=chunk_size_val,
            chunk_overlap=chunk_overlap_val,
            preview_limit=preview_limit_val,
            max_tokens=max_tokens_val,
        )
        ensure_dirs(Path(data_dir_in).expanduser(), store_dir)
        st.session_state[k("flash")] = "Settings saved."
        st.rerun()

    # Optional manual rebuild only in debug
    if debug_mode and st.sidebar.button("🔄 Rebuild index", key=k("rebuild_btn"),
                                        help="Clear and rebuild the FAISS store"):
        delete_index_files(current_store_dir)
        st.session_state["cache_buster"] = os.urandom(8).hex()
        st.session_state[ver_key] += 1
        st.session_state[k("flash")] = "Index cleared. It will rebuild automatically."
        st.rerun()

    if st.sidebar.button("✏️ Start new chat", help="Clear chat history (keeps the index)", key=k("new_chat_btn")):
        preserve = {ver_key, "cache_buster", k("is_auth"), k("auth_user"), k("show_login")}
        for s_key in list(st.session_state.keys()):
            if s_key not in preserve:
                del st.session_state[s_key]
        st.session_state[ver_key] = st.session_state.get(ver_key, 0) + 1
        st.success("Chat cleared.")
        st.rerun()

    # --- Auth ---
    is_auth = ensure_login(key_prefix)

    # -------- Data management --------
    uploaded_live = st.sidebar.file_uploader(
        "Upload PDFs to add to the corpus",
        type=["pdf"],
        accept_multiple_files=True,
        key=uploader_key,
        disabled=not is_auth,
        help="Select one or more PDFs; click Save to add them to the corpus." if is_auth else "Please log in first.",
    )

    save_clicked = st.sidebar.button("💾 Save", disabled=not is_auth)

    if save_clicked:
        if not uploaded_live:
            st.sidebar.warning("No PDFs selected.")
        else:
            ensure_dirs(current_data_dir, current_store_dir)
            saved = []
            for f in uploaded_live:
                dest = current_data_dir / f.name
                with open(dest, "wb") as out:
                    out.write(f.getbuffer())
                saved.append(dest.name)

            st.session_state[k("flash")] = f"Saved: {', '.join(saved)}"
            st.session_state[hide_preview_once_k] = True
            st.session_state[ver_key] += 1
            st.rerun()

    if st.session_state.pop(hide_preview_once_k, False):
        preview_css_slot.markdown("""
        <style>
          [data-testid="stFileUploader"] [data-testid="stFileUploaderDropzone"] ~ div {
            display: none !important;
          }
        </style>
        """, unsafe_allow_html=True)
    else:
        preview_css_slot.empty()


    return current_data_dir, top_k_val, debug_mode
