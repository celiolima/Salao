"""Tests for Phase 2: Barber Profile linking (email→user_id) + Reviews gating."""
import os
import uuid
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or \
    open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].splitlines()[0].strip()
API = f"{BASE_URL}/api"

ADMIN = {"email": "ocelio.bernardo@gmail.com", "password": "Admin@123"}


def _h(t): return {"Authorization": f"Bearer {t}"}


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{API}/auth/login", json=ADMIN)
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture(scope="module")
def barber_user():
    email = f"TEST_barber_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        "name": "Barbeiro Teste", "email": email, "password": "Barb@123", "role": "barbeiro"})
    assert r.status_code == 200
    return {"token": r.json()["token"], "email": email, "user": r.json()["user"]}


@pytest.fixture(scope="module")
def client_user():
    email = f"TEST_client_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        "name": "Cliente Teste", "email": email, "password": "Cli@123", "role": "cliente"})
    assert r.status_code == 200
    return {"token": r.json()["token"], "email": email, "user": r.json()["user"]}


@pytest.fixture(scope="module")
def other_client():
    email = f"TEST_other_{uuid.uuid4().hex[:8]}@example.com"
    r = requests.post(f"{API}/auth/register", json={
        "name": "Outro", "email": email, "password": "Cli@123", "role": "cliente"})
    assert r.status_code == 200
    return {"token": r.json()["token"], "email": email}


@pytest.fixture(scope="module")
def linked_barber(admin_token, barber_user):
    """Admin creates a barber linked to the barbeiro user's email."""
    payload = {"name": "TEST_LinkedBarber", "bio": "b", "specialties": ["a"],
               "email": barber_user["email"],
               "work_start": "09:00", "work_end": "18:00", "work_days": [0,1,2,3,4,5,6]}
    r = requests.post(f"{API}/barbers", headers=_h(admin_token), json=payload)
    assert r.status_code == 200, r.text
    b = r.json()
    yield b
    requests.delete(f"{API}/barbers/{b['barber_id']}", headers=_h(admin_token))


class TestBarberProfileLink:
    def test_create_barber_with_email_links_user_id(self, linked_barber, barber_user):
        assert linked_barber["email"] == barber_user["email"].lower()
        assert linked_barber.get("user_id") == barber_user["user"]["user_id"]

    def test_update_barber_changes_link(self, admin_token, linked_barber, barber_user):
        payload = {"name": "TEST_LinkedBarber2", "bio": "b2", "specialties": [],
                   "email": barber_user["email"],
                   "work_start": "09:00", "work_end": "18:00", "work_days": [0,1,2,3,4,5,6]}
        r = requests.put(f"{API}/barbers/{linked_barber['barber_id']}",
                         headers=_h(admin_token), json=payload)
        assert r.status_code == 200
        assert r.json().get("user_id") == barber_user["user"]["user_id"]

    def test_barbers_me_returns_own_profile(self, barber_user, linked_barber):
        r = requests.get(f"{API}/barbers/me", headers=_h(barber_user["token"]))
        assert r.status_code == 200
        b = r.json()
        assert b.get("barber_id") == linked_barber["barber_id"]

    def test_barbers_me_route_not_shadowed(self, barber_user):
        # Ensure "me" is not treated as barber_id
        r = requests.get(f"{API}/barbers/me", headers=_h(barber_user["token"]))
        assert r.status_code == 200  # not 404

    def test_barbers_me_requires_role(self, client_user):
        r = requests.get(f"{API}/barbers/me", headers=_h(client_user["token"]))
        assert r.status_code == 403

    def test_barbers_me_unauth(self):
        r = requests.get(f"{API}/barbers/me")
        assert r.status_code == 401


