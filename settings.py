from pathlib import Path
import json

CONFIG_FILE = Path(__file__).parent / ".configs.json"

DATA_DIR = "data"
STORE_DIR = "store"
MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
DEFAULT_TOP_K = 2
CHUNK_SIZE = 150
CHUNK_OVERLAP = 40
PREVIEW_LIMIT = 3000
GPT_MODEL = "gpt-4.1-mini"
MAX_TOKENS = 256

GPT_MODEL_OPTIONS = {
    "gpt-4.1-mini": "gpt-4.1-mini",
    "gpt-4.1": "gpt-4.1",
    "gpt-4-turbo": "gpt-4-turbo",
    "gpt-4.1-nano": "gpt-4.1-nano",
    # "gpt-5": "gpt-5",
    # "gpt-5-mini": "gpt-5-mini",
    "gpt-4o": "gpt-4o",
}


def norm(p: str) -> str:
    """Expand ~; keep relative paths as-is."""
    return str(Path(p).expanduser())

def get_settings() -> dict:
    """Return the latest settings from configs.json, falling back to constants."""
    cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    return {
        "DATA_DIR": norm(cfg.get("data_dir", DATA_DIR)),
        "STORE_DIR": norm(cfg.get("store_dir", STORE_DIR)),
        "MODEL_NAME": cfg.get("model_name", MODEL_NAME),
        "DEFAULT_TOP_K": cfg.get("default_top_k", DEFAULT_TOP_K),
        "CHUNK_SIZE": cfg.get("chunk_size", CHUNK_SIZE),
        "CHUNK_OVERLAP": cfg.get("chunk_overlap", CHUNK_OVERLAP),
        "PREVIEW_LIMIT": cfg.get("preview_limit", PREVIEW_LIMIT),
        "GPT_MODEL": cfg.get("gpt", GPT_MODEL),
        "MAX_TOKENS": cfg.get("max_tokens", MAX_TOKENS),
    }


def update_config(**updates) -> None:
    """Merge updates into .configs.json (only provided keys)."""
    cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    for k, v in updates.items():
        if v is not None:
            cfg[k] = v
    CONFIG_FILE.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
