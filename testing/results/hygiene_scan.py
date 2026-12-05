import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(r"D:\Project\Testnexa AI")
OUT = ROOT / "testing" / "results" / "hygiene-audit-summary.txt"

lines = []
def log(msg=""):
    lines.append(msg)

# 1. npm audit summary
log("=== 1. NPM AUDIT HIGH/CRITICAL VULNERABILITIES ===")
for fname in ["testing/results/frontend-audit.json", "testing/results/backend-audit.json"]:
    p = ROOT / fname
    d = json.loads(p.read_text(encoding="utf-16", errors="replace"))
    vulns = d.get("vulnerabilities", {})
    meta = d.get("metadata", {}).get("vulnerabilities", {})
    log(f"\n[{fname}] summary: {meta}")
    for pkg, info in sorted(vulns.items()):
        sev = info.get("severity", "")
        if sev in ("high", "critical"):
            via = [v.get("title") if isinstance(v, dict) else str(v) for v in info.get("via", [])]
            log(f"  - {sev.upper()} | {pkg} | via={via[:3]} | fixAvailable={info.get('fixAvailable')}")

# 2. Lint summary
log("\n=== 2. ESLINT SUMMARY ===")
lint_txt = (ROOT / "testing/results/frontend-lint.txt").read_text(encoding="utf-16", errors="replace")
lint_files = {}
cur_file = None
for line in lint_txt.splitlines():
    if line.startswith("D:\\Project\\Testnexa AI\\"):
        cur_file = line.replace("D:\\Project\\Testnexa AI\\", "")
        lint_files[cur_file] = 0
    elif cur_file and (" error " in line or " warning " in line):
        lint_files[cur_file] += 1
log(f"Files with lint issues: {len(lint_files)}")
for f, c in sorted(lint_files.items()):
    log(f"  - {f}: {c} issues")

# 3. Tracked debug / data / artifact files
log("\n=== 3. TRACKED DEBUG / DATA / REPORT FILES IN GIT ===")
tracked = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True).splitlines()
suspicious_patterns = [
    r"db_output", r"debug", r"final_absolute", r"last_ai_raw", r"brute-force",
    r"\.ps1$", r"test-accuracy", r"test-openai", r"test-persona",
    r"Testnexa_AI_Final_Report", r"admin_screenshots/", r"^ag\.html$", r"^fetch_test\.html$",
    r"^main\.js$", r"^styles\.css$", r"replace-branding"
]
for f in tracked:
    if any(re.search(pat, f, re.I) for pat in suspicious_patterns):
        log(f"  - TRACKED: {f}")

# 4. Forbidden strings in frontend/ and content/
log("\n=== 4. FORBIDDEN STRINGS CHECK ===")
forbidden = [
    ("All Quiet", False),
    ("Steady Quality", False),
    ("Save draft", False),
    ("Not saved yet", False),
    ("restore previous sessions", False),
    ("Architecture Ready", False),
    ("Live Run Failures", False),
    ("saved to workspace history automatically", False),
    ("TestNexa", True),
    ("TESTNEXA AI", True),
    ("Application", True),
]
scan_dirs = [ROOT / "frontend", ROOT / "content", ROOT / "index.html"]
exts = {".js", ".jsx", ".ts", ".tsx", ".css", ".md", ".json", ".html"}

def iter_files(paths):
    for p in paths:
        if p.is_file():
            yield p
        elif p.is_dir():
            for dp, _, fns in os.walk(p):
                if "node_modules" in dp or "dist" in dp:
                    continue
                for fn in fns:
                    fp = Path(dp) / fn
                    if fp.suffix.lower() in exts:
                        yield fp

for term, case_sens in forbidden:
    hits = []
    flags = 0 if case_sens else re.I
    pat = re.compile(re.escape(term), flags)
    for fp in iter_files(scan_dirs):
        try:
            txt = fp.read_text(encoding="utf-8", errors="replace")
        except Exception:
            continue
        for idx, l in enumerate(txt.splitlines(), 1):
            if pat.search(l):
                rel = fp.relative_to(ROOT).as_posix()
                hits.append(f"{rel}:{idx}: {l.strip()[:120]}")
    log(f"\nString '{term}' (case_sensitive={case_sens}): {len(hits)} hits")
    for h in hits[:25]:
        log(f"  {h}")
    if len(hits) > 25:
        log(f"  ... and {len(hits)-25} more")

