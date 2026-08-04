import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Scissors } from "lucide-react";

const dashPath = (role) => (role === "admin" ? "/admin" : role === "barbeiro" ? "/barbeiro" : "/painel");

export default function Auth() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "cliente", salon_name: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.get("dono")) { setMode("register"); setForm((f) => ({ ...f, role: "dono" })); }
  }, [params]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      let user;
      if (mode === "login") user = await login(form.email, form.password);
      else user = await register(form);
      toast.success(`Bem-vindo, ${user.name.split(" ")[0]}!`);
      navigate(dashPath(user.role));
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao autenticar");
    }
    setBusy(false);
  };

  const googleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/painel";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 relative overflow-hidden">
      <img src="https://images.unsplash.com/photo-1647140655214-e4a2d914971f" alt="" className="absolute inset-0 w-full h-full object-cover opacity-20" />
      <div className="absolute inset-0 bg-black/70" />
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md bg-black/60 backdrop-blur-2xl border border-white/10 rounded-sm p-8 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-2 mb-8">
          <Scissors className="w-5 h-5 text-[#D4AF37]" />
          <span className="font-serif text-2xl">Salão<span className="text-[#D4AF37]">Noir</span></span>
        </div>
        <h1 className="font-serif text-3xl tracking-tight mb-1">{mode === "login" ? "Bem-vindo de volta" : "Criar conta"}</h1>
        <p className="text-zinc-500 text-sm mb-6">{mode === "login" ? "Entre para gerenciar seus agendamentos." : "Cadastre-se para agendar seu horário."}</p>

        <Button onClick={googleLogin} data-testid="google-login-btn" variant="outline"
          className="w-full h-11 mb-5 bg-white text-black hover:bg-zinc-200 border-0 font-medium gap-2">
          <svg className="w-4 h-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Continuar com Google
        </Button>

        <div className="flex items-center gap-3 mb-5">
          <div className="h-px bg-zinc-800 flex-1" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-600">ou</span>
          <div className="h-px bg-zinc-800 flex-1" />
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === "register" && (
            <div>
              <Label className="text-xs text-zinc-400">Nome completo</Label>
              <Input value={form.name} onChange={set("name")} required data-testid="auth-name-input"
                className="mt-1 bg-zinc-900 border-zinc-800 focus:border-[#D4AF37] h-11" placeholder="Seu nome" />
            </div>
          )}
          <div>
            <Label className="text-xs text-zinc-400">E-mail</Label>
            <Input type="email" value={form.email} onChange={set("email")} required data-testid="auth-email-input"
              className="mt-1 bg-zinc-900 border-zinc-800 focus:border-[#D4AF37] h-11" placeholder="voce@email.com" />
          </div>
          <div>
            <Label className="text-xs text-zinc-400">Senha</Label>
            <Input type="password" value={form.password} onChange={set("password")} required data-testid="auth-password-input"
              className="mt-1 bg-zinc-900 border-zinc-800 focus:border-[#D4AF37] h-11" placeholder="••••••••" />
          </div>
          {mode === "register" && (
            <div>
              <Label className="text-xs text-zinc-400">Tipo de conta</Label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {[["cliente", "Cliente"], ["barbeiro", "Barbeiro"], ["dono", "Dono"]].map(([r, lbl]) => (
                  <button type="button" key={r} onClick={() => setForm({ ...form, role: r })} data-testid={`role-${r}`}
                    className={`h-10 rounded-sm border text-sm transition-colors ${form.role === r ? "border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/10" : "border-zinc-800 text-zinc-400 hover:border-zinc-600"}`}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          )}
          {mode === "register" && form.role === "dono" && (
            <div>
              <Label className="text-xs text-zinc-400">Nome do salão</Label>
              <Input value={form.salon_name} onChange={set("salon_name")} required data-testid="auth-salon-name-input"
                className="mt-1 bg-zinc-900 border-zinc-800 focus:border-[#D4AF37] h-11" placeholder="Ex.: Barbearia do João" />
            </div>
          )}
          <Button type="submit" disabled={busy} data-testid="auth-submit-btn"
            className="w-full h-11 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold transition-colors">
            {busy ? "Aguarde..." : mode === "login" ? "Entrar" : "Criar conta"}
          </Button>
        </form>

        <p className="text-center text-sm text-zinc-500 mt-6">
          {mode === "login" ? "Não tem conta?" : "Já tem conta?"}{" "}
          <button onClick={() => setMode(mode === "login" ? "register" : "login")} data-testid="auth-toggle-mode"
            className="text-[#D4AF37] hover:underline">{mode === "login" ? "Cadastre-se" : "Entrar"}</button>
        </p>
      </motion.div>
    </div>
  );
}
