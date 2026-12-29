"""Optional output integrity checks. Requires Pillow and ffprobe on PATH."""
import json
from io import BytesIO
from pathlib import Path
from subprocess import check_output
from xml.etree import ElementTree
from zipfile import ZipFile
from PIL import Image, ImageChops, ImageStat

results = Path(__file__).parent / "results"
for filename, dimensions in (("art.png", (3840, 2560)), ("art.webp", (1536, 1024)),
                             ("art.jpeg", (1536, 1024)), ("alpha.png", (600, 400))):
    with Image.open(results / filename) as image:
        image.load()
        assert image.size == dimensions
        if filename == "art.png":
            assert abs(image.info["dpi"][0] - 300) < .01
        if filename == "alpha.png":
            lo, hi = image.getchannel("A").getextrema()
            assert lo == 0 and hi > 100
        assert image.convert("L").getextrema()[1] > 120
        print(filename, image.size)
with Image.open(results / "art.webp") as a, Image.open(results / "art.jpeg") as b:
    diff = ImageChops.difference(a.convert("RGB"), b.convert("RGB"))
    assert max(ImageStat.Stat(diff).mean) < 8

svg = ElementTree.parse(results / "art.svg")
assert svg.getroot().get("width") == "1536" and svg.getroot().get("height") == "1024"
assert len(svg.findall(".//{*}use")) > 10000 and svg.findall(".//{*}path")
assert not svg.findall(".//{*}image")
print("SVG outlines verified")
with ZipFile(results / "video.zip") as archive:
    assert len(archive.namelist()) == 30
    for name in archive.namelist():
        frame = Image.open(BytesIO(archive.read(name)))
        frame.load()
        assert frame.size == (320, 214)
    print("30 PNGs decoded")

def probe(name):
    info = json.loads(check_output(["ffprobe", "-v", "error", "-count_frames",
        "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_read_frames:format=duration",
        "-of", "json", str(results / name)]))
    print(name, info)
    return info["streams"], float(info["format"]["duration"])

for name, codec in [("video.mp4","h264"), ("video.mov","h264"), ("video.webm","vp9"),
                    ("video.gif","gif"), ("audio.mp4","h264")]:
    streams, duration = probe(name)
    vid = streams[0]
    assert int(vid["nb_read_frames"]) == 30 and abs(duration - 1) < .02
    assert (vid["width"],vid["height"]) == ((1280,854) if name == "video.mp4" else (320,214))
    assert vid["codec_name"] == codec
    if name != "video.gif":
        assert vid["r_frame_rate"] == "30/1"
    if name == "audio.mp4":
        assert streams[1]["codec_name"] == "aac"
if (results / "Numeric Reveal.mp4").exists():
    streams, duration = probe("Numeric Reveal.mp4")
    vid = streams[0]
    assert int(vid["nb_read_frames"]) == 600 and duration == 20
    assert (vid["width"],vid["height"]) == (1920,1280) and vid["r_frame_rate"] == "30/1"

