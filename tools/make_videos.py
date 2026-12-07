#!/usr/bin/env python3
"""
Renders the two seamless looping background videos used by the invitation.

  assets/video/sky-loop.(mp4|webm)      calm morning sky: slowly drifting, softly lit clouds and a faint warm haze
                                        (plays behind the window scene in the hero)
  assets/video/lantern-loop.(mp4|webm)  dusk behind the closing "Terima kasih": underlit clouds, a few stars,
                                        hill silhouettes and a handful of fireflies

Deliberately quiet: no particles-everywhere, no starbursts. Cloud shapes come from tileable fractal noise,
they drift sideways and slowly change shape, and every motion is periodic over the loop, so the clip flows
straight from its last frame back into its first.

Usage:  python3 tools/make_videos.py [sky] [lantern]      (needs numpy, Pillow, ffmpeg)
"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image

W, H, FPS, SECS = 540, 960, 24, 16
N = FPS * SECS
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
TAU = math.tau


# ---------------------------------------------------------------- helpers
def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def vgrad(stops):
    ys = np.linspace(0, 1, H)
    col = np.stack([np.interp(ys, [s[0] for s in stops], [s[1][c] for s in stops]) for c in range(3)], axis=1)
    return np.repeat(col[:, None, :], W, axis=1)


def radial(cx, cy, r, ry=None):
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - cx) / r) ** 2 + ((yy - cy) / (ry or r)) ** 2)
    return (np.clip(1 - d, 0, 1) ** 2)[..., None]


def tile_noise(h, w, beta, aniso, seed):
    """fractal noise that tiles in both directions; features stretched sideways by `aniso`"""
    rng = np.random.default_rng(seed)
    fx = np.fft.fftfreq(w)[None, :] * aniso
    fy = np.fft.fftfreq(h)[:, None]
    f = np.sqrt(fx ** 2 + fy ** 2); f[0, 0] = 1
    spec = (rng.normal(size=(h, w)) + 1j * rng.normal(size=(h, w))) / f ** beta
    spec[0, 0] = 0
    n = np.fft.ifft2(spec).real
    return (n - n.mean()) / n.std()


def shifted(n, shift):
    """roll sideways by a fractional number of pixels (linear interpolation)"""
    i = int(math.floor(shift)); a = shift - i
    return (1 - a) * np.roll(n, i, axis=1) + a * np.roll(n, i + 1, axis=1)


class Clouds:
    """two noise fields cross-faded over the loop (slow change of shape) while drifting sideways"""
    def __init__(self, h, w, beta, aniso, seed, tiles, k=1):
        self.a = tile_noise(h, w, beta, aniso, seed)
        self.b = tile_noise(h, w, beta, aniso, seed + 101)
        self.w, self.tiles, self.k = w, tiles, k

    def field(self, t):
        n = self.a * math.cos(TAU * t) + self.b * math.sin(TAU * t)
        n = shifted(n, (self.k * self.w * t) % self.w)
        n = np.tile(n, (1, self.tiles))
        h = n.shape[0]
        while n.shape[0] < H:  # cover the frame by mirroring downwards (seamless, the field tiles anyway)
            n = np.vstack([n, n[::-1]])
        return n[:H, :W]


def cloud_layer(n, thr_top, thr_bot, y0, y1, soft=0.9, fade_to=0.62):
    """turn a noise field into density 0..1 with fewer clouds towards the horizon"""
    ys = np.linspace(0, 1, H)[:, None]
    thr = thr_top + (thr_bot - thr_top) * smoothstep(y0, y1, ys)
    d = smoothstep(thr, thr + soft, n)
    return d * (1 - smoothstep(fade_to - 0.08, fade_to, ys))


def lit_edges(n, up=True, px=6, gain=0.9):
    g = (np.roll(n, -px, axis=0) - n) if up else (n - np.roll(n, -px, axis=0))
    return np.clip(0.5 + g * gain, 0, 1)[..., None]


def blur_h(a, r):
    """cheap separable box-ish blur for the density masks"""
    k = np.ones(r) / r
    a = np.apply_along_axis(lambda m: np.convolve(m, k, mode="same"), 1, a)
    return np.apply_along_axis(lambda m: np.convolve(m, k, mode="same"), 0, a)


def finish(img, dither):
    return np.clip(img + dither, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- morning sky
def sky_frames():
    base = vgrad([(0, (190, 214, 226)), (.38, (222, 234, 235)), (.58, (244, 238, 224)), (1, (248, 240, 224))])
    sun = radial(W * .74, H * .40, 210, 170)
    far = Clouds(960, 270, 2.1, 1.5, 11, tiles=2, k=1)
    near = Clouds(960, 540, 2.3, 1.7, 5, tiles=1, k=1)
    dither = np.random.default_rng(3).normal(0, .7, (H, W, 1))
    shade_c, light_c, warm_c = np.array([186, 203, 218.]), np.array([255, 252, 245.]), np.array([250, 226, 214.])
    ys = np.linspace(0, 1, H)[:, None, None]
    for f in range(N):
        t = f / N
        img = base + sun * np.array([255, 236, 190.]) * (0.17 + 0.008 * math.sin(TAU * t))
        # far, flatter clouds near the horizon
        nf = far.field(t)
        df = cloud_layer(nf, -.2, .2, .2, .55, soft=1.1, fade_to=.66)[..., None] * 0.55
        img = img * (1 - df) + (light_c * .85 + warm_c * .15) * df
        # near, bigger clouds up high, lit on top, a little rose underneath
        nn = near.field(t)
        dn = cloud_layer(nn, -.5, .25, .1, .5, soft=1.0)
        dn = blur_h(dn, 5)[..., None]
        lit = lit_edges(nn, up=True)
        col = shade_c * (1 - lit) + light_c * lit
        col = col * (1 - .22 * smoothstep(.15, .5, ys)) + warm_c * (.22 * smoothstep(.15, .5, ys))
        img = img * (1 - dn * .92) + col * dn * .92
        yield finish(img, dither)


# ---------------------------------------------------------------- dusk
def hills():
    """static silhouettes; returns an (H, W, 4) float overlay"""
    out = np.zeros((H, W, 4))
    ys = np.arange(H)[:, None]
    for i, (base, amp, col, haze) in enumerate([(.80, 60, (30, 58, 46), .12), (.865, 48, (18, 40, 32), .06), (.93, 34, (10, 26, 20), .0)]):
        n = tile_noise(8, W, 2.1, 1.0, 40 + i)[3]
        edge = base * H + n * amp * .55 + 10 * np.sin(np.linspace(0, TAU * (i + 1), W) + i)
        m = smoothstep(0, 2.5, ys - edge[None, :])
        c = np.array(col, dtype=float) * (1 - haze) + np.array([226, 150, 100.]) * haze
        out[..., :3] = out[..., :3] * (1 - m[..., None]) + c * m[..., None]
        out[..., 3] = out[..., 3] * (1 - m) + m
    return out


def lantern_frames():
    base = vgrad([(0, (11, 32, 28)), (.28, (22, 54, 50)), (.48, (78, 90, 84)), (.6, (196, 138, 98)), (.68, (238, 176, 118)), (1, (238, 176, 118))])
    glow = radial(W * .5, H * .67, 360, 230)
    far = Clouds(960, 270, 2.1, 1.5, 21, tiles=2, k=1)
    near = Clouds(960, 540, 2.3, 1.7, 8, tiles=1, k=1)
    hl = hills()
    rng = np.random.default_rng(9)
    stars = [(rng.uniform(0, W), rng.uniform(.02, .40) * H, rng.uniform(.35, 1), rng.integers(2, 6), rng.uniform(0, TAU)) for _ in range(70)]
    flies = []
    for _ in range(16):
        flies.append(dict(x=rng.uniform(.05, .95) * W, y=rng.uniform(.62, .93) * H,
                          ax=[rng.uniform(8, 26), rng.uniform(4, 12), rng.uniform(2, 6)], fx=[1, 2, 3], px=rng.uniform(0, TAU, 3),
                          ay=[rng.uniform(6, 18), rng.uniform(3, 9), rng.uniform(2, 5)], fy=[1, 3, 2], py=rng.uniform(0, TAU, 3),
                          b=int(rng.integers(2, 6)), pb=rng.uniform(0, TAU)))
    dither = np.random.default_rng(4).normal(0, .7, (H, W, 1))
    shade_c, warm_c = np.array([30, 58, 58.]), np.array([248, 190, 138.])
    k = np.array([[.05, .1, .05], [.1, .4, .1], [.05, .1, .05]])
    yy, xx = np.mgrid[-9:10, -9:10]; kernel = np.exp(-(xx ** 2 + yy ** 2) / 9.0)[..., None]
    for f in range(N):
        t = f / N
        img = base + glow * np.array([255, 170, 90.]) * (0.34 + 0.015 * math.sin(TAU * t))
        for (x, y, a, b, ph) in stars:  # twinkle
            tw = a * (0.6 + 0.4 * math.sin(TAU * b * t + ph))
            xi, yi = int(x), int(y)
            img[yi - 1:yi + 2, xi - 1:xi + 2] += np.array([200, 215, 205.]) * tw * k[..., None]
        nf = far.field(t)
        df = cloud_layer(nf, .5, 1.2, .25, .6, soft=1.1, fade_to=.68)[..., None] * 0.55
        img = img * (1 - df) + (shade_c * .4 + warm_c * .6) * df
        nn = near.field(t)
        dn = blur_h(cloud_layer(nn, .3, 1.3, .1, .55, soft=1.0, fade_to=.66), 5)[..., None]
        lit = lit_edges(nn, up=False, gain=1.0)  # lit from below by the afterglow
        col = shade_c * (1 - lit) + warm_c * lit
        img = img * (1 - dn * .8) + col * dn * .8
        img = img * (1 - hl[..., 3:4]) + hl[..., :3] * hl[..., 3:4]
        for fl in flies:  # fireflies on smooth looping paths
            x = fl["x"] + sum(a * math.sin(TAU * q * t + p) for a, q, p in zip(fl["ax"], fl["fx"], fl["px"]))
            y = fl["y"] + sum(a * math.sin(TAU * q * t + p) for a, q, p in zip(fl["ay"], fl["fy"], fl["py"]))
            blink = max(0.0, math.sin(TAU * fl["b"] * t + fl["pb"])) ** 3
            if blink < .02: continue
            xi, yi = int(x), int(y)
            if 10 <= xi < W - 10 and 10 <= yi < H - 10:
                img[yi - 9:yi + 10, xi - 9:xi + 10] += np.array([226, 255, 140.]) * kernel * blink * .85
        yield finish(img, dither)


# ---------------------------------------------------------------- encode
def encode(name, gen):
    vid, img = os.path.join(OUT, "video"), os.path.join(OUT, "img")
    os.makedirs(vid, exist_ok=True); os.makedirs(img, exist_ok=True)
    mp4, webm = os.path.join(vid, name + ".mp4"), os.path.join(vid, name + ".webm")
    common = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    p1 = subprocess.Popen(common + ["-an", "-c:v", "libx264", "-profile:v", "main", "-level", "4.0", "-preset", "slow", "-crf", "26",
                                    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-g", "48", mp4], stdin=subprocess.PIPE)
    p2 = subprocess.Popen(common + ["-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "36", "-row-mt", "1", "-pix_fmt", "yuv420p", webm], stdin=subprocess.PIPE)
    for i, fr in enumerate(gen()):
        if i == 0:
            Image.fromarray(fr).save(os.path.join(img, name.replace("-loop", "-poster") + ".jpg"), quality=84, optimize=True)
        b = fr.tobytes(); p1.stdin.write(b); p2.stdin.write(b)
        if i % 96 == 0: print(name, i, "/", N, flush=True)
    p1.stdin.close(); p2.stdin.close(); p1.wait(); p2.wait()
    print("wrote", mp4, os.path.getsize(mp4) // 1024, "KB;", webm, os.path.getsize(webm) // 1024, "KB")


if __name__ == "__main__":
    which = sys.argv[1:] or ["sky", "lantern"]
    if "sky" in which: encode("sky-loop", sky_frames)
    if "lantern" in which: encode("lantern-loop", lantern_frames)
