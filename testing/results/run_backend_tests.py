import json
import subprocess
from pathlib import Path

ROOT = Path(r"D:\Project\Testnexa AI")
BACKEND = ROOT / "backend"
pkg = json.loads((BACKEND / "package.json").read_text(encoding="utf-8"))
test_cmd = pkg["scripts"]["test"]
# Extract test file paths
files = [tok for tok in test_cmd.split() if tok.startswith("tests/")]

out_lines = []
summary = []

for tf in files:
    out_lines.append(f"\n{'='*70}\nFILE: {tf}\n{'='*70}")
    try:
        proc = subprocess.run(
            ["node", "--test", tf],
            cwd=BACKEND,
            capture_output=True,
            text=True,
            timeout=45,
        )
        stdout = proc.stdout or ""
        stderr = proc.stderr or ""
        out_lines.append(stdout)
        if stderr:
            out_lines.append("[STDERR]\n" + stderr)
        # Parse TAP summary
        tests = pass_c = fail_c = skip_c = 0
        for line in stdout.splitlines():
            if line.startswith("# tests "):
                tests = int(line.split()[-1])
            elif line.startswith("# pass "):
                pass_c = int(line.split()[-1])
            elif line.startswith("# fail "):
                fail_c = int(line.split()[-1])
            elif line.startswith("# skipped "):
                skip_c = int(line.split()[-1])
        status = "PASS" if proc.returncode == 0 else "FAIL"
        summary.append((tf, status, proc.returncode, tests, pass_c, fail_c, skip_c))
        print(f"{status:7} | {tf:48} | rc={proc.returncode} tests={tests} pass={pass_c} fail={fail_c} skip={skip_c}")
    except subprocess.TimeoutExpired as e:
        out_lines.append(f"[TIMEOUT after 45s]\n{(e.stdout or b'').decode('utf-8', 'replace') if isinstance(e.stdout, bytes) else (e.stdout or '')}")
        summary.append((tf, "TIMEOUT", -1, 0, 0, 0, 0))
        print(f"TIMEOUT | {tf}")

report = ["# Backend Test Suite Execution\n", "| File | Status | Exit | Tests | Pass | Fail | Skipped |", "|---|---|---:|---:|---:|---:|---:|"]
for tf, st, rc, t, p, f, s in summary:
    report.append(f"| `{tf}` | {st} | {rc} | {t} | {p} | {f} | {s} |")

(ROOT / "testing/results/backend-test-summary.md").write_text("\n".join(report), encoding="utf-8")
(ROOT / "testing/results/backend-test.txt").write_text("\n".join(out_lines), encoding="utf-8")
print("Done. Wrote backend-test-summary.md and backend-test.txt")
