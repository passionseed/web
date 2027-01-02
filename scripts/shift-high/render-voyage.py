"""
Draws the voyage's planets and skies into public/shift-high/voyage/ (docs/features/shift-high-voyage.md).

Everything is computed: noise on a sphere, one light from the upper left, haze, then one colour family per
stretch of the voyage. No photos, film stills or generated images go in. Needs numpy and ImageMagick.

    python3 scripts/shift-high/render-voyage.py            # everything, about 3 minutes
    python3 scripts/shift-high/render-voyage.py worlds 5   # one giant planet

The colour families match STRETCHES in lib/shift-high/voyageScene.ts.
"""
import os
import subprocess
import sys

import numpy as np

OUT = os.path.join(os.path.dirname(__file__), "../../public/shift-high/voyage")
rng = np.random.default_rng(7)
P = np.concatenate([rng.permutation(256)] * 3)
G = rng.normal(size=(256, 3))
G /= np.linalg.norm(G, axis=1, keepdims=True)

# Near black, body, light: brightness is looked up in these, so a scene never leaves its family.
RAMPS = {
    "cold": ["#07090c", "#171d23", "#4a5963", "#93a2a8", "#d5dbd9"],
    "sand": ["#0b0a08", "#25211b", "#6f6657", "#b3a891", "#e4dcc8"],
    "amber": ["#0c0805", "#2b1d11", "#7d5730", "#c4965c", "#ecd6ad"],
    "rust": ["#0b0504", "#2c110b", "#7e3620", "#c06a42", "#e9bd95"],
    "dusk": ["#0a080c", "#211a26", "#5d4c63", "#a591a6", "#e0d3dc"],
}
STEPS = [0, 0.18, 0.45, 0.75, 1]
SUN = (-0.62, -0.62, 0.48)
# The same sun seen from low over a giant: what lies nearest to us is its night side, where the words go.
LOW_SUN = (-0.80, -0.60, -0.10)


def noise(p):
    i = np.floor(p).astype(int)
    f = p - i
    i &= 255
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                g = G[P[P[P[i[..., 0] + dx] + i[..., 1] + dy] + i[..., 2] + dz]]
                d = f - np.array([dx, dy, dz])
                w = (u[..., 0] if dx else 1 - u[..., 0]) * (u[..., 1] if dy else 1 - u[..., 1]) * (u[..., 2] if dz else 1 - u[..., 2])
                out = out + w * (g * d).sum(-1)
    return out


def fbm(p, octaves=6, gain=0.5, ridge=False):
    amp, total, weight = 1.0, 0.0, 0.0
    for k in range(octaves):
        n = noise(p * 2**k + k * 17.3)
        total = total + amp * (0.5 - np.abs(n) * 1.6 if ridge else n)
        weight += amp
        amp *= gain
    return total / weight


def turn(v, ax, ay):
    c, s = np.cos(ax), np.sin(ax)
    y, z = v[..., 1] * c - v[..., 2] * s, v[..., 1] * s + v[..., 2] * c
    c, s = np.cos(ay), np.sin(ay)
    return np.stack([v[..., 0] * c + z * s, y, -v[..., 0] * s + z * c], -1)


def craters(q, seed, sizes):
    """Soft bowls with a low rim, many small and few large, so no two look stamped."""
    h = np.zeros(q.shape[:-1])
    wobble = 1 + 0.16 * noise(q * 9)
    for k, (count, size) in enumerate(sizes):
        r = np.random.default_rng(seed + k)
        for v in r.normal(size=(count, 3)):
            v /= np.linalg.norm(v)
            s = size * r.uniform(0.55, 1.25)
            d2 = np.maximum(0, 2 - 2 * (q @ v)) / (s * s) * wobble
            near = d2 < 3.2
            d = np.sqrt(d2[near])
            depth = r.uniform(0.35, 1) * (s / 0.2) ** 0.55
            h[near] += depth * (-0.22 * np.exp(-((d / 0.72) ** 4)) + 0.09 * np.exp(-(((d - 1) / 0.2) ** 2)))
    return h


