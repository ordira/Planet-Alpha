import asyncio
from pathlib import Path
import edge_tts

LINES = [
    (0, "en-US-AriaNeural", "Morning! The canopy breeze feels lovely today."),
    (1, "en-GB-LibbyNeural", "Try the lantern by Dewdrop House after dusk."),
    (2, "en-US-JennyNeural", "Starlight Hall has the clearest sky view."),
    (3, "en-AU-NatashaNeural", "The Great Tree smells like rain and cedar."),
    (4, "en-GB-SoniaNeural", "Listen, the rainbow waterfall sings all day."),
    (5, "en-US-AnaNeural", "Mother Mooncap glows brightest after nightfall."),
    (6, "en-US-AriaNeural", "Watch your step on the mossy creek bridges!"),
    (7, "en-GB-LibbyNeural", "Warm tea is always steeping in Mooncap Square."),
    (8, "en-US-JennyNeural", "The red mesas shine like gold at sunset."),
    (9, "en-AU-NatashaNeural", "Visit Mesa Sun Garden up on the ridge!"),
    (10, "en-US-AriaNeural", "Desert blossoms open wide in the warm breeze."),
    (11, "en-GB-SoniaNeural", "Red Rock Council has the best canyon view."),
    (12, "en-GB-LibbyNeural", "Every island waterfall feeds the quiet lake below."),
    (13, "en-US-AnaNeural", "Rest on a flower cushion in the meditation halls."),
    (14, "en-US-AriaNeural", "The clouds drift right through Lotus Exchange."),
    (15, "en-GB-SoniaNeural", "Up here, you can hear the whole lake breathe."),
    (16, "en-US-JennyNeural", "Catch the crystal cart for a full garden loop!"),
    (17, "en-AU-NatashaNeural", "Tonight's concert starts at Starbloom Hall."),
    (18, "en-US-AnaNeural", "The peach blossoms smell sweetest near the hill."),
    (19, "en-GB-LibbyNeural", "Blossom Assembly Hall looks out over every garden."),
]

OUT_DIR = Path(__file__).resolve().parent.parent / "asset" / "voices"


async def synth_one(idx: int, voice: str, text: str) -> None:
    out_path = OUT_DIR / f"elf-{idx:02d}.mp3"
    communicate = edge_tts.Communicate(text=text, voice=voice, rate="+4%", pitch="+6Hz")
    await communicate.save(str(out_path))
    size = out_path.stat().st_size
    if size < 1024:
        raise RuntimeError(f"Generated clip too small: {out_path} ({size} bytes)")
    print(f"OK {out_path.name} ({size} bytes) [{voice}]")


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for idx, voice, text in LINES:
        await synth_one(idx, voice, text)


if __name__ == "__main__":
    asyncio.run(main())
