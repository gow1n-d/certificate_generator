# Certificate Generation & Email Automation System

## 1. Project Overview

**Project Name:** CertFlow - Certificate Generation & Email Automation System

**Project Type:** Full-stack Web Application (React + Node.js)

**Core Functionality:** A web-based system that reads recipient data from Excel files, maps fields dynamically, generates personalized certificates from templates, and sends them via email automatically.

**Target Users:** Event organizers, educational institutions, corporate training departments who need to generate and distribute bulk certificates.

---

## 2. UI/UX Specification

### Layout Structure

**Page Sections:**
- **Header:** Logo, title, dark mode toggle
- **Main Content Area:** Multi-step wizard with 4 steps
- **Sidebar (Desktop):** Progress indicator showing current step
- **Footer:** Copyright, version info

**Grid/Flex Layout:**
- Main container: max-width 1400px, centered
- Card-based sections with 24px padding
- Responsive grid: 1 column mobile, 2 columns tablet, 3 columns desktop for dashboard

**Responsive Breakpoints:**
- Mobile: < 640px
- Tablet: 640px - 1024px
- Desktop: > 1024px

### Visual Design

**Color Palette:**
- Background: #0F172A (slate-900)
- Surface: #1E293B (slate-800)
- Surface Elevated: #334155 (slate-700)
- Primary: #10B981 (emerald-500)
- Primary Hover: #059669 (emerald-600)
- Secondary: #6366F1 (indigo-500)
- Accent: #F59E0B (amber-500)
- Success: #22C55E (green-500)
- Error: #EF4444 (red-500)
- Warning: #F59E0B (amber-500)
- Text Primary: #F8FAFC (slate-50)
- Text Secondary: #94A3B8 (slate-400)
- Border: #475569 (slate-600)

**Typography:**
- Font Family: 'Inter', system-ui, sans-serif
- Headings: 
  - H1: 32px, font-weight 700
  - H2: 24px, font-weight 600
  - H3: 18px, font-weight 600
- Body: 14px, font-weight 400
- Small: 12px, font-weight 400

**Spacing System:**
- Base unit: 4px
- Common spacings: 8px, 12px, 16px, 24px, 32px, 48px

