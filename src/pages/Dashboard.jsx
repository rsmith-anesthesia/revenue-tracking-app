import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { getEntries, getSettings } from '../data/storage'
import { LOCATIONS } from '../data/constants'

// ── By-type config ────────────────────────────────────────────────────────────
const TYPE_COLORS = { clinical: '#2563eb', academic: '#7c3aed', admin: '#0891b2', other: '#6b7280' }
const TYPE_LABELS = { clinical: 'Clinical', academic: 'Academic', admin: 'Admin', other: 'Other' }
const TYPES = ['clinical', 'academic', 'admin', 'other']

// ── By-location config ────────────────────────────────────────────────────────
const LOC_PALETTE = ['#2563eb', '#7c3aed', '#0891b2', '#16a34a', '#ea580c', '#dc2626', '#0d9488', '#9333ea']
const LOC_COLOR = Object.fromEntries(LOCATIONS.map((l, i) => [l, LOC_PALETTE[i % LOC_PALETTE.length]]))
const LOC_SHORT = {
  'Hamilton General Hospital': 'Ham. Gen.',
  'Juravinski Hospital': 'Juravinski',
  'McMaster Hospital': 'McMaster',
  'Guelph General Hospital': 'Guelph',
  'Home Office': 'Home Office',
  'Rockwood OMS': 'Rockwood',
  'Parkway OMS': 'Parkway',
  'University Campus': 'University',
}

// ── By-source config ──────────────────────────────────────────────────────────
const SOURCES = [
  { key: 'ohip',       label: 'OHIP',              fill: '#2563eb' },
  { key: 'afp',        label: 'AFP',               fill: '#7c3aed' },
  { key: 'nonInsured', label: 'Non-Insured',        fill: '#0891b2' },
  { key: 'sessional',  label: 'Sessional Stipend',  fill: '#16a34a' },
  { key: 'onCall',     label: 'On-Call Stipend',    fill: '#ea580c' },
]

// ── Date helpers ──────────────────────────────────────────────────────────────
function todayStr() { return new Date().toISOString().split('T')[0] }

function getWeekRange(dateStr) {
  const d = new Date(dateStr + 'T12:00:00')
  const dow = d.getDay()
  const mon = new Date(d)
  mon.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1))
  const sun = new Date(mon)
  sun.setDate(mon.getDate() + 6)
  return { start: mon.toISOString().split('T')[0], end: sun.toISOString().split('T')[0] }
}

function getMonthRange(dateStr) {
  const d = new Date(dateStr + 'T12:00:00')
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0')
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return { start: `${y}-${m}-01`, end: `${y}-${m}-${String(last).padStart(2, '0')}` }
}

function getYearRange(dateStr) {
  const year = new Date(dateStr + 'T12:00:00').getFullYear()
  return { start: `${year}-01-01`, end: `${year}-12-31` }
}

// ── Summarize functions ───────────────────────────────────────────────────────
function summarizeByType(entries) {
  const byType = { clinical: { hours: 0, revenue: 0 }, academic: { hours: 0, revenue: 0 }, admin: { hours: 0, revenue: 0 }, other: { hours: 0, revenue: 0 } }
  let totalHours = 0, totalRevenue = 0
  for (const e of entries) {
    const t = e.workType || 'other'
    const b = byType[t] || byType.other
    b.hours += Number(e.hoursWorked) || 0
    b.revenue += Number(e.totalRevenue) || 0
    totalHours += Number(e.hoursWorked) || 0
    totalRevenue += Number(e.totalRevenue) || 0
  }
  return { byType, totalHours, totalRevenue }
}

function summarizeByLocation(entries) {
  const byLoc = {}
  let totalHours = 0, totalRevenue = 0
  for (const e of entries) {
    const loc = e.location || 'Unknown'
    if (!byLoc[loc]) byLoc[loc] = { hours: 0, revenue: 0 }
    byLoc[loc].hours += Number(e.hoursWorked) || 0
    byLoc[loc].revenue += Number(e.totalRevenue) || 0
    totalHours += Number(e.hoursWorked) || 0
    totalRevenue += Number(e.totalRevenue) || 0
  }
  return { byLoc, totalHours, totalRevenue }
}

