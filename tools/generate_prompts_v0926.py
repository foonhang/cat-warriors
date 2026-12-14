#!/usr/bin/env python3
"""Generate Cat Clan v0.9.26 prompts_500.tsv.

100 levels x 5 = 500 unique prompts. L1-4 pure simple English warm-up;
from L5 every level mixes English + maths (alternating 3E2M / 2E3M),
difficulty rises every 5 levels (20 tiers). 8-enemy rotation, no enemy
repeated within a level. Maths answers are computed here, never typed.
"""
import csv
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from generate_prompts_500 import THREE_EXISTING, THREE_NEW, FOUR_EXISTING, FOUR_NEW, PHRASE_EXISTING, PHRASE_NEW

ROOT = Path(__file__).resolve().parent.parent
OLD_TSV = ROOT.parent / "cat-clan-v0924" / "levels_100_math_bg.tsv"
OUT_TSV = ROOT / "prompts_500.tsv"
OUT_JS = ROOT / "levels_data.js"
rng = random.Random(926)

ENEMIES = ["Bug", "Mouse", "Fox Cub", "Thorn", "Midnight", "Frost", "Ember", "Hazel"]

# --- English candidate pools (Year 2 familiar, lowercase) ---
BLENDS3 = "the she cry dry fly try sky shy bee sea tea cow how".split()
FIVE = ("tiger zebra panda horse sheep mouse house water bread lemon melon grape peach "
        "mango berry apple happy sunny rainy windy snowy cloudy stormy leafy grassy "
        "stone river beach ocean shell pearl coral sandy rocky muddy puddle").split()
LONGER = ("candle pencil school friend family mother father sister brother cousin "
          "window kitchen bedroom bathroom").split()
DAYS = "morning evening today tomorrow monday tuesday friday sunday weekend holiday birthday".split()
NUMBERS = "eleven twelve twenty thirty forty fifty sixty seventy eighty ninety hundred thousand".split()
SIX = "banana orange monkey rabbit kitten turtle spider donkey turkey purple silver golden winter summer garden flower forest".split()
SIX_SEVEN = "giraffe dolphin penguin rainbow seahorse octopus peacock ostrich hamster leopard cheetah gorilla buffalo pelican sparrow pigeon chicken rooster".split()
TWO_WORD_LONGER = [
    "happy kitten", "small spider", "green turtle", "baby rabbit", "little mouse",
    "pretty flower", "yellow banana", "orange tiger", "purple grapes", "silver moon",
    "golden sun", "sleepy kitten", "hungry mouse", "clever fox", "brave kitten",
]
THREE_WORD = [
    "a big cat", "my red hat", "the hot sun", "a wet dog", "my blue bag",
    "the big bus", "a red ball", "my warm bed", "the tall tree", "a cute pig",
    "my soft rug", "the pink pig", "a gold fish", "my new kite",
]
LONG_PHRASE = [
    "a happy kitten", "my small spider", "the green turtle", "a baby rabbit",
    "my little mouse", "the pretty flower", "a yellow banana", "my orange tiger",
    "the silver moon", "a sleepy kitten", "my hungry mouse", "the brave kitten",
    "a clever little fox", "my happy puppy",
]
LONGEST_PHRASE = [
    "the happy little kitten", "a big red bus", "my small green turtle",
    "the sleepy baby rabbit", "a pretty yellow flower", "my clever little mouse",
    "the brave orange tiger", "a hungry little thorn", "my happy baby kitten",
    "the warm golden sun", "a small silver moon", "my pretty purple flower",
    "the little green frog",
]

used_prompts = set()
used_unordered = set()  # commutative pairs for binary + / x


def take_words(pool, n):
    out = []
    for w in pool:
        if len(out) >= n:
            break
        if w not in used_prompts:
            out.append(w)
            used_prompts.add(w)
    assert len(out) == n, (n, out)
    return [(w, w) for w in out]


