import { Routes, Route, Navigate } from 'react-router-dom'
import EntryForm from './pages/EntryForm'
import Log from './pages/Log'
import Dashboard from './pages/Dashboard'
import Settings from './pages/Settings'
import BottomNav from './components/BottomNav'

export default function App() {
  return (
    <div className="max-w-md mx-auto min-h-screen bg-white relative pb-20">
      <Routes>
        <Route path="/" element={<EntryForm />} />
        <Route path="/log" element={<Log />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </div>
  )
}