function summarizeBySource(entries) {
  const src = { ohip: 0, afp: 0, nonInsured: 0, sessional: 0, onCall: 0 }
  let totalHours = 0, totalRevenue = 0
  for (const e of entries) {
    src.ohip       += Number(e.ohipRevenue) || 0
    src.afp        += Number(e.afpDollars) || 0
    src.nonInsured += Number(e.nonInsuredRevenue) || 0
    src.sessional  += Number(e.sessionalStipend) || 0
    src.onCall     += e.isOnCall ? (Number(e.onCallStipend) || 0) : 0
    totalHours     += Number(e.hoursWorked) || 0
    totalRevenue   += Number(e.totalRevenue) || 0
  }
  return { src, totalHours, totalRevenue }
}

function fmt(n) { return '$' + Math.round(n).toLocaleString('en-CA') }

// ── Component ─────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const [tab, setTab] = useState('week')
  const [breakdown, setBreakdown] = useState('type')

  const today = todayStr()
  const allEntries = getEntries()
  const settings = getSettings()

  const range = tab === 'week' ? getWeekRange(today) : tab === 'month' ? getMonthRange(today) : getYearRange(today)
  const filtered = allEntries.filter(e => e.date >= range.start && e.date <= range.end)

  // Always compute totals for the summary cards (independent of breakdown view)
  const { totalHours, totalRevenue } = summarizeByType(filtered)

  // On-track (YTD only)
  const dayOfYear = Math.floor((new Date(today + 'T12:00:00') - new Date(`${new Date().getFullYear()}-01-01T12:00:00`)) / 86400000) + 1
  const expectedByNow = settings.annualTarget * (dayOfYear / 365)
  const onTrack = totalRevenue >= expectedByNow
  const pctOfTarget = settings.annualTarget > 0 ? Math.min(100, (totalRevenue / settings.annualTarget) * 100) : 0

  // ── Build chart + table data from selected breakdown ──
  let chartTitle = 'Revenue by Type'
  let chartData = []
  let tableConfig = { cols: ['Category', 'Revenue', 'Hours', '$/hr'], bySource: false }
  let tableRows = []

  if (breakdown === 'type') {
    const { byType } = summarizeByType(filtered)
    chartTitle = 'Revenue by Work Type'
    chartData = TYPES
      .map(t => ({ name: TYPE_LABELS[t], fill: TYPE_COLORS[t], revenue: Math.round(byType[t].revenue), hours: byType[t].hours }))
      .filter(d => d.revenue > 0)
    tableRows = TYPES
      .filter(t => byType[t].hours > 0 || byType[t].revenue > 0)
      .map(t => ({ label: TYPE_LABELS[t], fill: TYPE_COLORS[t], revenue: byType[t].revenue, hours: byType[t].hours }))

  } else if (breakdown === 'location') {
    const { byLoc } = summarizeByLocation(filtered)
    chartTitle = 'Revenue by Location'
    tableConfig.cols = ['Location', 'Revenue', 'Hours', '$/hr']
    chartData = Object.entries(byLoc)
      .map(([loc, d]) => ({ name: LOC_SHORT[loc] || loc, fullName: loc, fill: LOC_COLOR[loc] || '#6b7280', revenue: Math.round(d.revenue), hours: d.hours }))
      .filter(d => d.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue)
    tableRows = Object.entries(byLoc)
      .map(([loc, d]) => ({ label: loc, fill: LOC_COLOR[loc] || '#6b7280', revenue: d.revenue, hours: d.hours }))
      .filter(d => d.revenue > 0 || d.hours > 0)
      .sort((a, b) => b.revenue - a.revenue)

  } else {
    const { src } = summarizeBySource(filtered)
    chartTitle = 'Revenue by Source'
    tableConfig = { cols: ['Source', 'Revenue', '% of Total'], bySource: true }
    chartData = SOURCES
      .map(s => ({ name: s.label, fill: s.fill, revenue: Math.round(src[s.key]) }))
      .filter(d => d.revenue > 0)
    tableRows = SOURCES
      .filter(s => src[s.key] > 0)
      .map(s => ({ label: s.label, fill: s.fill, revenue: src[s.key], pct: totalRevenue > 0 ? (src[s.key] / totalRevenue) * 100 : 0 }))
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-4">Dashboard</h1>

      {/* Period tabs */}
      <div className="flex bg-gray-100 rounded-xl p-1 mb-6">
        {[['week', 'This Week'], ['month', 'This Month'], ['ytd', 'Year to Date']].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
              tab === key ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-500 mb-1">Total Revenue</p>
          <p className="text-xl font-bold text-gray-900">{fmt(totalRevenue)}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4">
          <p className="text-xs text-gray-500 mb-1">Total Hours</p>
          <p className="text-xl font-bold text-gray-900">{totalHours.toFixed(1)}h</p>
        </div>
      </div>

      {/* On-track indicator — YTD only */}
      {tab === 'ytd' && (
        <div className={`rounded-xl p-4 mb-6 ${onTrack ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
          <p className={`text-sm font-semibold mb-1 ${onTrack ? 'text-green-700' : 'text-amber-700'}`}>
            {onTrack ? '✓ On Track' : '⚠ Behind Pace'}
          </p>
          <p className="text-xs text-gray-600 mb-3">
            {fmt(totalRevenue)} earned · {fmt(expectedByNow)} expected by today · {fmt(settings.annualTarget)} annual target
          </p>
          <div className="bg-gray-200 rounded-full h-2 mb-1">
            <div
              className={`h-2 rounded-full transition-all ${onTrack ? 'bg-green-500' : 'bg-amber-500'}`}
              style={{ width: `${pctOfTarget.toFixed(1)}%` }}
            />
          </div>
          <p className="text-xs text-gray-500">{pctOfTarget.toFixed(1)}% of annual target</p>
        </div>
      )}

      {/* Chart + breakdown */}
      {filtered.length === 0 ? (
        <p className="text-gray-400 text-sm text-center mt-8">No entries for this period.</p>
      ) : (
        <>
          {/* Breakdown selector + chart heading */}
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-sm font-medium text-gray-700">{chartTitle}</h2>
            <select
              value={breakdown}
              onChange={e => setBreakdown(e.target.value)}
              className="text-xs border border-gray-300 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="type">By Work Type</option>
              <option value="location">By Location</option>
              <option value="source">By Revenue Source</option>
            </select>
          </div>

          {/* Bar chart */}
          {chartData.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={chartData} margin={{ top: 0, right: 8, left: -16, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `$${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`} />
                  <Tooltip formatter={v => [fmt(v), 'Revenue']} />
                  <Bar dataKey="revenue" radius={[4, 4, 0, 0]}>
                    {chartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Breakdown table */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className={`grid px-4 py-2 bg-gray-50 border-b border-gray-200 ${tableConfig.bySource ? 'grid-cols-3' : 'grid-cols-4'}`}>
              {tableConfig.cols.map((h, i) => (
                <span key={h} className={`text-xs font-medium text-gray-500 ${i > 0 ? 'text-right' : ''}`}>{h}</span>
              ))}
            </div>

            {tableConfig.bySource ? (
              // Revenue source rows: label | revenue | % of total
              tableRows.map((row, i) => (
                <div key={i} className="grid grid-cols-3 px-4 py-3 border-b border-gray-100 last:border-0 items-center">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: row.fill }} />
                    <span className="text-sm text-gray-800">{row.label}</span>
                  </div>
                  <span className="text-sm text-gray-900 text-right font-medium">{fmt(row.revenue)}</span>
                  <span className="text-sm text-gray-600 text-right">{row.pct.toFixed(1)}%</span>
                </div>
              ))
            ) : (
              // Type or location rows: label | revenue | hours | $/hr
              tableRows.map((row, i) => {
                const hourlyRate = row.hours > 0 ? row.revenue / row.hours : 0
                return (
                  <div key={i} className="grid grid-cols-4 px-4 py-3 border-b border-gray-100 last:border-0 items-center">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: row.fill }} />
                      <span className="text-sm text-gray-800 truncate">{row.label}</span>
                    </div>
                    <span className="text-sm text-gray-900 text-right font-medium">{fmt(row.revenue)}</span>
                    <span className="text-sm text-gray-600 text-right">{row.hours.toFixed(1)}h</span>
                    <span className="text-sm text-gray-600 text-right">{hourlyRate > 0 ? fmt(hourlyRate) : '—'}</span>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}
    </div>
  )
}