def pick_math(candidates, n):
    """candidates: list of (difficulty, prompt, answer, unordered_key|None).
    Pick evenly spaced by difficulty, skipping used prompts/pairs."""
    candidates = sorted(candidates)
    out = []
    if n == 0:
        return out
    targets = [candidates[min(len(candidates) - 1, int((i + 0.5) * len(candidates) / n))][0]
               for i in range(n)]
    import re
    operand_use = {}
    for target in targets:
        best = None
        for diff, prompt, answer, key in candidates:
            if prompt in used_prompts:
                continue
            if key is not None and key in used_unordered:
                continue
            reuse = sum(operand_use.get(int(x), 0) for x in re.findall(r"\d+", prompt))
            cost = abs(diff - target) + reuse * 4
            if best is None or cost < best[0]:
                best = (cost, prompt, answer, key)
        assert best is not None, "math candidates exhausted"
        _, prompt, answer, key = best
        out.append((prompt, str(answer)))
        used_prompts.add(prompt)
        if key is not None:
            used_unordered.add(key)
        for x in re.findall(r"\d+", prompt):
            operand_use[int(x)] = operand_use.get(int(x), 0) + 1
    return out


def add_cands(pairs):
    return [(a + b, f"{a} + {b}", a + b, ("+",) + tuple(sorted((a, b)))) for a, b in pairs]


def sub_cands(pairs):
    return [(a, f"{a} - {b}", a - b, None) for a, b in pairs]


def mul_cands(pairs):
    # Commutative reverses allowed; separation repaired after row build.
    return [(a * b, f"{a} × {b}", a * b, None) for a, b in pairs]


