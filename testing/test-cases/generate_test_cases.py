import csv
import json
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from catalog_part1 import CASES_PART1
from catalog_part2 import CASES_PART2

ROOT = Path(r"D:\Project\Testnexa AI\testing\test-cases")
RESULTS_JSON = ROOT / "execution_results.json"

COLUMNS = [
    "ID",
    "Area",
    "Page/Feature",
    "Title",
    "Type",
    "Priority",
    "Preconditions",
    "Test data",
    "Steps",
    "Expected result",
    "Actual result",
    "Status",
    "Bug ID",
    "Automated",
    "Last run date",
    "Tester",
]

ALL_CASES = CASES_PART1 + CASES_PART2


def build():
    results_map = {}
    if RESULTS_JSON.exists():
        results_map = json.loads(RESULTS_JSON.read_text(encoding="utf-8"))

    rows = []
    for item in ALL_CASES:
        tc_id, area, page, title, ttype, prio, pre, data, steps, exp, auto = item
        res = results_map.get(tc_id, {})
        rows.append({
            "ID": tc_id,
            "Area": area,
            "Page/Feature": page,
            "Title": title,
            "Type": ttype,
            "Priority": prio,
            "Preconditions": pre,
            "Test data": data,
            "Steps": steps,
            "Expected result": exp,
            "Actual result": res.get("actual", ""),
            "Status": res.get("status", "Not run"),
            "Bug ID": res.get("bugId", ""),
            "Automated": res.get("automated", auto),
            "Last run date": res.get("date", ""),
            "Tester": res.get("tester", "Senior QA / SDET"),
        })

    # 1. Write CSV
    csv_path = ROOT / "test-cases.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=COLUMNS)
        writer.writeheader()
        writer.writerows(rows)

    # 2. Write Markdown
    md_lines = [
        "# Testnexa AI — Master Test Case Catalog",
        "",
        f"Total test cases: **{len(rows)}** across **{len(dict.fromkeys(r['Area'] for r in rows))}** areas.",
        "",
    ]
    areas = list(dict.fromkeys(r["Area"] for r in rows))
    for area in areas:
        area_rows = [r for r in rows if r["Area"] == area]
        md_lines.append(f"## {area} ({len(area_rows)} cases)")
        md_lines.append("")
        md_lines.append("| ID | Title | Type | Priority | Status | Bug ID | Automated |")
        md_lines.append("|---|---|---|---|---|---|---|")
        for r in area_rows:
            md_lines.append(
                f"| {r['ID']} | {r['Title'].replace('|', '/')} | {r['Type']} | {r['Priority']} | {r['Status']} | {r['Bug ID'] or '-'} | {r['Automated']} |"
            )
        md_lines.append("")
        for r in area_rows:
            md_lines.append(f"### {r['ID']}: {r['Title']}")
            md_lines.append(f"- **Page/Feature**: `{r['Page/Feature']}` | **Type**: {r['Type']} | **Priority**: {r['Priority']} | **Status**: {r['Status']}" + (f" | **Bug**: `{r['Bug ID']}`" if r["Bug ID"] else ""))
            md_lines.append(f"- **Preconditions**: {r['Preconditions']}")
            md_lines.append(f"- **Test data**: {r['Test data']}")
            md_lines.append("- **Steps**:")
            for s in r["Steps"].splitlines():
                md_lines.append(f"  {s}")
            md_lines.append(f"- **Expected**: {r['Expected result']}")
            if r["Actual result"]:
                md_lines.append(f"- **Actual**: {r['Actual result']}")
            md_lines.append("")

    (ROOT / "test-cases.md").write_text("\n".join(md_lines), encoding="utf-8")

    # 3. Write XLSX (Summary sheet + one sheet per area)
    wb = Workbook()
    ws_sum = wb.active
    ws_sum.title = "Summary"

    header_fill = PatternFill("solid", fgColor="111111")
    header_font = Font(bold=True, color="FFFFFF", size=11)
    sub_fill = PatternFill("solid", fgColor="EAEAEA")
    bold_font = Font(bold=True, size=10)
    cell_font = Font(size=10)
    thin = Side(style="thin", color="CCCCCC")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    status_fills = {
        "Pass": PatternFill("solid", fgColor="E8E8E8"),
        "Fail": PatternFill("solid", fgColor="222222"),
        "Blocked": PatternFill("solid", fgColor="D0D0D0"),
        "Not run": PatternFill("solid", fgColor="FFFFFF"),
        "N/A": PatternFill("solid", fgColor="F5F5F5"),
    }
    status_fonts = {
        "Fail": Font(bold=True, color="FFFFFF", size=10),
    }

    sum_headers = ["Area", "Total Cases", "Pass", "Fail", "Blocked", "Not Run", "N/A", "Pass Rate (%)", "Distinct Bugs"]
    ws_sum.append(sum_headers)
    for col_idx in range(1, len(sum_headers) + 1):
        c = ws_sum.cell(row=1, column=col_idx)
        c.fill = header_fill
        c.font = header_font
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = border

    all_bugs_global = set()
    for r_idx, area in enumerate(areas, start=2):
        ar = [r for r in rows if r["Area"] == area]
        total = len(ar)
        p_cnt = sum(1 for r in ar if r["Status"] == "Pass")
        f_cnt = sum(1 for r in ar if r["Status"] == "Fail")
        b_cnt = sum(1 for r in ar if r["Status"] == "Blocked")
        n_cnt = sum(1 for r in ar if r["Status"] == "Not run")
        na_cnt = sum(1 for r in ar if r["Status"] == "N/A")
        exec_cnt = p_cnt + f_cnt
        rate = round((p_cnt / exec_cnt) * 100, 1) if exec_cnt > 0 else 0.0
        bugs = set()
        for r in ar:
            if r["Bug ID"]:
                for bid in [x.strip() for x in r["Bug ID"].split(",") if x.strip()]:
                    bugs.add(bid)
                    all_bugs_global.add(bid)
        ws_sum.append([area, total, p_cnt, f_cnt, b_cnt, n_cnt, na_cnt, rate, ", ".join(sorted(bugs)) or "-"])
        for col_idx in range(1, len(sum_headers) + 1):
            c = ws_sum.cell(row=r_idx, column=col_idx)
            c.font = bold_font if col_idx == 1 else cell_font
            c.border = border
            c.alignment = Alignment(horizontal="left" if col_idx in (1, 9) else "center", vertical="center")

    tot_row = len(areas) + 2
    p_all = sum(1 for r in rows if r["Status"] == "Pass")
    f_all = sum(1 for r in rows if r["Status"] == "Fail")
    b_all = sum(1 for r in rows if r["Status"] == "Blocked")
    n_all = sum(1 for r in rows if r["Status"] == "Not run")
    na_all = sum(1 for r in rows if r["Status"] == "N/A")
    exec_all = p_all + f_all
    rate_all = round((p_all / exec_all) * 100, 1) if exec_all > 0 else 0.0
    ws_sum.append(["TOTAL", len(rows), p_all, f_all, b_all, n_all, na_all, rate_all, f"{len(all_bugs_global)} unique bugs"])
    for col_idx in range(1, len(sum_headers) + 1):
        c = ws_sum.cell(row=tot_row, column=col_idx)
        c.fill = sub_fill
        c.font = bold_font
        c.border = border
        c.alignment = Alignment(horizontal="left" if col_idx in (1, 9) else "center", vertical="center")

    sum_widths = [14, 14, 10, 10, 10, 10, 10, 15, 34]
    for idx, w in enumerate(sum_widths, 1):
        ws_sum.column_dimensions[get_column_letter(idx)].width = w
    ws_sum.freeze_panes = "A2"

    col_widths = [15, 10, 22, 42, 14, 9, 26, 28, 44, 42, 42, 10, 14, 34, 14, 18]
    for area in areas:
        ws = wb.create_sheet(title=area)
        ws.append(COLUMNS)
        for col_idx in range(1, len(COLUMNS) + 1):
            c = ws.cell(row=1, column=col_idx)
            c.fill = header_fill
            c.font = header_font
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            c.border = border
        ws.row_dimensions[1].height = 24

        area_rows = [r for r in rows if r["Area"] == area]
        for r_idx, r in enumerate(area_rows, start=2):
            ws.append([r[col] for col in COLUMNS])
            for col_idx, col_name in enumerate(COLUMNS, 1):
                c = ws.cell(row=r_idx, column=col_idx)
                c.font = status_fonts.get(r["Status"], cell_font) if col_name == "Status" else cell_font
                if col_name == "Status" and r["Status"] in status_fills:
                    c.fill = status_fills[r["Status"]]
                c.alignment = Alignment(
                    horizontal="center" if col_name in ("ID", "Area", "Priority", "Status", "Last run date") else "left",
                    vertical="top",
                    wrap_text=True,
                )
                c.border = border
        for idx, w in enumerate(col_widths, 1):
            ws.column_dimensions[get_column_letter(idx)].width = w
        ws.freeze_panes = "B2"
        ws.auto_filter.ref = f"A1:{get_column_letter(len(COLUMNS))}{len(area_rows) + 1}"

    wb.save(ROOT / "test-cases.xlsx")
    print(f"Generated {len(rows)} test cases across {len(areas)} areas -> CSV, XLSX, MD.")


if __name__ == "__main__":
    build()
