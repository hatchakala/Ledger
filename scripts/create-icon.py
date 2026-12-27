"""Generate the source artwork for the Ledger macOS icon."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parents[1] / "packaging"
out.mkdir(exist_ok=True)
image = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((64, 64, 960, 960), radius=210, fill="#19343a")
draw.rounded_rectangle((105, 105, 919, 919), radius=175, fill="#224a46")
for y in (330, 460, 590):
    draw.polygon([(235, y + 65), (512, y - 70), (789, y + 65),
                  (512, y + 200)], fill="#8ad9b7")
    draw.line([(235, y + 65), (512, y + 200), (789, y + 65)],
              fill="#b3efd1", width=12, joint="curve")
image.save(out / "Ledger.png")
iconset = out / "Ledger.iconset"
iconset.mkdir(exist_ok=True)
for size in (16, 32, 128, 256, 512):
    for scale in (1, 2):
        suffix = "@2x" if scale == 2 else ""
        image.resize((size * scale, size * scale), Image.Resampling.LANCZOS).save(
            iconset / f"icon_{size}x{size}{suffix}.png"
        )
