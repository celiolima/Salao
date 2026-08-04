import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import api, { brl } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Calendar } from "../components/ui/calendar";
import { Check, Clock, Star, ChevronRight, Loader2, Scissors } from "lucide-react";

const steps = ["Serviço", "Barbeiro", "Data & Hora", "Pagamento"];

const fmtDate = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export default function Booking() {
  const { slug } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [salon, setSalon] = useState(null);
  const [step, setStep] = useState(0);
  const [services, setServices] = useState([]);
  const [barbers, setBarbers] = useState([]);
  const [sel, setSel] = useState({ service: null, barber: null, date: undefined, time: null });
  const [phone, setPhone] = useState("");
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/salons/${slug}`).then((r) => {
      setSalon(r.data);
      api.get("/services", { params: { salon_id: r.data.salon_id } }).then((x) => setServices(x.data));
      api.get("/barbers", { params: { salon_id: r.data.salon_id } }).then((x) => setBarbers(x.data));
    }).catch(() => toast.error("Salão não encontrado"));
  }, [slug]);

  useEffect(() => {
    if (sel.barber && sel.date && sel.service) {
      setLoadingSlots(true);
      setSlots([]);
      api.get("/availability", { params: { barber_id: sel.barber.barber_id, date: fmtDate(sel.date), service_id: sel.service.service_id } })
        .then((r) => setSlots(r.data.slots))
        .finally(() => setLoadingSlots(false));
    }
  }, [sel.barber, sel.date, sel.service]);

  const next = () => setStep((s) => Math.min(s + 1, 3));

  const confirmAndPay = async () => {
    if (!user) { toast.error("Faça login para continuar"); navigate("/entrar"); return; }
    setBusy(true);
    try {
      const { data: appt } = await api.post("/appointments", {
        service_id: sel.service.service_id, barber_id: sel.barber.barber_id,
        date: fmtDate(sel.date), time: sel.time, phone,
      });
      const { data } = await api.post("/payments/checkout", {
        appointment_id: appt.appointment_id, origin_url: window.location.origin,
      });
      window.location.href = data.checkout_url;
    } catch (err) {
      toast.error(err.response?.data?.detail || "Erro ao agendar");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar />
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-28 pb-20">
        {salon && <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-6">{salon.name}</p>}
        <div className="flex items-center gap-2 mb-12 flex-wrap">
          {steps.map((label, i) => (
            <div key={label} className="flex items-center gap-2">
              <div className={`flex items-center gap-2 ${i <= step ? "text-[#D4AF37]" : "text-zinc-600"}`}>
                <span className={`w-7 h-7 rounded-full border flex items-center justify-center font-mono text-xs ${i < step ? "bg-[#D4AF37] text-black border-[#D4AF37]" : i === step ? "border-[#D4AF37]" : "border-zinc-700"}`}>
                  {i < step ? <Check className="w-3 h-3" /> : i + 1}
                </span>
                <span className="text-sm hidden sm:inline">{label}</span>
              </div>
              {i < steps.length - 1 && <ChevronRight className="w-4 h-4 text-zinc-700" />}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            {step === 0 && (
              <div>
                <h2 className="font-serif text-3xl mb-6">Escolha o serviço</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  {services.map((s) => (
                    <button key={s.service_id} data-testid={`booking-service-${s.service_id}`}
                      onClick={() => { setSel({ ...sel, service: s }); next(); }}
                      className="flex items-center gap-4 p-4 border border-zinc-800 hover:border-[#D4AF37] rounded-sm text-left transition-colors group">
                      {s.image ? <img src={s.image} alt={s.name} className="w-16 h-16 object-cover rounded-sm grayscale group-hover:grayscale-0 transition-all" /> : <div className="w-16 h-16 bg-zinc-900 rounded-sm flex items-center justify-center"><Scissors className="w-5 h-5 text-zinc-700" /></div>}
                      <div className="flex-1">
                        <h3 className="font-serif text-lg">{s.name}</h3>
                        <p className="text-xs text-zinc-500 flex items-center gap-1"><Clock className="w-3 h-3" />{s.duration_min}min</p>
                      </div>
                      <span className="font-mono text-[#D4AF37]">{brl(s.price)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h2 className="font-serif text-3xl mb-6">Escolha o barbeiro</h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  {barbers.map((b) => (
                    <button key={b.barber_id} data-testid={`booking-barber-${b.barber_id}`}
                      onClick={() => { setSel({ ...sel, barber: b, time: null }); next(); }}
                      className="border border-zinc-800 hover:border-[#D4AF37] rounded-sm overflow-hidden text-left transition-colors group">
                      {b.photo ? <img src={b.photo} alt={b.name} className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-500" /> : <div className="w-full h-40 bg-zinc-900" />}
                      <div className="p-4">
                        <div className="flex items-center gap-1 text-xs text-[#D4AF37]"><Star className="w-3 h-3 fill-[#D4AF37]" />{b.rating}</div>
                        <h3 className="font-serif text-lg mt-1">{b.name}</h3>
                        <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{b.bio}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 className="font-serif text-3xl mb-6">Data & Horário</h2>
                <div className="grid md:grid-cols-2 gap-8">
                  <div className="border border-zinc-800 rounded-sm p-4 w-fit">
                    <Calendar mode="single" selected={sel.date} onSelect={(d) => setSel({ ...sel, date: d, time: null })}
                      disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
                      className="text-white" data-testid="booking-calendar" />
                  </div>
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-zinc-500 mb-4">
                      {sel.date ? "Horários disponíveis" : "Selecione uma data"}
                    </p>
                    {loadingSlots && <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />}
                    {!loadingSlots && sel.date && slots.length === 0 && (
                      <p className="text-zinc-600 text-sm">Nenhum horário disponível neste dia.</p>
                    )}
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {slots.map((t) => (
                        <button key={t} data-testid={`slot-${t}`} onClick={() => setSel({ ...sel, time: t })}
                          className={`h-10 rounded-sm border font-mono text-sm transition-colors ${sel.time === t ? "bg-[#D4AF37] text-black border-[#D4AF37]" : "border-zinc-800 text-zinc-300 hover:border-[#D4AF37]"}`}>
                          {t}
                        </button>
                      ))}
                    </div>
                    {sel.time && (
                      <Button onClick={next} data-testid="booking-datetime-next"
                        className="mt-8 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold px-8">
                        Continuar
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="max-w-lg">
                <h2 className="font-serif text-3xl mb-6">Confirmar & Pagar</h2>
                <div className="border border-zinc-800 rounded-sm divide-y divide-zinc-800">
                  <Row label="Serviço" value={sel.service?.name} />
                  <Row label="Barbeiro" value={sel.barber?.name} />
                  <Row label="Data" value={sel.date && sel.date.toLocaleDateString("pt-BR")} />
                  <Row label="Horário" value={sel.time} />
                  <div className="flex items-center justify-between p-4">
                    <span className="text-zinc-400">Total</span>
                    <span className="font-mono text-2xl text-[#D4AF37]">{brl(sel.service?.price)}</span>
                  </div>
                </div>
                <div className="mt-5">
                  <Label className="text-xs text-zinc-400">WhatsApp para lembrete (opcional)</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="booking-phone"
                    placeholder="+55 11 99999-0000" className="mt-1 bg-zinc-900 border-zinc-800 focus:border-[#D4AF37] h-11" />
                </div>
                <Button onClick={confirmAndPay} disabled={busy} data-testid="booking-pay-btn"
                  className="w-full mt-6 h-12 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold text-base">
                  {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : `Pagar ${brl(sel.service?.price)}`}
                </Button>
                <p className="text-center text-xs text-zinc-600 mt-3 font-mono">Pagamento seguro via Stripe</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {step > 0 && step < 3 && (
          <button onClick={() => setStep(step - 1)} data-testid="booking-back"
            className="mt-10 text-sm text-zinc-500 hover:text-white transition-colors">← Voltar</button>
        )}
      </div>
    </div>
  );
}

const Row = ({ label, value }) => (
  <div className="flex items-center justify-between p-4">
    <span className="text-zinc-500 text-sm">{label}</span>
    <span className="text-white">{value}</span>
  </div>
);
