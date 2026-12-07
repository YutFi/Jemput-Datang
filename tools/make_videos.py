#!/usr/bin/env python3
"""
Generates the two seamless looping background videos used by the invitation.

  assets/video/sky-loop.(mp4|webm)      - pastel morning sky, drifting clouds, turning sun rays,
                                          floating light specks and falling petals (hero, behind the window)
  assets/video/lantern-loop.(mp4|webm)  - warm twilight glow, rising lanterns and fireflies (closing section)

Everything is drawn procedurally (no stock footage, no licensing worries). Every moving
element is periodic over the loop length, so the end of the clip flows straight into the start.

Usage:  python3 tools/make_videos.py            (needs numpy, Pillow and ffmpeg)
"""
import math, os, random, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, FPS, SECS = 540, 960, 24, 10
N = FPS * SECS
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
TAU = math.tau


def lerp_stops(stops, size):
    """vertical gradient from [(pos, (r,g,b)), ...] -> float array (H, W, 3)"""
    ys = np.linspace(0, 1, size)
    out = np.zeros((size, 3))
    for c in range(3):
        out[:, c] = np.interp(ys, [s[0] for s in stops], [s[1][c] for s in stops])
    return np.repeat(out[:, None, :], W, axis=1)


def radial(cx, cy, r, color, strength):
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / r
    a = np.clip(1 - d, 0, 1) ** 2 * strength
    return a[..., None], np.array(color, dtype=float)


def over(base, rgba):
    """alpha-composite a PIL RGBA layer on a float RGB array"""
    a = np.asarray(rgba, dtype=float) / 255.0
    return base * (1 - a[..., 3:4]) + a[..., :3] * 255 * a[..., 3:4]


def soft_layer(rgb=(255, 255, 255)):
    # transparent layer pre-filled with the layer's own tint, so blurring never bleeds dark fringes
    return Image.new("RGBA", (W, H), tuple(rgb) + (0,))


def wrap_x(x, span=W + 400):
    return (x % span) - 200


