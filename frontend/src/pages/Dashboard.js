import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import api, { brl } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { CalendarDays, Clock, Plus, Scissors } from "lucide-react";

const STATUS_STYLE = {
  pendente: "text-amber-400 border-amber-400/40",
  confirmado: "text-emerald-400 border-emerald-400/40",
  cancelado: "text-red-400 border-red-400/40",
  concluido: "text-zinc-400 border-zinc-600",
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => api.get("/appointments").then((r) => setAppts(r.data)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    try { await api.patch(`/appointments/${id}`, { status: "cancelado" }); toast.success("Agendamento cancelado"); load(); }
    catch { toast.error("Erro ao cancelar"); }
  };

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar />
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-28 pb-20">
        <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-2">Olá, {user?.name?.split(" ")[0]}</p>
            <h1 className="font-serif text-4xl tracking-tight">Meus Agendamentos</h1>
          </div>
          <Button onClick={() => navigate("/agendar")} data-testid="dashboard-new-booking"
            className="rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">
            <Plus className="w-4 h-4 mr-1" /> Novo agendamento
          </Button>
        </div>

        {loading ? (
          <p className="text-zinc-600">Carregando...</p>
        ) : appts.length === 0 ? (
          <div className="border border-dashed border-zinc-800 rounded-sm p-16 text-center">
            <Scissors className="w-8 h-8 text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-500">Você ainda não tem agendamentos.</p>
            <Button onClick={() => navigate("/agendar")} className="mt-6 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">
              Agendar agora
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {appts.map((a, i) => (
              <motion.div key={a.appointment_id} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="border border-zinc-800 rounded-sm p-5 flex items-center gap-5 flex-wrap" data-testid={`appt-${a.appointment_id}`}>
                <img src={a.service?.image} alt="" className="w-16 h-16 object-cover rounded-sm grayscale" />
                <div className="flex-1 min-w-[180px]">
                  <h3 className="font-serif text-xl">{a.service?.name}</h3>
                  <p className="text-sm text-zinc-500">com {a.barber?.name}</p>
                </div>
                <div className="font-mono text-sm text-zinc-400 flex flex-col gap-1">
                  <span className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-[#D4AF37]" />{new Date(a.date + "T00:00").toLocaleDateString("pt-BR")}</span>
                  <span className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-[#D4AF37]" />{a.time}</span>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`font-mono text-[10px] uppercase tracking-wider border px-2 py-1 rounded-sm ${STATUS_STYLE[a.status] || ""}`}>{a.status}</span>
                  <span className="font-mono text-[#D4AF37]">{brl(a.price)}</span>
                </div>
                {a.status !== "cancelado" && a.status !== "concluido" && (
                  <Button variant="ghost" size="sm" onClick={() => cancel(a.appointment_id)} data-testid={`cancel-${a.appointment_id}`}
                    className="text-zinc-500 hover:text-red-400 hover:bg-zinc-900">Cancelar</Button>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
