from settings import get_settings

S = get_settings()

CHUNK_OVERLAP = S["CHUNK_OVERLAP"]
CHUNK_SIZE = S["CHUNK_SIZE"]


class TextSplitter:
    def __init__(self, chunk_size: CHUNK_SIZE, chunk_overlap: CHUNK_OVERLAP):
        if chunk_overlap >= chunk_size:
            raise ValueError("chunk_overlap must be smaller than chunk_size")
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    # text_splitter.py
    def split(self, docs: dict[str, object]) -> list[dict]:
        """
        Input: {doc_id: full_text} OR {doc_id: [{"page": int, "text": str}, ...]}
        Output: list of {id, doc_id, chunk, chunk_index, page?}
        """
        chunks = []
        for doc_id, payload in docs.items():
            if isinstance(payload, str):
                units = [{"page": None, "text": payload}]
            else:
                units = payload

            idx = 0
            for unit in units:
                page_no = unit.get("page")
                tokens = (unit.get("text") or "").split()
                start = 0
                while start < len(tokens):
                    end = start + self.chunk_size
                    chunk_tokens = tokens[start:end]
                    chunk_text = " ".join(chunk_tokens)
                    chunks.append(
                        {
                            "id": f"{doc_id}::chunk_{idx}",
                            "doc_id": doc_id,
                            "chunk": chunk_text,
                            "chunk_index": idx,
                            "page": page_no,
                        }
                    )
                    idx += 1
                    start = end - self.chunk_overlap if end - self.chunk_overlap > start else end

        return chunks

