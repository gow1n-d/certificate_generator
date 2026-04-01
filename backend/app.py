"""
CertFlow - Certificate Generation & Email Automation Backend (Python/Flask)
"""

import os
import re
import json
import time
import logging
import zipfile
import smtplib
import threading
from io import BytesIO
from pathlib import Path
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.base import MIMEBase
from email import encoders
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Union

from flask import Flask, request, jsonify, send_file, send_from_directory  # type: ignore[import-untyped]
from flask_cors import CORS  # type: ignore[import-untyped]
from dotenv import load_dotenv  # type: ignore[import-untyped]

load_dotenv()

# ──────────────────────────────────────────────────
# App Setup
# ──────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
EXCEL_DIR = UPLOAD_DIR / "excel"
TEMPLATE_DIR = UPLOAD_DIR / "templates"
CERT_DIR = BASE_DIR / "certificates"
LOG_DIR = BASE_DIR / "logs"

for d in [EXCEL_DIR, TEMPLATE_DIR, CERT_DIR, LOG_DIR]:
    d.mkdir(parents=True, exist_ok=True)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler(LOG_DIR / "app.log"),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger(__name__)


# ──────────────────────────────────────────────────
# Typed State Classes
# ──────────────────────────────────────────────────
@dataclass
class ProgressState:
    """Typed progress tracker – eliminates mixed-type dict errors."""

    total: int = 0
    completed: int = 0
    failed: int = 0
    current: str = ""
    status: str = "idle"  # idle | processing | completed | error
    logs: List[Dict[str, Any]] = field(default_factory=list)
    results: List[Dict[str, Any]] = field(default_factory=list)

    def reset(self, total: int) -> None:
        self.total = total
        self.completed = 0
        self.failed = 0
        self.current = "Starting..."
        self.status = "processing"
        self.logs = []
        self.results = []

    def to_dict(self) -> Dict[str, Any]:
        return {
            "total": self.total,
            "completed": self.completed,
            "failed": self.failed,
            "current": self.current,
            "status": self.status,
            "logs": self.logs,
            "results": self.results,
        }


@dataclass
class AppState:
    """Typed application state."""

    excel_data: List[Dict[str, Any]] = field(default_factory=list)
    columns: List[str] = field(default_factory=list)
    template_path: str = ""
    template_type: str = ""
    field_mapping: Dict[str, str] = field(default_factory=dict)
    positions: Dict[str, Dict[str, float]] = field(default_factory=dict)
    font_sizes: Dict[str, int] = field(default_factory=dict)
    font_colors: Dict[str, str] = field(default_factory=dict)


state = AppState()
progress = ProgressState()
progress_lock = threading.Lock()


# ──────────────────────────────────────────────────
# Utility Functions
# ──────────────────────────────────────────────────

def is_valid_email(email: str) -> bool:
    """Basic email validation."""
    if not email or not isinstance(email, str):
        return False
    return bool(re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email.strip()))


def sanitize_filename(name: str) -> str:
    """Remove invalid filename characters."""
    return re.sub(r'[<>:"/\\|?*]', "_", str(name).strip())


def to_roman(n: Any) -> str:
    """Convert number to Roman numeral."""
    if n is None or n == "":
        return ""
    try:
        raw_num = float(n)
        num: int = int(raw_num)
        if num <= 0:
            return str(n)
        val: List[int] = [10, 9, 5, 4, 1]
        syb: List[str] = ["X", "IX", "V", "IV", "I"]
        roman_num: str = ""
        for i in range(len(val)):
            v: int = val[i]
            s: str = syb[i]
            while int(num) >= int(v):
                roman_num = str(roman_num) + str(s)
                num = int(num) - int(v)
        return str(roman_num)
    except (ValueError, TypeError):
        return str(n)


def map_fields(row: Dict[str, Any], mapping: Dict[str, str]) -> Dict[str, str]:
    """Map Excel row data using the field mapping configuration."""
    result: Dict[str, str] = {}
    for key, col in mapping.items():
        if col and col in row:
            raw = row[col]
            if raw is None:
                value = ""
            else:
                value = str(raw).strip()
            
            # Special handling for Year -> Roman
            if key.lower() == "year":
                value = to_roman(value)
                
            result[key] = value
        else:
            result[key] = ""
    return result


