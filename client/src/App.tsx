import { BrowserRouter, Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import { InterviewDashboard } from './components/interview-dashboard'
import { AuthFlow } from './components/auth-flow'
import { ProtectedRoute } from './components/protected-route'
import { useAuthStore } from './store/authStore'

// Auth Page — redirects to /interview if already logged in
const AuthPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated, login } = useAuthStore();

  if (isAuthenticated) {
    return <Navigate to="/interview" replace />;
  }

  return (
    <AuthFlow
      onAuthSuccess={(user) => {
        login(user);
        navigate('/interview');
      }}
      onBackToLanding={() => navigate('/')}
    />
  );
};

// Mock Interview Page (protected)
const MockInterviewPage = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  return (
    <InterviewDashboard
      user={user}
      candidateProfile={null}
      onLogout={() => {
        logout();
        navigate('/');
      }}
    />
  );
};

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-zinc-50 text-zinc-900 flex flex-col font-sans">
        <Routes>
          {/* Login is the landing page */}
          <Route path="/" element={<AuthPage />} />
          <Route path="/login" element={<AuthPage />} />

          {/* Protected interview route */}
          <Route element={<ProtectedRoute />}>
            <Route path="/interview" element={<MockInterviewPage />} />
          </Route>

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

export default App
