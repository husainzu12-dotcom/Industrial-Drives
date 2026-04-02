import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import CompanyDetailPage from './pages/CompanyDetailPage'
import CompanyListPage from './pages/CompanyListPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import LedgersPage from './pages/LedgersPage'
import WhatsAppLogsPage from './pages/WhatsAppLogsPage'
import SettingsPage from './pages/SettingsPage'

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="customers" element={<CompanyListPage type="customer" />} />
          <Route path="manufacturers" element={<CompanyListPage type="manufacturer" />} />
          <Route path="customers/:id" element={<CompanyDetailPage type="customer" />} />
          <Route path="manufacturers/:id" element={<CompanyDetailPage type="manufacturer" />} />
          <Route path="ledgers" element={<LedgersPage />} />
          <Route path="whatsapp-logs" element={<WhatsAppLogsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}

export default App