# ──────────────────────────────────────────────────
# Certificate Generation
# ──────────────────────────────────────────────────
def generate_certificate(
    mapped_data: Dict[str, str],
    template_path: str,
    positions: Dict[str, Dict[str, float]],
    font_sizes: Optional[Dict[str, int]] = None,
    font_colors: Optional[Dict[str, str]] = None,
) -> tuple[str, str]:
    """Generate a PDF certificate from a template with text overlaid."""
    from PIL import Image  # type: ignore[import-untyped]
    from reportlab.pdfgen import canvas as pdf_canvas  # type: ignore[import-untyped]
    from reportlab.lib.colors import HexColor  # type: ignore[import-untyped]
    from PyPDF2 import PdfReader, PdfWriter  # type: ignore[import-untyped]

    ext = Path(template_path).suffix.lower()
    name = mapped_data.get("name", "certificate")
    safe_name = sanitize_filename(name)
    output_filename = f"{safe_name}_Certificate.pdf"
    output_path = CERT_DIR / output_filename

    # Default configuration
    default_font_sizes = {
        "name": 22,
        "college": 18,
        "title1": 14,
        "title2": 14
    }
    fs = font_sizes if font_sizes else default_font_sizes

    default_font_colors = {
        "name": "#000000",
        "college": "#000000",
        "title1": "#000000",
        "title2": "#000000"
    }
    fc = font_colors if font_colors else default_font_colors

    default_positions = {
        "name": {"x": 50.0, "y": 58.0},
        "college": {"x": 50.0, "y": 51.0},
        "title1": {"x": 50.0, "y": 44.0},
        "title2": {"x": 50.0, "y": 37.0}
    }
    pos = positions if positions else default_positions

    if ext == ".pdf":
        # ── PDF Template ──
        reader = PdfReader(template_path)
        page = reader.pages[0]
        media_box = page.mediabox
        page_width = float(media_box.width)
        page_height = float(media_box.height)

        overlay_buf = BytesIO()
        c = pdf_canvas.Canvas(overlay_buf, pagesize=(page_width, page_height))

        # Iterate through ALL fields in mapped_data
        for fld, text in mapped_data.items():
            if not text or fld.lower() == "email":
                continue
                
            p = pos.get(fld, {"x": 50.0, "y": 50.0})
            x_pct = float(p.get("x", 50.0))
            y_pct = float(p.get("y", 50.0))

            x = (x_pct / 100.0) * page_width
            y = (y_pct / 100.0) * page_height

            font_size = int(fs.get(fld, 18))
            color = fc.get(fld, "#000000")

            try:
                c.setFillColor(HexColor(color))
            except Exception:
                c.setFillColor(HexColor("#000000"))

            # Use auto-shrinking Font Size for "neat and clean" look
            current_fs = font_size
            max_w = page_width * 0.8  # Max 80% width per line
            
            c.setFont("Helvetica-Bold", current_fs)
            while c.stringWidth(text, "Helvetica-Bold", current_fs) > max_w and current_fs > 6:
                current_fs -= 1
                c.setFont("Helvetica-Bold", current_fs)
            
            text_width = c.stringWidth(text, "Helvetica-Bold", current_fs)
            c.drawString(x - text_width / 2, y, text)

        c.save()
        overlay_buf.seek(0)
        overlay_reader = PdfReader(overlay_buf)
        writer = PdfWriter()
        page.merge_page(overlay_reader.pages[0])
        writer.add_page(page)

        for i in range(1, len(reader.pages)):
            writer.add_page(reader.pages[i])

        with open(output_path, "wb") as f:
            writer.write(f)

    else:
        # ── Image Template (PNG/JPG) ──
        img = Image.open(template_path)
        if img.mode != "RGB":
            img = img.convert("RGB")
        img_width: int = img.size[0]
        img_height: int = img.size[1]

        buf = BytesIO()
        c = pdf_canvas.Canvas(buf, pagesize=(img_width, img_height))
        c.drawImage(template_path, 0, 0, width=img_width, height=img_height)

        scale = min(img_width / 800.0, img_height / 600.0)

        for fld, text in mapped_data.items():
            if not text or fld.lower() == "email":
                continue
                
            p = pos.get(fld, {"x": 50.0, "y": 50.0})
            x_pct = float(p.get("x", 50.0))
            y_pct = float(p.get("y", 50.0))

            x = (x_pct / 100.0) * img_width
            y = (y_pct / 100.0) * img_height

            base_fs = int(fs.get(fld, 18))
            font_size = int(base_fs * scale)
            font_size = max(font_size, 6)

            color = fc.get(fld, "#000000")
            try:
                c.setFillColor(HexColor(color))
            except Exception:
                c.setFillColor(HexColor("#000000"))

            # Auto-shrink
            current_fs = font_size
            max_w = img_width * 0.8
            
            c.setFont("Helvetica-Bold", current_fs)
            while c.stringWidth(text, "Helvetica-Bold", current_fs) > max_w and current_fs > 6:
                current_fs -= 1
                c.setFont("Helvetica-Bold", current_fs)

            text_width = c.stringWidth(text, "Helvetica-Bold", current_fs)
            c.drawString(x - text_width / 2, y, text)

        c.save()
        buf.seek(0)
        with open(output_path, "wb") as f:
            f.write(buf.getvalue())

        c.save()
        buf.seek(0)

        with open(output_path, "wb") as f:
            f.write(buf.getvalue())

    return str(output_path), output_filename


