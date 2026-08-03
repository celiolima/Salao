import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import api, { brl } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { CalendarDays, Clock, User } from "lucide-react";

export default function BarberDashboard() {
  const { user } = useAuth();
  const [appts, setAppts] = useState([]);

  const load = () => api.get("/appointments").then((r) => setAppts(r.data));
  useEffect(() => { load(); }, []);

  const setStatus = async (id, status) => {
    try { await api.patch(`/appointments/${id}`, { status }); toast.success("Status atualizado"); load(); }
    catch { toast.error("Erro"); }
  };

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar />
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-28 pb-20">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-2">Painel do barbeiro</p>
        <h1 className="font-serif text-4xl tracking-tight mb-10">Minha Agenda</h1>
        {appts.length === 0 ? (
          <p className="text-zinc-600">Nenhum agendamento vinculado a você ainda. Peça ao administrador para associar seu perfil de barbeiro.</p>
        ) : (
          <div className="space-y-3">
            {appts.map((a, i) => (
              <motion.div key={a.appointment_id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="border border-zinc-800 rounded-sm p-5 flex items-center gap-5 flex-wrap" data-testid={`barber-appt-${a.appointment_id}`}>
                <div className="flex-1 min-w-[160px]">
                  <h3 className="font-serif text-xl">{a.service?.name}</h3>
                  <p className="text-sm text-zinc-500 flex items-center gap-1"><User className="w-3 h-3" />{a.user_name}</p>
                </div>
                <div className="font-mono text-sm text-zinc-400 flex flex-col gap-1">
                  <span className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-[#D4AF37]" />{new Date(a.date + "T00:00").toLocaleDateString("pt-BR")}</span>
                  <span className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-[#D4AF37]" />{a.time}</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setStatus(a.appointment_id, "concluido")} className="rounded-full bg-zinc-800 hover:bg-zinc-700 text-white">Concluir</Button>
                  <Button size="sm" variant="ghost" onClick={() => setStatus(a.appointment_id, "cancelado")} className="text-zinc-500 hover:text-red-400">Cancelar</Button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
