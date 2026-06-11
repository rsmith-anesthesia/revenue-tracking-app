import { useState, useRef } from 'react'
import { getSettings, saveSettings, getEntries, importEntries } from '../data/storage'
import { generateTemplate, parseWorkbook } from '../data/importer'

function fmtDatePad(n) { return String(n).padStart(2, '0') }
function dateStr(d) { return `${d.getFullYear()}-${fmtDatePad(d.getMonth() + 1)}-${fmtDatePad(d.getDate())}` }
function getWeekRange() {
  const d = new Date()
  const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
  return [dateStr(mon), dateStr(sun)]
}
function getMonthRange() {
  const d = new Date()
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return [`${d.getFullYear()}-${fmtDatePad(d.getMonth() + 1)}-01`, dateStr(last)]
}
function getYearRange() {
  const y = new Date().getFullYear()
  return [`${y}-01-01`, `${y}-12-31`]
}

const PERIODS = [
  { label: 'This Week',  slug: 'this-week',  range: getWeekRange },
  { label: 'This Month', slug: 'this-month', range: getMonthRange },
  { label: 'This Year',  slug: 'this-year',  range: getYearRange },
  { label: 'All Time',   slug: 'all-time',   range: null },
]

const CSV_HEADERS = [
  'Date', 'Task', 'Location', 'Work Type', 'Hours Worked', 'Shift Type',
  'Surgical Service', 'Surgeon', 'Trainee',
  'OHIP Revenue', 'AFP Points', 'AFP Dollars', 'Non-Insured Revenue',
  'Sessional Stipend', 'On-Call Stipend', 'Total Revenue',
]

function entryToRow(e) {
  return [
    e.date,
    e.taskName,
    e.location,
    e.workType ? e.workType.charAt(0).toUpperCase() + e.workType.slice(1) : '',
    e.hoursWorked ?? '',
    e.isOnCall ? 'On-Call' : 'Scheduled',
    e.surgicalService ?? '',
    e.surgeonName ?? '',
    e.trainee ?? '',
    e.ohipRevenue ?? '',
    e.afpPoints ?? '',
    e.afpDollars ?? '',
    e.nonInsuredRevenue ?? '',
    e.sessionalStipend ?? '',
    e.isOnCall ? (e.onCallStipend ?? '') : '',
    e.totalRevenue ?? '',
  ]
}

function toCSV(rows) {
  return [CSV_HEADERS, ...rows]
    .map(r => r.map(v => {
      const s = String(v ?? '')
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s
    }).join(','))
    .join('\n')
}

