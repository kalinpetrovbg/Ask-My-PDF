import os

from pypdf import PdfReader


class PDFProcessor:
    def __init__(self, folder_path: str):
        self.folder_path = folder_path

    def load(self) -> dict[str, list[dict]]:
        """
        Return {doc_id: [{"page": i, "text": "..."} , ...]} for all PDFs.
        """
        docs = {}
        for filename in sorted(os.listdir(self.folder_path)):
            if filename.lower().endswith(".pdf"):
                file_path = os.path.join(self.folder_path, filename)
                try:
                    pages = []
                    reader = PdfReader(file_path)
                    for i, page in enumerate(reader.pages, start=1):
                        txt = (page.extract_text() or "").strip()
                        if txt:
                            pages.append({"page": i, "text": txt})
                    docs[filename] = pages
                except Exception as e:
                    print(f"Warning: failed to process {filename}: {e}")
        return docs

    @staticmethod
    def _extract_text(file_path: str) -> str:
        reader = PdfReader(file_path)
        parts = []
        for page in reader.pages:
            txt = page.extract_text() or ""
            parts.append(txt.strip())
        return "\n".join(parts).strip()
