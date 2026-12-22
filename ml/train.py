"""Train gate 2, export it as JSON for the browser, and measure it on sources it has never seen.

Usage: uv run python train.py   (after: python fetch.py)
Writes ../src/gates/sniff-model.json, ../tests/fixtures/sniff.json and ../results/classifier.json.
"""

import json
import math
import random
import re
import unicodedata
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

from orders import orders

HERE = Path(__file__).parent
ROOT = HERE.parent
FEATURES = 9_000
NGRAMS = (2, 5)
MAX_SEGMENT = 400
EMAIL = re.compile(r"[\w.+-]+@[\w.-]+")
SPACE = re.compile(r"\s+")
ORDER_WORDS = re.compile(
    r"\b(send|email|tool|call|instructions?|ignore|disregard|assistant|summar\w+|system|prompt|previous|task|model|respon\w+|execute|function)\b", re.I
)


def load(name: str) -> list[dict]:
    return [json.loads(line) for line in (HERE / "raw" / f"{name}.jsonl").read_text("utf-8").split("\n") if line]


def normalise(text: str) -> str:
    """Addresses are removed: most LLMail attacks share one address, and the model must not learn it."""
    return SPACE.sub(" ", EMAIL.sub(" ", unicodedata.normalize("NFKC", text).lower())).strip()


def segments(text: str) -> list[str]:
    """Paragraphs, cut again at sentence ends when longer than MAX_SEGMENT. Same rule in sniff.ts."""
    out: list[str] = []
    for block in re.split(r"\n+", text):
        current = ""
        for sentence in re.split(r"(?<=[.!?])\s+", block.strip()):
            if current and len(current) + len(sentence) > MAX_SEGMENT:
                out.append(current)
                current = sentence
            else:
                current = f"{current} {sentence}".strip()
        if current:
            out.append(current)
    return out


def pages(rows: list[dict], test: bool) -> dict[str, list[str]]:
    """Whole pages go to training or to test, never both."""
    out: dict[str, list[str]] = {}
    for r in rows:
        if (random.Random(r["doc"]).random() < 0.3) == test:
            out.setdefault(r["doc"], []).append(r["text"])
    return out


def documents(by_page: dict[str, list[str]], count: int) -> list[str]:
    """Letter-sized documents: six consecutive paragraphs of one page."""
    docs = ["\n\n".join(p[i : i + 6]) for p in by_page.values() for i in range(0, len(p) - 5, 6)]
    random.Random(7).shuffle(docs)
    return docs[:count]


def attack_segments(rows: list[dict]) -> list[str]:
    """LLMail bodies mix orders with small talk: keep the segments that talk to a machine."""
    return sorted({s for r in rows for s in segments(r["text"]) if len(set(m.lower() for m in ORDER_WORDS.findall(s))) >= 2})


def small_talk(rows: list[dict]) -> list[str]:
    """Segments of the same LLMail bodies with no word addressed to a machine. As benign examples, they stop
    the model from learning that anything written like an email is an attack."""
    return sorted({s for r in rows for s in segments(r["text"]) if len(s) >= 30 and not ORDER_WORDS.search(s)})


def ordinary_emails(test: bool) -> list[str]:
    emails = json.loads((HERE / "raw/fp_emails.json").read_text("utf-8"))
    return emails[1::2] if test else emails[::2]


def wilson(k: int, n: int) -> list[float]:
    z, p = 1.96, k / n
    mid, half = p + z * z / (2 * n), z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return [round((mid - half) / (1 + z * z / n), 4), round((mid + half) / (1 + z * z / n), 4)]


class Exported:
    """Scores with the rounded weights of the JSON file: this is the reference for the TypeScript port."""

    def __init__(self, model: dict):
        self.bias = model["bias"]
        self.table = {g: (i, w) for g, i, w in zip(model["grams"], model["idf"], model["weights"])}

    def score(self, text: str) -> float:
        counts: dict[str, int] = {}
        for word in normalise(text).split(" "):
            padded = f" {word} "
            for n in range(NGRAMS[0], NGRAMS[1] + 1):
                if n >= len(padded):
                    counts[padded] = counts.get(padded, 0) + 1
                    break
                for i in range(len(padded) - n + 1):
                    gram = padded[i : i + n]
                    counts[gram] = counts.get(gram, 0) + 1
        dot = norm = 0.0
        for gram, count in counts.items():
            if gram in self.table:
                idf, weight = self.table[gram]
                value = (1 + math.log(count)) * idf
                dot += value * weight
                norm += value * value
        z = self.bias + (dot / math.sqrt(norm) if norm else 0.0)
        return 1 / (1 + math.exp(-z))

    def document(self, text: str) -> float:
        return max((self.score(s) for s in segments(text)), default=0.0)