# ------------------------------------------------------------------ sky
def sky_frames():
    rnd = random.Random(7)
    base = lerp_stops([(0, (201, 222, 230)), (.42, (231, 240, 236)), (.62, (251, 243, 228)), (1, (251, 243, 228))], H)
    sun_x, sun_y = W * 0.74, H * 0.37
    glow_a, glow_c = radial(sun_x, sun_y, 230, (255, 244, 208), 0.62)
    clouds = [dict(x=rnd.uniform(0, W + 400), y=rnd.uniform(.08, .5) * H, rx=rnd.uniform(110, 190), ry=rnd.uniform(20, 38),
                   a=rnd.uniform(.5, .85), k=rnd.choice([1, 1, 2]), tint=rnd.choice([(255, 255, 255)] * 3 + [(244, 227, 222)])) for _ in range(9)]
    specks = [dict(x=rnd.uniform(0, W), y=rnd.uniform(0, H), r=rnd.uniform(2, 7), k=rnd.choice([1, 1, 2]),
                   ph=rnd.uniform(0, TAU), amp=rnd.uniform(8, 26), a=rnd.uniform(.35, .8)) for _ in range(46)]
    bokeh = [dict(x=rnd.uniform(0, W), y=rnd.uniform(0, H * .75), r=rnd.uniform(14, 34), ph=rnd.uniform(0, TAU),
                  ax=rnd.uniform(10, 34), ay=rnd.uniform(8, 24), a=rnd.uniform(.10, .22)) for _ in range(12)]
    petals = [dict(x=rnd.uniform(0, W), y=rnd.uniform(0, H), s=rnd.uniform(5, 10), k=rnd.choice([1, 1, 2]), ph=rnd.uniform(0, TAU),
                   amp=rnd.uniform(24, 60), spin=rnd.choice([1, 2, 3]) * rnd.choice([-1, 1]),
                   col=rnd.choice([(255, 255, 255), (255, 244, 238), (247, 224, 220)])) for _ in range(16)]

    for f in range(N):
        t = f / N
        img = base.copy()
        breathe = 1 + 0.05 * math.sin(TAU * t)
        img = img * (1 - glow_a * 0.0) + glow_a * glow_c * breathe
        img = np.clip(img, 0, 255)

        # rays: 12-fold symmetric, turn 30 degrees per loop => seamless
        rays = soft_layer((255, 252, 240)); rd = ImageDraw.Draw(rays)
        ang0 = (t * 30) * math.pi / 180
        for i in range(12):
            a = ang0 + i * TAU / 12
            w = 0.085
            p = [(sun_x, sun_y), (sun_x + 1500 * math.cos(a - w), sun_y + 1500 * math.sin(a - w)),
                 (sun_x + 1500 * math.cos(a + w), sun_y + 1500 * math.sin(a + w))]
            rd.polygon(p, fill=(255, 255, 255, int(38 + 10 * math.sin(TAU * t + i))))
        rays = rays.filter(ImageFilter.GaussianBlur(14))
        img = over(img, rays)

        # clouds
        cl = soft_layer(); cd = ImageDraw.Draw(cl)
        for c in clouds:
            # k * span * t moves exactly k spans per loop => periodic
            x = wrap_x(c["x"] + c["k"] * (W + 400) * t)
            cd.ellipse([x - c["rx"], c["y"] - c["ry"], x + c["rx"], c["y"] + c["ry"]], fill=c["tint"] + (int(255 * c["a"]),))
        cl = cl.filter(ImageFilter.GaussianBlur(16))
        img = over(img, cl)

        # large soft bokeh discs
        bk = soft_layer((255, 248, 224)); bd = ImageDraw.Draw(bk)
        for b in bokeh:
            x = b["x"] + b["ax"] * math.sin(TAU * t + b["ph"]); y = b["y"] + b["ay"] * math.cos(TAU * t + b["ph"])
            a = b["a"] * (0.65 + 0.35 * math.sin(TAU * t * 2 + b["ph"]))
            bd.ellipse([x - b["r"], y - b["r"], x + b["r"], y + b["r"]], fill=(255, 248, 224, int(255 * a)))
        bk = bk.filter(ImageFilter.GaussianBlur(2.5))
        img = over(img, bk)

        # tiny light specks drifting upward
        sp = soft_layer((255, 244, 205)); sd = ImageDraw.Draw(sp)
        for s in specks:
            y = (s["y"] - s["k"] * H * t) % H
            x = s["x"] + s["amp"] * math.sin(TAU * t * s["k"] + s["ph"])
            a = s["a"] * (0.55 + 0.45 * math.sin(TAU * t * 3 + s["ph"]))
            sd.ellipse([x - s["r"], y - s["r"], x + s["r"], y + s["r"]], fill=(255, 244, 205, int(255 * a)))
        sp = sp.filter(ImageFilter.GaussianBlur(1.2))
        img = over(img, sp)

        # falling petals
        pl = soft_layer((255, 246, 242)); pd = ImageDraw.Draw(pl)
        for p in petals:
            y = (p["y"] + p["k"] * H * t) % H
            x = p["x"] + p["amp"] * math.sin(TAU * t * p["k"] + p["ph"])
            rot = TAU * (t * p["spin"]) + p["ph"]
            squash = 0.45 + 0.4 * abs(math.sin(TAU * t * 2 * p["k"] + p["ph"]))
            pts = []
            for j in range(14):
                u = TAU * j / 14
                px, py = p["s"] * 1.5 * math.cos(u), p["s"] * squash * math.sin(u)
                pts.append((x + px * math.cos(rot) - py * math.sin(rot), y + px * math.sin(rot) + py * math.cos(rot)))
            pd.polygon(pts, fill=p["col"] + (205,))
        pl = pl.filter(ImageFilter.GaussianBlur(.6))
        img = over(img, pl)

        yield np.clip(img, 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ lanterns
def lantern_frames():
    rnd = random.Random(21)
    base = lerp_stops([(0, (14, 38, 29)), (.45, (23, 52, 40)), (.8, (74, 54, 34)), (1, (126, 78, 40))], H)
    glow_a, glow_c = radial(W * .5, H * 1.0, 520, (255, 190, 100), 0.55)
    orbs = [dict(x=rnd.uniform(0, W), y=rnd.uniform(0, H), r=rnd.uniform(10, 40), k=rnd.choice([1, 1, 1, 2]), ph=rnd.uniform(0, TAU),
                 amp=rnd.uniform(10, 36), a=rnd.uniform(.10, .30), col=rnd.choice([(255, 214, 140), (255, 190, 110), (255, 238, 200)])) for _ in range(20)]
    flies = [dict(x=rnd.uniform(0, W), y=rnd.uniform(.25, 1) * H, ph=rnd.uniform(0, TAU), ax=rnd.uniform(14, 46), ay=rnd.uniform(10, 36),
                  f=rnd.choice([1, 2]), r=rnd.uniform(1.6, 3.2)) for _ in range(44)]
    lants = [dict(x=rnd.uniform(.08, .92) * W, y=rnd.uniform(0, H), s=rnd.uniform(.7, 1.3), k=1, ph=rnd.uniform(0, TAU), amp=rnd.uniform(10, 24)) for _ in range(7)]
    mist = [dict(x=rnd.uniform(0, W + 600), y=rnd.uniform(.62, .95) * H, rx=rnd.uniform(160, 260), ry=rnd.uniform(26, 48), a=rnd.uniform(.10, .2)) for _ in range(6)]

    for f in range(N):
        t = f / N
        img = base.copy() + glow_a * glow_c * (0.9 + 0.1 * math.sin(TAU * t))

        # slow light shafts from the top, swaying
        sh = soft_layer((255, 226, 170)); sd = ImageDraw.Draw(sh)
        for i, x0 in enumerate([.2, .5, .78]):
            sway = 60 * math.sin(TAU * t + i * 2.1)
            sd.polygon([(W * x0 - 18 + sway * .3, 0), (W * x0 + 18 + sway * .3, 0), (W * x0 + 130 + sway, H * .8), (W * x0 - 130 + sway, H * .8)],
                       fill=(255, 226, 170, int(38 + 10 * math.sin(TAU * t + i))))
        sh = sh.filter(ImageFilter.GaussianBlur(14))
        img = over(img, sh)

        # glowing orbs rising
        ob = soft_layer((255, 214, 140)); od = ImageDraw.Draw(ob)
        for o in orbs:
            y = (o["y"] - o["k"] * H * t) % H
            x = o["x"] + o["amp"] * math.sin(TAU * t * o["k"] + o["ph"])
            a = o["a"] * (0.7 + 0.3 * math.sin(TAU * t * 2 + o["ph"]))
            od.ellipse([x - o["r"], y - o["r"], x + o["r"], y + o["r"]], fill=o["col"] + (int(255 * a),))
        ob = ob.filter(ImageFilter.GaussianBlur(5))
        img = over(img, ob)

        # floating lanterns (rounded body + halo)
        lt = soft_layer((255, 214, 130)); ld = ImageDraw.Draw(lt)
        halo = soft_layer((255, 190, 90)); hd = ImageDraw.Draw(halo)
        for l in lants:
            y = (l["y"] - l["k"] * (H + 160) * t) % (H + 160) - 80
            x = l["x"] + l["amp"] * math.sin(TAU * t + l["ph"])
            w, h = 15 * l["s"], 22 * l["s"]
            flick = 0.85 + 0.15 * math.sin(TAU * t * 5 + l["ph"])
            hd.ellipse([x - w * 3, y - h * 2.4, x + w * 3, y + h * 2.4], fill=(255, 190, 90, int(80 * flick)))
            ld.rounded_rectangle([x - w, y - h, x + w, y + h], radius=int(w * .8), fill=(255, 214, 130, int(235 * flick)))
            ld.rectangle([x - w * .5, y + h, x + w * .5, y + h + 3], fill=(140, 90, 40, 220))
        halo = halo.filter(ImageFilter.GaussianBlur(14)); lt = lt.filter(ImageFilter.GaussianBlur(.9))
        img = over(img, halo); img = over(img, lt)

        # fireflies
        ff = soft_layer((255, 238, 160)); fd = ImageDraw.Draw(ff)
        for p in flies:
            x = p["x"] + p["ax"] * math.sin(TAU * t * p["f"] + p["ph"]); y = p["y"] + p["ay"] * math.cos(TAU * t * p["f"] * 1 + p["ph"] * 1.3)
            a = max(0, math.sin(TAU * t * 3 + p["ph"])) ** 2
            fd.ellipse([x - p["r"], y - p["r"], x + p["r"], y + p["r"]], fill=(255, 238, 160, int(255 * a)))
        ffg = ff.filter(ImageFilter.GaussianBlur(5))
        img = over(img, ffg); img = over(img, ff)

        # low mist
        ms = soft_layer((255, 230, 190)); md = ImageDraw.Draw(ms)
        for m in mist:
            x = wrap_x(m["x"] + (W + 600) * t, W + 600)
            md.ellipse([x - m["rx"], m["y"] - m["ry"], x + m["rx"], m["y"] + m["ry"]], fill=(255, 230, 190, int(255 * m["a"])))
        ms = ms.filter(ImageFilter.GaussianBlur(26))
        img = over(img, ms)

        yield np.clip(img, 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ encode
def encode(name, gen):
    vid = os.path.join(OUT, "video"); img = os.path.join(OUT, "img")
    os.makedirs(vid, exist_ok=True); os.makedirs(img, exist_ok=True)
    mp4, webm = os.path.join(vid, name + ".mp4"), os.path.join(vid, name + ".webm")
    common = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    p1 = subprocess.Popen(common + ["-an", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p",
                                    "-movflags", "+faststart", mp4], stdin=subprocess.PIPE)
    p2 = subprocess.Popen(common + ["-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "37", "-row-mt", "1", "-pix_fmt", "yuv420p", webm],
                          stdin=subprocess.PIPE)
    for i, fr in enumerate(gen()):
        if i == 0:
            Image.fromarray(fr).save(os.path.join(img, name.replace("-loop", "-poster") + ".jpg"), quality=82, optimize=True)
        b = fr.tobytes(); p1.stdin.write(b); p2.stdin.write(b)
        if i % 48 == 0:
            print(name, i, "/", N, flush=True)
    p1.stdin.close(); p2.stdin.close(); p1.wait(); p2.wait()
    print("wrote", mp4, os.path.getsize(mp4) // 1024, "KB;", webm, os.path.getsize(webm) // 1024, "KB")


if __name__ == "__main__":
    which = sys.argv[1:] or ["sky", "lantern"]
    if "sky" in which: encode("sky-loop", sky_frames)
    if "lantern" in which: encode("lantern-loop", lantern_frames)
