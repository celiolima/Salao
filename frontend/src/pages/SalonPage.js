import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api, { brl } from "../lib/api";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { Star, ArrowUpRight, Clock, MapPin, Phone, Scissors } from "lucide-react";

export default function SalonPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [salon, setSalon] = useState(null);
  const [services, setServices] = useState([]);
  const [barbers, setBarbers] = useState([]);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api.get(`/salons/${slug}`).then((r) => {
      setSalon(r.data);
      api.get("/services", { params: { salon_id: r.data.salon_id } }).then((x) => setServices(x.data));
      api.get("/barbers", { params: { salon_id: r.data.salon_id } }).then((x) => setBarbers(x.data));
    }).catch(() => setNotFound(true));
  }, [slug]);

  if (notFound) return (
    <div className="min-h-screen bg-[#050505]"><Navbar />
      <div className="max-w-3xl mx-auto px-5 pt-40 text-center">
        <Scissors className="w-10 h-10 text-zinc-700 mx-auto mb-6" />
        <h1 className="font-serif text-4xl">Salão não encontrado</h1>
        <Button onClick={() => navigate("/")} className="mt-8 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">Voltar</Button>
      </div>
    </div>
  );
  if (!salon) return <div className="min-h-screen bg-[#050505] flex items-center justify-center"><Scissors className="w-8 h-8 text-[#D4AF37] animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar />

      <section className="relative min-h-[75vh] flex items-end overflow-hidden">
        {salon.cover ? <img src={salon.cover} alt={salon.name} className="absolute inset-0 w-full h-full object-cover" /> : <div className="absolute inset-0 bg-zinc-950" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/30" />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pb-20 pt-32 w-full">
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-6">
            Barbearia • Agendamento Online
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="font-serif font-light text-5xl sm:text-6xl lg:text-7xl leading-[0.95] tracking-tighter max-w-3xl">
            {salon.name}
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
            className="mt-6 text-zinc-300 max-w-xl text-base leading-relaxed">
            {salon.description}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="mt-10">
            <Button onClick={() => navigate(`/salao/${slug}/agendar`)} data-testid="salon-book-btn"
              className="rounded-full h-12 px-8 bg-[#D4AF37] text-black hover:bg-[#FBE18D] hover:scale-[1.03] active:scale-95 transition-transform font-semibold text-base">
              Agendar agora <ArrowUpRight className="w-4 h-4 ml-1" />
            </Button>
          </motion.div>
        </div>
      </section>

      <section id="servicos" className="max-w-7xl mx-auto px-5 sm:px-8 py-24">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-3">Portfólio</p>
        <h2 className="font-serif text-4xl sm:text-5xl tracking-tight mb-12">Serviços</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {services.map((s, i) => (
            <motion.div key={s.service_id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ delay: i * 0.08 }}
              className="group border border-zinc-800 hover:border-[#D4AF37]/60 rounded-sm overflow-hidden transition-colors bg-zinc-950">
              <div className="h-44 overflow-hidden bg-zinc-900">
                {s.image ? <img src={s.image} alt={s.name} className="w-full h-full object-cover grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500" /> : null}
              </div>
              <div className="p-5">
                <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">{s.category}</p>
                <h3 className="font-serif text-xl mt-1">{s.name}</h3>
                <p className="text-zinc-500 text-sm mt-2 line-clamp-2">{s.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="font-mono text-lg text-[#D4AF37]">{brl(s.price)}</span>
                  <span className="flex items-center gap-1 text-xs text-zinc-500"><Clock className="w-3 h-3" />{s.duration_min}min</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="barbeiros" className="border-t border-zinc-900 bg-zinc-950/40">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-24">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-3">A Equipe</p>
          <h2 className="font-serif text-4xl sm:text-5xl tracking-tight mb-12">Profissionais</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {barbers.map((b, i) => (
              <motion.div key={b.barber_id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                className="group relative overflow-hidden rounded-sm border border-zinc-800">
                <div className="h-80 overflow-hidden bg-zinc-900">
                  {b.photo ? <img src={b.photo} alt={b.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" /> : null}
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
                <div className="absolute bottom-0 p-6 w-full">
                  <div className="flex items-center gap-1 mb-2">
                    <Star className="w-4 h-4 fill-[#D4AF37] text-[#D4AF37]" />
                    <span className="font-mono text-sm">{b.rating}</span>
                    {b.review_count > 0 && <span className="font-mono text-xs text-zinc-400">({b.review_count})</span>}
                  </div>
                  <h3 className="font-serif text-2xl">{b.name}</h3>
                  <p className="text-zinc-400 text-sm mt-1">{b.bio}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {(b.specialties || []).map((sp) => (
                      <span key={sp} className="font-mono text-[10px] uppercase tracking-wider border border-white/20 px-2 py-1 text-zinc-300">{sp}</span>
                    ))}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-900 py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-zinc-500">
          <span className="font-serif text-lg text-white">{salon.name}</span>
          <div className="flex gap-6 font-mono text-xs">
            {salon.address && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {salon.address}</span>}
            {salon.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {salon.phone}</span>}
          </div>
        </div>
      </footer>
    </div>
  );
}
