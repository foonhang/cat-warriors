#!/usr/bin/env python3
"""v0.9.28: remix English word lengths (long+short every level).
Maths, mixing, grouping, enemies, backgrounds unchanged. 500 unique kept;
timer_sec recomputed 4 + letters x2 (phrases 18/24 + letters)."""
import csv, json, random
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
rows = list(csv.DictReader(open(ROOT/"prompts_500.tsv"), delimiter="\t", lineterminator="\n"))
fields = list(rows[0].keys())

EXTRA = {
 4: "wolf bear lion frog duck fish bird tree leaf rain snow wind star moon cake milk rice soup book ball kite bike drum bell door room home park shop town road boat ship train goat crab seal".split(),
 5: "tiger zebra panda horse sheep mouse house water bread lemon melon grape peach mango berry apple happy sunny rainy windy snowy stone river beach ocean shell pearl coral sandy rocky muddy puddle table chair clock watch phone light night dream smile laugh dance sing candy honey sugar flour pizza pasta salad carrot potato tomato banana camel hippo rhino koala otter puppy bunny chick".split(),
 6: "banana orange monkey rabbit kitten turtle spider donkey turkey purple silver golden winter summer garden flower forest candle pencil school friend family mother father sister window cousin picnic basket soccer tennis castle bridge island jungle desert meadow yellow monkey donkey turkey kitten rabbit turtle spider".split(),
 7: "giraffe dolphin penguin rainbow octopus peacock ostrich hamster leopard cheetah gorilla buffalo pelican sparrow pigeon chicken rooster kitchen bedroom morning evening holiday birthday teacher student library".split(),
 8: "birthday elephant kangaroo dinosaur butterfly crocodile pineapple strawberry chocolate sandwich umbrella backpack notebook treasure mountain sunshine seahorse airplane hospital computer calendar december november october".split(),
}
# fix lengths (train=5 etc.) - filter by actual length below
pools = {}
for r in rows:
    if r["kind"] == "word":
        a = r["answer"]
        pools.setdefault("p" if " " in a else len(a), []).append(a)
for L, words in EXTRA.items():
    for w in words:
        pools.setdefault(len(w), []).append(w)
rng = random.Random(928)
for L in pools:
    pools[L] = list(dict.fromkeys(pools[L]))
    rng.shuffle(pools[L])

def pattern(lv):
    if lv <= 5: return [3, 4]
    if lv <= 15: return [3, 4, 5]
    if lv <= 30: return [4, 5, 3, 5, 4, 6]
    if lv <= 50: return [4, 5, 6, 7, 5]
    if lv <= 70: return [5, 6, 4, 7, 8, 6]
    if lv <= 90: return [5, 6, 7, 8, "p"]
    return ["p", 5, 6, 7, 6]

used = set()
per_level = {}
for r in rows:
    if r["kind"] != "word":
        continue
    lv, slot = int(r["level"]), int(r["slot"])
    if r["rapid"] == "1":
        L = [3, 4, 3][slot - 2] if lv <= 23 else [4, 5, 4][slot - 2]
    else:
        idx = per_level.get(lv, 0); per_level[lv] = idx + 1
        pat = pattern(lv); L = pat[(idx + lv) % len(pat)]
    word = next(w for w in pools[L] if w not in used)
    used.add(word)
    r["prompt"] = word; r["answer"] = word
    if r["rapid"] == "1":
        r["timer_sec"] = str(6 if lv <= 23 else 7 if lv <= 53 else 8)
    elif " " in word:
        letters = len(word.replace(" ", ""))
        r["timer_sec"] = str((18 if word.count(" ") == 1 else 24) + letters)
    else:
        r["timer_sec"] = str(4 + len(word) * 2)

assert len({r["prompt"] for r in rows}) == 500
with open(ROOT/"prompts_500.tsv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fields, delimiter="\t", lineterminator="\n"); w.writeheader(); w.writerows(rows)
tsv = (ROOT/"prompts_500.tsv").read_text()
(ROOT/"levels_data.js").write_text("window.LEVELS_TSV = " + json.dumps(tsv) + ";\n")
print("remixed word lengths, 500 unique")
