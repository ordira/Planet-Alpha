import asyncio
import re
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
DIALOGUE_FILE = ROOT / "world" / "elfDialogue.js"
OUT_DIR = ROOT / "asset" / "voices"

PATTERN = re.compile(
    r"\{\s*id:\s*(\d+),\s*zone:\s*'([^']+)',\s*region:\s*'([^']+)',\s*gender:\s*'([^']+)',"
    r"\s*name:\s*'([^']+)',\s*voice:\s*'([^']+)',\s*rate:\s*'([^']+)',\s*pitch:\s*'([^']+)',\s*"
    r"text:\s*('(?:\\'|[^'])*'|\"(?:\\\"|[^\"])*\")\s*\}"
)


def load_lines():
    src = DIALOGUE_FILE.read_text(encoding="utf-8")
    items = []
    for m in PATTERN.finditer(src):
        idx = int(m.group(1))
        voice = m.group(6)
        rate = m.group(7)
        pitch = m.group(8)
        raw_text = m.group(9)
        text = raw_text[1:-1].replace("\\'", "'").replace('\\"', '"')
        items.append((idx, voice, rate, pitch, text))
    if not items:
        raise RuntimeError("No dialogue entries parsed from world/elfDialogue.js")
    ids = [i[0] for i in items]
    if len(ids) != len(set(ids)):
        raise RuntimeError("Duplicate dialogue IDs found")
    return items


async def synth_one(sem: asyncio.Semaphore, idx: int, voice: str, rate: str, pitch: str, text: str) -> None:
    out_path = OUT_DIR / f"elf-{idx:03d}.mp3"
    async with sem:
        last_err = None
        for attempt in range(3):
            try:
                communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
                await communicate.save(str(out_path))
                size = out_path.stat().st_size
                if size < 2048:
                    raise RuntimeError(f"Generated clip too small: {out_path} ({size} bytes)")
                print(f"OK elf-{idx:03d}.mp3 ({size} bytes) [{voice} {rate} {pitch}]")
                return
            except Exception as err:
                last_err = err
                await asyncio.sleep(0.8 * (attempt + 1))
        raise RuntimeError(f"Failed elf-{idx:03d}.mp3: {last_err}")


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    # Remove old 2-digit elf-XX.mp3 clips from the previous 20-line set.
    for old in OUT_DIR.glob("elf-[0-9][0-9].mp3"):
        old.unlink()
    items = load_lines()
    print(f"Generating {len(items)} unique elf voice clips...")
    sem = asyncio.Semaphore(6)
    await asyncio.gather(*(synth_one(sem, *item) for item in items))
    print(f"Done: {len(items)} clips generated.")


if __name__ == "__main__":
    asyncio.run(main())
