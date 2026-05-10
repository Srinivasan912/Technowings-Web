import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '@/hooks/useAuth';
import { ThemeProvider } from '@/hooks/useTheme';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';

// Auth Pages
import Login from '@/pages/Login';
import Signup from '@/pages/Signup';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';

// App Pages
import Dashboard from '@/pages/Dashboard';
import Attendance from '@/pages/Attendance';
import Expenses from '@/pages/Expenses';
import Income from '@/pages/Income';
import Passwords from '@/pages/Passwords';
import Links from '@/pages/Links';
import Addresses from '@/pages/Addresses';
import Reminders from '@/pages/Reminders';
import Todos from '@/pages/Todos';
import AdminUsers from '@/pages/AdminUsers';
import Settings from '@/pages/Settings';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Protected Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="attendance" element={<Attendance />} />
              <Route path="expenses" element={<Expenses />} />
              <Route path="income" element={<Income />} />
              <Route path="passwords" element={<Passwords />} />
              <Route path="links" element={<Links />} />
              <Route path="addresses" element={<Addresses />} />
              <Route path="reminders" element={<Reminders />} />
              <Route path="todos" element={<Todos />} />
              <Route path="settings" element={<Settings />} />
              <Route
                path="admin/users"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'manager']}>
                    <AdminUsers />
                  </ProtectedRoute>
                }
              />
            </Route>

            {/* Catch all */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: 'var(--toast-bg)',
              color: 'var(--toast-color)',
              borderRadius: '0.75rem',
              padding: '0.75rem 1rem',
            },
          }}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}
