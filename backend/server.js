require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
app.use('/certificates', express.static('certificates'));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = req.headers['destination'];
    const dir = type === 'template' ? 'uploads/templates' : 'uploads/excel';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage });

let excelData = [];
let templatePath = '';
let fieldMapping = {};
let positions = {};
let progress = { total: 0, completed: 0, failed: 0, current: '', logs: [] };

app.post('/api/upload/excel', upload.single('file'), (req, res) => {
  try {
    const XLSX = require('xlsx');
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    excelData = XLSX.utils.sheet_to_json(worksheet);
    
    if (excelData.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty' });
    }
    
    const columns = Object.keys(excelData[0]);
    res.json({ columns, rowCount: excelData.length, data: excelData });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/upload/template', upload.single('file'), (req, res) => {
  try {
    templatePath = req.file.path;
    const ext = path.extname(req.file.originalname).toLowerCase();
    res.json({ 
      path: templatePath, 
      filename: req.file.filename,
      type: ext === '.pdf' ? 'pdf' : 'image' 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/mapping', (req, res) => {
  fieldMapping = req.body.mapping || {};
  positions = req.body.positions || {};
  res.json({ success: true });
});

app.post('/api/preview', async (req, res) => {
  try {
    if (!templatePath || excelData.length === 0) {
      return res.status(400).json({ error: 'Upload template and Excel file first' });
    }
    
    const { generateCertificate } = require('./services/certificate');
    const sampleData = excelData[0];
    const mappedData = mapFields(sampleData);
    
    const pdfPath = await generateCertificate(mappedData, templatePath, positions, true);
    res.json({ previewUrl: `/certificates/${path.basename(pdfPath)}` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

function mapFields(data) {
  const result = {};
  for (const [key, col] of Object.entries(fieldMapping)) {
    let value = data[col] || '';
    if (key === 'year' && value) {
      value = toRomanNumerals(value);
    }
    result[key] = value;
  }
  return result;
}

function toRomanNumerals(num) {
  if (typeof num === 'string') num = parseInt(num);
  if (isNaN(num)) return num;
  const roman = {
    M: 1000, CM: 900, D: 500, CD: 400, C: 100, XC: 90, L: 50, XL: 40, X: 10, IX: 9, V: 5, IV: 4, I: 1
  };
  let result = '';
  for (const [r, val] of Object.entries(roman)) {
    while (num >= val) {
      result += r;
      num -= val;
    }
  }
  return result;
}

app.post('/api/generate', async (req, res) => {
  try {
    if (!templatePath || excelData.length === 0) {
      return res.status(400).json({ error: 'Upload template and Excel file first' });
    }
    
    progress = { total: excelData.length, completed: 0, failed: 0, current: '', logs: [] };
    
    const { generateCertificate } = require('./services/certificate');
    const results = [];
    
    for (let i = 0; i < excelData.length; i++) {
      const data = excelData[i];
      progress.current = `Processing row ${i + 1} of ${excelData.length}`;
      
      try {
        const mappedData = mapFields(data);
        
        if (!mappedData.name || !mappedData.email) {
          throw new Error('Missing required fields (name or email)');
        }
        
        if (!isValidEmail(mappedData.email)) {
          throw new Error('Invalid email format');
        }
        
        const pdfPath = await generateCertificate(mappedData, templatePath, positions, false);
        results.push({ success: true, name: mappedData.name, path: pdfPath, email: mappedData.email });
        progress.completed++;
      } catch (err) {
        progress.failed++;
        progress.logs.push({ row: i + 1, error: err.message, data: data });
      }
    }
    
    progress.current = 'Completed';
    res.json({ success: true, results, progress });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

app.post('/api/send', async (req, res) => {
  try {
    const { generateCertificate } = require('./services/certificate');
    const { sendEmail } = require('./services/email');
    
    const { smtp, subject, body } = req.body;
    
    progress = { total: excelData.length, completed: 0, failed: 0, current: '', logs: [] };
    
    for (let i = 0; i < excelData.length; i++) {
      const data = excelData[i];
      progress.current = `Sending email ${i + 1} of ${excelData.length}`;
      
      try {
        const mappedData = mapFields(data);
        
        if (!mappedData.name || !mappedData.email) {
          throw new Error('Missing required fields');
        }
        
        if (!isValidEmail(mappedData.email)) {
          throw new Error('Invalid email format');
        }
        
        const pdfPath = await generateCertificate(mappedData, templatePath, positions, false);
        
        const emailBody = body.replace('[Name]', mappedData.name);
        await sendEmail(smtp, mappedData.email, subject, emailBody, pdfPath);
        
        progress.completed++;
      } catch (err) {
        progress.failed++;
        progress.logs.push({ row: i + 1, error: err.message, email: mappedData.email });
      }
    }
    
    progress.current = 'Completed';
    res.json({ success: true, progress });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/progress', (req, res) => {
  res.json(progress);
});

app.get('/api/download/:filename', (req, res) => {
  const filePath = path.join(__dirname, 'certificates', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

app.get('/api/certificates', (req, res) => {
  const files = fs.readdirSync(path.join(__dirname, 'certificates'))
    .filter(f => f.endsWith('.pdf'))
    .map(f => ({ name: f, url: `/certificates/${f}` }));
  res.json(files);
});

app.get('/api/download-all', (req, res) => {
  const archiver = require('archiver');
  const archive = archiver('zip', { zlib: { level: 9 } });
  
  res.attachment('certificates.zip');
  archive.pipe(res);
  
  const certDir = path.join(__dirname, 'certificates');
  if (fs.existsSync(certDir)) {
    archive.directory(certDir, 'certificates');
  }
  archive.finalize();
});

app.get('/api/logs', (req, res) => {
  res.json(progress.logs);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});