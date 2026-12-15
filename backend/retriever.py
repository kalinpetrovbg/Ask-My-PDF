from settings import get_settings

S = get_settings()

DEFAULT_TOP_K = S["DEFAULT_TOP_K"]


class Retriever:
    def __init__(self, embedder, vector_store):
        self.embedder = embedder
        self.vector_store = vector_store

    def retrieve(
        self, query: str, top_k: int = DEFAULT_TOP_K
    ) -> list[tuple[float, dict]]:
        query_vector = self.embedder.encode([query])[0]
        return self.vector_store.search(query_vector, top_k=top_k)
