import zipfile
from pathlib import Path

td = Path(r"D:\Project\Testnexa AI\testing\test-data")

base_sentence = "Users authenticate via email and password, receive a short-lived JWT, and review generated test cases. "
def make_len(n):
    return (base_sentence * ((n // len(base_sentence)) + 2))[:n]

(td / "req-2000.txt").write_text(make_len(2000), encoding="utf-8")
(td / "req-3000.txt").write_text(make_len(3000), encoding="utf-8")
(td / "req-3001.txt").write_text(make_len(3001), encoding="utf-8")
(td / "invalid-upload.exe").write_bytes(b"MZ-NOT-A-REAL-BINARY-TEST-FILE")
(td / "oversized-upload.txt").write_text("A" * (6 * 1024 * 1024), encoding="utf-8")

docx_path = td / "sample-requirements.docx"
with zipfile.ZipFile(docx_path, "w") as z:
    z.writestr(
        "[Content_Types].xml",
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        "</Types>",
    )
    z.writestr(
        "_rels/.rels",
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
        "</Relationships>",
    )
    z.writestr(
        "word/document.xml",
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body><w:p><w:r><w:t>"
        "Payment Gateway Integration: Users can pay by card or wallet with 3DS verification and automatic retry on transient 502 errors."
        "</w:t></w:r></w:p></w:body></w:document>",
    )

pdf_bytes = (
    b"%PDF-1.4\n"
    b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
    b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
    b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
    b"4 0 obj << /Length 101 >> stream\n"
    b"BT /F1 12 Tf 72 720 Td (Subscription Billing: Users can upgrade plans and download invoices as PDF.) Tj ET\n"
    b"endstream endobj\n"
    b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
    b"xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000392 00000 n \n"
    b"trailer << /Size 6 /Root 1 0 R >>\nstartxref\n460\n%%EOF\n"
)
(td / "sample-requirements.pdf").write_bytes(pdf_bytes)
print("Generated boundary, DOCX, PDF, and negative upload files.")
