import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import EducatorLayout from './components/EducatorLayout';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import './index.css';
import Discover from './pages/Discover';
import Home from './pages/Home';
import Notifications from './pages/Notifications';
import EducatorSignUp from './pages/auth/EducatorSignUp';
import Login from './pages/auth/Login';
import StudentSignUp from './pages/auth/StudentSignUp';
import EducatorAnalytics from './pages/educator/EducatorAnalytics';
import EducatorHome from './pages/educator/EducatorHome';
import EducatorProfile from './pages/educator/EducatorProfile';
import ScheduleStream from './pages/educator/ScheduleStream';
import GoLive from './pages/educator/GoLive';
import LiveStream from './pages/LiveStream';
import StudentProfile from './pages/profile/StudentProfile';

// These are components, not plain functions — React evaluates them at render time,
// AFTER localStorage is updated, so auth checks are always fresh.
function StudentGuard() {
  if (!localStorage.getItem('accessToken')) return <Navigate to="/login" replace />;
  return (
    <div className="flex min-h-screen bg-(--bg-0) app-shell">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden app-main app-main--student">
        <Navbar />
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="home" element={<Home />} />
            <Route path="profile" element={<StudentProfile />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="discover" element={<Discover />} />
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function EducatorGuard() {
  if (!localStorage.getItem('accessToken') || localStorage.getItem('userRole') !== 'educator')
    return <Navigate to="/login" replace />;
  return <EducatorLayout />;
}

// Any logged-in user (student or educator) — no layout wrapper
function AuthGuard({ children }: { children: React.ReactNode }) {
  if (!localStorage.getItem('accessToken')) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<StudentSignUp />} />
        <Route path="/educator-signup" element={<EducatorSignUp />} />
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Educator-protected routes */}
        <Route path="/educator-home" element={<EducatorGuard />}>
          <Route index element={<EducatorHome />} />
        </Route>
        <Route path="/educator-analytics" element={<EducatorGuard />}>
          <Route index element={<EducatorAnalytics />} />
        </Route>
        <Route path="/educator-profile" element={<EducatorGuard />}>
          <Route index element={<EducatorProfile />} />
        </Route>
        <Route path="/educator-schedule" element={<EducatorGuard />}>
          <Route index element={<ScheduleStream />} />
        </Route>
        <Route path="/educator-golive" element={<EducatorGuard />}>
          <Route index element={<GoLive />} />
        </Route>
        <Route path="/live/:streamId" element={<AuthGuard><LiveStream /></AuthGuard>} />

        {/* Student-protected routes */}
        <Route path="/*" element={<StudentGuard />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
