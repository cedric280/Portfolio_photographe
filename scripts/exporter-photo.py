"""Prépare les deux formats WebP d'une photographie pour le navigateur."""

import io
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps


def export(source, folder, stem):
    srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))
    with Image.open(source) as original:
        embedded = original.info.get("icc_profile")
        if original.format == "JPEG":
            original.draft(original.mode, (2048, 2048))
        image = ImageOps.exif_transpose(original)
        if image.mode == "P":
            image = image.convert("RGBA" if "transparency" in image.info else "RGB")
        alpha = image.getchannel("A") if "A" in image.getbands() else None
        if alpha is not None:
            image = image.convert("L" if image.mode == "LA" else "RGB")
        if embedded:
            profile = ImageCms.ImageCmsProfile(io.BytesIO(embedded))
            image = ImageCms.profileToProfile(image, profile, srgb, outputMode="RGB",
                                             renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC)
        else:
            image = image.convert("RGB")
        if alpha is not None:
            image.putalpha(alpha)
        for suffix, size, quality in [("apercu", 800, 79), ("lecture", 2048, 86)]:
            variant = ImageOps.contain(image, (min(image.width, size), min(image.height, size)),
                                       method=Image.Resampling.LANCZOS)
            variant.save(folder / f"{stem}-{suffix}.webp", quality=quality,
                         icc_profile=srgb.tobytes(), exif=b"", xmp=b"")


if __name__ == "__main__":
    export(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3])