**Visual Effects:**
- Card shadows: 0 4px 6px -1px rgba(0, 0, 0, 0.3)
- Hover transitions: 200ms ease-in-out
- Border radius: 8px (cards), 6px (buttons), 4px (inputs)
- Gradient accent: linear-gradient(135deg, #10B981, #6366F1)

### Components

**1. Step Indicator**
- Horizontal stepper with numbered circles
- States: completed (green), active (primary), pending (gray)
- Connecting lines between steps
- Step labels below circles

**2. File Upload Zone**
- Dashed border (#475569)
- Drag-and-drop area with icon
- Hover state: border color changes to primary
- File info display after upload

**3. Field Mapping Cards**
- Label on left, dropdown on right
- Dropdown shows all Excel column headers
- Required field indicator (asterisk)
- Optional field indicator (badge)

**4. Position Configurator**
- Visual canvas showing certificate template
- Draggable text elements
- X/Y coordinate inputs
- Font size selector

**5. Progress Tracker**
- Horizontal progress bar
- Statistics cards: Total, Completed, Failed, Pending
- Real-time updates via polling/SSE
- Animated counters

**6. Preview Panel**
- Certificate preview thumbnail
- Zoom controls
- Download single certificate button

**7. Buttons**
- Primary: Emerald background, white text
- Secondary: Transparent with border
- Danger: Red background
- Disabled state: opacity 0.5, cursor not-allowed
- Loading state: spinner icon

**8. Toast Notifications**
- Position: top-right
- Types: success, error, warning, info
- Auto-dismiss after 5 seconds

---

## 3. Functionality Specification

### Core Features

**Step 1: Excel Upload**
- Accept .xlsx and .xls files only
- Parse file using xlsx library
- Extract first row as column headers
- Display column names in UI
- Store parsed data in memory
- Show row count after upload

**Step 2: Field Mapping**
- Required mappings: Name, Email
- Optional mappings: College, Year
- Allow custom field addition (key-value pairs)
- Validate that all required fields are mapped
- Allow re-mapping at any time

**Step 3: Template & Position**
- Accept image files (PNG, JPG, JPEG) as template
- Accept PDF files as template
- Display template preview
- Default positions for each field:
  - Name: center, 60% from top
  - College: center, 70% from top
  - Year: center, 80% from top
- Allow drag-and-drop positioning
- Allow manual X/Y coordinate input

**Step 4: Generate & Send**
- Preview first 3 certificates before bulk
- Start automation button
- Progress tracking with:
  - Total records count
  - Completed count
  - Failed count
  - Current processing status
- Cancel button to stop process
- Download all as ZIP option
- Download individual certificates

### User Interactions and Flows

**Main Flow:**
1. User uploads Excel file → Columns displayed
2. User maps fields using dropdowns
3. User uploads certificate template
4. User adjusts text positions
5. User clicks "Preview" → See sample
6. User clicks "Start Automation" → Progress shown
7. Completion notification → Download options

### Data Handling

**Excel Processing:**
- Use xlsx library (SheetJS)
- Read first worksheet by default
- Extract all rows as JSON
- Handle empty cells gracefully

**Certificate Generation:**
- Use pdf-lib for PDF creation
- Use canvas + sharp for image templates
- Embed fonts (standard fonts)
- Save as: `<Name>_Certificate.pdf`

**Email Sending:**
- Use nodemailer with SMTP
- Support Gmail, Outlook, custom SMTP
- Send certificate as PDF attachment
- Retry failed emails (max 3 attempts)

### Edge Cases

- Empty Excel file → Show error
- Missing required fields → Skip row, log error
- Invalid email format → Skip row, log error
- Template not uploaded → Show error
- SMTP connection failure → Show error, allow retry
- Large file (>1000 rows) → Process in batches of 50

---

## 4. Technical Architecture

### Frontend (React + Vite)

**Dependencies:**
- react, react-dom
- react-router-dom
- axios
- @tanstack/react-query
- react-dropzone
- react-icons
- framer-motion
- tailwindcss
- lucide-react

**API Endpoints:**
- POST /api/upload/excel - Upload Excel file
- POST /api/upload/template - Upload certificate template
- POST /api/preview - Generate preview certificate
- POST /api/generate - Generate all certificates
- POST /api/send - Send certificates via email
- GET /api/progress - Get current progress
- GET /api/download/:filename - Download certificate
- GET /api/download-all - Download all as ZIP

### Backend (Node.js + Express)

**Dependencies:**
- express
- cors
- multer
- xlsx
- pdf-lib
- nodemailer
- archiver (for ZIP)
- dotenv

**Directory Structure:**
```
/backend
  /uploads
    /excel
    /templates
  /certificates
  /logs
  server.js
  routes/
  controllers/
  services/
```

---

## 5. Acceptance Criteria

### Visual Checkpoints
- [ ] Dark theme with emerald/indigo accents loads correctly
- [ ] Step indicator shows 4 steps with proper states
- [ ] File upload zone has dashed border and hover effect
- [ ] Field mapping dropdowns populate with Excel columns
- [ ] Template preview displays correctly
- [ ] Progress bar animates smoothly
- [ ] Toast notifications appear on actions

### Functional Checkpoints
- [ ] Excel file uploads and parses correctly
- [ ] Column names display in mapping dropdowns
- [ ] Template image uploads and previews
- [ ] Text positions can be adjusted
- [ ] Preview generates correctly
- [ ] Bulk generation creates all certificates
- [ ] Emails send with attachments
- [ ] Progress updates in real-time
- [ ] Failed records are logged and skipped
- [ ] ZIP download works correctly

### Error Handling
- [ ] Missing required fields shows validation error
- [ ] Invalid file type shows error message
- [ ] SMTP errors are caught and displayed
- [ ] Empty rows are skipped gracefully

---

## 6. Email Configuration

**Default SMTP Settings (configurable via .env):**
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=Certificate Team <your-email@gmail.com>
```

**Email Template:**
- Subject: Certificate of Participation – ICSDET 2026
- Body: Personalized with recipient name
- Attachment: <Name>_Certificate.pdf
