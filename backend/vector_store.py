import json
import os

import faiss
import numpy as np

from settings import get_settings

S = get_settings()

STORE_DIR = S["STORE_DIR"]


class VectorStoreFAISS:
    def __init__(self, dim: int, store_dir: str = STORE_DIR):
        self.dim = dim
        self.store_dir = store_dir
        self.index_path = os.path.join(store_dir, "index.faiss")
        self.meta_path = os.path.join(store_dir, "meta.json")
        self.index = faiss.IndexFlatIP(dim)
        self.meta: list[dict] = []
        os.makedirs(store_dir, exist_ok=True)

    def build(self, embeddings: np.ndarray, metadata: list[dict]):
        self.index = faiss.IndexFlatIP(self.dim)
        self.index.add(embeddings)
        self.meta = metadata

    def save(self):
        faiss.write_index(self.index, self.index_path)
        with open(self.meta_path, "w", encoding="utf-8") as f:
            json.dump(self.meta, f, ensure_ascii=False, indent=2)

    def load(self):
        if os.path.exists(self.index_path) and os.path.exists(self.meta_path):
            self.index = faiss.read_index(self.index_path)
            with open(self.meta_path, "r", encoding="utf-8") as f:
                self.meta = json.load(f)
            return True
        return False

    def search(self, query_vec: np.ndarray, top_k: int = 5) -> list[tuple[float, dict]]:
        """
        query_vec: shape (dim,)
        returns: list of (score, metadata)
        """
        if query_vec.ndim == 1:
            query_vec = query_vec[None, :]
        scores, idxs = self.index.search(query_vec, top_k)
        out = []
        for score, i in zip(scores[0], idxs[0]):
            if i == -1:
                continue
            out.append((float(score), self.meta[i]))
        return out
