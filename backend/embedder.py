from typing import List

import numpy as np
from sentence_transformers import SentenceTransformer

from settings import get_settings

S = get_settings()

MODEL_NAME = S["MODEL_NAME"]


class Embedder:
    def __init__(self, model_name: str = MODEL_NAME):
        self.model = SentenceTransformer(model_name)

    def encode(self, texts: List[str]) -> np.ndarray:
        # returns (n, dim) in float32
        vecs = self.model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=True,
        )
        return vecs.astype("float32")