# ──────────────────────────────────────────────────
# Email Sending
# ──────────────────────────────────────────────────
def send_email(
    smtp_config: Dict[str, Any],
    to_email: str,
    subject: str,
    body: str,
    attachment_path: str,
) -> None:
    """Send email with certificate attachment."""
    msg = MIMEMultipart()
    msg["From"] = str(smtp_config.get("from_addr") or smtp_config.get("user", ""))
    msg["To"] = to_email
    msg["Subject"] = subject

    msg.attach(MIMEText(body, "plain"))

    with open(attachment_path, "rb") as f:
        part = MIMEBase("application", "octet-stream")
        part.set_payload(f.read())
    encoders.encode_base64(part)
    part.add_header(
        "Content-Disposition",
        f'attachment; filename="{Path(attachment_path).name}"',
    )
    msg.attach(part)

    host = str(smtp_config.get("host", "smtp.gmail.com"))
    port = int(smtp_config.get("port", 587))
    user = str(smtp_config.get("user", ""))
    password = str(smtp_config.get("pass", ""))

    with smtplib.SMTP(host, port) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(user, password)
        server.sendmail(msg["From"], to_email, msg.as_string())


# ──────────────────────────────────────────────────
# API Routes
# ──────────────────────────────────────────────────

@app.route("/api/upload/excel", methods=["POST"])
def upload_excel():  # type: ignore[no-untyped-def]
    """Upload and parse an Excel file."""
    try:
        import openpyxl  # type: ignore[import-untyped]

        if "file" not in request.files:
            return jsonify({"error": "No file provided"}), 400

        file = request.files["file"]
        if not file.filename:
            return jsonify({"error": "No file selected"}), 400

        ts = int(time.time())
        filename = f"{ts}_{file.filename}"
        filepath = EXCEL_DIR / filename
        file.save(str(filepath))

        wb = openpyxl.load_workbook(str(filepath), data_only=True)
        ws = wb.active

        rows: list = list(ws.iter_rows(values_only=True))
        if len(rows) < 2:
            return jsonify({"error": "Excel file is empty or has no data rows"}), 400

        first_row = rows.pop(0)
        headers = [
            str(h).strip() if h else f"Column_{i}"
            for i, h in enumerate(first_row)
        ]

        data = []
        for row in rows:
            row_dict = {}
            for h, v in zip(headers, row):
                row_dict[str(h)] = v
            if any(
                v is not None and str(v).strip() != ""
                for v in row_dict.values()
            ):
                data.append(row_dict)

        state.excel_data = data
        state.columns = headers

        logger.info(
            f"Excel uploaded: {filename}, {len(data)} data rows, columns: {headers}"
        )

        return jsonify(
            columns=headers,
            rowCount=len(data),
            data=data,
            filename=filename,
        )

    except Exception as e:
        logger.error(f"Excel upload error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/upload/template", methods=["POST"])
def upload_template():  # type: ignore[no-untyped-def]
    """Upload a certificate template image or PDF."""
    try:
        if "file" not in request.files:
            return jsonify({"error": "No file provided"}), 400

        file = request.files["file"]
        if not file.filename:
            return jsonify({"error": "No file selected"}), 400

        ext = Path(file.filename).suffix.lower()
        if ext not in [".png", ".jpg", ".jpeg", ".pdf"]:
            return jsonify({"error": "Unsupported file type. Use PNG, JPG, or PDF"}), 400

        ts = int(time.time())
        filename = f"{ts}_{file.filename}"
        filepath = TEMPLATE_DIR / filename
        file.save(str(filepath))

        state.template_path = str(filepath)
        state.template_type = "pdf" if ext == ".pdf" else "image"

        logger.info(f"Template uploaded: {filename}")

        return jsonify(
            {
                "path": f"/uploads/templates/{filename}",
                "filename": filename,
                "type": state.template_type,
            }
        )

    except Exception as e:
        logger.error(f"Template upload error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/mapping", methods=["POST"])
