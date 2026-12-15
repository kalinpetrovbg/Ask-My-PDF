import re
import textwrap
from dotenv import load_dotenv
from openai import OpenAI

from settings import get_settings

load_dotenv()


class QASystem:
    def __init__(self, retriever, max_context_chunks: int | None = None, model: str | None = None, max_tokens: int | None = None, temperature: float = 0.2):
        # Read fresh settings at construction time (this module is cached by Python)
        S = get_settings()
        self.retriever = retriever
        self.max_context_chunks = int(max_context_chunks or S["DEFAULT_TOP_K"])
        self.model = model or S["GPT_MODEL"]
        self.max_tokens = int(max_tokens or S["MAX_TOKENS"])
        self.temperature = float(temperature)
        self.client = OpenAI()

    @staticmethod
    def _build_context(hits) -> str:
        blocks = []
        for _, meta in hits:  # assumes (score, meta) tuples as your retriever returns
            src = meta.get("doc_id", "unknown")
            chunk = meta.get("chunk", "")
            blocks.append(f"[{src}] {chunk}")
        return "\n\n".join(blocks)

    @staticmethod
    def _create_prompt(query: str, context: str, cite_sources: bool) -> str:
        cite_line = (
            'Answer concisely in one short sentence, citing the source like this: (Source: "filename").'
            if cite_sources
            else "Answer concisely in one short sentence. Do NOT include any source citation."
        )
        prompt = f"""
        You are a helpful assistant for Q&A over PDF excerpts.
        Use ONLY the provided context, but you MAY infer obvious facts stated implicitly.
        If the context truly lacks the answer, say you don't know.

        Question: {query}

        Context:
        {context}

        {cite_line}
        """
        return textwrap.dedent(prompt).strip()

    def answer(self, query: str, *, cite_sources: bool = False) -> tuple[str, list[str]]:
        hits = self.retriever.retrieve(query, top_k=self.max_context_chunks)
        if not hits:
            return "No relevant information found in the indexed PDFs.", []

        context = self._build_context(hits)
        prompt = self._create_prompt(query, context, cite_sources=cite_sources)

        # Build kwargs to avoid sending unsupported params
        kwargs = {
            "model": self.model,
            "input": prompt,
            "max_output_tokens": self.max_tokens,
            "temperature": self.temperature,
        }

        try:
            resp = self.client.responses.create(**kwargs)
            answer_text = (resp.output_text or "").strip()
            source_list = list({meta.get("doc_id", "unknown") for _, meta in hits})

            # If citing is OFF, strip any "(Source: ...)" the model might add anyway.
            if not cite_sources:
                answer_text = re.sub(r"\s*\(Source:[^)]+\)\.?$", "", answer_text).strip()

            return answer_text, source_list

        except Exception as e:
            return f"OpenAI call failed {repr(e)}", []
