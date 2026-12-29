"""The teacher website's private lessons, live classes, messages and progress from the teacher design
(http://localhost:3000, API on 8000, the database at DATABASE_URL for what only an admin or the call can do):
My learners and a learner's page (lessons, private notes, badges), booking a lesson, the lesson report, cancelling a
lesson with a second tap, lesson details (fee, availability), "From request to payday", Payments with its filters,
stopping lessons (a reason and a second tap), Live classes (empty, plan a class, delete with a second tap), Messages
with quick replies, and Progress with its five sections and the download. No page errors.

    python e2e/test_web_teacher_round1.py
"""
import os
import sys
import time
from datetime import datetime, timedelta, timezone

import psycopg
import requests
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "parity"))
from parent_pages import session  # noqa: E402

WEB = os.environ.get("WEB", "http://localhost:3000")
API = os.environ.get("API_URL", "http://localhost:8000")
DB = os.environ.get("DATABASE_URL", "postgresql://eschool:eschool@localhost:5432/eschool").replace("+psycopg", "")
H = {"Origin": WEB, "X-Requested-With": "XMLHttpRequest"}
SHOTS = os.path.join(os.path.dirname(__file__), "shots")
os.makedirs(SHOTS, exist_ok=True)
stamp = int(time.time())
word = "".join("abcdefghij"[int(d)] for d in str(stamp)[-6:]).capitalize()
UTC = timezone.utc


def register(email, first, last, role="student"):
    r = requests.post(API + "/api/v1/auth/register", json={"firstname": first, "lastname": last, "email": email, "password": "Str0ng!Pass1", "role": role, "country": "KE"})
    assert r.status_code in (200, 201), r.text
    a = r.json()
    return a, {"Authorization": f"Bearer {a['access_token']}", "X-Requested-With": "XMLHttpRequest"}


def cookies(s):
    return [{"name": c.name, "value": c.value, "domain": "localhost", "path": c.path or "/", "httpOnly": True, "secure": False, "sameSite": "Lax"} for c in s.cookies]


def iso(d):
    return d.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def setup():
    t = session(WEB, f"tr{stamp}@example.com", "Wanjiru", "teacher")
    assert t.post(WEB + "/api/tutor-profile", headers=H, json={"headline": "Chemistry made clear", "subjects": ["Chemistry"], "levels": ["Grade 10"], "rate": 700, "accepting": True, "session_minutes": 60}).json()["success"]
    tid = t.get(WEB + "/api/tutor-profile", headers=H).json()["profile"]["teacher_id"]
    kid, kh = register(f"rk{stamp}@example.com", "Brian", "Mutua" + word)
    mum, mh = register(f"rm{stamp}@example.com", "Faith", "Mutua" + word, "parent")
    code = requests.post(API + "/api/student/link-code", headers=kh).json()["code"]
    assert requests.post(API + "/api/parent/link", json={"email": kid["user"]["email"], "code": code.replace("-", ""), "relationship": "mother", "consent": True}, headers=mh).json().get("success")
    assert requests.post(API + "/api/tutoring", json={"teacher_id": tid, "child_id": kid["user"]["id"], "subject": "Chemistry", "sessions_per_week": 1, "preferred_times": "Evenings", "goals": "Bonding", "message": "Hello"}, headers=mh).json()["success"]
    eng = t.get(WEB + "/api/tutoring/teacher", headers=H).json()["engagements"][0]
    assert t.post(f"{WEB}/api/tutoring/{eng['id']}/respond", headers=H, json={"action": "accept", "rate": 700, "session_minutes": 60}).json()["success"]
    now = datetime.now(UTC)
    with psycopg.connect(DB, autocommit=True) as db:
        db.execute("UPDATE tutoring SET status = 'active', sessions_paid = 4 WHERE id = %s", (eng["id"],))
        # two lessons the Eschool call proved: one with a report, one without
        for days, topic, notes in ((3, "Ionic bonding", "Covered ionic bonding. Good on dot and cross."), (1, "Covalent bonding", None)):
            db.execute("INSERT INTO tutoring_sessions (tutoring_id, starts_at, minutes, topic, status, child_attended, teacher_notes, created_at) VALUES (%s, %s, 60, %s, 'completed', 1, %s, %s)",
                       (eng["id"], iso(now - timedelta(days=days)), topic, notes, iso(now)))
        db.execute("INSERT INTO tutoring_payments (tutoring_id, parent_id, sessions, amount, reference, status, created_at, decided_at) VALUES (%s, %s, 4, 2800, %s, 'confirmed', %s, %s)",
                   (eng["id"], mum["user"]["id"], f"QX{stamp}A", iso(now - timedelta(days=4)), iso(now - timedelta(days=4))))
        db.execute("INSERT INTO tutoring_payments (tutoring_id, parent_id, sessions, amount, reference, status, created_at) VALUES (%s, %s, 2, 1400, %s, 'pending', %s)",
                   (eng["id"], mum["user"]["id"], f"QX{stamp}B", iso(now - timedelta(hours=2))))
    # one booked lesson, the day after tomorrow at 16:00 East Africa time
    eat = timezone(timedelta(hours=3))
    d2 = (datetime.now(eat) + timedelta(days=2)).date().isoformat()
    r = t.post(f"{WEB}/api/tutoring/{eng['id']}/sessions", headers=H, json={"starts_at": f"{d2}T16:00:00+03:00", "minutes": 60, "topic": "Metallic bonding"}).json()
    assert r.get("success"), r
    # the parent writes first, so there is a chat
    assert requests.post(API + "/messages/send", json={"receiver_id": tid, "text": "Good evening teacher. How is Brian doing?"}, headers=mh).json().get("success")
    return t, eng["id"], kid["user"], mum["user"]