MATH_BANDS = {
    "add10": lambda: add_cands([(a, b) for a in range(1, 10) for b in range(1, 10) if a + b <= 10]),
    "addsub10": lambda: add_cands([(a, b) for a in range(2, 10) for b in range(2, 10) if 10 < a + b <= 18])
        + sub_cands([(a, b) for a in range(3, 10) for b in range(1, a)]),
    "addsub20": lambda: add_cands([(a, b) for a in range(6, 16) for b in range(4, 12) if a + b <= 20])
        + sub_cands([(a, b) for a in range(11, 21) for b in range(2, 10) if a - b >= 5]),
    "add2_1": lambda: add_cands([(a, b) for a in range(12, 90) for b in range(2, 10) if a % 10 + b < 10]),
    "add2_nocarry": lambda: add_cands([(a, b) for a in range(11, 80) for b in range(11, 80)
                                        if a % 10 + b % 10 < 10 and a // 10 + b // 10 < 10 and a + b <= 99]),
    "sub2_noborrow": lambda: sub_cands([(a, b) for a in range(21, 100) for b in range(11, 90)
                                         if a > b and a % 10 >= b % 10 and a - b >= 5]),
    "add2_carry": lambda: add_cands([(a, b) for a in range(15, 85) for b in range(15, 85)
                                      if a % 10 + b % 10 >= 10 and a + b <= 99]),
    "sub2_borrow": lambda: sub_cands([(a, b) for a in range(21, 100) for b in range(12, 90)
                                       if a > b and a % 10 < b % 10 and a - b >= 5]),
    "mul_2_5_10": lambda: mul_cands([(a, b) for a in (2, 5, 10) for b in range(2, 13)]),
    "mul_3_4": lambda: mul_cands([(a, b) for a in (3, 4) for b in range(2, 13)]),
    "mul_6_7": lambda: mul_cands([(a, b) for a in (6, 7) for b in range(2, 13) if a * b <= 100]),
    "mul_8_9": lambda: mul_cands([(a, b) for a in (8, 9) for b in range(2, 13) if a * b <= 100]),
    "mul_mixed": lambda: mul_cands([(a, b) for a in range(2, 11) for b in range(2, 11)]),
    "twostep_addsub": lambda: [
        (a + b + c, f"{a} + {b} + {c}", a + b + c, None)
        for a in range(2, 10) for b in range(2, 10) for c in range(2, 10) if a + b + c <= 25
    ] + [
        (a + b, f"{a} + {b} - {c}", a + b - c, None)
        for a in range(5, 16) for b in range(3, 12) for c in range(2, 10) if a + b - c >= 3
    ],
    "missing_addsub": lambda: [
        (total, f"{a} + ? = {total}", total - a, None)
        for total in range(8, 31) for a in range(2, total - 1)
    ] + [
        (a, f"{a} - ? = {r}", a - r, None)
        for a in range(10, 31) for r in range(2, a - 1)
    ],
    "missing_mul": lambda: [
        (a * b, f"{a} × ? = {a * b}", b, None)
        for a in range(2, 10) for b in range(2, 11)
    ],
    "twostep_mixed": lambda: [
        (a * b + c, f"{a} × {b} + {c}", a * b + c, None)
        for a in range(2, 8) for b in range(2, 8) for c in range(2, 15)
    ] + [
        (a * b, f"{a} × {b} - {c}", a * b - c, None)
        for a in range(3, 9) for b in range(3, 9) for c in range(2, 15) if a * b - c >= 3
    ],
    "hard_mixed": lambda: [
        (a + b, f"{a} + ? = {a + b}", b, None)
        for a in range(18, 60) for b in range(12, 40) if a + b <= 99
    ] + [
        (a * b + c, f"{a} × {b} + {c}", a * b + c, None)
        for a in range(6, 10) for b in range(6, 10) for c in range(5, 25)
    ] + [
        (a, f"{a} - ? = {r}", a - r, None)
        for a in range(35, 100) for r in range(12, 60) if a - r >= 8
    ],
    "mul_11_12_twostep": lambda: mul_cands([(a, b) for a in (11, 12) for b in range(2, 10)])
        + [
            (a * b + c, f"{a} × {b} + {c}", a * b + c, None)
            for a in (11, 12) for b in range(2, 7) for c in range(3, 20)
        ] + [
            (a * b, f"{a} × ? = {a * b}", b, None)
            for a in (11, 12) for b in range(2, 9)
        ],
}

# (lo, hi, english_pool, math_band) ; english_pool is a callable taking n
def pool_words(words):
    return lambda n: take_words(words, n)

three_pool = THREE_EXISTING + [w for w in THREE_NEW if w not in BLENDS3]
four_pool = FOUR_EXISTING + FOUR_NEW
phrase_pool = PHRASE_EXISTING + PHRASE_NEW

BANDS = [
    (1, 4, pool_words(three_pool), None),
    (5, 10, pool_words(three_pool), "add10"),
    (11, 15, pool_words(BLENDS3 + three_pool), "addsub10"),
    (16, 20, pool_words(four_pool), "addsub20"),
    (21, 25, pool_words(four_pool), "add2_1"),
    (26, 30, pool_words(four_pool + FIVE), "add2_nocarry"),
    (31, 35, pool_words(FIVE), "sub2_noborrow"),
    (36, 40, pool_words(FIVE), "add2_carry"),
    (41, 45, pool_words(phrase_pool), "sub2_borrow"),
    (46, 50, pool_words(phrase_pool), "mul_2_5_10"),
    (51, 55, pool_words(phrase_pool), "mul_3_4"),
    (56, 60, pool_words(LONGER), "mul_6_7"),
    (61, 65, pool_words(DAYS + LONGER), "mul_8_9"),
    (66, 70, pool_words(NUMBERS + phrase_pool), "mul_mixed"),
    (71, 75, pool_words(SIX), "twostep_addsub"),
    (76, 80, pool_words(SIX_SEVEN), "missing_addsub"),
    (81, 85, pool_words(TWO_WORD_LONGER), "missing_mul"),
    (86, 90, pool_words(THREE_WORD), "twostep_mixed"),
    (91, 95, pool_words(LONG_PHRASE), "hard_mixed"),
    (96, 100, pool_words(LONGEST_PHRASE), "mul_11_12_twostep"),
]


MATH_TIMER = {
    "add10": 10, "addsub10": 10, "addsub20": 12, "add2_1": 12,
    "add2_nocarry": 14, "sub2_noborrow": 14, "add2_carry": 16,
    "sub2_borrow": 16, "mul_2_5_10": 12, "mul_3_4": 12, "mul_6_7": 12,
    "mul_8_9": 12, "mul_mixed": 15, "twostep_addsub": 18,
    "missing_addsub": 18, "missing_mul": 20, "twostep_mixed": 20,
    "hard_mixed": 20, "mul_11_12_twostep": 20,
}


def timer_sec(kind, prompt, math_band):
    if kind == "math":
        return MATH_TIMER[math_band]
    words = prompt.split(" ")
    letters = sum(len(w) for w in words)
    if len(words) == 1:
        return 4 + letters * 2
    if len(words) == 2:
        return 18 + letters
    return 24 + letters


RAPID_LEVELS = set(range(3, 101, 5))  # 3, 8, 13, ..., 98 (20 levels)
RAPID_WORDS = {
    6: "zip fox web van jet gum hut ink oak owl pea rug tin wig zoo".split(),
    7: "jump kite lamp nest pond rope sock tent vest wolf yard bell drum flag goat hand king lion".split(),
    8: ("frog moon nose pear rain star tree wind book fish milk snow "
        "candy kitty puppy bunny zebra panda tiger sunny funny happy "
        "berry merry jelly horse sheep").split(),
}


def rapid_timer(level):
    return 6 if level <= 23 else 7 if level <= 53 else 8


def level_counts(level):
    """(normal english, maths) per level; rapid slots are extra words."""
    if level in RAPID_LEVELS:
        return (2, 0) if level <= 4 else (0, 2)
    if level <= 4:
        return 5, 0
    return (3, 2) if level % 2 == 1 else (2, 3)


def main():
    stage_bg = {}
    with open(OLD_TSV) as f:
        for row in csv.DictReader(f, delimiter="\t"):
            stage_bg[int(row["level"])] = (row["bg_src"], row["crop_x"], row["flip"], row["tint"])

    for words in RAPID_WORDS.values():
        used_prompts.update(words)
    rapid_idx = {6: 0, 7: 0, 8: 0}

    rows = []
    for lo, hi, english_pool, math_band in BANDS:
        e_needed = sum(level_counts(l)[0] for l in range(lo, hi + 1))
        m_needed = sum(level_counts(l)[1] for l in range(lo, hi + 1))
        english = english_pool(e_needed)
        maths = pick_math(MATH_BANDS[math_band](), m_needed) if math_band else []
        rng.shuffle(english)
        # maths stays difficulty-ordered across the band
        ei = mi = 0
        for level in range(lo, hi + 1):
            e_n, m_n = level_counts(level)
            e_items = english[ei:ei + e_n]; ei += e_n
            m_items = maths[mi:mi + m_n]; mi += m_n
            if level in RAPID_LEVELS:
                t = rapid_timer(level)
                rapid_items = []
                for _ in range(3):
                    w = RAPID_WORDS[t][rapid_idx[t]]
                    rapid_idx[t] += 1
                    rapid_items.append(("word", (w, w)))
                edge_kind = "word" if level <= 4 else "math"
                edge_items = e_items if level <= 4 else m_items
                seq = [(edge_kind, edge_items[0])] + rapid_items + [(edge_kind, edge_items[1])]
                bg_src, crop_x, flip, tint = stage_bg[level]
                for slot, (kind, (prompt, answer)) in enumerate(seq, start=1):
                    n = (level - 1) * 5 + (slot - 1)
                    is_rapid = slot in (2, 3, 4)
                    rows.append({
                        "level": level, "slot": slot, "prompt": prompt, "answer": answer,
                        "kind": kind,
                        "timer_sec": t if is_rapid else timer_sec(kind, prompt, math_band),
                        "rapid": 1 if is_rapid else 0,
                        "enemy": ENEMIES[(n * 3) % len(ENEMIES)],
                        "bg_src": bg_src, "crop_x": crop_x, "flip": flip, "tint": tint,
                    })
                continue
            # Interleave E/M/E/M/E or M/E/M/E/M
            seq = []
            pools = [("word", e_items), ("math", m_items)] if e_n >= m_n else [("math", m_items), ("word", e_items)]
            idx = [0, 0]
            while len(seq) < 5:
                for pi, (kind, items) in enumerate(pools):
                    if idx[pi] < len(items) and len(seq) < 5:
                        seq.append((kind, items[idx[pi]]))
                        idx[pi] += 1
            bg_src, crop_x, flip, tint = stage_bg[level]
            for slot, (kind, (prompt, answer)) in enumerate(seq, start=1):
                n = (level - 1) * 5 + (slot - 1)
                rows.append({
                    "level": level, "slot": slot, "prompt": prompt, "answer": answer,
                    "kind": kind, "timer_sec": timer_sec(kind, prompt, math_band), "rapid": 0,
                    "enemy": ENEMIES[(n * 3) % len(ENEMIES)],
                    "bg_src": bg_src, "crop_x": crop_x, "flip": flip, "tint": tint,
                })

    rows.sort(key=lambda r: (r["level"], r["slot"]))

    # Repair commutative separation: binary +/x reverses must not be in
    # the same or adjacent levels. Swap maths prompts within the band.
    def band_of(level):
        for lo, hi, _, _ in BANDS:
            if lo <= level <= hi:
                return lo, hi
        return level, level

    def reverse_prompt(prompt):
        parts = prompt.split(" ")
        if len(parts) == 3 and parts[1] in ("+", "×") and parts[0] != parts[2]:
            return f"{parts[2]} {parts[1]} {parts[0]}"
        return None

    for _ in range(200):
        by_prompt = {r["prompt"]: r for r in rows}
        bad = None
        for r in rows:
            rev = reverse_prompt(r["prompt"])
            if rev and rev in by_prompt and abs(by_prompt[rev]["level"] - r["level"]) <= 1:
                bad = r
                break
        if bad is None:
            break
        lo, hi = band_of(bad["level"])
        rev_level = by_prompt[reverse_prompt(bad["prompt"])]["level"]
        swapped = False
        def prompt_diff(prompt):
            nums = [int(x) for x in prompt.replace("×", " ").replace("+", " ").replace("-", " ").replace("=", " ").replace("?", " ").split() if x.isdigit()]
            return max(nums) if nums else 0
        candidates_swap = sorted(
            (r for r in rows if r["kind"] == "math" and lo <= r["level"] <= hi),
            key=lambda r: abs(prompt_diff(r["prompt"]) - prompt_diff(bad["prompt"])))
        for other in candidates_swap:
            if other["kind"] != "math" or not (lo <= other["level"] <= hi):
                continue
            if abs(other["level"] - rev_level) <= 1 or other is bad:
                continue
            other_rev = reverse_prompt(other["prompt"])
            if other_rev and other_rev in by_prompt and abs(by_prompt[other_rev]["level"] - bad["level"]) <= 1:
                continue
            bad["prompt"], other["prompt"] = other["prompt"], bad["prompt"]
            bad["answer"], other["answer"] = other["answer"], bad["answer"]
            swapped = True
            break
        assert swapped, f"cannot separate {bad['prompt']}"
    else:
        raise AssertionError("commutative repair did not converge")

    assert len(rows) == 500, len(rows)
    assert len({r["prompt"] for r in rows}) == 500, "prompts must be unique"
    for level in range(1, 101):
        seg = [r for r in rows if r["level"] == level]
        assert len({r["enemy"] for r in seg}) == 5, f"enemy repeat level {level}"
        if level >= 5:
            kinds = {r["kind"] for r in seg}
            assert kinds == {"word", "math"}, f"level {level} not mixed"

    fields = ["level", "slot", "prompt", "answer", "kind", "timer_sec", "rapid", "enemy", "bg_src", "crop_x", "flip", "tint"]
    with open(OUT_TSV, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, delimiter="\t", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    OUT_JS.write_text("window.LEVELS_TSV = " + json.dumps(OUT_TSV.read_text()) + ";\n")
    print(f"wrote {OUT_TSV} (500 prompts) and {OUT_JS}")


if __name__ == "__main__":
    main()
