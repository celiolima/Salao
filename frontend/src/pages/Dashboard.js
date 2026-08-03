import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import api, { brl } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../components/ui/dialog";
import { CalendarDays, Clock, Plus, Scissors, Star } from "lucide-react";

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
  const [reviewFor, setReviewFor] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [savingReview, setSavingReview] = useState(false);

  const load = () => api.get("/appointments").then((r) => setAppts(r.data)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    try { await api.patch(`/appointments/${id}`, { status: "cancelado" }); toast.success("Agendamento cancelado"); load(); }
    catch { toast.error("Erro ao cancelar"); }
  };

  const openReview = (a) => { setReviewFor(a); setRating(5); setComment(""); };

  const submitReview = async () => {
    setSavingReview(true);
    try {
      await api.post("/reviews", { appointment_id: reviewFor.appointment_id, rating, comment });
      toast.success("Avaliação enviada. Obrigado!");
      setReviewFor(null); load();
    } catch (err) { toast.error(err.response?.data?.detail || "Erro ao avaliar"); }
    setSavingReview(false);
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
                {a.status === "concluido" && !a.reviewed && (
                  <Button size="sm" onClick={() => openReview(a)} data-testid={`review-${a.appointment_id}`}
                    className="rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">
                    <Star className="w-4 h-4 mr-1" /> Avaliar
                  </Button>
                )}
                {a.status === "concluido" && a.reviewed && (
                  <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">Avaliado ✓</span>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!reviewFor} onOpenChange={(o) => !o && setReviewFor(null)}>
        <DialogContent className="bg-zinc-950 border-zinc-800">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Avaliar atendimento</DialogTitle>
            <DialogDescription className="text-zinc-500">
              {reviewFor?.service?.name} com {reviewFor?.barber?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 justify-center my-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setRating(n)} data-testid={`star-${n}`} aria-label={`${n} estrelas`}
                className="transition-transform hover:scale-110">
                <Star className={`w-8 h-8 ${n <= rating ? "fill-[#D4AF37] text-[#D4AF37]" : "text-zinc-700"}`} />
              </button>
            ))}
          </div>
          <Textarea value={comment} onChange={(e) => setComment(e.target.value)} data-testid="review-comment"
            placeholder="Conte como foi seu atendimento (opcional)" className="bg-zinc-900 border-zinc-800" />
          <Button onClick={submitReview} disabled={savingReview} data-testid="submit-review-btn"
            className="w-full mt-2 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">
            {savingReview ? "Enviando..." : "Enviar avaliação"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