def surface(q, n, f):
    """Relief (for light and shadow) and how bright the ground is, for body n."""
    if n == 1:  # Earth: weather over a dark sea. The swirl is gentle, so nothing smears into strings.
        w = np.stack([fbm(q * 1.4 * f + k * 9.1, 4) for k in range(3)], -1)
        a = fbm(q * 2.3 * f + w * 1.15, 9, 0.56)
        b = fbm(q * 6.1 * f + w * 1.6 + 5, 7, 0.58)
        cloud = np.clip((a * 1.5 + b * 0.7 + 0.12) * 1.9, 0, 1) ** 1.35
        land = np.clip((fbm(q * 1.25 * f + 3, 7, 0.55) - 0.03) * 9, 0, 1)
        return cloud * 0.5, 0.055 + land * (0.13 + 0.12 * fbm(q * 9 * f, 4)) * (1 - cloud) + 0.90 * cloud, 0.022
    if n == 2:  # Moon: old seas and craters
        seas = np.clip((fbm(q * 1.5 * f + 2, 5) + 0.02) * 5, 0, 1)
        h = fbm(q * 4 * f, 8, 0.56) * 0.34 + craters(q, 40, [(16, 0.15), (90, 0.06), (420, 0.026)])
        return h, 0.58 - 0.24 * seas + 0.16 * fbm(q * 7 * f, 6), 0.46
    if n == 3:  # Mars: wind-shaped ridges, dark plains
        w = fbm(q * 1.3 * f, 4)
        h = fbm(q * 2.1 * f + w[..., None] * 1.1, 8, 0.5, True) * 0.5 + fbm(q * 7 * f, 7) * 0.2 + craters(q, 23, [(10, 0.12), (120, 0.035)]) * 0.7
        plains = np.clip((fbm(q * 1.7 * f + 8, 5) + 0.03) * 5, 0, 1)
        return h, 0.60 - 0.25 * plains + 0.26 * fbm(q * 4 * f, 7), 0.22
    if n == 4:  # Phobos: a small, battered rock with grooves
        groove = np.exp(-((np.sin(q[..., 0] * 21 * f + q[..., 1] * 8 + fbm(q * 3, 3) * 5) - 1) ** 2) / 0.02) * 0.05
        h = fbm(q * 2.6 * f, 8, 0.6) * 0.62 - groove + craters(q, 71, [(5, 0.30), (34, 0.11), (260, 0.036)])
        return h, 0.42 + 0.20 * fbm(q * 6 * f, 6), 0.5
    if n == 5:  # Jupiter: bands dragged along the turn, one great storm
        storm = q - np.array([0.50, -0.58, 0.64])
        d = np.sqrt((storm[..., 0] * 0.62) ** 2 + (storm[..., 1] * 1.5) ** 2 + (storm[..., 2] * 0.62) ** 2) / 0.17
        w = fbm(q * np.array([1.2, 3, 1.2]) * f, 5) + 0.35 * np.exp(-(d**2))
        y = q[..., 1] * 6.4 * f + w * 1.35
        fine = fbm(np.stack([q[..., 0] * 2.2, q[..., 1] * 15, q[..., 2] * 2.2], -1) * f + w[..., None] * 1.5, 6)
        a = 0.56 + np.sin(y * 2.1) * 0.20 + np.sin(y * 5.3 + 1) * 0.09 + fine * 0.34
        ring = np.exp(-(((d - 1) / 0.22) ** 2))
        return a, a - 0.20 * np.exp(-((d / 0.85) ** 4)) + 0.16 * ring, 0.03
    if n == 6:  # Saturn: finer, paler bands
        w = fbm(q * np.array([1, 2.4, 1]) * f, 4)
        y = q[..., 1] * 11 * f + w * 0.5
        a = 0.66 + np.sin(y * 1.7) * 0.10 + np.sin(y * 4.1) * 0.05 + fbm(q * np.array([1.6, 16, 1.6]) * f, 5) * 0.12
        return a, a, 0.02
    # Uranus: almost nothing to see, and that is how it looks
    a = 0.62 + 0.07 * np.sin(q[..., 0] * 3.1 * f + 0.6) + fbm(q * np.array([5, 1.2, 1.2]) * f, 5) * 0.06
    return a, a, 0.015


