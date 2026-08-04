from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os, logging, uuid, jwt, requests, httpx, asyncio, re
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import stripe

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGO = "HS256"
pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")

stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
EMERGENT_AUTH_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

app = FastAPI()
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("salao")

EMAIL_BASE_URL = "https://integrations.emergentagent.com"
EMAIL_KEY = os.environ.get("EMERGENT_EMAIL_KEY", "")
EMAIL_FROM_NAME = os.environ.get("EMAIL_FROM_NAME", "SalãoNoir")
TWILIO_SID = os.environ.get("TWILIO_ACCOUNT_SID", "")
TWILIO_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "")
TWILIO_WHATSAPP_FROM = os.environ.get("TWILIO_WHATSAPP_FROM", "")


def slugify(name):
    s = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    return s or "salao"

async def unique_slug(name):
    base = slugify(name)
    slug, i = base, 2
    while await db.salons.find_one({"slug": slug}):
        slug = f"{base}-{i}"; i += 1
    return slug

async def send_email(to, subject, html):
    if not EMAIL_KEY:
        return
    try:
        async with httpx.AsyncClient(timeout=30) as c:
            r = await c.post(f"{EMAIL_BASE_URL}/api/v1/email/send",
                headers={"X-Email-Key": EMAIL_KEY},
                json={"to": [to], "subject": subject, "html": html, "from_name": EMAIL_FROM_NAME})
        r.raise_for_status()
    except Exception as e:
        logger.error(f"email fail: {e}")

async def send_whatsapp(to_phone, body):
    if not (TWILIO_SID and TWILIO_TOKEN and TWILIO_WHATSAPP_FROM and to_phone):
        return
    try:
        def _send():
            from twilio.rest import Client
            Client(TWILIO_SID, TWILIO_TOKEN).messages.create(
                from_=f"whatsapp:{TWILIO_WHATSAPP_FROM}", to=f"whatsapp:{to_phone}", body=body)
        await asyncio.to_thread(_send)
    except Exception as e:
        logger.error(f"whatsapp fail: {e}")

def _fmt_date(d):
    try:
        return datetime.strptime(d, "%Y-%m-%d").strftime("%d/%m/%Y")
    except Exception:
        return d

def booking_html(kind, name, salon_name, svc_name, bar_name, date, time):
    title = "Agendamento confirmado" if kind == "confirm" else "Lembrete do seu horário"
    intro = "Recebemos o seu agendamento com sucesso." if kind == "confirm" else "Seu horário está chegando. Contamos com a sua presença!"
    return f"""
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#050505;padding:32px 0;font-family:Arial,sans-serif;">
      <tr><td align="center">
        <table width="480" cellpadding="0" cellspacing="0" style="background:#111;border:1px solid #262626;border-radius:6px;overflow:hidden;">
          <tr><td style="padding:24px 28px;border-bottom:1px solid #262626;">
            <span style="color:#D4AF37;font-size:20px;font-weight:bold;">{salon_name}</span>
          </td></tr>
          <tr><td style="padding:28px;">
            <h1 style="color:#fafafa;font-size:22px;margin:0 0 8px;">{title}</h1>
            <p style="color:#a1a1aa;font-size:14px;margin:0 0 20px;">Olá {name}, {intro}</p>
            <table width="100%" cellpadding="8" cellspacing="0" style="color:#fafafa;font-size:14px;border-top:1px solid #262626;">
              <tr><td style="color:#71717a;">Serviço</td><td align="right">{svc_name}</td></tr>
              <tr><td style="color:#71717a;">Profissional</td><td align="right">{bar_name}</td></tr>
              <tr><td style="color:#71717a;">Data</td><td align="right">{_fmt_date(date)}</td></tr>
              <tr><td style="color:#71717a;">Horário</td><td align="right" style="color:#D4AF37;font-weight:bold;">{time}</td></tr>
            </table>
          </td></tr>
          <tr><td style="padding:18px 28px;border-top:1px solid #262626;color:#52525b;font-size:12px;">
            Este é um e-mail automático do {salon_name}.
          </td></tr>
        </table>
      </td></tr>
    </table>"""

