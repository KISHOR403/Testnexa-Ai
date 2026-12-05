import csv
import shutil
from pathlib import Path
from bugs_data import BUGS

ROOT = Path(r"D:\Project\Testnexa AI")
BUG_DIR = ROOT / "testing" / "bug-reports"

CSV_COLS = [
    "ID", "Title", "Area", "Page URL", "Severity", "Priority", "Status", "Type",
    "Environment", "Preconditions", "Steps to reproduce", "Expected", "Actual",
    "Evidence", "Frequency", "Suspected cause", "Regression of",
    "Related test case IDs", "Suggested fix", "Reported date"
]

SEV_ORDER = {"S1": 1, "S2": 2, "S3": 3, "S4": 4}
SEV_LABELS = {
    "S1": "S1 Blocker",
    "S2": "S2 Major",
    "S3": "S3 Minor",
    "S4": "S4 Trivial",
}


def build():
    sorted_bugs = sorted(BUGS, key=lambda b: (SEV_ORDER.get(b["Severity"], 9), b["ID"]))

    # 1. Write bugs.csv
    with (BUG_DIR / "bugs.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=CSV_COLS)
        w.writeheader()
        for b in sorted_bugs:
            w.writerow({k: b.get(k, "") for k in CSV_COLS})

    # 2. Write per-bug folders BUG-XXX/report.md + evidence copies
    for b in sorted_bugs:
        bdir = BUG_DIR / b["ID"]
        bdir.mkdir(parents=True, exist_ok=True)
        for src_rel, dst_name in b.get("copy_evidence", []):
            src = ROOT / src_rel
            if src.exists():
                shutil.copy2(src, bdir / dst_name)

        report_md = [
            f"# {b['ID']}: {b['Title']}",
            "",
            f"- **Severity**: {SEV_LABELS.get(b['Severity'], b['Severity'])} | **Priority**: {b['Priority']} | **Status**: {b['Status']} | **Type**: {b['Type']}",
            f"- **Area**: {b['Area']} | **Page URL**: `{b['Page URL']}`",
            f"- **Frequency**: {b['Frequency']} | **Reported date**: {b['Reported date']}",
            f"- **Environment**: {b['Environment']}",
            f"- **Regression of**: {b['Regression of']}",
            f"- **Related test case IDs**: {b['Related test case IDs']}",
            "",
            "## Preconditions",
            b["Preconditions"],
            "",
            "## Steps to Reproduce",
            b["Steps to reproduce"],
            "",
            "## Expected Result",
            b["Expected"],
            "",
            "## Actual Result",
            b["Actual"],
            "",
            "## Evidence",
            f"- `{b['Evidence']}`",
            "",
            "## Suspected Cause",
            b["Suspected cause"],
            "",
            "## Suggested Fix",
            b["Suggested fix"],
            "",
        ]
        (bdir / "report.md").write_text("\n".join(report_md), encoding="utf-8")

    # 3. Write master BUG-REPORT.md (Summary counts by severity & area, table, then full reports)
    sev_counts = {s: sum(1 for b in sorted_bugs if b["Severity"] == s) for s in ["S1", "S2", "S3", "S4"]}
    area_counts = {}
    for b in sorted_bugs:
        area_counts[b["Area"]] = area_counts.get(b["Area"], 0) + 1

    lines = [
        "# Testnexa AI — Defect Report (QA / SDET End-to-End Audit)",
        "",
        f"- **Commit SHA**: `081885c1cd42e54057794a6bd978d16b8313e795`",
        f"- **Reported Date**: `2026-12-06`",
        f"- **Total Bugs Logged**: **{len(sorted_bugs)}**",
        "",
        "## Summary by Severity",
        "",
        "| Severity | Count | Description |",
        "|---|---:|---|",
        f"| **S1 Blocker** | {sev_counts['S1']} | Data loss, security/privacy breach, crash, or wrong numbers shown as fact |",
        f"| **S2 Major** | {sev_counts['S2']} | Core flow broken, false product claim, critical/serious a11y failure |",
        f"| **S3 Minor** | {sev_counts['S3']} | Visual defects, theme violations, clipped text, inconsistent labels |",
        f"| **S4 Trivial** | {sev_counts['S4']} | Typos, polish |",
        "",
        "## Summary by Area",
        "",
        "| Area | Bugs | IDs |",
        "|---|---:|---|",
    ]
    for area, cnt in sorted(area_counts.items()):
        ids = ", ".join(b["ID"] for b in sorted_bugs if b["Area"] == area)
        lines.append(f"| {area} | {cnt} | {ids} |")

    lines += [
        "",
        "## All Bugs Overview (Sorted S1 -> S3)",
        "",
        "| ID | Sev | Prio | Area | Type | Title |",
        "|---|---|---|---|---|---|",
    ]
    for b in sorted_bugs:
        lines.append(f"| [{b['ID']}](#{b['ID'].lower()}) | {b['Severity']} | {b['Priority']} | {b['Area']} | {b['Type']} | {b['Title'].replace('|', '/')} |")

    lines += ["", "---", "", "## Detailed Bug Reports", ""]
    for b in sorted_bugs:
        lines += [
            f"<a id=\"{b['ID'].lower()}\"></a>",
            f"### {b['ID']}: {b['Title']}",
            "",
            f"- **Severity**: {SEV_LABELS.get(b['Severity'], b['Severity'])} | **Priority**: {b['Priority']} | **Status**: {b['Status']} | **Type**: {b['Type']}",
            f"- **Area**: `{b['Area']}` | **Page URL**: `{b['Page URL']}` | **Frequency**: {b['Frequency']}",
            f"- **Environment**: {b['Environment']}",
            f"- **Preconditions**: {b['Preconditions']}",
            "- **Steps to reproduce**:",
            *[f"  {s}" for s in b["Steps to reproduce"].splitlines()],
            f"- **Expected**: {b['Expected']}",
            f"- **Actual**: {b['Actual']}",
            f"- **Evidence**: `{b['Evidence']}` ([folder](./{b['ID']}/report.md))",
            f"- **Suspected cause**: {b['Suspected cause']}",
            f"- **Regression of**: {b['Regression of']}",
            f"- **Related test case IDs**: {b['Related test case IDs']}",
            f"- **Suggested fix**: {b['Suggested fix']}",
            "",
        ]

    (BUG_DIR / "BUG-REPORT.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"Generated {len(sorted_bugs)} bugs in BUG-REPORT.md, bugs.csv, and BUG-XXX/ folders.")


if __name__ == "__main__":
    build()