def globe(xx, yy, cx, cy, r, n, light, f=1.0, ax=0.3, ay=0.4, air=0.0, dark=0.006, line=None, whole=True):
    """Brightness and cover of one lit body. `air`: a thin lit edge on the day side."""
    X, Y = (xx - cx) / r, (yy - cy) / r
    if n == 4 and whole:  # not round
        a = np.arctan2(Y, X)
        k = 1 - 0.10 * (1 + np.sin(a * 2 + 0.7)) - 0.05 * np.sin(a * 3 + 2) - 0.025 * np.sin(a * 7)
        X, Y = X / k, Y / k
    d2 = X * X + Y * Y
    Z = np.sqrt(np.maximum(0, 1 - d2))
    normal = np.stack([X, Y, Z], -1)
    h, bright, relief = surface(turn(normal, ax, ay), n, f)
    gy, gx = np.gradient(h)
    k = min(r, 760) * relief * 0.34
    edge = np.clip(Z * 2.2, 0, 1)  # near the limb a pixel covers a lot of ground, so the relief flattens
    bent = normal - np.stack([gx * k * edge, gy * k * edge, 0 * h], -1)
    bent /= np.linalg.norm(bent, axis=-1, keepdims=True)
    sun = np.array(light, float)
    sun /= np.linalg.norm(sun)
    flat = normal @ sun
    v = np.clip(bright, 0.02, 1) * np.clip(bent @ sun, 0, 1) ** 0.9 * np.clip(flat * 3.2 + 0.25, 0, 1) + dark
    v = v + air * np.exp(-Z * Z * 26) * np.clip(flat + 0.35, 0, 1)
    if line is not None:  # the shadow of a ring
        bow = normal[..., 1] - line + 0.34 * normal[..., 0] ** 2
        v = v * (1 - 0.42 * np.exp(-((bow / 0.030) ** 2)) - 0.26 * np.exp(-(((bow - 0.075) / 0.018) ** 2)))
    return v, np.clip((1 - np.sqrt(d2)) * r + 0.5, 0, 1)


def ringed(xx, yy, cx, cy, r, light, tilt, angle, inner, outer, seed, strength, front=False, **more):
    """A body with a flat ring: the far half behind it, the near half in front, its shadow on the ring."""
    n = more.pop("n")
    c, s = np.cos(angle), np.sin(angle)
    X, Y = ((xx - cx) * c + (yy - cy) * s) / r, (-(xx - cx) * s + (yy - cy) * c) / r
    R = np.hypot(X, Y / tilt)
    bands = np.convolve(np.random.default_rng(seed).uniform(0.25, 1, 60), [0.25, 0.5, 0.25], "same")
    cover = np.interp(R, np.linspace(inner, outer, 60), bands) * np.clip((R - inner) * r * tilt, 0, 1) * np.clip((outer - R) * r * tilt, 0, 1)
    cover *= (1 - 0.85 * np.exp(-(((R - (inner + (outer - inner) * 0.68)) / 0.03) ** 2))) * strength
    away = -(X * (light[0] * c + light[1] * s) + Y / tilt * 0.3)
    shade = 1 - 0.92 * np.clip(away * 3, 0, 1) * np.clip((1.02 - np.abs(X * (-light[1]) + Y * light[0])) * 6, 0, 1)
    ring = 0.66 * shade
    if front:
        return ring, cover * (Y >= 0)
    v, m = globe(xx, yy, cx, cy, r, n, light, **more)
    L, A = np.zeros_like(v), np.zeros_like(v)
    for value, a in ((ring, cover * (Y < 0)), (v, m), (ring, cover * (Y >= 0))):
        L, A = np.where(A + a > 0, (value * a + L * A * (1 - a)) / np.maximum(1e-6, a + A * (1 - a)), 0), a + A * (1 - a)
    return L, A


