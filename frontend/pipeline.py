from pathlib import Path
import streamlit as st

from backend.embedder import Embedder
from backend.index_manager import IndexManager
from backend.pdf_processor import PDFProcessor
from backend.qa import QASystem
from backend.retriever import Retriever
from backend.text_splitter import TextSplitter
from backend.vector_store import VectorStoreFAISS
from settings import get_settings

@st.cache_resource(show_spinner=False)
def get_embedder(model_name: str):
    return Embedder(model_name)

def build_pipeline_with_status(data_dir: Path, store_dir: Path):
    # 🔄 get fresh settings every run
    S = get_settings()
    chunk_size     = int(S["CHUNK_SIZE"])
    chunk_overlap  = int(S["CHUNK_OVERLAP"])
    default_top_k  = int(S["DEFAULT_TOP_K"])
    model_name     = S["MODEL_NAME"]

    # Ensure freshness
    IndexManager(data_dir, store_dir).ensure_fresh_index()

    # 50/50 layout
    left, right, _ = st.columns([1, 1, 0.46], gap="medium")

    # Load PDFs (left)
    with left:
        with st.status("Loading PDFs…", expanded=True) as s1:
            docs = PDFProcessor(str(data_dir)).load()
            names = sorted(docs.keys())
            st.session_state["pdf_count"] = len(names)
            st.write(f"Found **{len(names)}** file{'s' if len(names) != 1 else ''} in `{data_dir}`.")
            if names:
                st.markdown("\n".join(f"- `{n}`" for n in names))
            if not docs:
                s1.update(label="No PDFs found", state="error", expanded=True)
                raise RuntimeError(f"No PDFs found in {data_dir}. Upload some on the left.")
            s1.update(label="PDFs loaded", state="complete", expanded=False)

    # Split (right)
    with right:
        with st.status("Splitting into chunks…", expanded=True) as s2:
            splitter = TextSplitter(chunk_size=chunk_size, chunk_overlap=chunk_overlap)
            chunks = splitter.split(docs)
            total_chunks = len(chunks)
            st.write(f"Chunk size: **{chunk_size}**, overlap: **{chunk_overlap}**")
            st.write(f"Total chunks: **{total_chunks}**")
            s2.update(label="Chunks ready", state="complete", expanded=False)
            st.session_state["total_chunks"] = total_chunks

    # Embeddings + Vector store
    emb = get_embedder(model_name)               # cache key = current model
    vectors = emb.encode([c["chunk"] for c in chunks])
    vs = VectorStoreFAISS(dim=vectors.shape[1], store_dir=str(store_dir))
    if not vs.load():
        vs.build(vectors, chunks)
        vs.save()

    retriever = Retriever(embedder=emb, vector_store=vs)
    qa = QASystem(retriever=retriever, max_context_chunks=default_top_k)

    return qa, retriever, vs, emb