async def notify_booking(appt, kind="confirm"):
    svc = await db.services.find_one({"service_id": appt["service_id"]}, {"_id": 0})
    bar = await db.barbers.find_one({"barber_id": appt["barber_id"]}, {"_id": 0})
    salon = await db.salons.find_one({"salon_id": appt.get("salon_id")}, {"_id": 0})
    usr = await db.users.find_one({"user_id": appt["user_id"]}, {"_id": 0})
    if not usr:
        return
    salon_name = salon["name"] if salon else "Salão"
    svc_name = svc["name"] if svc else ""
    bar_name = bar["name"] if bar else ""
    html = booking_html(kind, usr["name"], salon_name, svc_name, bar_name, appt["date"], appt["time"])
    subject = f"{salon_name} — " + ("Agendamento confirmado" if kind == "confirm" else "Lembrete do seu horário")
    await send_email(usr["email"], subject, html)
    phone = appt.get("phone") or usr.get("phone")
    if phone:
        pre = "Agendamento confirmado" if kind == "confirm" else "Lembrete"
        await send_whatsapp(phone, f"{salon_name}: {pre}! {svc_name} com {bar_name} em {_fmt_date(appt['date'])} às {appt['time']}.")

async def reminder_loop():
    await asyncio.sleep(15)
    while True:
        try:
            now = now_utc()
            appts = await db.appointments.find(
                {"status": {"$in": ["confirmado", "pendente"]}, "reminder_sent": {"$ne": True}},
                {"_id": 0}).to_list(1000)
            for a in appts:
                try:
                    dt = datetime.fromisoformat(f"{a['date']}T{a['time']}:00")
                    if dt.tzinfo is None:
                        dt = dt.replace(tzinfo=timezone.utc)
                except Exception:
                    continue
                hours = (dt - now).total_seconds() / 3600.0
                if 0 <= hours <= 24:
                    await notify_booking(a, kind="reminder")
                    await db.appointments.update_one({"appointment_id": a["appointment_id"]}, {"$set": {"reminder_sent": True}})
        except Exception as e:
            logger.error(f"reminder loop: {e}")
        await asyncio.sleep(900)


def now_utc():
    return datetime.now(timezone.utc)

