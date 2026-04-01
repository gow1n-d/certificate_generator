import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Upload, FileSpreadsheet, ImageIcon, Settings, Send, CheckCircle, XCircle,
  Download, Play, X, Mail, Eye, Zap, LayoutGrid, ArrowRight, ArrowLeft,
  Loader2, RefreshCw, Trash2, AlertTriangle, ChevronDown, FileText
} from 'lucide-react'
import axios from 'axios'

const API_URL = 'http://localhost:5000/api'

const steps = [
  { id: 1, title: 'Upload Excel', description: 'Import recipient data', icon: FileSpreadsheet },
  { id: 2, title: 'Map Fields', description: 'Link columns to fields', icon: LayoutGrid },
  { id: 3, title: 'Template', description: 'Configure certificate', icon: ImageIcon },
  { id: 4, title: 'Generate & Send', description: 'Process & deliver', icon: Zap },
]

const fade = {
  initial: { opacity: 0, y: 24, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -20, scale: 0.98 },
  transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] }
}

function App() {
  const [currentStep, setCurrentStep] = useState(1)
  const [excelFile, setExcelFile] = useState(null)
  const [columns, setColumns] = useState([])
  const [rowCount, setRowCount] = useState(0)
  const [excelData, setExcelData] = useState([])
  const [templateFile, setTemplateFile] = useState(null)
  const [templatePreview, setTemplatePreview] = useState(null)
  const [templateType, setTemplateType] = useState('')
  const [mapping, setMapping] = useState({ name: '', email: '', college: '', title1: '', title2: '' })
  const [positions, setPositions] = useState({
    name: { x: 50, y: 58 },
    college: { x: 50, y: 51 },
    title1: { x: 50, y: 44 },
    title2: { x: 50, y: 37 }
  })
  const [fontSizes, setFontSizes] = useState({ name: 22, college: 18, title1: 14, title2: 14 })
  const [fontColors, setFontColors] = useState({ name: '#000000', college: '#000000', title1: '#000000', title2: '#000000' })
  const [progress, setProgress] = useState({ total: 0, completed: 0, failed: 0, current: '', logs: [], status: 'idle' })
  const [isProcessing, setIsProcessing] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [certificates, setCertificates] = useState([])
  const [smtpConfig, setSmtpConfig] = useState({ host: 'smtp.gmail.com', port: 587, user: '', pass: '', from_addr: '' })
  const [emailSubject, setEmailSubject] = useState('Certificate of Participation – ICSDET 2026')
  const [emailBody, setEmailBody] = useState('Dear [Name],\n\nYour certificate has been generated successfully.\nPlease find the attachment.\n\nRegards,\nOrganizing Team')
  const [toast, setToast] = useState(null)
  const [isDragging, setIsDragging] = useState(false)

  // ─── Toast ───
  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 5000)
  }

  // ─── Excel Upload ───
  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await axios.post(`${API_URL}/upload/excel`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setExcelFile(file)
      setColumns(res.data.columns)
      setRowCount(res.data.rowCount)
      setExcelData(res.data.data || [])
      showToast(`Loaded ${res.data.rowCount} records with ${res.data.columns.length} columns`)
      setCurrentStep(2)
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to upload Excel', 'error')
    }
  }

  // ─── Template Upload ───
  const handleTemplateUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await axios.post(`${API_URL}/upload/template`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setTemplateFile(file)
      setTemplateType(res.data.type)
      // For image templates, create local preview
      if (res.data.type === 'image') {
        setTemplatePreview(URL.createObjectURL(file))
      } else {
        setTemplatePreview(null)
      }
      showToast('Template uploaded successfully')
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to upload template', 'error')
    }
  }

  const handleMappingChange = (key, value) => {
    setMapping(prev => ({ ...prev, [key]: value }))
  }

  const handlePositionChange = (field, axis, value) => {
    setPositions(prev => ({
      ...prev,
      [field]: { ...prev[field], [axis]: parseInt(value) || 0 }
    }))
  }

  const handleFontSizeChange = (field, value) => {
    setFontSizes(prev => ({ ...prev, [field]: parseInt(value) || 20 }))
  }

  const handleFontColorChange = (field, value) => {
    setFontColors(prev => ({ ...prev, [field]: value }))
  }

  // ─── Preview ───
  const handlePreview = async () => {
    if (!templateFile || !excelFile) {
      showToast('Please upload template and Excel file first', 'error')
      return
    }
    try {
      await axios.post(`${API_URL}/mapping`, { mapping, positions, fontSizes, fontColors })
      const res = await axios.post(`${API_URL}/preview`)
      setPreviewUrl(`http://localhost:5000${res.data.previewUrl}`)
      showToast('Preview generated successfully')
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to generate preview', 'error')
    }
  }

  // ─── Generate Only ───
  const handleGenerate = async () => {
    if (!templateFile || !excelFile) {
      showToast('Please upload template and Excel file first', 'error')
      return
    }
    setIsProcessing(true)
    setProgress({ total: rowCount, completed: 0, failed: 0, current: 'Starting...', logs: [], status: 'processing' })
    try {
      await axios.post(`${API_URL}/mapping`, { mapping, positions, fontSizes, fontColors })
      const res = await axios.post(`${API_URL}/generate`)
      setProgress(res.data.progress)
      const certs = await axios.get(`${API_URL}/certificates`)
      setCertificates(certs.data)
      showToast(`Generated ${res.data.progress.completed} certificates`)
    } catch (err) {
      showToast(err.response?.data?.error || 'Generation failed', 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // ─── Generate & Send ───
  const handleSend = async () => {
    if (!templateFile || !excelFile) {
      showToast('Upload template and Excel first', 'error')
      return
    }
    setIsProcessing(true)
    setProgress({ total: rowCount, completed: 0, failed: 0, current: 'Starting...', logs: [], status: 'processing' })
    try {
      await axios.post(`${API_URL}/mapping`, { mapping, positions, fontSizes, fontColors })
      const res = await axios.post(`${API_URL}/send`, {
        smtp: smtpConfig,
        subject: emailSubject,
        body: emailBody
      })
      setProgress(res.data.progress)
      const certs = await axios.get(`${API_URL}/certificates`)
      setCertificates(certs.data)
      showToast(`Sent ${res.data.progress.completed} emails successfully`)
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to send emails', 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // ─── Downloads ───
  const handleDownloadAll = async () => {
    try {
      const res = await axios.get(`${API_URL}/download-all`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = 'certificates.zip'
      a.click()
      window.URL.revokeObjectURL(url)
      showToast('ZIP download started')
    } catch (err) {
      showToast('Failed to download ZIP', 'error')
    }
  }

  const downloadCertificate = async (filename) => {
    try {
      const res = await axios.get(`${API_URL}/download/${filename}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      showToast('Download failed', 'error')
    }
  }

  const progressPct = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0

  // ═══════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════
  return (
    <div className="min-h-screen p-4 md:p-8">
      {/* ─── Header ─── */}
      <header className="max-w-6xl mx-auto mb-10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="logo-icon w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 cursor-pointer transition-transform hover:scale-105">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold gradient-text">CertFlow</h1>
            <p className="text-xs md:text-sm text-slate-400 font-medium">Certificate Generation & Email Automation</p>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-3">
          {excelFile && (
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span className="text-sm text-emerald-300 font-medium">{rowCount} records</span>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto">
        {/* ─── Step Indicator ─── */}
        <div className="flex items-center justify-center mb-12 px-4">
          {steps.map((step, idx) => (
            <div key={step.id} className="flex items-center">
              <button
                onClick={() => {
                  if (step.id <= currentStep || (step.id === currentStep + 1 && currentStep > 0)) {
                    setCurrentStep(step.id)
                  }
                }}
                className="flex flex-col items-center group cursor-pointer"
              >
                <motion.div
                  className={`step-circle ${currentStep > step.id ? 'completed' : currentStep === step.id ? 'active' : 'pending'}`}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {currentStep > step.id
                    ? <CheckCircle className="w-5 h-5" />
                    : <step.icon className="w-5 h-5" />
                  }
                </motion.div>
                <span className={`mt-2 text-xs md:text-sm font-medium transition-colors ${currentStep === step.id ? 'text-emerald-400' : currentStep > step.id ? 'text-green-400' : 'text-slate-500'}`}>
                  {step.title}
                </span>
                <span className="hidden md:block text-[10px] text-slate-600 mt-0.5">
                  {step.description}
                </span>
              </button>
              {idx < steps.length - 1 && (
                <div className={`w-10 md:w-20 h-0.5 mx-2 md:mx-4 rounded-full transition-all duration-500 ${currentStep > step.id ? 'bg-gradient-to-r from-emerald-500 to-indigo-500' : 'bg-slate-700/50'}`} />
              )}
            </div>
          ))}
        </div>

        {/* ─── Step Content ─── */}
        <AnimatePresence mode="wait">

          {/* ═══ STEP 1: Upload Excel ═══ */}
          {currentStep === 1 && (
            <motion.div key="step1" {...fade}>
              <div className="card max-w-2xl mx-auto">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Upload Excel File</h2>
                    <p className="text-sm text-slate-400">Import your recipient data spreadsheet</p>
                  </div>
                </div>

                <label
                  className={`upload-zone block relative ${isDragging ? 'active' : ''}`}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDragging(false)
                    const file = e.dataTransfer.files[0]
                    if (file) {
                      const mockEvent = { target: { files: [file] } }
                      handleExcelUpload(mockEvent)
                    }
                  }}
                >
                  <input type="file" accept=".xlsx,.xls" onChange={handleExcelUpload} className="hidden" />
                  <Upload className="w-14 h-14 text-slate-500 mx-auto mb-4" />
                  <p className="text-lg text-slate-300 font-medium mb-2">Drop your Excel file here</p>
                  <p className="text-sm text-slate-500">or click to browse • Supports .xlsx and .xls</p>
                </label>

                {excelFile && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-6 p-5 bg-emerald-500/5 border border-emerald-500/20 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                        <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-emerald-200">{excelFile.name}</p>
                        <p className="text-sm text-slate-400">{rowCount} records • {columns.length} columns detected</p>
                      </div>
                    </div>
                    <CheckCircle className="w-7 h-7 text-emerald-400" />
                  </motion.div>
                )}

                {columns.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="mt-4 p-4 bg-slate-800/30 rounded-xl"
                  >
                    <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-3">Detected Columns</p>
                    <div className="flex flex-wrap gap-2">
                      {columns.map(col => (
                        <span key={col} className="px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-xs font-medium text-indigo-300">
                          {col}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}

          {/* ═══ STEP 2: Field Mapping ═══ */}
          {currentStep === 2 && (
            <motion.div key="step2" {...fade}>
              <div className="card max-w-2xl mx-auto">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center">
                    <LayoutGrid className="w-5 h-5 text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Field Mapping</h2>
                    <p className="text-sm text-slate-400">Map Excel columns to certificate fields</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {[
                    { key: 'name', required: true, label: 'Recipient Name', desc: 'Full name on certificate' },
                    { key: 'college', required: false, label: 'College / Organization', desc: 'Institution name' },
                    { key: 'title1', required: false, label: 'Project Title (Line 1)', desc: 'First line of project title' },
                    { key: 'title2', required: false, label: 'Project Title (Line 2)', desc: 'Second line of project title' },
                    { key: 'email', required: true, label: 'Email Address', desc: 'For certificate delivery (not printed)' },
                  ].map(field => (
                    <div key={field.key} className="mapping-row">
                      <div className="flex items-center gap-3 min-w-0">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">{field.label}</span>
                            {field.required
                              ? <span className="badge badge-required">Required</span>
                              : <span className="badge badge-optional">Optional</span>
                            }
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{field.desc}</p>
                        </div>
                      </div>
                      <select
                        className="select w-48 md:w-64 flex-shrink-0"
                        value={mapping[field.key]}
                        onChange={(e) => handleMappingChange(field.key, e.target.value)}
                      >
                        <option value="">— Select column —</option>
                        {columns.map(col => (
                          <option key={col} value={col}>{col}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Data preview */}
                {excelData.length > 0 && (
                  <div className="mt-6 p-4 bg-slate-800/30 rounded-xl">
                    <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-3">
                      Preview mapping (first row)
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {Object.entries(mapping).filter(([_, v]) => v).map(([key, col]) => (
                        <div key={key} className="flex items-center gap-2 text-sm">
                          <span className="text-slate-500 capitalize">{key}:</span>
                          <span className="text-emerald-300 font-medium">
                            {excelData[0]?.[col] !== undefined ? String(excelData[0][col]) : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-8 flex justify-between">
                  <button className="btn-secondary flex items-center gap-2" onClick={() => setCurrentStep(1)}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button
                    className="btn-primary flex items-center gap-2"
                    onClick={() => {
                      if (!mapping.name || !mapping.email) {
                        showToast('Name and Email fields are required', 'error')
                        return
                      }
                      setCurrentStep(3)
                    }}
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ═══ STEP 3: Template & Positions ═══ */}
          {currentStep === 3 && (
            <motion.div key="step3" {...fade}>
              <div className="card max-w-5xl mx-auto">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center">
                    <ImageIcon className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">Certificate Template & Positioning</h2>
                    <p className="text-sm text-slate-400">Upload template and configure text placement</p>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-8">
                  {/* Left: Upload + Preview */}
                  <div>
                    <label className="field-label">Upload Template</label>
                    <label className="upload-zone block mt-2">
                      <input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={handleTemplateUpload} className="hidden" />
                      <ImageIcon className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                      <p className="text-sm text-slate-400">Click to upload • PNG, JPG, or PDF</p>
                    </label>

                    {templateFile && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
                        <div className="p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl flex items-center gap-3">
                          {templateType === 'pdf' ? <FileText className="w-5 h-5 text-emerald-400" /> : <ImageIcon className="w-5 h-5 text-emerald-400" />}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-emerald-200 truncate">{templateFile.name}</p>
                            <p className="text-xs text-slate-500">Type: {templateType.toUpperCase()}</p>
                          </div>
                          <CheckCircle className="w-5 h-5 text-emerald-400 ml-auto flex-shrink-0" />
                        </div>
                      </motion.div>
                    )}

                    {templatePreview && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-xl overflow-hidden border border-slate-700/50">
                        <img src={templatePreview} alt="Template Preview" className="w-full h-auto" />
                      </motion.div>
                    )}
                  </div>

                  {/* Right: Position Config */}
                  <div>
                    <label className="field-label">Text Position & Styling</label>
                    <div className="space-y-4 mt-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                      {Object.keys(mapping).filter(field => field !== 'email').map(field => (
                        <div key={field} className="p-5 bg-slate-800/30 border border-slate-700/30 rounded-xl">
                          <div className="flex items-center justify-between mb-4">
                            <span className="font-semibold capitalize text-sm">{field}</span>
                            <input
                              type="color"
                              value={fontColors[field]}
                              onChange={(e) => handleFontColorChange(field, e.target.value)}
                              className="w-8 h-8 rounded-lg border-0 cursor-pointer"
                              title="Font color"
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="text-[10px] text-slate-500 uppercase tracking-wider">X Position %</label>
                              <input
                                type="number"
                                className="input mt-1 text-center"
                                value={positions[field]?.x || 50}
                                onChange={(e) => handlePositionChange(field, 'x', e.target.value)}
                                min="0" max="100"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-500 uppercase tracking-wider">Y Position %</label>
                              <input
                                type="number"
                                className="input mt-1 text-center"
                                value={positions[field]?.y || 50}
                                onChange={(e) => handlePositionChange(field, 'y', e.target.value)}
                                min="0" max="100"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-500 uppercase tracking-wider">Font Size</label>
                              <input
                                type="number"
                                className="input mt-1 text-center"
                                value={fontSizes[field] || 20}
                                onChange={(e) => handleFontSizeChange(field, e.target.value)}
                                min="8" max="100"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      className="btn-primary w-full mt-6 flex items-center justify-center gap-2"
                      onClick={handlePreview}
                      disabled={!templateFile}
                    >
                      <Eye className="w-4 h-4" /> Generate Preview
                    </button>
                  </div>
                </div>

                {/* Preview iframe */}
                {previewUrl && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8">
                    <div className="flex items-center gap-2 mb-4">
                      <Eye className="w-5 h-5 text-emerald-400" />
                      <h3 className="text-lg font-bold">Certificate Preview</h3>
                    </div>
                    <div className="rounded-xl overflow-hidden border border-slate-700/50 bg-white">
                      <iframe src={previewUrl} className="w-full h-[500px]" title="Certificate Preview" />
                    </div>
                  </motion.div>
                )}

                <div className="mt-8 flex justify-between">
                  <button className="btn-secondary flex items-center gap-2" onClick={() => setCurrentStep(2)}>
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button
                    className="btn-primary flex items-center gap-2"
                    onClick={() => setCurrentStep(4)}
                    disabled={!templateFile}
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ═══ STEP 4: Generate & Send ═══ */}
          {currentStep === 4 && (
            <motion.div key="step4" {...fade}>
              <div className="space-y-6 max-w-5xl mx-auto">

                {/* Email Content */}
                <div className="card">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center">
                      <FileText className="w-5 h-5 text-amber-400" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">Email Content</h3>
                      <p className="text-xs text-slate-400">Customize the email sent with each certificate</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="field-label">Subject</label>
                      <input type="text" className="input" value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)} />
                    </div>
                    <div>
                      <label className="field-label">Body <span className="text-slate-600 normal-case">(use [Name] for personalization)</span></label>
                      <textarea className="input h-32 resize-none" value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)} />
                    </div>
                  </div>
                </div>

                {/* Progress */}
                {(isProcessing || progress.status === 'completed') && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-bold flex items-center gap-2">
                        {isProcessing && <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />}
                        {progress.status === 'completed' ? '✅ Processing Complete' : 'Processing...'}
                      </h3>
                      <span className="text-2xl font-bold gradient-text">{progressPct}%</span>
                    </div>
                    <div className="progress-bar mb-6">
                      <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="stat-card total">
                        <p className="text-3xl font-bold text-indigo-400">{progress.total}</p>
                        <p className="text-xs text-slate-400 mt-1 font-medium">Total</p>
                      </div>
                      <div className="stat-card success">
                        <p className="text-3xl font-bold text-emerald-400">{progress.completed}</p>
                        <p className="text-xs text-slate-400 mt-1 font-medium">Completed</p>
                      </div>
                      <div className="stat-card error">
                        <p className="text-3xl font-bold text-red-400">{progress.failed}</p>
                        <p className="text-xs text-slate-400 mt-1 font-medium">Failed</p>
                      </div>
                      <div className="stat-card info">
                        <p className="text-sm text-amber-300 font-medium truncate">{progress.current}</p>
                        <p className="text-xs text-slate-400 mt-1 font-medium">Status</p>
                      </div>
                    </div>

                    {/* Error Logs */}
                    {progress.logs && progress.logs.length > 0 && (
                      <div className="mt-6">
                        <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          Error Log ({progress.logs.length})
                        </p>
                        <div className="space-y-2 max-h-32 overflow-y-auto">
                          {progress.logs.map((log, idx) => (
                            <div key={idx} className="flex items-start gap-2 p-3 bg-red-500/5 border border-red-500/10 rounded-lg text-xs">
                              <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                              <span className="text-red-300">Row {log.row}: {log.error}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* Generated Certificates */}
                {certificates.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                          <Download className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold">Generated Certificates</h3>
                          <p className="text-xs text-slate-400">{certificates.length} certificates ready</p>
                        </div>
                      </div>
                      <button className="btn-primary flex items-center gap-2" onClick={handleDownloadAll}>
                        <Download className="w-4 h-4" /> Download ZIP
                      </button>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {certificates.map((cert, idx) => (
                        <div key={idx} className="cert-item">
                          <div className="flex items-center gap-3 min-w-0">
                            <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                            <span className="text-sm truncate">{cert.name}</span>
                          </div>
                          <button
                            className="text-emerald-400 hover:text-emerald-300 transition-colors p-2 rounded-lg hover:bg-emerald-500/10"
                            onClick={() => downloadCertificate(cert.name)}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <button className="btn-secondary flex items-center gap-2 justify-center" onClick={() => setCurrentStep(3)}>
                    <ArrowLeft className="w-4 h-4" /> Back to Template
                  </button>
                  <div className="flex flex-col md:flex-row gap-3">
                    <button
                      className="btn-secondary flex items-center gap-2 justify-center"
                      onClick={handleGenerate}
                      disabled={isProcessing}
                    >
                      {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                      Generate Only
                    </button>
                    <button
                      className="btn-primary flex items-center gap-2 justify-center"
                      onClick={handleSend}
                      disabled={isProcessing}
                    >
                      {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      Generate & Send
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ─── Footer ─── */}
      <footer className="max-w-6xl mx-auto mt-16 mb-8 text-center">
        <p className="text-xs text-slate-600">
          CertFlow v2.0 • Certificate Generation & Email Automation System
        </p>
      </footer>

      {/* ─── Toast Notification ─── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, x: 100, y: 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 100 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className={`toast fixed top-6 right-6 z-50 p-4 pr-12 shadow-2xl ${
              toast.type === 'error'
                ? 'bg-red-500/90'
                : toast.type === 'warning'
                ? 'bg-amber-500/90'
                : 'bg-emerald-500/90'
            }`}
          >
            <div className="flex items-center gap-3">
              {toast.type === 'error'
                ? <XCircle className="w-5 h-5 text-white" />
                : toast.type === 'warning'
                ? <AlertTriangle className="w-5 h-5 text-white" />
                : <CheckCircle className="w-5 h-5 text-white" />
              }
              <span className="text-white font-medium text-sm">{toast.message}</span>
            </div>
            <button
              onClick={() => setToast(null)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-white/70 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default App