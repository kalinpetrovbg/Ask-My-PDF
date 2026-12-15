import os

from embedder import Embedder
from index_manager import IndexManager
from pdf_processor import PDFProcessor
from qa import QASystem
from retriever import Retriever
from text_splitter import TextSplitter
from vector_store import VectorStoreFAISS

from settings import get_settings

S = get_settings()

DATA_DIR = S["DATA_DIR"]
STORE_DIR = S["STORE_DIR"]
CHUNK_SIZE = S["CHUNK_SIZE"]
CHUNK_OVERLAP = S["CHUNK_OVERLAP"]


def build_or_load_index():
    # Deletes index if data has changed
    mgr = IndexManager(DATA_DIR, STORE_DIR)
    mgr.ensure_fresh_index()

    # Load & split data into chunks
    docs = PDFProcessor(DATA_DIR).load()
    if not docs:
        raise RuntimeError(f"No PDFs found in {DATA_DIR}/")

    chunks = TextSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP).split(
        docs
    )
    print(f"Found {len(chunks)} chunks")

    # Embedder
    embedder = Embedder()
    vectors = embedder.encode([c["chunk"] for c in chunks])

    # Vector store (load if exists, else build & save)
    vector_store = VectorStoreFAISS(dim=vectors.shape[1], store_dir=STORE_DIR)
    if not vector_store.load():
        vector_store.build(vectors, chunks)
        vector_store.save()
    return vector_store, embedder


def interactive_loop(qa_system: QASystem):
    print("Ask questions about your PDFs (type 'exit' to quit).")
    while True:
        question = input("\nYour question: ").strip()
        if question.lower() in {"exit", "quit"}:
            break

        answer_text, sources = qa_system.answer(question)
        print(f"\nAnswer: {answer_text}")
        if sources:
            print("Sources:")
            for src in sources:
                print(f"  - {src}")


if __name__ == "__main__":
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(STORE_DIR, exist_ok=True)

    vector_store, embedder = build_or_load_index()
    retriever = Retriever(embedder=embedder, vector_store=vector_store)
    qa = QASystem(retriever=retriever, max_context_chunks=5)

    interactive_loop(qa)
