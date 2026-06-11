import { useState, useEffect } from 'react'
import {
  TASK_NAMES, LOCATIONS, IN_HOSPITAL_LOCATIONS,
  WORK_TYPE, TRAINEES, SESSIONAL_HIGH, SESSIONAL_LOW, AFP_DOLLAR_PER_POINT,
} from '../data/constants'
import { saveEntry } from '../data/storage'

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function parseHours(start, end) {
  if (!start || !end) return 0
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const mins = (eh * 60 + em) - (sh * 60 + sm)
  return mins > 0 ? mins / 60 : 0
}

function calcSessionalStipend(taskName, location, date, hours) {
  if (taskName !== 'Clinical Day (In-hospital)') return 0
  if (!IN_HOSPITAL_LOCATIONS.includes(location)) return 0
  if (!date || hours <= 0) return 0
  if (date < '2026-04-01') return 0
  const dow = new Date(date + 'T12:00:00').getDay()
  if (dow === 0 || dow === 6) return 0
  return hours >= 7.5 ? SESSIONAL_HIGH : SESSIONAL_LOW
}

const EMPTY = {
  date: todayStr(),
  taskName: '',
  location: '',
  startTime: '',
  endTime: '',
  surgicalService: '',
  surgeonName: '',
  trainee: 'None',
  isOnCall: false,
  onCallStipend: '',
  ohipRevenue: '',
  afpPoints: '',
  nonInsuredRevenue: '',
  sessionalStipend: '',
}

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-gray-900 text-base bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'

function isCompleteTime(t) {
  return /^\d{1,2}:\d{2}$/.test(t)
}

function TimeInput({ value, onChange, placeholder }) {
  function handleChange(e) {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4)
    if (digits.length < 3) {
      onChange(digits)
    } else {
      onChange(`${digits.slice(0, 2)}:${digits.slice(2)}`)
    }
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      value={value}
      onChange={handleChange}
      placeholder={placeholder}
      maxLength={5}
      className={inputCls}
    />
  )
}

function Field({ label, children }) {
  return (
    <div className="mb-3">
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {children}
    </div>
  )
}

