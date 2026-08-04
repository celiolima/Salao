import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../lib/api";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { MapPin, ArrowUpRight, Store, Scissors } from "lucide-react";

const HERO = "https://images.pexels.com/photos/17027433/pexels-photo-17027433.jpeg";

export default function Home() {
  const [salons, setSalons] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get("/salons").then((r) => setSalons(r.data));
  }, []);

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar />

      <section className="relative min-h-[80vh] flex items-end overflow-hidden">
        <img src={HERO} alt="Barbearia" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/30" />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pb-20 pt-32 w-full">
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-6">
            Plataforma de Agendamento • SaaS
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="font-serif font-light text-5xl sm:text-6xl lg:text-7xl leading-[0.95] tracking-tighter max-w-3xl">
            Encontre o seu <span className="italic text-[#D4AF37]">salão</span><br />e reserve em segundos.
          </motion.h1>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
            className="mt-10 flex flex-wrap gap-4">
            <Button onClick={() => document.getElementById("saloes")?.scrollIntoView({ behavior: "smooth" })}
              data-testid="home-explore-btn"
              className="rounded-full h-12 px-8 bg-[#D4AF37] text-black hover:bg-[#FBE18D] hover:scale-[1.03] active:scale-95 transition-transform font-semibold text-base">
              Explorar salões <ArrowUpRight className="w-4 h-4 ml-1" />
            </Button>
            <Button onClick={() => navigate("/entrar?dono=1")} variant="outline" data-testid="home-owner-cta"
              className="rounded-full h-12 px-8 border-white/20 bg-transparent hover:bg-white/5 hover:border-white/40 transition-colors text-white">
              <Store className="w-4 h-4 mr-2" /> Tenho um salão
            </Button>
          </motion.div>
        </div>
      </section>

      <section id="saloes" className="max-w-7xl mx-auto px-5 sm:px-8 py-24">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-3">Diretório</p>
        <h2 className="font-serif text-4xl sm:text-5xl tracking-tight mb-12">Salões na plataforma</h2>

        {salons.length === 0 ? (
          <p className="text-zinc-600">Nenhum salão cadastrado ainda.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {salons.map((s, i) => (
              <motion.div key={s.salon_id} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.08 }}
                onClick={() => navigate(`/salao/${s.slug}`)} data-testid={`salon-card-${s.slug}`}
                className="group cursor-pointer border border-zinc-800 hover:border-[#D4AF37]/60 rounded-sm overflow-hidden transition-colors bg-zinc-950">
                <div className="h-48 overflow-hidden bg-zinc-900">
                  {s.cover ? (
                    <img src={s.cover} alt={s.name} className="w-full h-full object-cover grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><Scissors className="w-8 h-8 text-zinc-700" /></div>
                  )}
                </div>
                <div className="p-6">
                  <h3 className="font-serif text-2xl">{s.name}</h3>
                  <p className="text-zinc-500 text-sm mt-2 line-clamp-2">{s.description || "Agende seu horário online."}</p>
                  {s.address && <p className="text-xs text-zinc-600 mt-4 flex items-center gap-1 font-mono"><MapPin className="w-3 h-3" />{s.address}</p>}
                  <span className="inline-flex items-center gap-1 mt-4 text-[#D4AF37] text-sm group-hover:gap-2 transition-all">Ver salão <ArrowUpRight className="w-4 h-4" /></span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-zinc-900 py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 text-sm text-zinc-500">
          <span className="font-serif text-lg text-white">Salão<span className="text-[#D4AF37]">Noir</span></span>
          <span className="ml-3 font-mono text-xs">Plataforma SaaS de agendamento</span>
        </div>
      </footer>
    </div>
  );
}
