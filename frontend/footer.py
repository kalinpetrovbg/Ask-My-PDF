import streamlit as st
from settings import get_settings

def render_footer(pdf_count: int | None = None, total_chunks: int | None = None) -> None:
    S = get_settings()
    st.markdown("---")
    parts = [f"Model: **{S['GPT_MODEL']}**"]
    if pdf_count is not None:
        parts.append(f"PDFs indexed: **{pdf_count}**")
    if total_chunks is not None:
        parts.append(f"Total chunks: **{total_chunks}**")
    st.caption(" · ".join(parts))