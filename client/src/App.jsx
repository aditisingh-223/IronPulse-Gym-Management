import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import { LoadingState } from './components/UI';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import MembersPage from './pages/MembersPage';
import MemberProfilePage from './pages/MemberProfilePage';
import PlansPage from './pages/PlansPage';
import AttendancePage from './pages/AttendancePage';
import QRCheckInPage from './pages/QRCheckInPage';
import PaymentsPage from './pages/PaymentsPage';
import SettingsPage from './pages/SettingsPage';
import EnquiriesPage from './pages/EnquiriesPage';
import StaffPage from './pages/StaffPage';
import WorkoutsPage from './pages/WorkoutsPage';
import DietsPage from './pages/DietsPage';
import ProgressPage from './pages/ProgressPage';
import ClassesPage from './pages/ClassesPage';
import StorePage from './pages/StorePage';
import EquipmentPage from './pages/EquipmentPage';
import ExpensesPage from './pages/ExpensesPage';
import CommunicationsPage from './pages/CommunicationsPage';
import FeedbackPage from './pages/FeedbackPage';
import ReportsPage from './pages/ReportsPage';
import MemberPortalPage from './pages/MemberPortalPage';

function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'member' ? '/portal' : '/dashboard'} replace />;
  }
  return <Layout>{children}</Layout>;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <LoadingState label="Loading IronPulse..." />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'member' ? '/portal' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeRedirect />} />

            {/* Staff / Admin Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/enquiries"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist']}>
                  <EnquiriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/members"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer']}>
                  <MembersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/members/:id"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer']}>
                  <MemberProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/plans"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist']}>
                  <PlansPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer']}>
                  <AttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/qr-checkin"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer']}>
                  <QRCheckInPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payments"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist']}>
                  <PaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer']}>
                  <StaffPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/workouts"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'trainer']}>
                  <WorkoutsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/diets"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'trainer']}>
                  <DietsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/progress"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'trainer']}>
                  <ProgressPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/classes"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'trainer', 'member']}>
                  <ClassesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/store"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist']}>
                  <StorePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/equipment"
              element={
                <ProtectedRoute roles={['owner', 'manager']}>
                  <EquipmentPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/expenses"
              element={
                <ProtectedRoute roles={['owner', 'manager']}>
                  <ExpensesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/communications"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist']}>
                  <CommunicationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/feedback"
              element={
                <ProtectedRoute roles={['owner', 'manager', 'receptionist', 'member']}>
                  <FeedbackPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute roles={['owner', 'manager']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute roles={['owner', 'manager']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Member Portal Routes */}
            <Route
              path="/portal"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="overview" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/plan"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="plan" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/payments"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="payments" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/attendance"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="attendance" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/workout"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="workout" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/diet"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="diet" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/progress"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="progress" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portal/profile"
              element={
                <ProtectedRoute roles={['member']}>
                  <MemberPortalPage section="profile" />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
