#!/usr/bin/env python3
"""Visual frame-sequence evidence for v0.9.25 animation.

Composites the actual art frames in the order typing.js cycles them
(story idle 220ms, approach 110ms, pounce/hit, timeout atk/hit, fox idle).
Run: python3 tools/animation_evidence.py
"""
from PIL import Image, ImageDraw
import pathlib

DIR = pathlib.Path(__file__).resolve().parent.parent
CELL_W, CELL_H, LABEL_H = 240, 200, 28

rows = [
    ("Story idle 220ms: player battle_idle + fox idle", [
        (f"art/player_battle_idle_{i}.png", f"art/fox_cub_idle_{i}.png", 1.0)
        for i in range(1, 5)]),
    ("Approach 110ms: bug battle_idle, growing + moving left", [
        ("art/player_battle_idle_1.png", f"art/bug_battle_idle_{i}.png", 0.55 + i * 0.18)
        for i in range(1, 5)]),
    ("Correct: player pounce 1-4, bug hit at contact (frame 3)", [
        (f"art/player_pounce_{i}.png",
         "art/bug_hit_1.png" if i == 3 else "art/bug_hit_2.png" if i == 4 else "art/bug_battle_idle_1.png",
         1.0) for i in range(1, 5)]),
    ("Timeout: bug atk 1-4, player hit at contact (frame 3)", [
        ("art/player_hit_1.png" if i == 3 else "art/player_hit_2.png" if i == 4 else "art/player_battle_idle_1.png",
         f"art/bug_atk_{i}.png", 1.0) for i in range(1, 5)]),
    ("Fox Cub idle only (no walk pop), footY 121 aligned", [
        ("art/player_battle_idle_1.png", f"art/fox_cub_idle_{i}.png", 1.0)
        for i in range(1, 5)]),
    ("New enemies idle: thorn/midnight/frost/ember", [
        ("art/player_battle_idle_1.png", f"art/{name}_battle_idle_1.png", 1.0)
        for name in ["thorn", "midnight", "frost", "ember"]]),
    ("New enemies atk contact: hazel/thorn/midnight/frost", [
        ("art/player_hit_1.png", f"art/{name}_atk_3.png", 1.0)
        for name in ["hazel", "thorn", "midnight", "frost"]]),
    ("Fox timeout single atk frame / hit idle+knockback", [
        ("art/player_battle_idle_1.png", "art/fox_cub_atk.png", 1.0),
        ("art/player_hit_1.png", "art/fox_cub_atk.png", 1.0),
        ("art/player_pounce_3.png", "art/fox_cub_idle_1.png", 1.0),
        ("art/player_pounce_4.png", "art/fox_cub_idle_2.png", 1.0),
    ]),
]

img = Image.new("RGB", (CELL_W * 4, (CELL_H + LABEL_H) * (len(rows) + 1)), (245, 245, 240))
draw = ImageDraw.Draw(img)
for r, (label, cells) in enumerate(rows):
    y0 = r * (CELL_H + LABEL_H)
    draw.text((8, y0 + 6), label, fill=(20, 20, 20))
    for c, (player_src, enemy_src, scale) in enumerate(cells):
        x0 = c * CELL_W
        ground = y0 + LABEL_H + CELL_H - 12
        draw.line([(x0 + 6, ground), (x0 + CELL_W - 6, ground)], fill=(160, 160, 160))
        player = Image.open(DIR / player_src).convert("RGBA").resize((120, 120))
        img.paste(player, (x0 + 18, ground - 120 * 118 // 128), player)
        size = int(120 * scale)
        foot = 121 if "fox_cub" in enemy_src else 118
        enemy = Image.open(DIR / enemy_src).convert("RGBA").resize((size, size))
        img.paste(enemy, (x0 + CELL_W - size - 14, ground - size * foot // 128), enemy)
        draw.text((x0 + 8, y0 + LABEL_H + 4), f"f{c + 1}", fill=(90, 90, 90))

# Countdown bar three states: full / mid / last-3s red.
y0 = (CELL_H + LABEL_H) * len(rows)
draw.text((8, y0 + 6), "Countdown bar: full / mid / last 3s red / rapid Quick x3 orange", fill=(20, 20, 20))
for c, (frac, secs, colour) in enumerate([(1.0, "10s", (67, 160, 71)), (0.5, "5s", (67, 160, 71)), (0.18, "3s", (211, 47, 47)), (1.0, "6s", (251, 140, 0))]):
    x0 = c * CELL_W + 70
    by = y0 + LABEL_H + 40
    draw.rounded_rectangle([x0, by, x0 + 150, by + 22], radius=11, fill=(255, 255, 255), outline=(0, 0, 0), width=2)
    if frac > 0:
        draw.rounded_rectangle([x0, by, x0 + 150 * frac, by + 22], radius=11, fill=colour)
    draw.text((x0 - 42, by + 2), secs, fill=(183, 28, 28) if colour[0] > 200 else (20, 20, 20))
    player = Image.open(DIR / "art/player_battle_idle_1.png").convert("RGBA").resize((110, 110))
    img.paste(player, (c * CELL_W + 20, y0 + LABEL_H + 80), player)
    enemy = Image.open(DIR / "art/thorn_battle_idle_1.png").convert("RGBA").resize((110, 110))
    img.paste(enemy, (c * CELL_W + 120, y0 + LABEL_H + 80), enemy)

out = DIR / "animation_evidence.png"
img.save(out)
print(out)