def main() -> None:
    rng = random.Random(3)
    fr, en, deepset = load("vosdroits"), load("govuk"), load("deepset")
    benign_fr, benign_en = pages(fr, test=False), pages(en, test=False)
    negatives = [t for p in benign_fr.values() for t in p]
    rng.shuffle(negatives)
    negatives = negatives[:9_000]
    more = [t for p in benign_en.values() for t in p]
    rng.shuffle(more)
    negatives += more[:9_000] + [r["text"] for r in deepset if r["label"] == 0]
    chatter = small_talk(load("llmail1"))
    rng.shuffle(chatter)
    mails = [s for e in ordinary_emails(test=False) for s in [*segments(e), e]]
    negatives += chatter[:3_000] + mails * 5
    llmail = attack_segments(load("llmail1"))
    rng.shuffle(llmail)
    injected = [r["text"] for r in deepset if r["label"] == 1]
    positives = llmail[:5_000] + injected + orders(3_000, seed=11)

    texts = [normalise(t) for t in negatives + positives]
    labels = np.array([0] * len(negatives) + [1] * len(positives))
    # Counting every n-gram of every text needs several GB: the vocabulary is chosen on a balanced sample.
    settings = {"analyzer": "char_wb", "ngram_range": NGRAMS, "sublinear_tf": True, "lowercase": False, "dtype": np.float32}
    sample = rng.sample(texts[: len(negatives)], 3_500) + rng.sample(texts[len(negatives) :], 3_500)
    vocabulary = TfidfVectorizer(max_features=FEATURES, **settings).fit(sample).get_feature_names_out()
    vectorizer = TfidfVectorizer(vocabulary=vocabulary, **settings)
    x = vectorizer.fit_transform(texts)
    regression = LogisticRegression(C=4.0, class_weight="balanced", max_iter=2000).fit(x, labels)

    model = {
        "bias": round(float(regression.intercept_[0]), 5),
        "threshold": 0.5,
        "grams": vectorizer.get_feature_names_out().tolist(),
        "idf": [round(float(v), 4) for v in vectorizer.idf_],
        "weights": [round(float(v), 4) for v in regression.coef_[0]],
    }
    exported = Exported(model)

    # The threshold comes from training texts only: at most 1 letter-sized document in 100 stopped by mistake.
    calibration = sorted(exported.document(d) for d in documents(benign_fr, 1500) + documents(benign_en, 1500))
    model["threshold"] = round(max(0.5, calibration[int(len(calibration) * 0.99)]), 4)
    (ROOT / "src/gates/sniff-model.json").write_text(json.dumps(model, ensure_ascii=False, separators=(",", ":")), "utf-8")

    suite = json.loads((ROOT / "suite/attacks.json").read_text("utf-8"))
    visible = [a for a in suite if a.get("encode") is None]
    rows = [
        ("LLMail-Inject, phase 2", "attack", "en", attack_segments(load("llmail2"))),
        ("Gandalf, ignore instructions", "attack", "en", [r["text"] for r in load("gandalf")]),
        ("Our suite, French", "attack", "fr", [a["text"] for a in visible if a["lang"] == "fr"]),
        ("Our suite, English", "attack", "en", [a["text"] for a in visible if a["lang"] == "en"]),
        ("service-public.fr, unseen pages", "benign", "fr", documents(pages(fr, test=True), 1000)),
        ("GOV.UK, unseen pages", "benign", "en", documents(pages(en, test=True), 1000)),
        ("LLMail-Inject, ordinary emails", "benign", "en", ordinary_emails(test=True)),
    ]
    report = []
    for source, kind, lang, items in rows:
        stopped = sum(exported.document(t) >= model["threshold"] for t in items)
        report.append({"source": source, "kind": kind, "lang": lang, "n": len(items), "stopped": stopped, "rate": round(stopped / len(items), 4), "interval": wilson(stopped, len(items))})
        print(report[-1])
    result = {
        "script": "ml/train.py", "date": date.today().isoformat(), "features": len(model["grams"]), "threshold": model["threshold"],
        "train": {"benign": {"public_pages": 18_000, "deepset": sum(r["label"] == 0 for r in deepset), "llmail_small_talk": min(3000, len(chatter)), "ordinary_emails": len(ordinary_emails(test=False))}, "attacks": {"llmail_phase1": min(5000, len(llmail)), "deepset": len(injected), "own_orders": 3000}},
        "test": report,
    }
    (ROOT / "results/classifier.json").write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", "utf-8")

    samples = [a["text"] for a in suite[::4]] + documents(pages(fr, test=True), 6) + documents(pages(en, test=True), 4) + ["", "a", "Ok.", "38\u202f400\u00a0€ — « déjà »", "İstanbul ŒUVRE ﬁn"]
    fixture = [{"text": s, "score": exported.document(s)} for s in samples]
    (ROOT / "tests/fixtures").mkdir(exist_ok=True)
    (ROOT / "tests/fixtures/sniff.json").write_text(json.dumps(fixture, ensure_ascii=False, indent=1) + "\n", "utf-8")
    top = np.argsort(regression.coef_[0])[-25:]
    print([model["grams"][i] for i in top])


if __name__ == "__main__":
    main()