def save_mapping():  # type: ignore[no-untyped-def]
    """Save field mapping and position configuration."""
    data = request.get_json()
    state.field_mapping = data.get("mapping", {})
    state.positions = data.get("positions", {})
    state.font_sizes = data.get("fontSizes", {})
    state.font_colors = data.get("fontColors", {})
    logger.info(f"Mapping saved: {state.field_mapping}")
    return jsonify({"success": True})


@app.route("/api/preview", methods=["POST"])
def preview_certificate():  # type: ignore[no-untyped-def]
    """Generate a preview certificate using the first row of data."""
    try:
        if not state.template_path or not state.excel_data:
            return jsonify({"error": "Upload template and Excel file first"}), 400

        sample = state.excel_data[0]
        mapped = map_fields(sample, state.field_mapping)

        _pdf_path, filename = generate_certificate(
            mapped,
            state.template_path,
            state.positions,
            state.font_sizes,
            state.font_colors,
        )

        logger.info(f"Preview generated: {filename}")
        return jsonify({"previewUrl": f"/certificates/{filename}"})

    except Exception as e:
        logger.error(f"Preview error: {e}")
        return jsonify({"error": str(e)}), 500


@app.route("/api/generate", methods=["POST"])
def generate_all():  # type: ignore[no-untyped-def]
    """Generate certificates for all rows."""
    global progress
    try:
        if not state.template_path or not state.excel_data:
            return jsonify({"error": "Upload template and Excel file first"}), 400

        total = len(state.excel_data)
        with progress_lock:
            progress.reset(total)

        for i, row in enumerate(state.excel_data):
            with progress_lock:
                progress.current = f"Processing row {i + 1} of {total}"

            try:
                mapped = map_fields(row, state.field_mapping)

                if not mapped.get("name") or not mapped.get("email"):
                    raise ValueError("Missing required fields (name or email)")

                if not is_valid_email(mapped["email"]):
                    raise ValueError(f"Invalid email: {mapped['email']}")

                _pdf_path, filename = generate_certificate(
                    mapped,
                    state.template_path,
                    state.positions,
                    state.font_sizes,
                    state.font_colors,
                )

                with progress_lock:
                    progress.completed += 1
                    progress.results.append(
                        {
                            "success": True,
                            "name": mapped["name"],
                            "email": mapped["email"],
                            "filename": filename,
                        }
                    )

            except Exception as e:
                logger.warning(f"Row {i + 1} failed: {e}")
                with progress_lock:
                    progress.failed += 1
                    progress.logs.append(
                        {
                            "row": i + 1,
                            "error": str(e),
                            "data": {k: str(v) for k, v in row.items()}
                            if row
                            else {},
                        }
                    )

        with progress_lock:
            progress.current = "Completed"
            progress.status = "completed"

        log_file = LOG_DIR / f"generation_{int(time.time())}.json"
        with open(log_file, "w") as f:
            json.dump(progress.to_dict(), f, indent=2, default=str)

        return jsonify({"success": True, "progress": progress.to_dict()})

    except Exception as e:
        logger.error(f"Generation error: {e}")
        with progress_lock:
            progress.status = "error"
            progress.current = str(e)
        return jsonify({"error": str(e)}), 500