# 5. Hardcoded colors outside B&W theme in frontend/
log("\n=== 5. NON-MONOCHROME COLOR CHECK IN FRONTEND ===")
color_hits = []
hex_pat = re.compile(r"#([0-9a-fA-F]{3,8})\b")
rgb_pat = re.compile(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)")
tw_pat = re.compile(r"\b(?:bg|text|border|ring|from|to|via)-(?:red|green|blue|amber|yellow|cyan|purple|emerald|teal|indigo|violet|rose|pink|orange|lime|sky)-\d+")
kw_pat = re.compile(r"#00D4AA|teal|emerald|indigo|violet", re.I)

def is_grayscale_hex(h):
    h = h.lower()
    if len(h) == 3:
        return h[0] == h[1] == h[2]
    if len(h) == 4:
        return h[0] == h[1] == h[2]
    if len(h) in (6, 8):
        return h[0:2] == h[2:4] == h[4:6]
    return False

for fp in iter_files([ROOT / "frontend"]):
    if fp.suffix.lower() not in {".js", ".jsx", ".css"}:
        continue
    rel = fp.relative_to(ROOT).as_posix()
    txt = fp.read_text(encoding="utf-8", errors="replace")
    for idx, l in enumerate(txt.splitlines(), 1):
        # Skip comments
        st = l.strip()
        if st.startswith("//") or st.startswith("/*") or st.startswith("*"):
            continue
        found = []
        for m in hex_pat.finditer(l):
            if not is_grayscale_hex(m.group(1)):
                found.append(f"#{m.group(1)}")
        for m in rgb_pat.finditer(l):
            r, g, b = int(m.group(1)), int(m.group(2)), int(m.group(3))
            if not (r == g == b):
                found.append(f"rgb({r},{g},{b})")
        for m in tw_pat.finditer(l):
            found.append(m.group(0))
        for m in kw_pat.finditer(l):
            found.append(m.group(0))
        if found:
            color_hits.append(f"{rel}:{idx}: {found} | {st[:100]}")

log(f"Total lines with non-B&W colors: {len(color_hits)}")
for h in color_hits[:80]:
    log(f"  {h}")
if len(color_hits) > 80:
    log(f"  ... and {len(color_hits)-80} more")

# 6. Storage writes in frontend/
log("\n=== 6. LOCALSTORAGE / SESSIONSTORAGE / INDEXEDDB IN FRONTEND ===")
stor_pat = re.compile(r"(localStorage|sessionStorage|indexedDB)\s*\.\s*(setItem|getItem|removeItem|clear|open)")
stor_hits = []
for fp in iter_files([ROOT / "frontend"]):
    rel = fp.relative_to(ROOT).as_posix()
    txt = fp.read_text(encoding="utf-8", errors="replace")
    for idx, l in enumerate(txt.splitlines(), 1):
        if stor_pat.search(l):
            stor_hits.append(f"{rel}:{idx}: {l.strip()[:120]}")
log(f"Total storage references: {len(stor_hits)}")
for h in stor_hits:
    log(f"  {h}")

# 7. Sensitive logging in backend/src
log("\n=== 7. SENSITIVE LOGGING IN BACKEND/SRC ===")
log_pat = re.compile(r"(console\.(log|info|warn|error|debug)|logger\.(info|warn|error|debug))\s*\(")
sens_pat = re.compile(r"req\.body|token|password|secret|requirement|prompt|rawBody|apiKey", re.I)
log_hits = []
for fp in iter_files([ROOT / "backend" / "src"]):
    rel = fp.relative_to(ROOT).as_posix()
    txt = fp.read_text(encoding="utf-8", errors="replace")
    for idx, l in enumerate(txt.splitlines(), 1):
        if log_pat.search(l) and sens_pat.search(l):
            log_hits.append(f"{rel}:{idx}: {l.strip()[:120]}")
log(f"Potential sensitive log calls: {len(log_hits)}")
for h in log_hits:
    log(f"  {h}")

OUT.write_text("\n".join(lines), encoding="utf-8")
print(f"Wrote {len(lines)} lines to {OUT}")