def make_token(user_id: str):
    payload = {"sub": user_id, "exp": now_utc() + timedelta(days=7)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

async def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Não autenticado")
    token = authorization.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        user_id = payload["sub"]
    except Exception:
        raise HTTPException(401, "Token inválido")
    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(401, "Usuário não encontrado")
    return user

def require_role(*roles):
    async def checker(user=Depends(get_current_user)):
        if user["role"] not in roles:
            raise HTTPException(403, "Permissão negada")
        return user
    return checker


class RegisterReq(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "cliente"
    salon_name: Optional[str] = None

class SalonReq(BaseModel):
    name: str
    description: str = ""
    logo: str = ""
    cover: str = ""
    phone: str = ""
    address: str = ""

class LoginReq(BaseModel):
    email: EmailStr
    password: str

class GoogleSessionReq(BaseModel):
    session_id: str

class ServiceReq(BaseModel):
    name: str
    description: str = ""
    price: float
    duration_min: int = 30
    category: str = "Geral"
    image: str = ""

class BarberReq(BaseModel):
    name: str
    bio: str = ""
    specialties: List[str] = []
    photo: str = ""
    rating: float = 5.0
    email: str = ""
    work_start: str = "09:00"
    work_end: str = "18:00"
    work_days: List[int] = [1, 2, 3, 4, 5, 6]

class ReviewReq(BaseModel):
    appointment_id: str
    rating: int
    comment: str = ""

class AppointmentReq(BaseModel):
    service_id: str
    barber_id: str
    date: str
    time: str
    phone: str = ""

class CheckoutReq(BaseModel):
    appointment_id: str
    origin_url: str

class StatusUpdate(BaseModel):
    status: str


def public_user(u):
    return {"user_id": u["user_id"], "name": u["name"], "email": u["email"],
            "role": u["role"], "picture": u.get("picture", ""),
            "salon_id": u.get("salon_id"), "salon_slug": u.get("salon_slug")}


@api.post("/auth/register")
async def register(req: RegisterReq):
    if await db.users.find_one({"email": req.email.lower()}):
        raise HTTPException(400, "E-mail já cadastrado")
    role_in = req.role if req.role in ("cliente", "barbeiro", "dono") else "cliente"
    uid = f"user_{uuid.uuid4().hex[:12]}"
    doc = {"user_id": uid, "name": req.name, "email": req.email.lower(),
           "password_hash": pwd_ctx.hash(req.password),
           "role": "admin" if role_in == "dono" else role_in,
           "picture": "", "salon_id": None, "salon_slug": None,
           "created_at": now_utc().isoformat()}
    if role_in == "dono":
        salon_id = f"sln_{uuid.uuid4().hex[:10]}"
        slug = await unique_slug(req.salon_name or req.name)
        await db.salons.insert_one({"salon_id": salon_id, "slug": slug,
            "name": req.salon_name or f"Salão de {req.name}", "description": "",
            "logo": "", "cover": "", "phone": "", "address": "",
            "owner_user_id": uid, "created_at": now_utc().isoformat()})
        doc["salon_id"] = salon_id
        doc["salon_slug"] = slug
    await db.users.insert_one(doc)
    return {"token": make_token(uid), "user": public_user(doc)}

@api.post("/auth/login")
async def login(req: LoginReq):
    user = await db.users.find_one({"email": req.email.lower()}, {"_id": 0})
    if not user or not user.get("password_hash") or not pwd_ctx.verify(req.password, user["password_hash"]):
        raise HTTPException(401, "Credenciais inválidas")
    return {"token": make_token(user["user_id"]), "user": public_user(user)}

@api.post("/auth/google-session")
async def google_session(req: GoogleSessionReq):
    try:
        r = requests.get(EMERGENT_AUTH_URL, headers={"X-Session-ID": req.session_id}, timeout=15)
        r.raise_for_status()
        data = r.json()
    except Exception:
        raise HTTPException(401, "Falha na autenticação Google")
    email = data["email"].lower()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        uid = f"user_{uuid.uuid4().hex[:12]}"
        user = {"user_id": uid, "name": data.get("name", email), "email": email,
                "password_hash": "", "role": "cliente",
                "picture": data.get("picture", ""), "created_at": now_utc().isoformat()}
        await db.users.insert_one(user)
    else:
        await db.users.update_one({"email": email}, {"$set": {"picture": data.get("picture", user.get("picture", ""))}})
    return {"token": make_token(user["user_id"]), "user": public_user(user)}

@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return public_user(user)


@api.get("/services")
async def list_services(salon_id: Optional[str] = None):
    q = {"salon_id": salon_id} if salon_id else {}
    return await db.services.find(q, {"_id": 0}).to_list(500)

@api.post("/services")
async def create_service(req: ServiceReq, user=Depends(require_role("admin"))):
    doc = req.model_dump()
    doc["service_id"] = f"svc_{uuid.uuid4().hex[:10]}"
    doc["salon_id"] = user.get("salon_id")
    doc["created_at"] = now_utc().isoformat()
    await db.services.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api.put("/services/{service_id}")
async def update_service(service_id: str, req: ServiceReq, user=Depends(require_role("admin"))):
    existing = await db.services.find_one({"service_id": service_id}, {"_id": 0})
    if not existing or existing.get("salon_id") != user.get("salon_id"):
        raise HTTPException(404, "Serviço não encontrado")
    await db.services.update_one({"service_id": service_id}, {"$set": req.model_dump()})
    return await db.services.find_one({"service_id": service_id}, {"_id": 0})

@api.delete("/services/{service_id}")
async def delete_service(service_id: str, user=Depends(require_role("admin"))):
    await db.services.delete_one({"service_id": service_id, "salon_id": user.get("salon_id")})
    return {"ok": True}


@api.get("/salons")
async def list_salons():
    return await db.salons.find({}, {"_id": 0}).to_list(200)

@api.put("/salons")
async def update_my_salon(req: SalonReq, user=Depends(require_role("admin"))):
    sid = user.get("salon_id")
    if not sid:
        raise HTTPException(404, "Salão não encontrado")
    await db.salons.update_one({"salon_id": sid}, {"$set": req.model_dump()})
    return await db.salons.find_one({"salon_id": sid}, {"_id": 0})

@api.get("/salons/{slug}")
async def get_salon(slug: str):
    s = await db.salons.find_one({"slug": slug}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Salão não encontrado")
    return s


@api.get("/barbers")
async def list_barbers(salon_id: Optional[str] = None):
    q = {"salon_id": salon_id} if salon_id else {}
    return await db.barbers.find(q, {"_id": 0}).to_list(500)

async def link_barber_user(doc):
    email = (doc.get("email") or "").lower()
    doc["email"] = email
    if email:
        u = await db.users.find_one({"email": email}, {"_id": 0})
        doc["user_id"] = u["user_id"] if u else None
    return doc

@api.get("/barbers/me")
async def barber_me(user=Depends(require_role("barbeiro", "admin"))):
    b = await db.barbers.find_one({"$or": [{"user_id": user["user_id"]}, {"email": user["email"]}]}, {"_id": 0})
    return b or {}

@api.get("/barbers/{barber_id}")
async def get_barber(barber_id: str):
    b = await db.barbers.find_one({"barber_id": barber_id}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Barbeiro não encontrado")
    return b

@api.post("/barbers")
async def create_barber(req: BarberReq, user=Depends(require_role("admin"))):
    doc = await link_barber_user(req.model_dump())
    doc["barber_id"] = f"bar_{uuid.uuid4().hex[:10]}"
    doc["salon_id"] = user.get("salon_id")
    doc["review_count"] = 0
    doc["created_at"] = now_utc().isoformat()
    await db.barbers.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}

@api.put("/barbers/{barber_id}")
async def update_barber(barber_id: str, req: BarberReq, user=Depends(require_role("admin"))):
    existing = await db.barbers.find_one({"barber_id": barber_id}, {"_id": 0})
    if not existing or existing.get("salon_id") != user.get("salon_id"):
        raise HTTPException(404, "Barbeiro não encontrado")
    payload = await link_barber_user(req.model_dump())
    await db.barbers.update_one({"barber_id": barber_id}, {"$set": payload})
    return await db.barbers.find_one({"barber_id": barber_id}, {"_id": 0})

@api.delete("/barbers/{barber_id}")
async def delete_barber(barber_id: str, user=Depends(require_role("admin"))):
    await db.barbers.delete_one({"barber_id": barber_id, "salon_id": user.get("salon_id")})
    return {"ok": True}


def gen_slots(start: str, end: str, step: int):
    sh, sm = map(int, start.split(":"))
    eh, em = map(int, end.split(":"))
    cur = sh * 60 + sm
    endm = eh * 60 + em
    out = []
    while cur + step <= endm:
        out.append(f"{cur // 60:02d}:{cur % 60:02d}")
        cur += step
    return out

@api.get("/availability")
async def availability(barber_id: str, date: str, service_id: Optional[str] = None):
    barber = await db.barbers.find_one({"barber_id": barber_id}, {"_id": 0})
    if not barber:
        raise HTTPException(404, "Barbeiro não encontrado")
    step = 30
    if service_id:
        svc = await db.services.find_one({"service_id": service_id}, {"_id": 0})
        if svc:
            step = svc.get("duration_min", 30)
    try:
        d = datetime.strptime(date, "%Y-%m-%d")
    except Exception:
        raise HTTPException(400, "Data inválida")
    weekday = (d.weekday() + 1) % 7
    if weekday not in barber.get("work_days", [1, 2, 3, 4, 5, 6]):
        return {"slots": []}
    all_slots = gen_slots(barber.get("work_start", "09:00"), barber.get("work_end", "18:00"), step)
    busy = await occupied_intervals(barber_id, date)

    def to_min(t):
        h, m = map(int, t.split(":"))
        return h * 60 + m

    free = []
    for s in all_slots:
        start = to_min(s)
        end = start + step
        if not any(start < b_end and end > b_start for b_start, b_end in busy):
            free.append(s)
    return {"slots": free}


async def occupied_intervals(barber_id: str, date: str):
    taken = await db.appointments.find(
        {"barber_id": barber_id, "date": date, "status": {"$in": ["confirmado", "pendente"]}},
        {"_id": 0, "time": 1, "service_id": 1}).to_list(500)
    intervals = []
    for t in taken:
        svc = await db.services.find_one({"service_id": t["service_id"]}, {"_id": 0, "duration_min": 1})
        dur = svc.get("duration_min", 30) if svc else 30
        h, m = map(int, t["time"].split(":"))
        start = h * 60 + m
        intervals.append((start, start + dur))
    return intervals


async def enrich(appt):
    appt["service"] = await db.services.find_one({"service_id": appt["service_id"]}, {"_id": 0})
    appt["barber"] = await db.barbers.find_one({"barber_id": appt["barber_id"]}, {"_id": 0})
    appt["reviewed"] = bool(await db.reviews.find_one({"appointment_id": appt["appointment_id"]}))
    return appt

@api.post("/appointments")
async def create_appointment(req: AppointmentReq, user=Depends(get_current_user)):
    svc = await db.services.find_one({"service_id": req.service_id}, {"_id": 0})
    bar = await db.barbers.find_one({"barber_id": req.barber_id}, {"_id": 0})
    if not svc or not bar:
        raise HTTPException(404, "Serviço ou barbeiro inválido")
    h, m = map(int, req.time.split(":"))
    start = h * 60 + m
    end = start + svc.get("duration_min", 30)
    busy = await occupied_intervals(req.barber_id, req.date)
    if any(start < b_end and end > b_start for b_start, b_end in busy):
        raise HTTPException(400, "Horário já reservado")
    doc = {"appointment_id": f"apt_{uuid.uuid4().hex[:10]}",
           "user_id": user["user_id"], "user_name": user["name"],
           "service_id": req.service_id, "barber_id": req.barber_id,
           "salon_id": bar.get("salon_id"), "phone": req.phone,
           "date": req.date, "time": req.time, "status": "pendente",
           "payment_status": "pending", "price": svc["price"],
           "reminder_sent": False, "created_at": now_utc().isoformat()}
    await db.appointments.insert_one(doc)
    doc.pop("_id", None)
    asyncio.create_task(notify_booking(doc, kind="confirm"))
    return await enrich(doc)

@api.get("/appointments")
async def my_appointments(user=Depends(get_current_user)):
    if user["role"] == "admin":
        appts = await db.appointments.find({}, {"_id": 0}).sort("date", -1).to_list(500)
    elif user["role"] == "barbeiro":
        barber = await db.barbers.find_one({"$or": [{"user_id": user["user_id"]}, {"email": user["email"]}]}, {"_id": 0})
        bid = barber["barber_id"] if barber else "__none__"
        appts = await db.appointments.find({"barber_id": bid}, {"_id": 0}).sort("date", -1).to_list(500)
    else:
        appts = await db.appointments.find({"user_id": user["user_id"]}, {"_id": 0}).sort("date", -1).to_list(500)
    return [await enrich(a) for a in appts]

@api.patch("/appointments/{appointment_id}")
async def update_status(appointment_id: str, req: StatusUpdate, user=Depends(get_current_user)):
    appt = await db.appointments.find_one({"appointment_id": appointment_id}, {"_id": 0})
    if not appt:
        raise HTTPException(404, "Agendamento não encontrado")
    if user["role"] == "cliente":
        if appt["user_id"] != user["user_id"] or req.status != "cancelado":
            raise HTTPException(403, "Permissão negada")
    await db.appointments.update_one({"appointment_id": appointment_id}, {"$set": {"status": req.status}})
    return {"ok": True}


async def recompute_rating(barber_id: str):
    revs = await db.reviews.find({"barber_id": barber_id}, {"_id": 0, "rating": 1}).to_list(1000)
    if revs:
        avg = round(sum(r["rating"] for r in revs) / len(revs), 1)
        await db.barbers.update_one({"barber_id": barber_id}, {"$set": {"rating": avg, "review_count": len(revs)}})

@api.post("/reviews")
async def create_review(req: ReviewReq, user=Depends(get_current_user)):
    appt = await db.appointments.find_one({"appointment_id": req.appointment_id}, {"_id": 0})
    if not appt:
        raise HTTPException(404, "Agendamento não encontrado")
    if appt["user_id"] != user["user_id"]:
        raise HTTPException(403, "Permissão negada")
    if appt.get("status") != "concluido":
        raise HTTPException(400, "Só é possível avaliar atendimentos concluídos")
    if await db.reviews.find_one({"appointment_id": req.appointment_id}):
        raise HTTPException(400, "Você já avaliou este atendimento")
    rating = max(1, min(5, req.rating))
    doc = {"review_id": f"rev_{uuid.uuid4().hex[:10]}", "appointment_id": req.appointment_id,
           "barber_id": appt["barber_id"], "user_id": user["user_id"], "user_name": user["name"],
           "rating": rating, "comment": req.comment, "created_at": now_utc().isoformat()}
    await db.reviews.insert_one(doc)
    await recompute_rating(appt["barber_id"])
    return {k: v for k, v in doc.items() if k != "_id"}

@api.get("/reviews")
async def list_reviews(barber_id: Optional[str] = None):
    q = {"barber_id": barber_id} if barber_id else {}
    return await db.reviews.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/payments/checkout")
async def checkout(req: CheckoutReq, user=Depends(get_current_user)):
    appt = await db.appointments.find_one({"appointment_id": req.appointment_id}, {"_id": 0})
    if not appt:
        raise HTTPException(404, "Agendamento não encontrado")
    svc = await db.services.find_one({"service_id": appt["service_id"]}, {"_id": 0})
    amount_cents = int(round(float(svc["price"]) * 100))
    session = stripe.checkout.Session.create(
        line_items=[{"price_data": {"currency": "brl", "unit_amount": amount_cents,
            "product_data": {"name": svc["name"]}}, "quantity": 1}],
        mode="payment",
        success_url=f"{req.origin_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{req.origin_url}/payment/cancel",
        metadata={"user_id": user["user_id"], "appointment_id": req.appointment_id},
    )
    await db.payment_transactions.insert_one({
        "session_id": session.id, "user_id": user["user_id"],
        "appointment_id": req.appointment_id, "amount": float(svc["price"]),
        "currency": "brl", "status": "initiated", "payment_status": "pending",
        "created_at": now_utc().isoformat(), "updated_at": now_utc().isoformat()})
    return {"checkout_url": session.url, "session_id": session.id}

@api.get("/payments/status/{session_id}")
async def payment_status(session_id: str):
    record = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not record:
        raise HTTPException(404, "Transação não encontrada")
    if record.get("payment_status") != "paid":
        try:
            s = stripe.checkout.Session.retrieve(session_id)
            if s.payment_status == "paid" or s.status == "complete":
                await db.payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {"status": "completed", "payment_status": "paid", "updated_at": now_utc().isoformat()}})
                await db.appointments.update_one({"appointment_id": record["appointment_id"]},
                    {"$set": {"payment_status": "paid", "status": "confirmado"}})
                record["payment_status"] = "paid"
                record["status"] = "completed"
        except stripe.error.StripeError:
            pass
    return {"session_id": record["session_id"], "status": record["status"], "payment_status": record["payment_status"]}

@api.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except Exception:
        raise HTTPException(400, "Assinatura inválida")
    obj, t = event["data"]["object"], event["type"]
    if t == "checkout.session.completed":
        await db.payment_transactions.update_one(
            {"session_id": obj["id"], "payment_status": {"$ne": "paid"}},
            {"$set": {"status": "completed", "payment_status": "paid", "updated_at": now_utc().isoformat()}})
        rec = await db.payment_transactions.find_one({"session_id": obj["id"]}, {"_id": 0})
        if rec:
            await db.appointments.update_one({"appointment_id": rec["appointment_id"]},
                {"$set": {"payment_status": "paid", "status": "confirmado"}})
    return {"status": "ok"}


@api.get("/admin/stats")
async def admin_stats(user=Depends(require_role("admin"))):
    sid = user.get("salon_id")
    total = await db.appointments.count_documents({"salon_id": sid})
    paid = await db.appointments.count_documents({"salon_id": sid, "payment_status": "paid"})
    barbers = await db.barbers.count_documents({"salon_id": sid})
    services = await db.services.count_documents({"salon_id": sid})
    revenue_docs = await db.payment_transactions.find({"salon_id": sid, "payment_status": "paid"}, {"_id": 0, "amount": 1}).to_list(1000)
    revenue = sum(d["amount"] for d in revenue_docs)
    return {"total_appointments": total, "paid_appointments": paid,
            "barbers": barbers, "services": services, "revenue": revenue}


@api.get("/")
async def root():
    return {"message": "Salão Noir API"}

app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
async def seed():
    owner = await db.users.find_one({"email": "ocelio.bernardo@gmail.com"})
    if not owner:
        owner = {"user_id": f"user_{uuid.uuid4().hex[:12]}",
                 "name": "Ocelio Bernardo", "email": "ocelio.bernardo@gmail.com",
                 "password_hash": pwd_ctx.hash("Admin@123"), "role": "admin",
                 "picture": "", "created_at": now_utc().isoformat()}
        await db.users.insert_one(owner)
    salon = await db.salons.find_one({"slug": "salao-noir"})
    if not salon:
        salon = {"salon_id": f"sln_{uuid.uuid4().hex[:10]}", "slug": "salao-noir",
                 "name": "Salão Noir", "description": "A arte de se cuidar começa na cadeira certa.",
                 "logo": "", "cover": "https://images.pexels.com/photos/17027433/pexels-photo-17027433.jpeg",
                 "phone": "(11) 99999-0000", "address": "Rua da Navalha, 42",
                 "owner_user_id": owner["user_id"], "created_at": now_utc().isoformat()}
        await db.salons.insert_one(salon)
    salon_id = salon["salon_id"]
    await db.users.update_one({"email": "ocelio.bernardo@gmail.com"},
        {"$set": {"salon_id": salon_id, "salon_slug": salon["slug"]}})
    if await db.services.count_documents({}) == 0:
        svcs = [
            {"name": "Corte Clássico", "description": "Corte na tesoura e máquina com acabamento na navalha.", "price": 50.0, "duration_min": 30, "category": "Cabelo", "image": "https://images.unsplash.com/photo-1647140655214-e4a2d914971f"},
            {"name": "Barba Completa", "description": "Toalha quente, óleo e modelagem com navalha.", "price": 40.0, "duration_min": 30, "category": "Barba", "image": "https://images.pexels.com/photos/2174112/pexels-photo-2174112.jpeg"},
            {"name": "Combo Corte + Barba", "description": "O ritual completo do cavalheiro moderno.", "price": 80.0, "duration_min": 60, "category": "Combo", "image": "https://images.pexels.com/photos/17027433/pexels-photo-17027433.jpeg"},
            {"name": "Corte Infantil", "description": "Atendimento especial para os pequenos.", "price": 45.0, "duration_min": 30, "category": "Cabelo", "image": "https://images.unsplash.com/photo-1613754773306-532ec48b0de5"},
        ]
        for s in svcs:
            s["service_id"] = f"svc_{uuid.uuid4().hex[:10]}"
            s["salon_id"] = salon_id
            s["created_at"] = now_utc().isoformat()
        await db.services.insert_many(svcs)
    if await db.barbers.count_documents({}) == 0:
        bars = [
            {"name": "Rafael Moretti", "bio": "Mestre em cortes clássicos com 12 anos de estrada.", "specialties": ["Degradê", "Navalha"], "photo": "https://images.pexels.com/photos/2174112/pexels-photo-2174112.jpeg", "rating": 4.9, "work_start": "09:00", "work_end": "18:00", "work_days": [1,2,3,4,5,6]},
            {"name": "Diego Santos", "bio": "Especialista em barba e visagismo masculino.", "specialties": ["Barba", "Visagismo"], "photo": "https://images.unsplash.com/photo-1647140655214-e4a2d914971f", "rating": 4.8, "work_start": "10:00", "work_end": "19:00", "work_days": [1,2,3,4,5]},
            {"name": "Lucas Almeida", "bio": "Cortes modernos e tendências urbanas.", "specialties": ["Freestyle", "Coloração"], "photo": "https://images.unsplash.com/photo-1613754773306-532ec48b0de5", "rating": 5.0, "work_start": "09:00", "work_end": "17:00", "work_days": [2,3,4,5,6]},
        ]
        for b in bars:
            b["barber_id"] = f"bar_{uuid.uuid4().hex[:10]}"
            b["salon_id"] = salon_id
            b["review_count"] = 0
            b["created_at"] = now_utc().isoformat()
        await db.barbers.insert_many(bars)
    await db.services.update_many({"salon_id": {"$exists": False}}, {"$set": {"salon_id": salon_id}})
    await db.barbers.update_many({"salon_id": {"$exists": False}}, {"$set": {"salon_id": salon_id}})
    await db.appointments.update_many({"salon_id": {"$exists": False}}, {"$set": {"salon_id": salon_id}})
    asyncio.create_task(reminder_loop())

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
