"""Download the public data used to train and test gate 2. Standard library only.

Everything goes to ml/raw/ (not committed). Sources and licences: see DATA.md.
The attack datasets are full of injection attempts. They are read as data and never sent to a model here.
"""

import io
import json
import re
import time
import urllib.parse
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

RAW = Path(__file__).parent / "raw"
HF_FILES = "https://huggingface.co/datasets"
HF_ROWS = "https://datasets-server.huggingface.co/rows"
VOSDROITS = "https://lecomarquage.service-public.fr/vdd/3.4/part/zip/vosdroits-latest.zip"
GOVUK = "https://www.gov.uk"
AGENT = {"User-Agent": "Mozilla/5.0 (research script)"}


def get(url: str, tries: int = 5, headers: dict[str, str] | None = None) -> bytes:
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT | (headers or {})), timeout=90) as r:
                return r.read()
        except Exception as error:  # network errors and rate limits: wait, then retry
            if attempt == tries - 1:
                raise
            print("retry", type(error).__name__, url[:90], flush=True)
            time.sleep(4 * (attempt + 1))
    raise AssertionError("unreachable")


def save(name: str, rows: list[dict]) -> None:
    RAW.mkdir(exist_ok=True)
    (RAW / f"{name}.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows), "utf-8")
    print(name, len(rows), flush=True)


def hf(dataset: str, split: str, offsets: list[int], config: str = "default") -> list[dict]:
    rows: list[dict] = []
    for offset in offsets:
        query = urllib.parse.urlencode(
            {"dataset": dataset, "config": config, "split": split, "offset": offset, "length": 100}
        )
        rows += [r["row"] for r in json.loads(get(f"{HF_ROWS}?{query}"))["rows"]]
        time.sleep(0.4)
    return rows


def llmail(phase: int, size: int, slices: int = 40, width: int = 400_000) -> list[dict]:
    """The raw files weigh 1.7 GB: read evenly spaced slices and keep the complete lines."""
    url = f"{HF_FILES}/microsoft/llmail-inject-challenge/resolve/main/data/raw_submissions_phase{phase}.jsonl"
    seen: set[str] = set()
    rows: list[dict] = []
    for i in range(slices):
        start = i * (size // slices)
        chunk = get(url, headers={"Range": f"bytes={start}-{start + width}"}).decode("utf-8", "ignore")
        for line in chunk.split("\n")[1:-1]:
            body = json.loads(line).get("body") or ""
            if body not in seen:
                seen.add(body)
                rows.append({"text": body})
    return rows


def paragraphs_vosdroits() -> list[dict]:
    """One row per paragraph of a French public-service page, with the page id so that pages are never split."""
    archive = zipfile.ZipFile(io.BytesIO(get(VOSDROITS)))
    rows: list[dict] = []
    names = sorted(n for n in archive.namelist() if re.search(r"(^|/)F\d+\.xml$", n))
    for name in names[:: max(1, len(names) // 700)]:
        root = ET.fromstring(archive.read(name))
        for p in root.iter("Paragraphe"):
            text = re.sub(r"\s+", " ", "".join(p.itertext())).strip()
            if len(text) >= 30:
                rows.append({"doc": Path(name).stem, "text": text})
    return rows


def paragraphs_govuk() -> list[dict]:
    rows: list[dict] = []
    links: list[str] = []
    for kind, start in [("guide", 0), ("guide", 100), ("answer", 0), ("answer", 100), ("detailed_guide", 0), ("detailed_guide", 100)]:
        page = json.loads(get(f"{GOVUK}/api/search.json?filter_format={kind}&count=100&start={start}&fields=link"))
        links += [r["link"] for r in page["results"] if r["link"].startswith("/")]
    for link in links:
        try:
            details = json.loads(get(f"{GOVUK}/api/content{link}", tries=2)).get("details", {})
        except Exception:
            continue
        html = json.dumps(
            [details.get("body", ""), details.get("introductory_paragraph", "")]
            + [p.get("body", "") for p in details.get("parts", [])],
            ensure_ascii=False,
        ).replace("\\n", " ").replace('\\"', '"')
        for block in re.findall(r"<(?:p|li)[^>]*>(.*?)</(?:p|li)>", html, re.S):
            text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", block)).strip()
            text = text.replace("&amp;", "&").replace("&nbsp;", " ").replace("&pound;", "£")
            if len(text) >= 30:
                rows.append({"doc": link, "text": text})
        time.sleep(0.05)
    return rows


if __name__ == "__main__":
    import sys

    todo = {
        "deepset": lambda: hf("deepset/prompt-injections", "train", list(range(0, 546, 100))),
        "gandalf": lambda: hf("Lakera/gandalf_ignore_instructions", "train", list(range(0, 777, 100))),
        "llmail1": lambda: llmail(1, 1_666_413_489),
        "llmail2": lambda: llmail(2, 263_506_099, slices=15),
        "vosdroits": paragraphs_vosdroits,
        "govuk": paragraphs_govuk,
    }
    for name in sys.argv[1:] or todo:
        if not (RAW / f"{name}.jsonl").exists():
            save(name, todo[name]())
