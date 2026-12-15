from pathlib import Path


def ensure_dirs(*dirs: Path):
    for d in dirs:
        Path(d).mkdir(parents=True, exist_ok=True)


def delete_index_files(store_dir: Path):
    for fname in ("index.faiss", "meta.json", "index_state.json"):
        try:
            (Path(store_dir) / fname).unlink()
        except FileNotFoundError:
            pass