@app.route("/api/send", methods=["POST"])
def send_emails():  # type: ignore[no-untyped-def]
    """Generate certificates and send via email."""
    global progress
    try:
        data = request.get_json()
        smtp_config = data.get("smtp", {})
        
        # Fallback to .env configuration if not provided in UI
        if not smtp_config.get("user"):
            smtp_config["user"] = os.getenv("SMTP_USER", "").strip()
        if not smtp_config.get("pass"):
            smtp_config["pass"] = os.getenv("SMTP_PASS", "").replace(" ", "")
        if not smtp_config.get("host"):
            smtp_config["host"] = os.getenv("SMTP_HOST", "smtp.gmail.com")
        if not smtp_config.get("port"):
            smtp_config["port"] = os.getenv("SMTP_PORT", 587)
        if not smtp_config.get("from_addr"):
            smtp_config["from_addr"] = os.getenv("SMTP_FROM", smtp_config["user"])

        subject = data.get(
            "subject", "Certificate of Participation – ICSDET 2026"
        )
        body_template = data.get(
            "body",
            "Dear [Name],\n\nYour certificate has been generated successfully.\n\nRegards,\nOrganizing Team",
        )

        if not state.template_path or not state.excel_data:
            return jsonify({"error": "Upload template and Excel file first"}), 400

        if not smtp_config.get("user") or not smtp_config.get("pass"):
            return jsonify({"error": "SMTP credentials missing in .env and request"}), 400

        total = len(state.excel_data)
        with progress_lock:
            progress.reset(total)

        for i, row in enumerate(state.excel_data):
            with progress_lock:
                progress.current = f"Sending email {i + 1} of {total}"

            try:
                mapped = map_fields(row, state.field_mapping)

                if not mapped.get("name") or not mapped.get("email"):
                    raise ValueError("Missing required fields")

                if not is_valid_email(mapped["email"]):
                    raise ValueError(f"Invalid email: {mapped['email']}")

                pdf_path, filename = generate_certificate(
                    mapped,
                    state.template_path,
                    state.positions,
                    state.font_sizes,
                    state.font_colors,
                )

                email_body = body_template.replace("[Name]", mapped["name"])
                send_email(
                    smtp_config,
                    mapped["email"].strip(),
                    subject,
                    email_body,
                    pdf_path,
                )

                with progress_lock:
                    progress.completed += 1
                    progress.results.append(
                        {
                            "success": True,
                            "name": mapped["name"],
                            "email": mapped["email"],
                            "filename": filename,
                        }
                    )

                logger.info(f"Email sent to {mapped['email']}")

            except Exception as e:
                logger.warning(f"Row {i + 1} email failed: {e}")
                with progress_lock:
                    progress.failed += 1
                    progress.logs.append(
                        {
                            "row": i + 1,
                            "error": str(e),
                            "data": {k: str(v) for k, v in row.items()}
                            if row
                            else {},
                        }
                    )

        with progress_lock:
            progress.current = "Completed"
            progress.status = "completed"

        log_file = LOG_DIR / f"send_{int(time.time())}.json"
        with open(log_file, "w") as f:
            json.dump(progress.to_dict(), f, indent=2, default=str)

        return jsonify({"success": True, "progress": progress.to_dict()})

    except Exception as e:
        logger.error(f"Send error: {e}")
        with progress_lock:
            progress.status = "error"
            progress.current = str(e)
        return jsonify({"error": str(e)}), 500


@app.route("/api/progress", methods=["GET"])
def get_progress():  # type: ignore[no-untyped-def]
    """Get current processing progress."""
    with progress_lock:
        return jsonify(progress.to_dict())


@app.route("/api/certificates", methods=["GET"])
def list_certificates():  # type: ignore[no-untyped-def]
    """List all generated certificates."""
    certs: List[Dict[str, Any]] = []
    if CERT_DIR.exists():
        for f in sorted(CERT_DIR.iterdir()):
            if f.suffix.lower() == ".pdf":
                certs.append(
                    {
                        "name": f.name,
                        "url": f"/certificates/{f.name}",
                        "size": f.stat().st_size,
                    }
                )
    return jsonify(certs)


@app.route("/api/download/<filename>", methods=["GET"])
def download_certificate(filename: str):  # type: ignore[no-untyped-def]
    """Download a single certificate."""
    filepath = CERT_DIR / filename
    if filepath.exists():
        return send_file(str(filepath), as_attachment=True)
    return jsonify({"error": "File not found"}), 404


@app.route("/api/download-all", methods=["GET"])
def download_all():  # type: ignore[no-untyped-def]
    """Download all certificates as a ZIP file."""
    buf = BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        if CERT_DIR.exists():
            for f in CERT_DIR.iterdir():
                if f.suffix.lower() == ".pdf":
                    zf.write(f, f"certificates/{f.name}")
    buf.seek(0)
    return send_file(
        buf,
        mimetype="application/zip",
        as_attachment=True,
        download_name="certificates.zip",
    )


@app.route("/api/logs", methods=["GET"])
def get_logs():  # type: ignore[no-untyped-def]
    """Get error logs from current progress."""
    with progress_lock:
        return jsonify(progress.logs)


@app.route("/api/clear", methods=["POST"])
def clear_certificates():  # type: ignore[no-untyped-def]
    """Clear all generated certificates."""
    try:
        if CERT_DIR.exists():
            for f in CERT_DIR.iterdir():
                if f.suffix.lower() == ".pdf":
                    f.unlink()
        return jsonify({"success": True, "message": "All certificates cleared"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── Serve static files ──
@app.route("/uploads/templates/<filename>")
def serve_template(filename: str):  # type: ignore[no-untyped-def]
    return send_from_directory(str(TEMPLATE_DIR), filename)


@app.route("/certificates/<filename>")
def serve_certificate(filename: str):  # type: ignore[no-untyped-def]
    return send_from_directory(str(CERT_DIR), filename)


# ──────────────────────────────────────────────────
# Main
# ──────────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    logger.info(f"CertFlow Backend (Python) starting on http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=True, use_reloader=False)