def main():
    t, eid, kid, mum = setup()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1366, "height": 860}, timezone_id="Africa/Nairobi", accept_downloads=True)
        ctx.add_cookies(cookies(t))
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        shot = lambda n: pg.screenshot(path=os.path.join(SHOTS, f"t1-{n}.png"), full_page=True)  # noqa: E731

        # ---- My learners
        pg.goto(WEB + "/teacher-parent?tab=learners", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="My learners", exact=True)).to_be_visible(timeout=20000)
        lc = pg.locator("section.card", has_text=kid["firstname"])
        expect(lc).to_contain_text("4 paid")
        expect(lc).to_contain_text("2 taught, 1 booked, 1 to book")
        expect(lc).to_contain_text("Faith")
        expect(lc.get_by_role("link", name="Book 1 lesson")).to_be_visible()
        pg.get_by_role("button", name="All booked").click()
        expect(pg.get_by_text("No learners match")).to_be_visible()
        pg.get_by_role("button", name="To book").click()
        expect(pg.locator("section.card", has_text=kid["firstname"])).to_be_visible()
        shot("learners")
        print("my learners: ok")

        # ---- a learner: lessons, private notes, badges
        pg.get_by_role("link", name=f"Brian Mutua{word}").first.click()
        expect(pg.get_by_role("heading", name=f"Brian Mutua{word}")).to_be_visible()
        expect(pg.locator("table")).to_contain_text("Metallic bonding")
        expect(pg.locator("table")).to_contain_text("Taught")
        expect(pg.locator("main aside")).to_contain_text("Faith Mutua")
        shot("learner")
        pg.get_by_role("button", name="My notes").click()
        pg.get_by_label("Only you can see these notes").fill("Mixes up charges. Practise ions next.")
        pg.get_by_role("button", name="Save notes").click()
        expect(pg.get_by_role("status")).to_contain_text("Notes saved")
        pg.reload(); pg.get_by_role("button", name="My notes").click()
        expect(pg.get_by_label("Only you can see these notes")).to_have_value("Mixes up charges. Practise ions next.")
        pg.get_by_role("button", name="Badges").click()
        expect(pg.locator("main section.card").nth(1)).to_contain_text("Eschool Genesis")
        print("learner page: ok")

        # ---- book the last paid lesson
        pg.goto(WEB + f"/teacher-parent?book={eid}", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Book a lesson")).to_be_visible()
        expect(pg.locator("main aside")).to_contain_text("KES 595")
        pg.locator("#bkD").select_option(index=3)
        pg.locator("#bkT").fill("10:00")
        expect(pg.locator("#bkSay")).to_contain_text("free at that time")
        pg.get_by_role("button", name="90 min").click()
        expect(pg.locator("main aside")).to_contain_text("90 minutes")
        pg.locator("#bkTop").fill("Exam questions")
        shot("book")
        pg.get_by_role("button", name="Book lesson").click()
        expect(pg.get_by_role("heading", name="Lessons", exact=True)).to_be_visible()
        expect(pg.get_by_role("status")).to_contain_text("Lesson booked")
        print("book a lesson: ok")

        # ---- lessons: the report
        rep = pg.locator("section.card", has=pg.get_by_role("heading", name="Needs a report"))
        expect(rep).to_contain_text("Covalent bonding")
        expect(pg.locator(".kpi")).to_contain_text("Need notes")
        expect(pg.get_by_role("button", name="Mark as taught")).to_have_count(0)
        shot("lessons")
        rep.get_by_role("link", name="Add notes").click()
        expect(pg.get_by_role("heading", name="Lesson report")).to_be_visible()
        expect(pg.locator("main")).to_contain_text("Proved by the Eschool call")
        pg.get_by_label("What you covered").fill("Covered covalent bonding and dot and cross diagrams for water.")
        pg.get_by_label("Homework").fill("Draw CO2 and NH3.")
        pg.get_by_role("button", name="Well", exact=True).click()
        shot("report")
        pg.get_by_role("button", name="Save report").click()
        expect(pg.get_by_role("status")).to_contain_text("Report saved")
        notes = [s for s in t.get(WEB + "/api/tutoring/teacher", headers=H).json()["engagements"][0]["sessions"] if s.get("topic") == "Covalent bonding"][0]["teacher_notes"]
        assert notes.endswith("How it went: Well"), notes
        expect(pg.get_by_role("heading", name="Needs a report")).to_be_visible()
        expect(pg.get_by_text("Every lesson has a report")).to_be_visible()
        print("lesson report: ok")

        # ---- cancel a lesson: a second tap
        pg.get_by_role("button", name="Coming up").click()
        pg.get_by_role("link", name="Cancel the lesson with").first.click()
        expect(pg.get_by_role("heading", name="Cancel this lesson?")).to_be_visible()
        pg.get_by_label("Tell them why (optional)").fill("I'm at a workshop that day.")
        pg.get_by_role("button", name="Cancel the lesson").click()
        expect(pg.get_by_role("status")).to_contain_text("Tap again")
        shot("cancel")
        pg.get_by_role("button", name="Yes, cancel it").click()
        expect(pg.get_by_role("status")).to_contain_text("Lesson cancelled")
        print("cancel a lesson: ok")

        # ---- lesson details
        pg.goto(WEB + "/teacher-parent?details=1", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Lesson details")).to_be_visible()
        pg.get_by_label("Fee per lesson, KES").fill("800")
        expect(pg.locator("#dtSplit")).to_contain_text("KES 680")
        pg.get_by_label("Teach on Monday").check()
        pg.get_by_label("Monday from").fill("16:00"); pg.get_by_label("Monday until").fill("19:00")
        pg.get_by_label("Teach on Saturday").check()
        shot("details")
        pg.get_by_role("button", name="Save details").click()
        expect(pg.get_by_role("status")).to_contain_text("Lesson details saved")
        prof = t.get(WEB + "/api/tutor-profile", headers=H).json()["profile"]
        assert prof["rate"] == 800 and "Mon 16:00-19:00" in prof["availability"] and "Sat" in prof["availability"], prof
        pg.goto(WEB + "/teacher-parent?how=1", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="From request to payday")).to_be_visible()
        expect(pg.locator("main")).to_contain_text("never Zoom or Meet")
        print("lesson details and how it works: ok")

        # ---- payments
        pg.goto(WEB + "/teacher-parent?tab=pay", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Payments", exact=True)).to_be_visible()
        expect(pg.locator(".kpi")).to_contain_text("KES 1,400")
        expect(pg.locator("table")).to_contain_text("Being checked")
        expect(pg.locator("table")).to_contain_text("Confirmed")
        pg.get_by_role("button", name="Being checked").click()
        expect(pg.locator("tbody tr")).to_have_count(1)
        shot("payments")
        print("payments: ok")

        # ---- stop teaching: a reason and a second tap
        pg.goto(WEB + f"/teacher-parent?stop={eid}", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Stop teaching Brian?")).to_be_visible()
        expect(pg.locator("main")).to_contain_text("goes back to Faith")
        pg.get_by_role("button", name="Stop teaching Brian").click()
        expect(pg.get_by_role("status")).to_contain_text("Tell the parent why")
        pg.get_by_label("Why are you stopping?").fill("I am moving to another school.")
        pg.get_by_role("button", name="Stop teaching Brian").click()
        expect(pg.get_by_role("status")).to_contain_text("Tap again")
        shot("stop")
        pg.get_by_role("button", name="Yes, stop teaching Brian").click()
        expect(pg.get_by_role("status")).to_contain_text("You stopped teaching Brian")
        assert t.get(WEB + "/api/tutoring/teacher", headers=H).json()["engagements"][0]["status"] == "ended"
        print("stop teaching: ok")

        # ---- live classes
        pg.goto(WEB + "/teacher-live", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Teach your first live class")).to_be_visible(timeout=20000)
        shot("live-empty")
        pg.get_by_role("link", name="Plan a class").first.click()
        expect(pg.get_by_role("heading", name="Plan a class")).to_be_visible()
        pg.get_by_role("button", name="Schedule it").click()
        pg.get_by_role("button", name="Plan the class").click()
        expect(pg.locator("#pcErr")).to_contain_text("title")
        pg.get_by_label("Title").fill("Rates of reaction")
        pg.locator("#pcD").select_option(index=2)
        pg.locator("#pcH").fill("17:00")
        pg.get_by_label("What it’s about").fill("Why some reactions are fast and others slow.")
        pg.get_by_label("Topics, one per line").fill("Collision theory\nCatalysts")
        expect(pg.locator("main aside")).to_contain_text("Collision theory")
        shot("plan")
        pg.get_by_role("button", name="Plan the class").click()
        expect(pg.get_by_role("status")).to_contain_text("Class planned")
        row = pg.locator("section.card", has_text="Rates of reaction")
        expect(row.get_by_role("link", name="Open studio")).to_have_attribute("href", "/teacher-live/studio/" + str(t.get(WEB + "/api/live-classes?mine=1", headers=H).json()["live_classes"][0]["id"]))
        expect(row).to_contain_text("0 reminders set")
        shot("live")
        pg.get_by_role("button", name="Past").click()
        expect(pg.get_by_text("No past classes yet")).to_be_visible()
        pg.get_by_role("button", name="Coming up").click()
        pg.get_by_role("button", name="Delete Rates of reaction").click()
        expect(pg.get_by_role("status")).to_contain_text("Tap delete again")
        pg.get_by_role("button", name="Delete Rates of reaction").click()
        expect(pg.get_by_role("status")).to_contain_text("Class deleted")
        print("live classes: ok")

        # ---- messages and quick replies
        pg.goto(WEB + f"/teacher-messages?u={mum['id']}", wait_until="networkidle")
        expect(pg.locator("#msBody")).to_contain_text("How is Brian doing?", timeout=20000)
        expect(pg.get_by_placeholder("Learners, parents, teachers")).to_be_visible()
        pg.get_by_role("button", name="Great work! Keep it up.").click()
        expect(pg.locator("#msInput")).to_have_value("Great work! Keep it up.")
        pg.locator("#msInput").fill("Very well. He explained the mole without notes today.")
        pg.get_by_role("button", name="Send", exact=True).click()
        expect(pg.locator("#msBody")).to_contain_text("without notes today")
        shot("messages")
        pg.get_by_role("link", name="More").click()
        expect(pg.get_by_role("heading", name="Quick replies")).to_be_visible()
        pg.get_by_label("Save a new one").fill("Please check the notes I shared in Resources.")
        pg.get_by_role("button", name="Save as a reply").click()
        expect(pg.get_by_role("status")).to_contain_text("Reply saved")
        expect(pg.locator("main")).to_contain_text("Please check the notes I shared")
        shot("replies")
        print("messages: ok")

        # ---- progress
        pg.goto(WEB + "/teacher-progress", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Progress", exact=True)).to_be_visible(timeout=20000)
        expect(pg.get_by_role("heading", name="When you teach most")).to_be_visible()
        pg.get_by_role("button", name="Lessons taught").click()
        expect(pg.locator("main")).to_contain_text("Before:")
        shot("progress")
        for tab, want in (("Learners", "Your learners"), ("Lessons", "When you teach"), ("Live classes", "Class history"), ("Money", "Your pay each month")):
            pg.locator(".tbs").get_by_role("button", name=tab, exact=True).click()
            expect(pg.get_by_role("heading", name=want, exact=True)).to_be_visible()
        with pg.expect_download() as dl:
            pg.get_by_role("button", name="Download").click()
        assert dl.value.suggested_filename.endswith(".csv")
        print("progress: ok")

        assert not errs, errs
        br.close()
    print("all ok")


if __name__ == "__main__":
    main()
