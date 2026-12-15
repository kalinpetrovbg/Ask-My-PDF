from pathlib import Path
import streamlit as st
from settings import get_settings
from frontend.footer import render_footer

from frontend.styles import inject_css
from frontend.sidebar import render_sidebar
from frontend.pipeline import build_pipeline_with_status
from frontend.chat import render_chat

S = get_settings()

DATA_DIR = S["DATA_DIR"]
STORE_DIR = S["STORE_DIR"]
DEFAULT_TOP_K = S["DEFAULT_TOP_K"]
PREVIEW_LIMIT = S["PREVIEW_LIMIT"]

st.set_page_config(page_title="PDF RAG — Chat", page_icon="📚", layout="wide")
inject_css()

# Header
st.title("📚 PDF RAG — Chat")
st.caption(
    f"Interact with the PDFs in your `{DATA_DIR}` folder. "
    "Responses are generated exclusively from the provided PDFs; "
    "if no relevant information is found, you’ll be told explicitly."
)
st.markdown('<div style="height:5px;"></div>', unsafe_allow_html=True)

# Content
data_dir, top_k, debug_mode = render_sidebar(
    data_dir=Path(DATA_DIR),
    store_dir=Path(STORE_DIR),
    default_top_k=DEFAULT_TOP_K,
)

# Build / load pipeline (with visible progress)
try:
    qa, retriever, _, _ = build_pipeline_with_status(data_dir, Path(STORE_DIR))
    left, right = st.columns([2, 0.45], gap="medium")
    with left:
        st.success("Index is ready.")
except Exception as e:
    st.error(str(e))
    st.stop()

# Chat
render_chat(
    qa=qa,
    retriever=retriever,
    top_k=top_k,
    debug_mode=debug_mode,
    preview_limit=PREVIEW_LIMIT,
    data_dir=data_dir,
    store_dir=Path(STORE_DIR),
)

# Footer
total_chunks = st.session_state.get("total_chunks")
render_footer(
    pdf_count=st.session_state.get("pdf_count"),
    total_chunks=st.session_state.get("total_chunks"),
)