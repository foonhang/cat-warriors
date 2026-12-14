#!/usr/bin/env python3
"""Generate Cat Clan v0.9.25 prompts_500.tsv (100 levels x 5, all unique).

Existing v0.9.24 prompts are retained once in their difficulty segment.
English word/phrase lists below were curated for Year 2 and are validated
by tools/validate_v0925.mjs. Math prompts are generated deterministically
and every answer is computed here, never hand-typed.
Stage background metadata is read from the v0.9.24 TSV so each level keeps
its story/background; all 5 slots in a level share that background.
"""
import csv
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD_TSV = ROOT.parent / "cat-clan-v0924" / "levels_100_math_bg.tsv"
OUT_TSV = ROOT / "prompts_500.tsv"
OUT_JS = ROOT / "levels_data.js"
rng = random.Random(925)

# --- English: existing first in each list, then new Year-2 words ---
THREE_EXISTING = "cat dog sun bug hat map pen cup red big run sit hop fox pig hen bus box jam leg".split()
# New 3-letter words, roughly easy CVC -> blends/digraphs -> sight words.
THREE_NEW = (
    "ant arm bag bat bed bee boy bun can cap car cow cry cut dad day den dig dry ear "
    "eat egg end eye fan far fin fit fix fly fog fun fur get gum ham hay hit hot hug "
    "hut ice ink jar jaw jet job jog joy jug key kid kit lap lid lip log low mad man "
    "mat may mix mom mop mud mug mum nap net new nod nut oak old one owl pad pan pat "
    "paw pea pet pie pin pot rag ram ran rat ray rib rip rod row rub rug sad sat saw "
    "say sea see set sew she shy sip six sky son soy sum tag tan tap tea ten the tie "
    "tin tip toe too top toy try tub two use van vet wag was wax way web wet who why "
    "wig win wok won yak yam yes yet you zip zoo"
).split()

FOUR_EXISTING = "fish bird milk book hand frog tree star moon rain".split()
FOUR_NEW = (
    "ball bear bell blue boat bone cake camp card cave claw coat cold cook corn crab "
    "dark deer desk dice doll door drum duck dust face farm fast fire five flag fork "
    "four game gate gift girl goat gold good grey grow hair hall hard head help hide "
    "high hill hive hold hole home hoof hook hope horn hunt jump keep kick kind king "
    "kiss kite knee know lace lady lake lamb lamp land lane last late lava leaf lean "
    "leap left lend life lift like lily lime line lion list live lock long look loop "
    "loud love luck made mail make mall mane many mark mask math maze meal meat meet "
    "melt mend mice mild mile mind mine mint miss mist mole moss most moth move much "
    "nail name near neat neck need nest news next nice nine nose note obey once only "
    "open oval oven over pack page pail pain pair pale palm park part pass past path "
    "peak pear peek peel pick pile pill pine pink pipe plan play plum plus poem pond "
    "pony pool poor pork port post pour pray quiz race rack raft rail rake ramp rare "
    "rash rate read real reed rent rest rice rich ride ring ripe rise road roam roar "
    "robe rock role roll roof room root rope rose ruby rude rule rush sack safe said "
    "sail sale salt same sand save scan seal seam seat seed seek seem seen self sell "
    "send shed shin ship shop shot show shut sick side sign silk sing sink site size "
    "skin skip sled slim slip slot slow snow soak soap sock soda sofa soft soil sold "
    "some song soon sort soul soup spin spot stay stem step stew stir stop stub such "
    "suit surf sure swan swap swim tail take tale talk tall tame tank tape task taxi "
    "team tear teen tell tend tent term test text than that them then thin this tide "
    "tidy tile till time tiny tire toad tomb tone tool torn town trap tree trek trim "
    "trio trip trot true tube tuck tuna tune turn twig twin type ugly undo unit upon "
    "used vain vale vase vast veil vein verb very vest view vine visa void vote wade "
    "wage wait wake walk wall wand want ward warm wash wasp wave weak wear weed week "
    "weep well west what when whip wide wife wild will wind wine wing wink wipe wire "
    "wise wish with wolf wood wool word work worm wrap yard yarn year yell yoga yoke "
    "yolk your zero zinc zone zoom"
).split()

PHRASE_EXISTING = ["a cat", "my dog", "red hat", "big sun", "the bug",
                   "hot sun", "my pen", "a cup", "red bus", "the fox"]