export default function EntryForm() {
  const [form, setForm] = useState({ ...EMPTY })
  const [saved, setSaved] = useState(false)

  const isClinical = form.taskName.startsWith('Clinical')
  const hours = parseHours(form.startTime, form.endTime)
  const autoStipend = calcSessionalStipend(form.taskName, form.location, form.date, hours)
  const afpDollars = (Number(form.afpPoints) || 0) * AFP_DOLLAR_PER_POINT
  const totalRevenue =
    (Number(form.ohipRevenue) || 0) +
    afpDollars +
    (Number(form.nonInsuredRevenue) || 0) +
    (Number(form.sessionalStipend) || 0) +
    (form.isOnCall ? (Number(form.onCallStipend) || 0) : 0)

  useEffect(() => {
    setForm(f => ({ ...f, sessionalStipend: autoStipend > 0 ? String(autoStipend) : '' }))
  }, [autoStipend])

  function set(field, value) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function handleSave() {
    if (!form.date || !form.taskName || !form.location || !isCompleteTime(form.startTime) || !isCompleteTime(form.endTime)) {
      alert('Please fill in date, task, location, and start/end times (e.g. 07:30).')
      return
    }
    saveEntry({
      ...form,
      id: Date.now().toString(),
      workType: WORK_TYPE[form.taskName] || 'other',
      hoursWorked: hours,
      afpDollars,
      totalRevenue,
    })
    setForm({ ...EMPTY, date: todayStr() })
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Log Entry</h1>

      {saved && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-3 mb-4 text-sm font-medium">
          Entry saved successfully.
        </div>
      )}

      {/* Date, Task, Location */}
      <Field label="Date">
        <input type="date" value={form.date} onChange={e => set('date', e.target.value)} className={inputCls} />
      </Field>
      <Field label="Task">
        <select value={form.taskName} onChange={e => set('taskName', e.target.value)} className={inputCls}>
          <option value="">Select a task...</option>
          {TASK_NAMES.map(t => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Location">
        <select value={form.location} onChange={e => set('location', e.target.value)} className={inputCls}>
          <option value="">Select a location...</option>
          {LOCATIONS.map(l => <option key={l}>{l}</option>)}
        </select>
      </Field>

      {/* Time */}
      <div className="flex gap-3 mb-1">
        <div className="flex-1">
          <Field label="Start Time">
            <TimeInput value={form.startTime} onChange={v => set('startTime', v)} placeholder="07:00" />
          </Field>
        </div>
        <div className="flex-1">
          <Field label="End Time">
            <TimeInput value={form.endTime} onChange={v => set('endTime', v)} placeholder="15:30" />
          </Field>
        </div>
      </div>
      {isCompleteTime(form.startTime) && isCompleteTime(form.endTime) && hours > 0 && (
        <p className="text-sm text-gray-500 mb-4">{hours.toFixed(2)} hours worked</p>
      )}

      {/* Clinical Details */}
      {isClinical && (
        <div className="border-t border-gray-100 pt-4 mt-2 mb-2">
          <h2 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Clinical Details</h2>
          <Field label="Surgical Service">
            <input
              type="text"
              value={form.surgicalService}
              onChange={e => set('surgicalService', e.target.value)}
              placeholder="e.g. Cardiac Surgery"
              className={inputCls}
            />
          </Field>
          <Field label="Surgeon">
            <input
              type="text"
              value={form.surgeonName}
              onChange={e => set('surgeonName', e.target.value)}
              placeholder="e.g. Dr. Smith"
              className={inputCls}
            />
          </Field>
          <Field label="Trainee Present">
            <select value={form.trainee} onChange={e => set('trainee', e.target.value)} className={inputCls}>
              {TRAINEES.map(t => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Shift Type">
            <div className="flex gap-2 mt-1">
              {['Scheduled', 'On-Call'].map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => set('isOnCall', opt === 'On-Call')}
                  className={`flex-1 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
                    (opt === 'On-Call') === form.isOnCall
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-gray-700 border-gray-300'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </Field>
          {form.isOnCall && (
            <Field label="On-Call Stipend ($)">
              <input
                type="number"
                value={form.onCallStipend}
                onChange={e => set('onCallStipend', e.target.value)}
                placeholder="0"
                className={inputCls}
                min="0"
              />
            </Field>
          )}
        </div>
      )}

      {/* Revenue */}
      <div className="border-t border-gray-100 pt-4 mt-2 mb-2">
        <h2 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Revenue</h2>
        <Field label="OHIP Revenue ($)">
          <input
            type="number"
            value={form.ohipRevenue}
            onChange={e => set('ohipRevenue', e.target.value)}
            placeholder="0"
            className={inputCls}
            min="0"
          />
        </Field>
        <Field label={`AFP Points${afpDollars > 0 ? ` — $${afpDollars.toLocaleString('en-CA')}` : ''}`}>
          <input
            type="number"
            value={form.afpPoints}
            onChange={e => set('afpPoints', e.target.value)}
            placeholder="0"
            className={inputCls}
            min="0"
          />
        </Field>
        <Field label="Non-Insured Revenue ($)">
          <input
            type="number"
            value={form.nonInsuredRevenue}
            onChange={e => set('nonInsuredRevenue', e.target.value)}
            placeholder="0"
            className={inputCls}
            min="0"
          />
        </Field>
        {autoStipend > 0 && (
          <Field label={`Sessional Stipend ($) — eligible for $${autoStipend}`}>
            <input
              type="number"
              value={form.sessionalStipend}
              onChange={e => set('sessionalStipend', e.target.value)}
              className={inputCls}
              min="0"
            />
          </Field>
        )}
      </div>

      {/* Total */}
      {totalRevenue > 0 && (
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-6 flex justify-between items-center">
          <span className="text-sm font-medium text-blue-700">Total Revenue</span>
          <span className="text-xl font-bold text-blue-900">
            ${totalRevenue.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      )}

      <button
        onClick={handleSave}
        className="w-full bg-blue-600 text-white py-3.5 rounded-xl font-semibold text-base hover:bg-blue-700 active:bg-blue-800 transition-colors"
      >
        Save Entry
      </button>
    </div>
  )
}
