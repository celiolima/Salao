"""Backend regression tests for Salão Noir SaaS.
Covers: auth (register/login/me), services CRUD (RBAC), barbers CRUD (RBAC),
availability slots, appointments (create/list/cancel/RBAC), payments checkout+status,
admin stats.
"""
import os
import uuid
from datetime import datetime, timedelta

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or \
    open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].splitlines()[0].strip()
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "ocelio.bernardo@gmail.com"
ADMIN_PASSWORD = "Admin@123"


def _headers(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="session")
def client_user():
    email = f"TEST_client_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        "name": "Cliente Teste", "email": email, "password": "Cliente@123", "role": "cliente"
    })
    assert r.status_code == 200, r.text
    data = r.json()
    return {"token": data["token"], "email": email, "user": data["user"]}


# ---------- Auth ----------
class TestAuth:
    def test_root(self):
        r = requests.get(f"{API}/")
        assert r.status_code == 200
        assert "message" in r.json()

    def test_register_returns_token(self):
        email = f"TEST_reg_{uuid.uuid4().hex[:8]}@example.com"
        r = requests.post(f"{API}/auth/register", json={
            "name": "N", "email": email, "password": "p@ss1234", "role": "cliente"})
        assert r.status_code == 200
        j = r.json()
        assert "token" in j and j["user"]["email"] == email.lower() and j["user"]["role"] == "cliente"

    def test_register_duplicate(self, client_user):
        r = requests.post(f"{API}/auth/register", json={
            "name": "x", "email": client_user["email"], "password": "abc12345"})
        assert r.status_code == 400

    def test_login_admin(self, admin_token):
        assert isinstance(admin_token, str) and len(admin_token) > 0

    def test_login_wrong_password(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me(self, admin_token):
        r = requests.get(f"{API}/auth/me", headers=_headers(admin_token))
        assert r.status_code == 200
        assert r.json()["role"] == "admin"

    def test_me_no_auth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---------- Services / Barbers listing ----------
class TestPublicListings:
    def test_services_seeded(self):
        r = requests.get(f"{API}/services")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list) and len(data) >= 4
        assert all("service_id" in s and "price" in s for s in data)

    def test_barbers_seeded(self):
        r = requests.get(f"{API}/barbers")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list) and len(data) >= 3
        assert all("barber_id" in b for b in data)


# ---------- Services CRUD RBAC ----------
class TestServicesCRUD:
    def test_client_cannot_create(self, client_user):
        r = requests.post(f"{API}/services",
                          headers=_headers(client_user["token"]),
                          json={"name": "TEST_x", "price": 10.0})
        assert r.status_code == 403

    def test_admin_full_crud(self, admin_token):
        payload = {"name": "TEST_Serviço", "description": "d", "price": 99.9,
                   "duration_min": 45, "category": "TEST"}
        r = requests.post(f"{API}/services", headers=_headers(admin_token), json=payload)
        assert r.status_code == 200
        svc = r.json()
        assert svc["name"] == "TEST_Serviço" and svc["price"] == 99.9
        sid = svc["service_id"]

        # verify persistence via list
        lst = requests.get(f"{API}/services").json()
        assert any(s["service_id"] == sid for s in lst)

        # update
        payload["price"] = 120.0
        r = requests.put(f"{API}/services/{sid}", headers=_headers(admin_token), json=payload)
        assert r.status_code == 200
        assert r.json()["price"] == 120.0

        # delete
        r = requests.delete(f"{API}/services/{sid}", headers=_headers(admin_token))
        assert r.status_code == 200

        lst = requests.get(f"{API}/services").json()
        assert not any(s["service_id"] == sid for s in lst)


# ---------- Barbers CRUD RBAC ----------
class TestBarbersCRUD:
    def test_client_cannot_create(self, client_user):
        r = requests.post(f"{API}/barbers",
                          headers=_headers(client_user["token"]),
                          json={"name": "TEST_b"})
        assert r.status_code == 403

    def test_admin_crud(self, admin_token):
        payload = {"name": "TEST_Barbeiro", "bio": "b", "specialties": ["a"],
                   "work_start": "10:00", "work_end": "12:00", "work_days": [1, 2, 3, 4, 5]}
        r = requests.post(f"{API}/barbers", headers=_headers(admin_token), json=payload)
        assert r.status_code == 200
        bid = r.json()["barber_id"]

        r = requests.get(f"{API}/barbers/{bid}")
        assert r.status_code == 200 and r.json()["name"] == "TEST_Barbeiro"

        payload["bio"] = "updated"
        r = requests.put(f"{API}/barbers/{bid}", headers=_headers(admin_token), json=payload)
        assert r.status_code == 200 and r.json()["bio"] == "updated"

        r = requests.delete(f"{API}/barbers/{bid}", headers=_headers(admin_token))
        assert r.status_code == 200
        r = requests.get(f"{API}/barbers/{bid}")
        assert r.status_code == 404


