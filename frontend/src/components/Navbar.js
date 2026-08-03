import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui/button";
import { Scissors, LogOut, LayoutDashboard } from "lucide-react";

const dashPath = (role) =>
  role === "admin" ? "/admin" : role === "barbeiro" ? "/barbeiro" : "/painel";

export const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-black/60 backdrop-blur-2xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group" data-testid="nav-logo">
          <Scissors className="w-5 h-5 text-[#D4AF37] group-hover:rotate-45 transition-transform" />
          <span className="font-serif text-xl tracking-tight">Salão<span className="text-[#D4AF37]">Noir</span></span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-sm text-zinc-400">
          <Link to="/#servicos" className="hover:text-white transition-colors" data-testid="nav-services">Serviços</Link>
          <Link to="/#barbeiros" className="hover:text-white transition-colors" data-testid="nav-barbers">Barbeiros</Link>
          <Link to="/agendar" className="hover:text-white transition-colors" data-testid="nav-book">Agendar</Link>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Button variant="ghost" size="sm" className="text-zinc-300 hover:text-white hover:bg-zinc-900"
                onClick={() => navigate(dashPath(user.role))} data-testid="nav-dashboard">
                <LayoutDashboard className="w-4 h-4 mr-1" /> Painel
              </Button>
              <Button variant="ghost" size="sm" className="text-zinc-400 hover:text-white hover:bg-zinc-900"
                onClick={() => { logout(); navigate("/"); }} data-testid="nav-logout">
                <LogOut className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <Button size="sm" className="rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] hover:scale-[1.03] active:scale-95 transition-transform font-medium"
              onClick={() => navigate("/entrar")} data-testid="nav-login">
              Entrar
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};