PHRASE_NEW = [
    "a dog", "a hen", "a pig", "a bee", "a fox", "a bug", "a ant", "a owl",
    "my cat", "my hat", "my cup", "my map", "my bag", "my book", "my mum",
    "my dad", "the sun", "the cat", "the dog", "the hen", "the pig",
    "the bee", "the ant", "red pen", "red cup", "red car", "red egg",
    "big dog", "big cat", "big pig", "big hen", "big box", "big bus",
    "hot tea", "hot cup", "hot egg", "wet dog", "wet cat", "wet hat",
    "dry hat", "soft bed", "warm sun", "blue sky", "pink pig", "pink hat",
    "tall tree", "cute cat", "cute dog", "a bird", "a fish", "a frog",
    "a tree", "a star", "a moon", "a cake", "a ball", "a kite", "a boat",
    "a bell", "a book", "a duck", "a bear", "a goat", "a lion", "a crab",
    "my kite", "my ball", "my cake", "my boat", "my bell", "my fish",
    "red ball", "red kite", "red cake", "red boat", "big bear", "big frog",
    "big fish", "big tree", "big cake", "big ball", "hot milk", "wet fish",
    "dry bed", "soft rug", "warm bed", "blue sea", "blue bus", "pink cake",
    "gold fish", "tall man", "cute pig", "cute hen", "cute fox", "happy cat",
    "happy dog", "small cat", "small dog", "green frog", "green tree",
]
# Fix the two a/an slips above by removing them from candidates.
PHRASE_NEW = [p for p in PHRASE_NEW if p not in ("a ant", "a owl")]


def take(existing, new, total):
    """Existing retained once; fill from new list in curated order."""
    out = list(existing)
    for w in new:
        if len(out) >= total:
            break
        if w not in out:
            out.append(w)
    assert len(out) == total, (len(out), total)
    return out