class TestFlow:
    def test_a_barber_only_sees_own(self, admin_token, barber_user, client_user, linked_barber):
        # Create an appointment for linked_barber by client_user
        services = requests.get(f"{API}/services").json()
        sid = services[0]["service_id"]
        from datetime import datetime, timedelta
        d = datetime.utcnow() + timedelta(days=4)
        date = d.strftime("%Y-%m-%d")
        av = requests.get(f"{API}/availability", params={
            "barber_id": linked_barber["barber_id"], "date": date, "service_id": sid}).json()
        assert av["slots"], "No slots for linked_barber"
        slot = av["slots"][0]
        r = requests.post(f"{API}/appointments", headers=_h(client_user["token"]), json={
            "service_id": sid, "barber_id": linked_barber["barber_id"], "date": date, "time": slot})
        assert r.status_code == 200, r.text
        appt_id = r.json()["appointment_id"]
        pytest.linked_appt_id = appt_id

        # Barber lists appointments — should include this one
        lst = requests.get(f"{API}/appointments", headers=_h(barber_user["token"])).json()
        assert any(a["appointment_id"] == appt_id for a in lst)
        # And ALL should be their own barber_id
        assert all(a["barber_id"] == linked_barber["barber_id"] for a in lst)

    def test_b_cannot_review_pending(self, client_user):
        aid = getattr(pytest, "linked_appt_id", None)
        assert aid
        r = requests.post(f"{API}/reviews", headers=_h(client_user["token"]),
                          json={"appointment_id": aid, "rating": 5, "comment": "ok"})
        assert r.status_code == 400

    def test_admin_marks_concluido(self, admin_token):
        aid = pytest.linked_appt_id
        r = requests.patch(f"{API}/appointments/{aid}",
                           headers=_h(admin_token), json={"status": "concluido"})
        assert r.status_code == 200

    def test_other_client_cannot_review(self, other_client):
        aid = pytest.linked_appt_id
        r = requests.post(f"{API}/reviews", headers=_h(other_client["token"]),
                          json={"appointment_id": aid, "rating": 5, "comment": "hi"})
        assert r.status_code == 403

    def test_owner_can_review_after_concluido(self, client_user, linked_barber):
        aid = pytest.linked_appt_id
        r = requests.post(f"{API}/reviews", headers=_h(client_user["token"]),
                          json={"appointment_id": aid, "rating": 4, "comment": "bom"})
        assert r.status_code == 200, r.text
        rev = r.json()
        assert rev["rating"] == 4
        assert rev["barber_id"] == linked_barber["barber_id"]

    def test_duplicate_review_rejected(self, client_user):
        aid = pytest.linked_appt_id
        r = requests.post(f"{API}/reviews", headers=_h(client_user["token"]),
                          json={"appointment_id": aid, "rating": 5, "comment": "again"})
        assert r.status_code == 400

    def test_barber_rating_recomputed(self, linked_barber):
        r = requests.get(f"{API}/barbers/{linked_barber['barber_id']}")
        assert r.status_code == 200
        b = r.json()
        assert b["rating"] == 4.0
        assert b.get("review_count") == 1

    def test_list_reviews_by_barber(self, linked_barber):
        r = requests.get(f"{API}/reviews", params={"barber_id": linked_barber["barber_id"]})
        assert r.status_code == 200
        lst = r.json()
        assert len(lst) >= 1
        assert lst[0]["barber_id"] == linked_barber["barber_id"]

    def test_appointment_enriched_reviewed_flag(self, client_user):
        aid = pytest.linked_appt_id
        lst = requests.get(f"{API}/appointments", headers=_h(client_user["token"])).json()
        target = next(a for a in lst if a["appointment_id"] == aid)
        assert target.get("reviewed") is True

    def test_rating_capped(self, client_user, admin_token, linked_barber):
        """Rating capped 1..5. Create new appointment→concluido→try rating=99, verify stored 5."""
        services = requests.get(f"{API}/services").json()
        sid = services[0]["service_id"]
        from datetime import datetime, timedelta
        d = datetime.utcnow() + timedelta(days=5)
        date = d.strftime("%Y-%m-%d")
        av = requests.get(f"{API}/availability", params={
            "barber_id": linked_barber["barber_id"], "date": date, "service_id": sid}).json()
        if not av["slots"]:
            pytest.skip("no slots")
        slot = av["slots"][0]
        appt = requests.post(f"{API}/appointments", headers=_h(client_user["token"]), json={
            "service_id": sid, "barber_id": linked_barber["barber_id"], "date": date, "time": slot}).json()
        requests.patch(f"{API}/appointments/{appt['appointment_id']}",
                       headers=_h(admin_token), json={"status": "concluido"})
        r = requests.post(f"{API}/reviews", headers=_h(client_user["token"]),
                          json={"appointment_id": appt["appointment_id"], "rating": 99, "comment": "x"})
        assert r.status_code == 200
        assert r.json()["rating"] == 5
