from pathlib import Path

_PROMPTS_DIR = Path(__file__).resolve().parent


def load_prompt(name: str) -> str:
    shared = (_PROMPTS_DIR / "shared_policy.txt").read_text(encoding="utf-8").strip()
    specific = (_PROMPTS_DIR / f"{name}.txt").read_text(encoding="utf-8").strip()
    return f"{shared}\n\n---\n\n{specific}"
