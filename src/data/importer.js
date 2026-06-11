import * as XLSX from 'xlsx'
import { TASK_NAMES, LOCATIONS, TRAINEES, WORK_TYPE, AFP_DOLLAR_PER_POINT } from './constants'

// ---------------------------------------------------------------------------
// Template generation
// ---------------------------------------------------------------------------

export function generateTemplate() {
  const wb = XLSX.utils.book_new()

  // Sheet 1: Data entry
  const headers = [
    'Date',
    'Task',
    'Location',
    'Start Time',
    'End Time',
    'Surgical Service',
    'Surgeon',
    'Trainee',
    'On Call',
    'On-Call Stipend ($)',
    'OHIP Revenue ($)',
    'AFP Points',
    'Non-Insured Revenue ($)',
    'Sessional Stipend ($)',
  ]

  const example = [
    '2026-01-15',
    'Clinical Day (In-hospital)',
    'Hamilton General Hospital',
    '07:00',
    '15:30',
    'Cardiac Surgery',
    'Dr. Smith',
    'Resident',
    'FALSE',
    0,
    850,
    3,
    0,
    440,
  ]

  const ws = XLSX.utils.aoa_to_sheet([headers, example])

  ws['!cols'] = [
    { wch: 13 }, // Date
    { wch: 30 }, // Task
    { wch: 28 }, // Location
    { wch: 12 }, // Start Time
    { wch: 12 }, // End Time
    { wch: 20 }, // Surgical Service
    { wch: 18 }, // Surgeon
    { wch: 12 }, // Trainee
    { wch: 10 }, // On Call
    { wch: 18 }, // On-Call Stipend
    { wch: 16 }, // OHIP Revenue
    { wch: 12 }, // AFP Points
    { wch: 22 }, // Non-Insured Revenue
    { wch: 20 }, // Sessional Stipend
  ]

  XLSX.utils.book_append_sheet(wb, ws, 'Data')

  // Sheet 2: Valid Values reference
  const maxLen = Math.max(TASK_NAMES.length, LOCATIONS.length, TRAINEES.length)
  const validRows = [
    ['TASK (copy exactly)', 'LOCATION (copy exactly)', 'TRAINEE'],
    ...Array.from({ length: maxLen }, (_, i) => [
      TASK_NAMES[i] ?? '',
      LOCATIONS[i] ?? '',
      TRAINEES[i] ?? '',
    ]),
  ]

  const ws2 = XLSX.utils.aoa_to_sheet(validRows)
  ws2['!cols'] = [{ wch: 35 }, { wch: 30 }, { wch: 15 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Valid Values')

  XLSX.writeFile(wb, 'revenue-tracker-template.xlsx')
}

// ---------------------------------------------------------------------------
// File parsing
// ---------------------------------------------------------------------------

export function parseWorkbook(file) {
  return new Promise((resolve) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      const data = new Uint8Array(e.target.result)
      const wb = XLSX.read(data, { type: 'array', cellDates: true })

      const ws = wb.Sheets[wb.SheetNames[0]]
      // raw: true gives Date objects for date cells, numbers for number cells, strings for text
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true })

      const imported = []
      const errors = []

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i] ?? []
        if (!row[0] && !row[1]) continue  // blank row

        const [
          rawDate, taskName, location, rawStart, rawEnd,
          surgicalService, surgeonName, trainee, onCallRaw,
          onCallStipend, ohipRevenue, afpPoints, nonInsuredRevenue, sessionalStipend,
        ] = row

        const excelRow = i + 1  // 1-based Excel row number for error messages

        // --- Date ---
        const date = parseDate(rawDate)
        if (!date) {
          errors.push(`Row ${excelRow}: invalid date "${rawDate}" — use YYYY-MM-DD (e.g. 2026-01-15)`)
          continue
        }

        // --- Task ---
        const task = String(taskName ?? '').trim()
        if (!TASK_NAMES.includes(task)) {
          errors.push(`Row ${excelRow}: unknown task "${task}" — see Valid Values sheet`)
          continue
        }

        // --- Location ---
        const loc = String(location ?? '').trim()
        if (!LOCATIONS.includes(loc)) {
          errors.push(`Row ${excelRow}: unknown location "${loc}" — see Valid Values sheet`)
          continue
        }

        // --- Times ---
        const startTime = parseTime(rawStart)
        const endTime = parseTime(rawEnd)
        if (!startTime || !endTime) {
          errors.push(`Row ${excelRow}: invalid time — use HH:MM format (e.g. 07:00)`)
          continue
        }

        const isOnCall = String(onCallRaw ?? '').toUpperCase() === 'TRUE'
        const afpPts = Number(afpPoints) || 0
        const afpDollars = afpPts * AFP_DOLLAR_PER_POINT
        const hoursWorked = calcHours(startTime, endTime)
        const totalRevenue =
          (Number(ohipRevenue) || 0) +
          afpDollars +
          (Number(nonInsuredRevenue) || 0) +
          (Number(sessionalStipend) || 0) +
          (isOnCall ? (Number(onCallStipend) || 0) : 0)

        const id = `import_${date}_${task}_${startTime}`.replace(/[^a-zA-Z0-9_-]/g, '_')

        imported.push({
          id,
          date,
          taskName: task,
          workType: WORK_TYPE[task] || 'other',
          location: loc,
          startTime,
          endTime,
          hoursWorked,
          surgicalService: String(surgicalService ?? '').trim(),
          surgeonName: String(surgeonName ?? '').trim(),
          trainee: TRAINEES.includes(String(trainee ?? '').trim()) ? String(trainee).trim() : 'None',
          isOnCall,
          onCallStipend: Number(onCallStipend) || 0,
          ohipRevenue: Number(ohipRevenue) || 0,
          afpPoints: afpPts,
          afpDollars,
          nonInsuredRevenue: Number(nonInsuredRevenue) || 0,
          sessionalStipend: Number(sessionalStipend) || 0,
          totalRevenue,
        })
      }

      resolve({ imported, errors })
    }

    reader.readAsArrayBuffer(file)
  })
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseDate(val) {
  if (!val) return null
  // SheetJS Date object (from a cell formatted as Date in Excel)
  if (val instanceof Date) {
    const y = val.getFullYear()
    const m = String(val.getMonth() + 1).padStart(2, '0')
    const d = String(val.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  const s = String(val).trim()
  // YYYY-MM-DD string
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  // Try any other date string (e.g. "Jan 15 2026", "15/01/2026")
  const parsed = new Date(s)
  if (!isNaN(parsed)) {
    const y = parsed.getFullYear()
    const m = String(parsed.getMonth() + 1).padStart(2, '0')
    const d = String(parsed.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  return null
}

function parseTime(val) {
  if (val === undefined || val === null || val === '') return null
  // SheetJS Date object for a time cell
  if (val instanceof Date) {
    const h = String(val.getUTCHours()).padStart(2, '0')
    const m = String(val.getUTCMinutes()).padStart(2, '0')
    return `${h}:${m}`
  }
  // Plain string "07:00" or "7:00"
  const s = String(val).trim()
  if (/^\d{1,2}:\d{2}$/.test(s)) {
    const [h, m] = s.split(':')
    return `${h.padStart(2, '0')}:${m}`
  }
  // Excel time as a fraction of a day (0.291666... = 07:00)
  const num = Number(s)
  if (!isNaN(num) && num >= 0 && num < 1) {
    const totalMins = Math.round(num * 24 * 60)
    const h = String(Math.floor(totalMins / 60)).padStart(2, '0')
    const m = String(totalMins % 60).padStart(2, '0')
    return `${h}:${m}`
  }
  return null
}

function calcHours(start, end) {
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const mins = (eh * 60 + em) - (sh * 60 + sm)
  return mins > 0 ? mins / 60 : 0
}