def save(L, name, family, alpha=None, grain=0.010, quality=80):
    h, w = L.shape
    cs = np.array([[int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in RAMPS[family]])
    L = np.clip(L, 0, 1)
    L = L + np.random.default_rng(3).normal(size=L.shape) * grain * (0.4 + L)
    rgb = np.stack([np.interp(L, STEPS, cs[:, k]) for k in range(3)], -1) + np.random.default_rng(5).uniform(-0.5, 0.5, (h, w, 3))
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        data, fmt = rgb, "rgb"
    else:
        data, fmt = np.dstack([rgb, (np.clip(alpha, 0, 1) * 255).astype(np.uint8)]), "rgba"
    path = os.path.join(OUT, f"{name}-{family}.webp")
    subprocess.run(["magick", "-size", f"{w}x{h}", "-depth", "8", f"{fmt}:-", "-quality", str(quality), "-define", "webp:method=6", path], input=data.tobytes(), check=True)


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def grid(w, h):
    yy, xx = np.mgrid[0:h, 0:w]
    return xx.astype(float), yy.astype(float)


WORLD_TURN = {1: (0.5, 2.2, 1.55), 2: (0.7, 0.3, 1.25), 3: (0.9, 2.0, 1.2), 4: (0.4, 1.1, 1.0), 5: (0.42, 0.6, 1.3), 6: (0.36, 0.4, 1.0), 7: (0.5, 0.5, 1.0)}
SMALL_TURN = {1: (0.35, 2.6, 1.0), 2: (0.2, 0.5, 1.0), 3: (0.3, 2.0, 1.0), 4: (0.3, 0.9, 1.0), 5: (0.16, 0.1, 1.0), 6: (0.30, 0.4, 1.0), 7: (0.3, 0.4, 1.0)}


def worlds(only=None):
    """The top of a giant, 960 px wide on screen: only this much of it ever shows."""
    xx, yy = grid(1440, 760)
    for n, (ax, ay, f) in WORLD_TURN.items():
        if only and n != only:
            continue
        if n == 4:
            v, m = horizon(xx, yy)
        else:
            v, m = globe(xx, yy, 720, 722, 719, n, LOW_SUN, f=f, ax=ax, ay=ay, air=0 if n == 2 else 0.2, line=-0.62 if n == 6 else None)
        m = m * np.clip((760 - yy) / 120, 0, 1)
        for family in RAMPS:
            save(v, f"world-{n}", family, m)


def horizon(xx, yy):
    """Phobos up close: a rough edge, not a round one."""
    X, Y = (xx - 720) / 719, (yy - 722) / 719
    a = np.arctan2(Y, X)
    k = 0.965 + 0.030 * np.sin(a * 5 + 1) + 0.018 * np.sin(a * 11 + 2) + 0.008 * np.sin(a * 23)
    ax, ay, f = WORLD_TURN[4]
    v, _ = globe(720 + (xx - 720) / k, 722 + (yy - 722) / k, 720, 722, 719, 4, LOW_SUN, f=f, ax=ax, ay=ay, whole=False)
    return v, np.clip((k - np.hypot(X, Y)) * 719 + 0.5, 0, 1)


def planets(only=None, name="planet", size=320, quality=84):
    """Each body whole, for the sky and the lists. Two times too large, then halved, so edges stay clean."""
    k = size / 320
    for n, (ax, ay, f) in SMALL_TURN.items():
        if only and n != only:
            continue
        xx, yy = grid(size * 2, size * 2)
        if n == 6:
            v, m = ringed(xx, yy, size, size, 134 * k, SUN, 0.26, -0.32, 1.28, 2.25, 11, 0.86, n=6, f=f, ax=ax, ay=ay, air=0.05)
        else:
            v, m = globe(xx, yy, size, size, 312 * k, n, SUN, f=f, ax=ax, ay=ay, air=0.06 if n in (1, 3, 5, 7) else 0)
        half = lambda a: a.reshape(size, 2, size, 2).mean((1, 3))
        a = half(m)
        for family in RAMPS:
            save(half(v * m) / np.maximum(a, 1e-3), f"{name}-{n}", family, a, grain=0.006, quality=quality)


def near(only=None):
    """The same bodies twice as sharp, for flying past them."""
    for n in [only] if only else SMALL_TURN:
        planets(n, "near", 1280 if n == 6 else 640, 74)  # Saturn's ring is seen from closest by


def spin(only=None):
    """Each body's ground unrolled, so a flight can turn it under the light (lib/shift-high/voyageGlobe.ts). Grey: the
    app colours it. Upper half: how bright the ground is. Lower half: its slope towards the sun, 0.5 is level."""
    w, h = 2048, 1024
    uu, vv = np.meshgrid((np.arange(w) + 0.5) / w * 2 * np.pi, ((np.arange(h) + 0.5) / h - 0.5) * np.pi)
    q = np.stack([np.cos(vv) * np.sin(uu), np.sin(vv), np.cos(vv) * np.cos(uu)], -1)
    for n, (_, _, f) in SMALL_TURN.items():
        if only and n != only:
            continue
        height, bright, relief = surface(q, n, f)
        if n in (6, 7):  # almost even: a few faint clouds, or nobody sees them turn
            bright = bright * (1 + 0.55 * fbm(q * np.array([1.8, 6.5, 1.8]) + 4, 5))
        gy = np.gradient(height, axis=0)
        gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2 / np.maximum(0.25, np.cos(vv))
        slope = (gx * SUN[0] + gy * SUN[1]) * (h / np.pi) * relief * 0.34
        sheet = np.concatenate([np.clip(bright, 0.02, 1), np.clip(slope * 0.5 + 0.5, 0, 1)])
        path = os.path.join(OUT, f"spin-{n}.webp")
        subprocess.run(["magick", "-size", f"{w}x{h * 2}", "-depth", "8", "gray:-", "-quality", "38" if n in (2, 4) else "60", "-define", "webp:method=6", path], input=(sheet * 255).astype(np.uint8).tobytes(), check=True)
    if only in (None, 6):  # the near half of the ring, to lie over the turning globe
        size = 1280
        xx, yy = grid(size * 2, size * 2)
        L, A = ringed(xx, yy, size, size, 134 * 4, SUN, 0.26, -0.32, 1.28, 2.25, 11, 0.86, front=True, n=6)
        half = lambda a: a.reshape(size, 2, size, 2).mean((1, 3))
        a = half(A)
        for family in RAMPS:
            save(half(L * A) / np.maximum(a, 1e-3), "ring-6", family, a, grain=0.006, quality=74)


def haze():
    """The still moment when a loop closes: a world hangs overhead and the light is low behind it."""
    w, h = 780, 1688
    xx, yy = grid(w, h)
    for k, (family, n) in enumerate([("cold", 1), ("sand", 3), ("amber", 5), ("rust", 5), ("dusk", 7)]):
        side = 1 if k % 2 == 0 else -1
        fog = fbm(np.stack([xx / w * 1.6, yy / h * 3.6, np.full(xx.shape, k * 1.7 + 1)], -1), 5)
        low = np.exp(-(((xx - (w * 0.5 + side * 60)) / 440) ** 2 + ((yy - 960) / 300) ** 2))
        F = np.clip(0.17 + 0.50 * low + fog * 0.15, 0, 1) * (1 - 0.88 * ease((yy - 900) / 620))
        L = F.copy()
        cx, cy, r = 390 - side * 170, 150, 560
        ax, ay, f = WORLD_TURN[n]
        v, m = globe(xx, yy, cx, cy, r, n, (side * 0.42, 0.9, 0.06), f=f, ax=ax, ay=ay + k, air=0.14, dark=0.015)
        L = L * (1 - m) + (v * 0.8 + F * 0.6 * 0.2) * m
        drift = np.exp(-(((yy - (cy + r - 30)) / 130) ** 2)) * np.clip(fog * 1.6 + 0.5, 0, 1) * 0.5
        save(L * (1 - drift) + F * 1.05 * drift, "haze", family, grain=0.012)


def hole():
    """The black hole: almost no colour, a thin lit edge on the sun's side and nothing inside."""
    xx, yy = grid(960, 760)
    X, Y = (xx - 480) / 250, (yy - 400) / 250
    d, a = np.hypot(X, Y), np.arctan2(Y, X)
    side = 0.5 + 0.5 * np.cos(a - np.arctan2(-0.6, -0.8))
    L = np.where(d > 1, np.exp(-(d - 1) * 34) * (0.12 + 0.9 * side**2) + np.exp(-(d - 1) * 5.5) * 0.17 * side + fbm(np.stack([a * 1.1, d * 9, 0 * d], -1), 4) * 0.05 * np.exp(-(d - 1) * 4), 0)
    save(np.clip(L, 0, 1), "hole", "cold", np.where(d <= 1, np.clip((1.0 - d) * 250 + 0.5, 0, 1), np.clip(L * 3.2, 0, 1)))


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    jobs = {"worlds": worlds, "planets": planets, "near": near, "spin": spin, "haze": haze, "hole": hole}
    asked = sys.argv[1:]
    if asked:
        jobs[asked[0]](*(int(x) for x in asked[1:]))
    else:
        for job in jobs.values():
            job()