# ---------- Availability ----------
class TestAvailability:
    def _next_weekday(self):
        d = datetime.utcnow() + timedelta(days=1)
        # pick a Tuesday (weekday=1) so most barbers work
        while d.weekday() != 1:
            d += timedelta(days=1)
        return d.strftime("%Y-%m-%d")

    def test_slots_returned(self):
        barbers = requests.get(f"{API}/barbers").json()
        services = requests.get(f"{API}/services").json()
        bid = barbers[0]["barber_id"]
        sid = services[0]["service_id"]
        date = self._next_weekday()
        r = requests.get(f"{API}/availability", params={
            "barber_id": bid, "date": date, "service_id": sid})
        assert r.status_code == 200
        slots = r.json()["slots"]
        assert isinstance(slots, list) and len(slots) > 0

    def test_invalid_date(self):
        barbers = requests.get(f"{API}/barbers").json()
        r = requests.get(f"{API}/availability",
                         params={"barber_id": barbers[0]["barber_id"], "date": "bad"})
        assert r.status_code == 400


# ---------- Appointments ----------
class TestAppointments:
    def _pick_slot(self):
        barbers = requests.get(f"{API}/barbers").json()
        services = requests.get(f"{API}/services").json()
        bid = barbers[0]["barber_id"]
        sid = services[0]["service_id"]
        d = datetime.utcnow() + timedelta(days=2)
        while d.weekday() != 1:
            d += timedelta(days=1)
        date = d.strftime("%Y-%m-%d")
        r = requests.get(f"{API}/availability", params={"barber_id": bid, "date": date, "service_id": sid})
        slots = r.json()["slots"]
        return bid, sid, date, slots[0]

    def test_create_and_list_and_no_double_booking(self, client_user):
        bid, sid, date, slot = self._pick_slot()
        r = requests.post(f"{API}/appointments", headers=_headers(client_user["token"]),
                          json={"service_id": sid, "barber_id": bid, "date": date, "time": slot})
        assert r.status_code == 200, r.text
        appt = r.json()
        assert appt["status"] == "pendente"
        assert appt["service"]["service_id"] == sid
        pytest.appt_id = appt["appointment_id"]

        # double booking should fail
        r2 = requests.post(f"{API}/appointments", headers=_headers(client_user["token"]),
                           json={"service_id": sid, "barber_id": bid, "date": date, "time": slot})
        assert r2.status_code == 400

        # availability now excludes slot
        av = requests.get(f"{API}/availability", params={"barber_id": bid, "date": date, "service_id": sid}).json()
        assert slot not in av["slots"]

        # list
        lst = requests.get(f"{API}/appointments", headers=_headers(client_user["token"])).json()
        assert any(a["appointment_id"] == pytest.appt_id for a in lst)

    def test_client_cannot_confirm(self, client_user):
        aid = getattr(pytest, "appt_id", None)
        assert aid
        r = requests.patch(f"{API}/appointments/{aid}",
                           headers=_headers(client_user["token"]),
                           json={"status": "confirmado"})
        assert r.status_code == 403

    def test_client_can_cancel(self, client_user):
        aid = getattr(pytest, "appt_id", None)
        assert aid
        r = requests.patch(f"{API}/appointments/{aid}",
                           headers=_headers(client_user["token"]),
                           json={"status": "cancelado"})
        assert r.status_code == 200


# ---------- Payments ----------
class TestPayments:
    def test_checkout_returns_url(self, client_user):
        # create a fresh appointment
        barbers = requests.get(f"{API}/barbers").json()
        services = requests.get(f"{API}/services").json()
        bid = barbers[1]["barber_id"]
        sid = services[1]["service_id"]
        d = datetime.utcnow() + timedelta(days=3)
        while d.weekday() != 1:
            d += timedelta(days=1)
        date = d.strftime("%Y-%m-%d")
        av = requests.get(f"{API}/availability", params={"barber_id": bid, "date": date, "service_id": sid}).json()
        slot = av["slots"][0]
        appt = requests.post(f"{API}/appointments", headers=_headers(client_user["token"]),
                             json={"service_id": sid, "barber_id": bid, "date": date, "time": slot}).json()
        r = requests.post(f"{API}/payments/checkout", headers=_headers(client_user["token"]),
                          json={"appointment_id": appt["appointment_id"],
                                "origin_url": BASE_URL})
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["checkout_url"].startswith("https://") and "stripe.com" in j["checkout_url"]
        assert j["session_id"]
        pytest.session_id = j["session_id"]

    def test_payment_status_unauth(self):
        sid = getattr(pytest, "session_id", None)
        assert sid
        r = requests.get(f"{API}/payments/status/{sid}")
        assert r.status_code == 200
        assert r.json()["payment_status"] in ("pending", "paid")

    def test_payment_status_not_found(self):
        r = requests.get(f"{API}/payments/status/cs_nonexistent")
        assert r.status_code == 404


# ---------- Admin stats ----------
class TestAdmin:
    def test_client_denied(self, client_user):
        r = requests.get(f"{API}/admin/stats", headers=_headers(client_user["token"]))
        assert r.status_code == 403

    def test_admin_stats(self, admin_token):
        r = requests.get(f"{API}/admin/stats", headers=_headers(admin_token))
        assert r.status_code == 200
        j = r.json()
        for k in ("total_appointments", "paid_appointments", "barbers", "services", "revenue"):
            assert k in j
        assert j["barbers"] >= 3 and j["services"] >= 4
