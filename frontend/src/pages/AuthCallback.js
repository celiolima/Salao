import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Scissors } from "lucide-react";

const dashPath = (role) => (role === "admin" ? "/admin" : role === "barbeiro" ? "/barbeiro" : "/painel");

export default function AuthCallback() {
  const { googleSession } = useAuth();
  const navigate = useNavigate();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const hash = window.location.hash;
    const match = hash.match(/session_id=([^&]+)/);
    if (!match) { navigate("/entrar"); return; }
    (async () => {
      try {
        const user = await googleSession(decodeURIComponent(match[1]));
        window.history.replaceState(null, "", window.location.pathname);
        navigate(dashPath(user.role));
      } catch {
        navigate("/entrar");
      }
    })();
  }, [googleSession, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <Scissors className="w-8 h-8 text-[#D4AF37] animate-spin" />
      <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">Autenticando...</p>
    </div>
  );
}
