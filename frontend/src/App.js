import "./App.css";
import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Home from "./pages/Home";
import SalonPage from "./pages/SalonPage";
import Auth from "./pages/Auth";
import AuthCallback from "./pages/AuthCallback";
import Booking from "./pages/Booking";
import Dashboard from "./pages/Dashboard";
import BarberDashboard from "./pages/BarberDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import PaymentResult from "./pages/PaymentResult";
import { Scissors } from "lucide-react";

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Scissors className="w-8 h-8 text-[#D4AF37] animate-spin" />
    </div>
  );
  if (!user) return <Navigate to="/entrar" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/painel" replace />;
  return children;
}

function AppRouter() {
  const location = useLocation();
  if (location.hash?.includes("session_id=")) return <AuthCallback />;
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/salao/:slug" element={<SalonPage />} />
      <Route path="/entrar" element={<Auth />} />
      <Route path="/salao/:slug/agendar" element={<Booking />} />
      <Route path="/agendar" element={<Navigate to="/salao/salao-noir/agendar" replace />} />
      <Route path="/painel" element={<Protected><Dashboard /></Protected>} />
      <Route path="/barbeiro" element={<Protected roles={["barbeiro", "admin"]}><BarberDashboard /></Protected>} />
      <Route path="/admin" element={<Protected roles={["admin"]}><AdminDashboard /></Protected>} />
      <Route path="/payment/success" element={<PaymentResult status="success" />} />
      <Route path="/payment/cancel" element={<PaymentResult status="cancel" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <div className="App">
      <div className="grain" />
      <BrowserRouter>
        <AuthProvider>
          <AppRouter />
          <Toaster position="top-right" theme="dark" />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
