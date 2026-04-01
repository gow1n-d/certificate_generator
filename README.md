# CertFlow - Certificate Generation & Email Automation System

A complete web-based application for generating personalized certificates from Excel data and sending them via email automatically.

## Features

- **Excel Upload**: Upload .xlsx/.xls files with recipient data
- **Dynamic Field Mapping**: Map Excel columns to certificate fields (Name, Email, College, Year)
- **Template Support**: Use image (PNG/JPG) or PDF as certificate template
- **Position Configuration**: Define X/Y positions, font sizes, and colors for text placement
- **Preview**: Generate sample certificate before bulk processing
- **Bulk Generation**: Generate all certificates at once
- **Email Automation**: Send certificates via SMTP with customizable email content
- **Progress Tracking**: Real-time progress updates with error logging
- **Download Options**: Download individual certificates or all as ZIP

## Tech Stack

- **Frontend**: React + Vite + Tailwind CSS
- **Backend**: Python (Flask)
- **Libraries**: openpyxl, Pillow, reportlab, PyPDF2, smtplib

## Project Structure

```
certificate agent/
├── frontend/          # React frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   └── package.json
├── backend/           # Python Flask backend
│   ├── app.py
│   ├── requirements.txt
│   ├── .env
│   ├── uploads/
│   ├── certificates/
│   └── logs/
├── SPEC.md
└── README.md
```

## Setup Instructions

### Prerequisites

- Python 3.9+
- Node.js 18+

### Backend Setup

```bash
cd backend
pip install -r requirements.txt
```

Configure SMTP settings in `backend/.env`:
```env
PORT=5000
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=Certificate Team <your-email@gmail.com>
```

Start the backend server:
```bash
python app.py
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

## Usage

1. **Upload Excel**: Click the upload zone to select your Excel file (.xlsx/.xls)
2. **Map Fields**: Select which Excel columns correspond to Name, Email, College, Year
3. **Upload Template**: Upload a certificate template (PNG, JPG, or PDF)
4. **Configure Positions**: Adjust X/Y positions, font sizes, and colors for each text field
5. **Preview**: Click "Generate Preview" to see a sample certificate
6. **Configure SMTP**: Enter your email credentials
7. **Generate & Send**: Click "Generate Only" to create certificates, or "Generate & Send" to create and email them

## Excel Format

Your Excel file should have columns like:
| Name | Email | College | Year |
|------|-------|---------|------|
| John Doe | john@example.com | MIT | 2 |
| Jane Smith | jane@example.com | Stanford | 3 |

> Year values are automatically converted to Roman numerals (2 → II, 3 → III)

## SMTP Configuration

For Gmail, you need to use an App Password:
1. Enable 2-Step Verification on your Google account
2. Go to Google Account > Security > App passwords
3. Create a new app password for "Mail"
4. Use that password in the SMTP configuration

## Running Both Services

Terminal 1 (Backend):
```bash
cd backend
python app.py
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

Then open http://localhost:3000 in your browser.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/upload/excel | Upload Excel file |
| POST | /api/upload/template | Upload certificate template |
| POST | /api/mapping | Save field mapping & positions |
| POST | /api/preview | Generate preview certificate |
| POST | /api/generate | Generate all certificates |
| POST | /api/send | Generate & send via email |
| GET | /api/progress | Get processing progress |
| GET | /api/certificates | List generated certificates |
| GET | /api/download/:filename | Download single certificate |
| GET | /api/download-all | Download all as ZIP |
| GET | /api/logs | Get error logs |
| POST | /api/clear | Clear all certificates |

## License

MIT
