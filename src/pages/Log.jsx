import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { getEntries } from '../data/storage'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(dateStr) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-CA', {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

function fmtMoney(n) {
  return '$' + Number(n || 0).toLocaleString('en-CA', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

const TYPE_CONFIG = {
  clinical:  { label: 'Clinical',  border: 'border-l-blue-500',   badge: 'bg-blue-100 text-blue-700 border-blue-200' },
  academic:  { label: 'Academic',  border: 'border-l-violet-500', badge: 'bg-violet-100 text-violet-700 border-violet-200' },
  admin:     { label: 'Admin',     border: 'border-l-cyan-500',   badge: 'bg-cyan-100 text-cyan-700 border-cyan-200' },
  other:     { label: 'Other',     border: 'border-l-gray-400',   badge: 'bg-gray-100 text-gray-600 border-gray-200' },
}

// ── List view ─────────────────────────────────────────────────────────────────

export default function Log() {
  const [selected, setSelected] = useState(null)
  const entries = getEntries().sort((a, b) => b.date.localeCompare(a.date))

  if (selected) {
    return <EntryDetail entry={selected} onBack={() => setSelected(null)} />
  }

  return (
    <div className="px-4 pt-6 pb-8">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">History</h1>

      {entries.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center mt-20">
          No entries yet. Tap Add to log your first day.
        </p>
      ) : (
        <div className="space-y-2">
          {entries.map(e => {
            const cfg = TYPE_CONFIG[e.workType] || TYPE_CONFIG.other
            return (
              <Card
                key={e.id}
                onClick={() => setSelected(e)}
                className={`border-l-4 ${cfg.border} cursor-pointer hover:shadow-md active:scale-[0.99] transition-all`}
              >
                <CardContent className="px-4 py-3">
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm text-foreground leading-snug truncate">
                        {e.taskName}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          {fmtDate(e.date)} · {Number(e.hoursWorked || 0).toFixed(1)}h
                        </span>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${cfg.badge}`}>
                          {cfg.label}
                        </Badge>
                        {e.isOnCall && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-amber-50 text-amber-700 border-amber-200">
                            On-Call
                          </Badge>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-blue-700 shrink-0 mt-0.5">
                      {fmtMoney(e.totalRevenue)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Detail view ───────────────────────────────────────────────────────────────

function EntryDetail({ entry, onBack }) {
  const cfg = TYPE_CONFIG[entry.workType] || TYPE_CONFIG.other

  const rows = [
    ['Date', new Date(entry.date + 'T12:00:00').toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })],
    ['Location', entry.location],
    ['Hours Worked', Number(entry.hoursWorked || 0).toFixed(2)],
    ['Work Type', cfg.label],
    entry.surgicalService ? ['Surgical Service', entry.surgicalService] : null,
    entry.surgeonName ? ['Surgeon', entry.surgeonName] : null,
    entry.trainee && entry.trainee !== 'None' ? ['Trainee', entry.trainee] : null,
    ['Shift Type', entry.isOnCall ? 'On-Call' : 'Scheduled'],
    entry.isOnCall && Number(entry.onCallStipend) > 0 ? ['On-Call Stipend', fmtMoney(entry.onCallStipend)] : null,
    Number(entry.ohipRevenue) > 0 ? ['OHIP Revenue', fmtMoney(entry.ohipRevenue)] : null,
    Number(entry.afpPoints) > 0 ? ['AFP Points', `${entry.afpPoints} pts (${fmtMoney(entry.afpDollars)})`] : null,
    Number(entry.nonInsuredRevenue) > 0 ? ['Non-Insured Revenue', fmtMoney(entry.nonInsuredRevenue)] : null,
    Number(entry.sessionalStipend) > 0 ? ['Sessional Stipend', fmtMoney(entry.sessionalStipend)] : null,
  ].filter(Boolean)

  return (
    <div className="px-4 pt-6 pb-8">
      <Button variant="ghost" size="sm" onClick={onBack} className="mb-4 -ml-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50">
        <ChevronLeft className="w-4 h-4 mr-1" />
        Back to History
      </Button>

      <div className="flex items-start justify-between mb-1">
        <h1 className="text-lg font-semibold text-foreground leading-snug flex-1 pr-4">{entry.taskName}</h1>
        <Badge variant="outline" className={`shrink-0 mt-0.5 ${cfg.badge}`}>{cfg.label}</Badge>
      </div>
      <p className="text-sm text-muted-foreground mb-2">{fmtDate(entry.date)}</p>
      <p className="text-3xl font-bold text-blue-900 mb-6">
        ${Number(entry.totalRevenue || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </p>

      <Card>
        <CardContent className="p-0">
          {rows.map(([label, value], i) => (
            <div key={i}>
              <div className="flex justify-between items-center px-4 py-3">
                <span className="text-sm text-muted-foreground">{label}</span>
                <span className="text-sm font-medium text-foreground text-right max-w-[60%]">{value}</span>
              </div>
              {i < rows.length - 1 && <Separator />}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