def arrange(items, key, reverse_of=None):
    """Order by difficulty; shuffle only inside each level of 5.

    Constraint: a commutative reverse may not appear in the same or an
    adjacent level. Repair moves the later occurrence to a similar-
    difficulty slot at least two levels later, preserving progression.
    """
    seq = sorted(items, key=key)
    for i in range(0, len(seq), 5):
        band = seq[i:i + 5]
        rng.shuffle(band)
        seq[i:i + 5] = band
    if reverse_of is None:
        return seq

    def bad_positions(seq):
        bad = []
        pos = {item: i for i, item in enumerate(seq)}
        for i, item in enumerate(seq):
            rev = reverse_of(item)
            if rev in pos and pos[rev] < i and i // 5 - pos[rev] // 5 <= 1:
                bad.append(i)
        return bad

    for _ in range(500):
        bad = bad_positions(seq)
        if not bad:
            return seq
        i = bad[0]
        candidates = []
        for j in range(len(seq)):
            if abs(j // 5 - i // 5) <= 1:
                continue
            seq[i], seq[j] = seq[j], seq[i]
            ok = i not in bad_positions(seq) and j not in bad_positions(seq)
            seq[i], seq[j] = seq[j], seq[i]
            if ok:
                candidates.append((abs(key(seq[j]) - key(seq[i])) if isinstance(key(seq[i]), (int, float)) else abs(j - i), j))
        if not candidates:
            raise AssertionError(f"cannot separate commutative pair at {i}: {seq[i]}")
        j = min(candidates)[1]
        seq[i], seq[j] = seq[j], seq[i]
    raise AssertionError("arrange did not converge")


def math_prompt(a, op, b):
    ans = {"+": a + b, "-": a - b, "×": a * b}[op]
    return (f"{a} {op} {b}", str(ans))


def rev_add(p):
    a, _, b = p[0].split()
    return math_prompt(int(b), "+", int(a)) if a != b else None


def rev_mul(p):
    a, _, b = p[0].split()
    return math_prompt(int(b), "×", int(a)) if a != b else None


# --- Math segments (existing prompts retained) ---
def add1():
    existing = [math_prompt(a, "+", b) for a, b in
                [(1, 2), (3, 4), (2, 5), (6, 1), (4, 4), (7, 2), (0, 8), (5, 3), (9, 0), (6, 3)]]
    items = list(existing)
    for a in range(1, 10):
        for b in range(a, 10):
            p = math_prompt(a, "+", b)
            if p not in items:
                items.append(p)
    # 45 unordered 1-9 pairs + 2 existing zero pairs + 4 existing reverses
    # (6+1, 7+2, 5+3, 6+3) = 51; drop trivial 1+1 (not existing) for 50.
    items.remove(math_prompt(1, "+", 1))
    assert len(items) == 50 and len({p for p, _ in items}) == 50
    return arrange(items, key=lambda p: int(p[1]) + max(map(int, [p[0].split()[0], p[0].split()[2]])) / 100, reverse_of=rev_add)


def sub1():
    existing = [math_prompt(a, "-", b) for a, b in
                [(5, 2), (7, 3), (9, 4), (6, 6), (8, 1), (4, 0), (9, 9), (7, 5), (3, 1), (8, 6)]]
    skip = {(1, 0), (1, 1), (2, 0), (2, 2)}  # most trivial, not existing
    items = []
    for a in range(1, 10):
        for b in range(0, a + 1):
            if (a, b) in skip:
                continue
            items.append(math_prompt(a, "-", b))
    assert len(items) == 50, len(items)
    assert all(p in items for p in existing)
    return arrange(items, key=lambda p: (int(p[0].split()[0]), -int(p[1])))


def pick_math(existing_pairs, op, total, gen, score, difficulty):
    items = [math_prompt(a, op, b) for a, b in existing_pairs]
    seen = {p for p, _ in items}
    unordered = {tuple(sorted((a, b))) for a, b in existing_pairs}
    candidates = []
    for a, b in gen():
        p = math_prompt(a, op, b)
        if p[0] in seen:
            continue
        if op == "+" and tuple(sorted((a, b))) in unordered:
            continue  # no commutative duplicates in add2
        candidates.append((score(a, b), a, b))
    # Stratify by difficulty so sums/minuends spread across the segment,
    # with a small penalty for reusing the same operand repeatedly.
    operand_use = {}
    for a, b in existing_pairs:
        operand_use[a] = operand_use.get(a, 0) + 1
        operand_use[b] = operand_use.get(b, 0) + 1
    need = total - len(items)
    diffs = sorted(difficulty(a, b) for _, a, b in candidates)
    targets = [diffs[min(len(diffs) - 1, int((i + 0.5) * len(diffs) / need))] for i in range(need)]
    for target in targets:
        best = None
        for base, a, b in candidates:
            p = math_prompt(a, op, b)
            if p[0] in seen:
                continue
            if op == "+" and tuple(sorted((a, b))) in unordered:
                continue
            cost = abs(difficulty(a, b) - target) * 2 + base + 1.5 * (operand_use.get(a, 0) + operand_use.get(b, 0))
            if best is None or cost < best[0]:
                best = (cost, a, b)
        if best is None:
            break
        _, a, b = best
        p = math_prompt(a, op, b)
        items.append(p)
        seen.add(p[0])
        unordered.add(tuple(sorted((a, b))))
        operand_use[a] = operand_use.get(a, 0) + 1
        operand_use[b] = operand_use.get(b, 0) + 1
    assert len(items) == total, len(items)
    return items


def add2():
    existing = [(12, 15), (23, 14), (30, 25), (41, 18), (52, 27),
                (11, 19), (64, 13), (28, 36), (45, 22), (70, 16)]

    def gen():
        for a in range(11, 90):
            for b in range(11, 90):
                if a + b <= 99:
                    yield a, b

    def score(a, b):
        carry = 1 if (a % 10) + (b % 10) >= 10 else 0
        round_penalty = (a % 10 == 0) + (b % 10 == 0)
        return round_penalty * 3 + abs(carry - 0.5)
    items = pick_math(existing, "+", 50, gen, score, difficulty=lambda a, b: a + b)
    return arrange(items, key=lambda p: int(p[1]) + (10 if (int(p[0].split()[0]) % 10) + (int(p[0].split()[2]) % 10) >= 10 else 0))


def sub2():
    existing = [(35, 12), (48, 23), (60, 15), (77, 34), (90, 41),
                (56, 28), (83, 19), (42, 17), (69, 25), (51, 30)]

    def gen():
        for a in range(11, 100):
            for b in range(11, 100):
                if a - b >= 5:
                    yield a, b

    def score(a, b):
        borrow = 1 if (a % 10) < (b % 10) else 0
        round_penalty = (a % 10 == 0) + (b % 10 == 0)
        return round_penalty * 3 + abs(borrow - 0.5)
    items = pick_math(existing, "-", 50, gen, score, difficulty=lambda a, b: a)
    return arrange(items, key=lambda p: int(p[0].split()[0]) + (10 if (int(p[0].split()[0]) % 10) < (int(p[0].split()[2]) % 10) else 0))


def mul():
    existing = [(2, 3), (3, 3), (4, 2), (5, 2), (3, 4), (6, 2), (4, 4), (5, 3),
                (7, 2), (8, 2), (3, 5), (6, 3), (4, 5), (7, 3), (8, 3), (9, 2),
                (5, 5), (6, 4), (7, 4), (9, 3)]
    items = [math_prompt(a, "×", b) for a, b in existing]
    seen = {p for p, _ in items}
    # All ordered 2-10 table facts (81), then the smallest 11/12 facts
    # (product <= 100, one direction each), then 4 small reverses = 100.
    # This minimises 11/12 exposure (19 prompts) without products > 100.
    for a in range(2, 11):
        for b in range(2, 11):
            p = math_prompt(a, "×", b)
            if p[0] not in seen:
                items.append(p)
                seen.add(p[0])
    for a, b in [(11, 2), (12, 2), (11, 3), (12, 3), (11, 4), (12, 4),
                 (11, 5), (12, 5), (11, 6), (12, 6), (11, 7), (12, 7),
                 (11, 8), (12, 8), (11, 9),
                 (2, 11), (2, 12), (3, 11), (3, 12)]:
        p = math_prompt(a, "×", b)
        assert p[0] not in seen
        items.append(p)
        seen.add(p[0])
    assert len(items) == 100, len(items)
    return arrange(items, key=lambda p: int(p[1]) + max(int(p[0].split()[0]), int(p[0].split()[2])) / 100, reverse_of=rev_mul)


def main():
    old_rows = list(csv.DictReader(open(OLD_TSV), delimiter="\t"))
    stage_bg = {int(r["level"]): (r["bg_src"], r["crop_x"], r["flip"], r["tint"]) for r in old_rows}
    enemies = ["Bug", "Mouse", "Fox Cub"]

    three = take(THREE_EXISTING, THREE_NEW, 100)
    # Keep level 1 exactly as v0.9.24 (cat dog sun bug hat), then the rest
    # in curated difficulty order with remaining existing words early.
    first5 = THREE_EXISTING[:5]
    rest = [w for w in three if w not in first5]
    rng.shuffle(rest)
    three_ordered = first5 + rest
    four = take(FOUR_EXISTING, FOUR_NEW, 50)
    rng.shuffle(four)
    phrases = take(PHRASE_EXISTING, PHRASE_NEW, 50)
    # Phrases: existing first (levels 91-92), then shuffled new phrases.
    new_phrases = [p for p in phrases if p not in PHRASE_EXISTING]
    rng.shuffle(new_phrases)
    phrases_ordered = PHRASE_EXISTING + new_phrases

    segments = [
        (1, "word", [(w, w) for w in three_ordered]),
        (21, "add1", add1()),
        (31, "sub1", sub1()),
        (41, "add2", add2()),
        (51, "sub2", sub2()),
        (61, "mul", mul()),
        (81, "word", [(w, w) for w in four]),
        (91, "word", [(p, p) for p in phrases_ordered]),
    ]

    rows = []
    for start_level, kind, prompts in segments:
        for i, (prompt, answer) in enumerate(prompts):
            level = start_level + i // 5
            slot = i % 5 + 1
            bg_src, crop_x, flip, tint = stage_bg[level]
            rows.append({
                "level": level, "slot": slot, "prompt": prompt, "answer": answer,
                "kind": kind, "enemy": enemies[(level + slot) % 3],
                "bg_src": bg_src, "crop_x": crop_x, "flip": flip, "tint": tint,
            })
    rows.sort(key=lambda r: (r["level"], r["slot"]))
    assert len(rows) == 500
    assert len({r["prompt"] for r in rows}) == 500, "prompts must be unique"

    fields = ["level", "slot", "prompt", "answer", "kind", "enemy", "bg_src", "crop_x", "flip", "tint"]
    with open(OUT_TSV, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, delimiter="\t", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    tsv_text = OUT_TSV.read_text()
    OUT_JS.write_text("window.LEVELS_TSV = " + json.dumps(tsv_text) + ";\n")
    print(f"wrote {OUT_TSV} ({len(rows)} prompts) and {OUT_JS}")


if __name__ == "__main__":
    main()
