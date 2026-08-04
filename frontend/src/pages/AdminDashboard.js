import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import api, { brl } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { Navbar } from "../components/Navbar";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { DollarSign, CalendarCheck, Scissors, Users, Plus, Trash2, Pencil, ExternalLink } from "lucide-react";

const emptyService = { name: "", description: "", price: "", duration_min: 30, category: "Geral", image: "" };
const emptyBarber = { name: "", bio: "", specialties: "", photo: "", email: "", rating: 5, work_start: "09:00", work_end: "18:00" };

export default function AdminDashboard() {
  const { user } = useAuth();
  const salonId = user?.salon_id;
  const [stats, setStats] = useState(null);
  const [services, setServices] = useState([]);
  const [barbers, setBarbers] = useState([]);
  const [appts, setAppts] = useState([]);
  const [salon, setSalon] = useState(null);

  const load = () => {
    api.get("/admin/stats").then((r) => setStats(r.data));
    api.get("/services", { params: { salon_id: salonId } }).then((r) => setServices(r.data));
    api.get("/barbers", { params: { salon_id: salonId } }).then((r) => setBarbers(r.data));
    api.get("/appointments").then((r) => setAppts(r.data));
    if (user?.salon_slug) api.get(`/salons/${user.salon_slug}`).then((r) => setSalon(r.data)).catch(() => {});
  };
  useEffect(() => { if (salonId) load(); }, [salonId]);

  const statCards = stats ? [
    { label: "Receita", value: brl(stats.revenue), icon: DollarSign },
    { label: "Agendamentos", value: stats.total_appointments, icon: CalendarCheck },
    { label: "Barbeiros", value: stats.barbers, icon: Users },
    { label: "Serviços", value: stats.services, icon: Scissors },
  ] : [];

  return (
    <div className="min-h-screen bg-[#050505]">
      <Navbar />
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-28 pb-20">
        <div className="flex items-center justify-between mb-10 flex-wrap gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#D4AF37] mb-2">Administração</p>
            <h1 className="font-serif text-4xl tracking-tight">{salon?.name || "Painel do Salão"}</h1>
          </div>
          {salon?.slug && (
            <a href={`/salao/${salon.slug}`} target="_blank" rel="noreferrer" data-testid="admin-view-public"
              className="text-sm text-[#D4AF37] hover:underline flex items-center gap-1">
              Ver página pública <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-12">
          {statCards.map((c, i) => (
            <motion.div key={c.label} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              className="border border-zinc-800 rounded-sm p-5" data-testid={`stat-${i}`}>
              <c.icon className="w-5 h-5 text-[#D4AF37] mb-3" />
              <p className="font-mono text-2xl">{c.value}</p>
              <p className="text-xs text-zinc-500 uppercase tracking-wider mt-1">{c.label}</p>
            </motion.div>
          ))}
        </div>

        <Tabs defaultValue="services">
          <TabsList className="bg-zinc-900 border border-zinc-800">
            <TabsTrigger value="services" data-testid="tab-services">Serviços</TabsTrigger>
            <TabsTrigger value="barbers" data-testid="tab-barbers">Barbeiros</TabsTrigger>
            <TabsTrigger value="appts" data-testid="tab-appts">Agendamentos</TabsTrigger>
            <TabsTrigger value="salon" data-testid="tab-salon">Meu Salão</TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="mt-6">
            <ServiceManager services={services} reload={load} />
          </TabsContent>
          <TabsContent value="barbers" className="mt-6">
            <BarberManager barbers={barbers} reload={load} />
          </TabsContent>
          <TabsContent value="appts" className="mt-6">
            <div className="space-y-2">
              {appts.map((a) => (
                <div key={a.appointment_id} className="border border-zinc-800 rounded-sm p-4 flex items-center justify-between flex-wrap gap-3" data-testid={`admin-appt-${a.appointment_id}`}>
                  <div><span className="font-serif text-lg">{a.service?.name}</span> <span className="text-zinc-500 text-sm">— {a.user_name} c/ {a.barber?.name}</span></div>
                  <div className="font-mono text-sm text-zinc-400">{new Date(a.date + "T00:00").toLocaleDateString("pt-BR")} {a.time}</div>
                  <span className="font-mono text-xs uppercase border border-zinc-700 px-2 py-1 rounded-sm text-zinc-300">{a.status}</span>
                  <span className="font-mono text-[#D4AF37]">{brl(a.price)}</span>
                </div>
              ))}
              {appts.length === 0 && <p className="text-zinc-600">Nenhum agendamento ainda.</p>}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function ServiceManager({ services, reload }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyService);
  const [editId, setEditId] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const openNew = () => { setForm(emptyService); setEditId(null); setOpen(true); };
  const openEdit = (s) => { setForm({ ...s, price: String(s.price) }); setEditId(s.service_id); setOpen(true); };

  const save = async () => {
    const payload = { ...form, price: parseFloat(form.price), duration_min: parseInt(form.duration_min) };
    try {
      if (editId) await api.put(`/services/${editId}`, payload);
      else await api.post("/services", payload);
      toast.success("Serviço salvo"); setOpen(false); reload();
    } catch { toast.error("Erro ao salvar"); }
  };
  const del = async (id) => { try { await api.delete(`/services/${id}`); toast.success("Removido"); reload(); } catch { toast.error("Erro"); } };

  return (
    <div>
      <Button onClick={openNew} data-testid="add-service-btn" className="mb-4 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold"><Plus className="w-4 h-4 mr-1" />Novo serviço</Button>
      <div className="grid sm:grid-cols-2 gap-3">
        {services.map((s) => (
          <div key={s.service_id} className="border border-zinc-800 rounded-sm p-4 flex items-center gap-3" data-testid={`admin-service-${s.service_id}`}>
            {s.image ? <img src={s.image} alt="" className="w-12 h-12 object-cover rounded-sm grayscale" /> : <div className="w-12 h-12 bg-zinc-900 rounded-sm" />}
            <div className="flex-1"><h4 className="font-serif">{s.name}</h4><span className="font-mono text-xs text-[#D4AF37]">{brl(s.price)} · {s.duration_min}min</span></div>
            <Button size="icon" variant="ghost" onClick={() => openEdit(s)} className="text-zinc-400 hover:text-white"><Pencil className="w-4 h-4" /></Button>
            <Button size="icon" variant="ghost" onClick={() => del(s.service_id)} data-testid={`del-service-${s.service_id}`} className="text-zinc-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></Button>
          </div>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-zinc-950 border-zinc-800">
          <DialogHeader><DialogTitle className="font-serif text-2xl">{editId ? "Editar" : "Novo"} serviço</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Field label="Nome"><Input value={form.name} onChange={set("name")} data-testid="svc-name" className="bg-zinc-900 border-zinc-800" /></Field>
            <Field label="Descrição"><Textarea value={form.description} onChange={set("description")} className="bg-zinc-900 border-zinc-800" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Preço (R$)"><Input type="number" value={form.price} onChange={set("price")} data-testid="svc-price" className="bg-zinc-900 border-zinc-800" /></Field>
              <Field label="Duração (min)"><Input type="number" value={form.duration_min} onChange={set("duration_min")} className="bg-zinc-900 border-zinc-800" /></Field>
            </div>
            <Field label="Categoria"><Input value={form.category} onChange={set("category")} className="bg-zinc-900 border-zinc-800" /></Field>
            <Field label="URL da imagem"><Input value={form.image} onChange={set("image")} className="bg-zinc-900 border-zinc-800" /></Field>
            <Button onClick={save} data-testid="save-service-btn" className="w-full rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BarberManager({ barbers, reload }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyBarber);
  const [editId, setEditId] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const openNew = () => { setForm(emptyBarber); setEditId(null); setOpen(true); };
  const openEdit = (b) => { setForm({ ...b, specialties: (b.specialties || []).join(", ") }); setEditId(b.barber_id); setOpen(true); };

  const save = async () => {
    const payload = { ...form, rating: parseFloat(form.rating) || 5,
      specialties: form.specialties.split(",").map((x) => x.trim()).filter(Boolean),
      work_days: [1, 2, 3, 4, 5, 6] };
    try {
      if (editId) await api.put(`/barbers/${editId}`, payload);
      else await api.post("/barbers", payload);
      toast.success("Barbeiro salvo"); setOpen(false); reload();
    } catch { toast.error("Erro ao salvar"); }
  };
  const del = async (id) => { try { await api.delete(`/barbers/${id}`); toast.success("Removido"); reload(); } catch { toast.error("Erro"); } };

  return (
    <div>
      <Button onClick={openNew} data-testid="add-barber-btn" className="mb-4 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold"><Plus className="w-4 h-4 mr-1" />Novo barbeiro</Button>
      <div className="grid sm:grid-cols-3 gap-3">
        {barbers.map((b) => (
          <div key={b.barber_id} className="border border-zinc-800 rounded-sm overflow-hidden" data-testid={`admin-barber-${b.barber_id}`}>
            {b.photo ? <img src={b.photo} alt="" className="w-full h-32 object-cover" /> : <div className="w-full h-32 bg-zinc-900" />}
            <div className="p-3 flex items-center justify-between">
              <div><h4 className="font-serif">{b.name}</h4><span className="font-mono text-xs text-[#D4AF37]">★ {b.rating}</span></div>
              <div className="flex">
                <Button size="icon" variant="ghost" onClick={() => openEdit(b)} className="text-zinc-400 hover:text-white"><Pencil className="w-4 h-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => del(b.barber_id)} data-testid={`del-barber-${b.barber_id}`} className="text-zinc-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-zinc-950 border-zinc-800">
          <DialogHeader><DialogTitle className="font-serif text-2xl">{editId ? "Editar" : "Novo"} barbeiro</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Field label="Nome"><Input value={form.name} onChange={set("name")} data-testid="bar-name" className="bg-zinc-900 border-zinc-800" /></Field>
            <Field label="Bio"><Textarea value={form.bio} onChange={set("bio")} className="bg-zinc-900 border-zinc-800" /></Field>
            <Field label="Especialidades (vírgula)"><Input value={form.specialties} onChange={set("specialties")} className="bg-zinc-900 border-zinc-800" /></Field>
            <Field label="E-mail da conta do barbeiro (vincula o login à agenda)"><Input value={form.email} onChange={set("email")} data-testid="bar-email" placeholder="barbeiro@email.com" className="bg-zinc-900 border-zinc-800" /></Field>
            <Field label="URL da foto"><Input value={form.photo} onChange={set("photo")} className="bg-zinc-900 border-zinc-800" /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Nota"><Input type="number" step="0.1" value={form.rating} onChange={set("rating")} className="bg-zinc-900 border-zinc-800" /></Field>
              <Field label="Início"><Input value={form.work_start} onChange={set("work_start")} className="bg-zinc-900 border-zinc-800" /></Field>
              <Field label="Fim"><Input value={form.work_end} onChange={set("work_end")} className="bg-zinc-900 border-zinc-800" /></Field>
            </div>
            <Button onClick={save} data-testid="save-barber-btn" className="w-full rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SalonManager({ salon, reload }) {
  const [form, setForm] = useState({ name: "", description: "", logo: "", cover: "", phone: "", address: "" });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (salon) setForm({ name: salon.name || "", description: salon.description || "", logo: salon.logo || "",
      cover: salon.cover || "", phone: salon.phone || "", address: salon.address || "" });
  }, [salon]);

  const save = async () => {
    setSaving(true);
    try { await api.put("/salons", form); toast.success("Salão atualizado"); reload(); }
    catch { toast.error("Erro ao salvar"); }
    setSaving(false);
  };

  return (
    <div className="max-w-xl space-y-3">
      <Field label="Nome do salão"><Input value={form.name} onChange={set("name")} data-testid="salon-name" className="bg-zinc-900 border-zinc-800" /></Field>
      <Field label="Descrição"><Textarea value={form.description} onChange={set("description")} className="bg-zinc-900 border-zinc-800" /></Field>
      <Field label="URL da imagem de capa"><Input value={form.cover} onChange={set("cover")} data-testid="salon-cover" className="bg-zinc-900 border-zinc-800" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Telefone"><Input value={form.phone} onChange={set("phone")} className="bg-zinc-900 border-zinc-800" /></Field>
        <Field label="Endereço"><Input value={form.address} onChange={set("address")} className="bg-zinc-900 border-zinc-800" /></Field>
      </div>
      <Button onClick={save} disabled={saving} data-testid="save-salon-btn" className="rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold">
        {saving ? "Salvando..." : "Salvar alterações"}
      </Button>
    </div>
  );
}

const Field = ({ label, children }) => (
  <div><Label className="text-xs text-zinc-400 mb-1 block">{label}</Label>{children}</div>
);
