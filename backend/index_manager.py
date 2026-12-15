import hashlib
import json
from pathlib import Path

STATE_FILENAME = "index_state.json"
FAISS_INDEX = "index.faiss"
FAISS_META = "meta.json"


class IndexManager:
    def __init__(self, data_dir: str | Path, index_dir: str | Path):
        self.data_dir = Path(data_dir)
        self.index_dir = Path(index_dir)
        self.state_path = self.index_dir / STATE_FILENAME
        self.index_path = self.index_dir / FAISS_INDEX
        self.meta_path = self.index_dir / FAISS_META

    def _iter_pdf_files(self) -> list[Path]:
        if not self.data_dir.exists():
            return []
        return sorted(self.data_dir.rglob("*.pdf"))

    def _file_content_hash(self, path: Path, chunk_size: int = 1024 * 1024) -> str:
        h = hashlib.sha256()
        with path.open("rb") as f:
            while True:
                chunk = f.read(chunk_size)
                if not chunk:
                    break
                h.update(chunk)
        return h.hexdigest()

    def _compute_manifest_hash(self) -> str:
        """
        Hash over (relative path, size, mtime_ns, content hash) for each PDF.
        Ensures changes, additions, deletions, or renames are detected.
        """
        entries = []
        for p in self._iter_pdf_files():
            rel = str(p.relative_to(self.data_dir))
            stat = p.stat()
            entries.append(
                {
                    "path": rel,
                    "size": stat.st_size,
                    "mtime_ns": stat.st_mtime_ns,
                    "content": self._file_content_hash(p),
                }
            )

        payload = json.dumps(entries, sort_keys=True, separators=(",", ":")).encode(
            "utf-8"
        )
        return hashlib.sha256(payload).hexdigest()

    def _load_saved_hash(self) -> str | None:
        if not self.state_path.exists():
            return None
        try:
            with self.state_path.open("r", encoding="utf-8") as f:
                data = json.load(f)
            return data.get("manifest_hash")
        except Exception:
            return None

    def _save_hash(self, manifest_hash: str) -> None:
        self.index_dir.mkdir(parents=True, exist_ok=True)
        with self.state_path.open("w", encoding="utf-8") as f:
            json.dump({"manifest_hash": manifest_hash}, f)

    def _delete_old_index(self) -> None:
        for p in (self.index_path, self.meta_path):
            try:
                p.unlink(missing_ok=True)
            except Exception as e:
                raise Exception(f"Failed to delete index file {p}: {e}")

    def ensure_fresh_index(self) -> bool:
        """
        Returns True if the index is FRESH (no reset needed),
        False if we detected changes and DELETED old index files.
        """
        current_hash = self._compute_manifest_hash()
        saved_hash = self._load_saved_hash()

        if (saved_hash is None) or (current_hash != saved_hash):
            self._delete_old_index()
            self._save_hash(current_hash)
            return False

        return True
