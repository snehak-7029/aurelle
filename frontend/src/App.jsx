import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAdmin, RequireAuth } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import About from './pages/About';
import AdminDashboard from './pages/AdminDashboard';
import AdminLogin from './pages/AdminLogin';
import AIStyleAssistant from './pages/AIStyleAssistant';
import Analytics from './pages/Analytics';
import CapsuleWardrobe from './pages/CapsuleWardrobe';
import DiscoverFashion from './pages/DiscoverFashion';
import Home from './pages/Home';
import LoginRegister from './pages/LoginRegister';
import MyWishlist from './pages/MyWishlist';
import Preferences from './pages/Preferences';
import Support from './pages/Support';
import UserDashboard from './pages/UserDashboard';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Layout>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/auth" element={<LoginRegister />} />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/discover" element={<DiscoverFashion />} />
                <Route path="/assistant" element={<AIStyleAssistant />} />
                <Route path="/capsule" element={<CapsuleWardrobe />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/about" element={<About />} />

                {/* Protected Customer Routes */}
                <Route
                  path="/dashboard"
                  element={
                    <RequireAuth>
                      <UserDashboard />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/preferences"
                  element={
                    <RequireAuth>
                      <Preferences />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/wishlist"
                  element={
                    <RequireAuth>
                      <MyWishlist />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/support"
                  element={
                    <RequireAuth>
                      <Support />
                    </RequireAuth>
                  }
                />

                {/* Protected Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <RequireAdmin>
                      <AdminDashboard />
                    </RequireAdmin>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