export default function Settings() {
  const [s, setS] = useState(getSettings())
  const [saved, setSaved] = useState(false)
  const [pctError, setPctError] = useState('')
  const [importResult, setImportResult] = useState(null)
  const [importing, setImporting] = useState(false)
  const [showSheetsExport, setShowSheetsExport] = useState(false)
  const [sheetsExportMsg, setSheetsExportMsg] = useState('')
  const fileInputRef = useRef(null)

  function set(field, value) {
    setS(prev => ({ ...prev, [field]: value }))
    setPctError('')
  }

  function handleSave() {
    const sum = Number(s.clinicalPct) + Number(s.academicPct) + Number(s.otherPct)
    if (sum !== 100) {
      setPctError(`Percentages must add up to 100%. Currently: ${sum}%`)
      return
    }
    saveSettings({
      annualTarget: Number(s.annualTarget),
      clinicalPct: Number(s.clinicalPct),
      academicPct: Number(s.academicPct),
      otherPct: Number(s.otherPct),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  async function handleImport(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''  // reset so same file can be re-selected
    setImporting(true)
    setImportResult(null)
    try {
      const { imported, errors } = await parseWorkbook(file)
      const added = importEntries(imported)
      const skipped = imported.length - added
      setImportResult({ added, skipped, errors })
    } catch {
      setImportResult({ added: 0, skipped: 0, errors: ['Could not read the file. Make sure it is a .xlsx Excel file.'] })
    }
    setImporting(false)
  }

  function handleExport() {
    const data = {
      entries: getEntries(),
      settings: getSettings(),
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `revenue-backup-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleEmailSummary() {
    const entries = getEntries()
    const now = new Date()
    const monthName = now.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })
    const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
    const monthEntries = entries.filter(e => e.date >= firstOfMonth)

    const totals = { clinical: { r: 0, h: 0 }, academic: { r: 0, h: 0 }, admin: { r: 0, h: 0 }, other: { r: 0, h: 0 } }
    for (const e of monthEntries) {
      const t = e.workType || 'other'
      const b = totals[t] || totals.other
      b.r += Number(e.totalRevenue) || 0
      b.h += Number(e.hoursWorked) || 0
    }

    const totalRev = Object.values(totals).reduce((s, b) => s + b.r, 0)
    const totalHrs = Object.values(totals).reduce((s, b) => s + b.h, 0)

    const typeLines = Object.entries({ Clinical: totals.clinical, Academic: totals.academic, Admin: totals.admin, Other: totals.other })
      .filter(([, b]) => b.h > 0 || b.r > 0)
      .map(([label, b]) => {
        const rate = b.h > 0 ? `$${Math.round(b.r / b.h).toLocaleString('en-CA')}/hr` : 'N/A'
        return `  ${label}: $${Math.round(b.r).toLocaleString('en-CA')} | ${b.h.toFixed(1)}h | ${rate}`
      })

    const lines = [
      `Monthly Revenue Summary — ${monthName}`,
      '─'.repeat(40),
      `Total Revenue:  $${Math.round(totalRev).toLocaleString('en-CA')}`,
      `Total Hours:    ${totalHrs.toFixed(1)}h`,
      `Entries Logged: ${monthEntries.length}`,
      '',
      'Breakdown by Work Type:',
      ...typeLines,
      '',
      `Generated ${now.toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`,
    ]

    const subject = encodeURIComponent(`Revenue Summary — ${monthName}`)
    const body = encodeURIComponent(lines.join('\n'))
    window.location.href = `mailto:?subject=${subject}&body=${body}`
  }

  function handleSheetsExport(period) {
    setSheetsExportMsg('')
    const allEntries = getEntries()
    let filtered = allEntries
    if (period.range) {
      const [from, to] = period.range()
      filtered = allEntries.filter(e => e.date >= from && e.date <= to)
    }
    if (filtered.length === 0) {
      setSheetsExportMsg('No entries for this period.')
      return
    }
    const csv = toCSV(filtered.sort((a, b) => a.date.localeCompare(b.date)).map(entryToRow))
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `revenue-${new Date().getFullYear()}-${period.slug}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setShowSheetsExport(false)
    setSheetsExportMsg('')
  }

  const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-gray-900 text-base bg-white focus:outline-none focus:ring-2 focus:ring-blue-500'

  return (
    <div className="px-4 pt-6 pb-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Settings</h1>

      {saved && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-3 mb-4 text-sm font-medium">
          Settings saved.
        </div>
      )}

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Annual Revenue Target</h2>
        <div className="mb-4">
          <label className="block text-sm text-gray-600 mb-1">Target Amount ($)</label>
          <input
            type="number"
            value={s.annualTarget}
            onChange={e => set('annualTarget', e.target.value)}
            className={inputCls}
            placeholder="600000"
            min="0"
          />
        </div>
        <label className="block text-sm text-gray-600 mb-2">Breakdown by Type (must total 100%)</label>
        <div className="grid grid-cols-3 gap-2 mb-2">
          {[['clinicalPct', 'Clinical %'], ['academicPct', 'Academic %'], ['otherPct', 'Other %']].map(([field, label]) => (
            <div key={field}>
              <label className="block text-xs text-gray-500 mb-1">{label}</label>
              <input
                type="number"
                value={s[field]}
                onChange={e => set(field, e.target.value)}
                className={inputCls + ' text-center'}
                min="0"
                max="100"
              />
            </div>
          ))}
        </div>
        {pctError && <p className="text-xs text-red-600 mt-1 mb-2">{pctError}</p>}
        <p className="text-xs text-gray-400">
          Total: {Number(s.clinicalPct) + Number(s.academicPct) + Number(s.otherPct)}%
        </p>
      </section>

      <button
        onClick={handleSave}
        className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold text-base mb-8 hover:bg-blue-700 transition-colors"
      >
        Save Settings
      </button>

      <section>
        <h2 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Data</h2>
        <button
          onClick={handleEmailSummary}
          className="w-full bg-white border border-gray-300 text-gray-700 py-3.5 rounded-xl font-medium mb-3 hover:bg-gray-50 active:bg-gray-100 transition-colors"
        >
          Email Monthly Summary
        </button>
        <button
          onClick={handleExport}
          className="w-full bg-white border border-gray-300 text-gray-700 py-3.5 rounded-xl font-medium mb-3 hover:bg-gray-50 active:bg-gray-100 transition-colors"
        >
          Export Data Backup
        </button>

        <button
          onClick={() => { setShowSheetsExport(v => !v); setSheetsExportMsg('') }}
          className="w-full bg-white border border-gray-300 text-gray-700 py-3.5 rounded-xl font-medium mb-1 hover:bg-gray-50 active:bg-gray-100 transition-colors"
        >
          Export Data to Sheets
        </button>

        {showSheetsExport && (
          <div className="mb-3 p-3 bg-gray-50 border border-gray-200 rounded-xl">
            <p className="text-xs text-gray-500 mb-2 text-center">Choose a time period to export as CSV</p>
            <div className="grid grid-cols-2 gap-2">
              {PERIODS.map(period => (
                <button
                  key={period.slug}
                  onClick={() => handleSheetsExport(period)}
                  className="bg-white border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-50 hover:border-blue-400 hover:text-blue-700 active:bg-blue-100 transition-colors"
                >
                  {period.label}
                </button>
              ))}
            </div>
            {sheetsExportMsg && (
              <p className="text-xs text-amber-700 text-center mt-2">{sheetsExportMsg}</p>
            )}
          </div>
        )}

        <h2 className="text-sm font-semibold text-gray-700 mb-3 mt-6 uppercase tracking-wide">Import Historical Data</h2>
        <button
          onClick={generateTemplate}
          className="w-full bg-white border border-gray-300 text-gray-700 py-3.5 rounded-xl font-medium mb-3 hover:bg-gray-50 active:bg-gray-100 transition-colors"
        >
          Download Excel Template
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx"
          onChange={handleImport}
          className="hidden"
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="w-full bg-white border border-gray-300 text-gray-700 py-3.5 rounded-xl font-medium hover:bg-gray-50 active:bg-gray-100 transition-colors disabled:opacity-50"
        >
          {importing ? 'Importing…' : 'Import from Excel'}
        </button>

        {importResult && (
          <div className={`mt-3 rounded-xl p-4 text-sm ${importResult.errors.length > 0 && importResult.added === 0 ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'}`}>
            <p className="font-medium text-gray-800 mb-1">
              {importResult.added} {importResult.added === 1 ? 'entry' : 'entries'} imported
              {importResult.skipped > 0 ? `, ${importResult.skipped} skipped (already exist)` : ''}
            </p>
            {importResult.errors.length > 0 && (
              <ul className="text-red-700 mt-2 space-y-1">
                {importResult.errors.map((err, i) => (
                  <li key={i} className="text-xs">• {err}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
