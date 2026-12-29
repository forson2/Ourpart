"""The rest of the teacher website from the teacher design (http://localhost:3000, API on 8000, the database at
DATABASE_URL for what only the Eschool call can prove): a new teacher's dashboard, profile, rankings and empty
requests; Edit profile; a review answered and the answer removed with a second tap; what families see; Rankings
(my ranking, all teachers, how it works with "Try it", badges, legends, a legend); Settings (profile, teaching, earnings
with an M-Pesa number, notifications, privacy, appearance, security, policies, what families see); Help (empty, a
ticket sent, added to and solved, the questions); Notifications and Search. No page errors.

    python e2e/test_web_teacher_round2.py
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


def family(t, tid):
    """A family who hired the teacher, one lesson the call proved, and the parent's review."""
    kid, kh = register(f"qk{stamp}@example.com", "Brian", "Mutua" + word)
    mum, mh = register(f"qm{stamp}@example.com", "Ruth", "Mutua" + word, "parent")
    code = requests.post(API + "/api/student/link-code", headers=kh).json()["code"]
    assert requests.post(API + "/api/parent/link", json={"email": kid["user"]["email"], "code": code.replace("-", ""), "relationship": "mother", "consent": True}, headers=mh).json().get("success")
    assert requests.post(API + "/api/tutoring", json={"teacher_id": tid, "child_id": kid["user"]["id"], "subject": "Chemistry", "sessions_per_week": 1, "preferred_times": "Evenings", "goals": "Bonding", "message": "Hello"}, headers=mh).json()["success"]
    eng = t.get(WEB + "/api/tutoring/teacher", headers=H).json()["engagements"][0]
    assert t.post(f"{WEB}/api/tutoring/{eng['id']}/respond", headers=H, json={"action": "accept", "rate": 700, "session_minutes": 60}).json()["success"]
    now = datetime.now(UTC)
    with psycopg.connect(DB, autocommit=True) as db:
        db.execute("UPDATE tutoring SET status = 'active', sessions_paid = 4 WHERE id = %s", (eng["id"],))
        db.execute("INSERT INTO tutoring_sessions (tutoring_id, starts_at, minutes, topic, status, child_attended, created_at) VALUES (%s, %s, 60, 'Ionic bonding', 'completed', 1, %s)",
                   (eng["id"], (now - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%SZ"), now.strftime("%Y-%m-%dT%H:%M:%SZ")))
    r = requests.post(f"{API}/api/users/{tid}/ratings", json={"stars": 5, "comment": "Brian looks forward to Chemistry now."}, headers=mh)
    assert r.status_code == 200, r.text
    return kid["user"], mum["user"]


def main():
    t = session(WEB, f"tq{stamp}@example.com", "Grace", "teacher")
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1366, "height": 860}, timezone_id="Africa/Nairobi")
        ctx.add_cookies(cookies(t))
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        shot = lambda n: pg.screenshot(path=os.path.join(SHOTS, f"t2-{n}.png"), full_page=True)  # noqa: E731
        status = lambda: pg.get_by_role("status")  # noqa: E731

        # ---- a new teacher
        pg.goto(WEB + "/teacher-dashboard", wait_until="networkidle")
        expect(pg.get_by_text("Finish your profile").first).to_be_visible(timeout=20000)
        expect(pg.get_by_role("heading", name="Start here")).to_be_visible()
        shot("dash-new")
        pg.goto(WEB + "/teacher-profile", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Finish your profile")).to_be_visible(timeout=20000)
        shot("profile-new")
        pg.goto(WEB + "/teacher-rankings", wait_until="networkidle")
        expect(pg.get_by_text("Everyone starts at 0")).to_be_visible(timeout=20000)
        shot("rank-new")
        pg.goto(WEB + "/teacher-requests", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="No requests yet")).to_be_visible(timeout=20000)
        print("new teacher pages: ok")

        # ---- edit profile
        pg.goto(WEB + "/teacher-profile?edit=1", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Edit profile")).to_be_visible(timeout=20000)
        pg.get_by_role("button", name="Save profile").click()
        expect(status()).to_contain_text("Add a headline")
        pg.get_by_label("Headline").fill("Making Chemistry click")
        pg.get_by_label("About you").fill("I start with what confuses you, then we practise until it feels easy.")
        pg.get_by_role("group", name="Subjects").get_by_role("button", name="Chemistry", exact=True).click()
        for g in ("Grade 9", "Grade 10", "Grade 11"):
            pg.get_by_role("button", name=g, exact=True).click()
        pg.get_by_label("Qualifications, one per line").fill("B.Ed Science, Kenyatta University\nTSC registered")
        expect(pg.locator("main aside")).to_contain_text("Making Chemistry click")
        shot("profile-edit")
        pg.get_by_role("button", name="Save profile").click()
        expect(status()).to_contain_text("Profile saved")
        expect(pg.get_by_role("heading", name="About me")).to_be_visible()
        expect(pg.locator("main")).to_contain_text("9 to 11")
        prof = t.get(WEB + "/api/tutor-profile", headers=H).json()["profile"]
        assert "Chemistry" in prof["subjects"] and prof["headline"] == "Making Chemistry click", prof
        print("edit profile: ok")

        # ---- a family, a lesson and a review
        tid = prof["teacher_id"]
        kid, mum = family(t, tid)
        pg.goto(WEB + "/teacher-profile?tab=reviews", wait_until="networkidle")
        expect(pg.locator("main")).to_contain_text("Brian looks forward to Chemistry now.", timeout=20000)
        shot("profile-reviews")
        pg.get_by_role("link", name="Answer").first.click()
        expect(pg.get_by_role("heading", name="Answer a review")).to_be_visible()
        pg.get_by_label("Your answer").fill("Thank you Ruth. Brian works hard, and it shows.")
        pg.get_by_role("button", name="Post answer").click()
        expect(status()).to_contain_text("Answer posted")
        expect(pg.locator("main")).to_contain_text("Brian works hard")
        pg.get_by_role("link", name="Change").first.click()
        pg.get_by_role("button", name="Remove my answer").click()
        expect(status()).to_contain_text("Tap again")
        pg.get_by_role("button", name="Yes, remove it").click()
        expect(status()).to_contain_text("Answer removed")
        expect(pg.locator("main")).not_to_contain_text("Brian works hard")
        for tab, want in (("Badges", "Badges earned"), ("Rankings", "Your place"), ("Overview", "Latest reviews")):
            pg.locator(".tbs").get_by_role("button", name=tab, exact=True).click()
            expect(pg.get_by_role("heading", name=want)).to_be_visible()
        shot("profile")
        pg.get_by_role("link", name="What families see").click()
        expect(pg.get_by_text("This is what families see.")).to_be_visible()
        pg.get_by_role("button", name="Ask for lessons").first.click()
        expect(status()).to_contain_text("your own page")
        shot("visitor")
        print("profile, reviews and what families see: ok")

        # ---- rankings
        pg.goto(WEB + "/teacher-rankings", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="How your score is made")).to_be_visible(timeout=20000)
        expect(pg.get_by_role("heading", name="Your level")).to_be_visible()
        shot("rankings")
        pg.locator(".tbs").get_by_role("button", name="All teachers").click()
        expect(pg.locator("table")).to_contain_text("(you)")
        pg.locator("#rkSubj").select_option("Chemistry")
        expect(pg.locator("table")).to_contain_text("(you)")
        pg.locator(".tbs").get_by_role("button", name="How it works").click()
        expect(pg.get_by_role("heading", name="That score would be")).to_be_visible()
        before = pg.locator("#tyOut").inner_text()
        pg.locator("#tyStars").fill("2")
        expect(pg.locator("#tyOut")).not_to_have_text(before)
        pg.goto(WEB + "/teacher-rankings?tab=badges", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Kinds of badge")).to_be_visible(timeout=20000)
        expect(pg.locator("main")).to_contain_text("Mentor")
        shot("badges")
        pg.goto(WEB + "/teacher-rankings?tab=legends", wait_until="networkidle")
        pg.get_by_role("link", name="Unbreakable").click()
        expect(pg.get_by_role("heading", name="What it needs")).to_be_visible()
        expect(pg.locator("main")).to_contain_text("Hold 300 booked lessons")
        shot("legend")
        print("rankings, badges and legends: ok")

        # ---- settings
        pg.goto(WEB + "/teacher-settings", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Personal details")).to_be_visible(timeout=20000)
        pg.get_by_label("Town or city").fill("Nairobi")
        pg.get_by_role("button", name="Save changes").click()
        expect(status()).to_contain_text("Changes saved")
        assert t.get(WEB + "/api/profile/details", headers=H).json()["details"]["city"] == "Nairobi"
        pg.get_by_role("button", name="Teaching", exact=True).click()
        pg.get_by_role("switch", name="Taking new learners").click()
        expect(status()).to_contain_text("paused")
        assert t.get(WEB + "/api/tutor-profile", headers=H).json()["profile"]["accepting"] == 0
        pg.get_by_role("switch", name="Taking new learners").click()
        expect(status()).to_contain_text("taking new learners")
        pg.get_by_role("button", name="Earnings", exact=True).click()
        expect(pg.get_by_role("heading", name="Pay history")).to_be_visible()
        pg.get_by_label("M-Pesa number").fill("123")
        pg.get_by_role("button", name="Save number").click()
        expect(status()).to_contain_text("Enter an M-Pesa number")
        pg.get_by_label("M-Pesa number").fill("0712345678")
        pg.get_by_role("button", name="Save number").click()
        expect(status()).to_contain_text("M-Pesa number saved")
        shot("set-earnings")
        pg.get_by_role("button", name="Notifications", exact=True).click()
        pg.get_by_role("switch", name="News from Eschool").click()
        expect(status()).to_contain_text("Saved")
        pg.wait_for_timeout(500)
        assert t.get(WEB + "/api/notification-prefs", headers=H).json()["prefs"]["announcements"] is False
        pg.get_by_role("button", name="Privacy", exact=True).click()
        pg.get_by_label("Teachers only").first.check()
        expect(status()).to_contain_text("Saved")
        for _ in range(20):  # the toast above may still be the last one, so wait for the saved value
            if t.get(WEB + "/api/privacy", headers=H).json()["privacy"]["profile_visibility"] == "teachers":
                break
            pg.wait_for_timeout(250)
        else:
            raise AssertionError("profile visibility not saved")
        pg.get_by_label("Everyone").first.check()
        pg.get_by_role("button", name="Appearance", exact=True).click()
        pg.get_by_role("button", name="Large", exact=True).click()
        expect(status()).to_contain_text("Saved")
        pg.get_by_role("button", name="Default", exact=True).click()
        pg.get_by_role("button", name="Security", exact=True).click()
        expect(pg.get_by_role("heading", name="Change password")).to_be_visible()
        pg.get_by_role("switch", name="Sign-in alerts").click()
        expect(status()).to_contain_text("Saved")
        pg.get_by_role("button", name="Sign out everywhere").click()
        expect(status()).to_contain_text("Tap again")
        pg.get_by_role("button", name="Policies", exact=True).click()
        expect(pg.locator("main")).to_contain_text("never Zoom or Meet")
        expect(pg.locator("main")).to_contain_text("keeps 15%")
        shot("set-policies")
        pg.goto(WEB + "/teacher-settings?s=visible", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="They never see")).to_be_visible(timeout=20000)
        print("settings: ok")

        # ---- help
        pg.goto(WEB + "/teacher-support", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="You haven’t sent any tickets")).to_be_visible(timeout=20000)
        shot("help-empty")
        pg.get_by_role("button", name="Read the questions").click()
        pg.get_by_label("Search the questions").fill("paid")
        pg.get_by_role("button", name="How do I get paid for private lessons?").click()
        expect(pg.locator("main")).to_contain_text("pays you once a month")
        pg.locator(".tbs").get_by_role("button", name="Contact us").click()
        pg.get_by_label("Subject").fill("About my December payout")
        pg.get_by_role("button", name="High", exact=True).click()
        pg.get_by_label("What happened?").fill("My December pay looks lower than I expected.")
        shot("contact")
        pg.get_by_role("button", name="Send ticket").click()
        expect(pg.get_by_role("heading", name="About my December payout")).to_be_visible()
        expect(status()).to_contain_text("Ticket sent")
        pg.get_by_label("Add more").fill("It was for 18 lessons.")
        pg.get_by_role("button", name="Send", exact=True).click()
        expect(status()).to_contain_text("Added to your ticket")
        expect(pg.locator("main")).to_contain_text("It was for 18 lessons.")
        shot("ticket")
        pg.get_by_role("button", name="Mark as solved").click()
        expect(status()).to_contain_text("Marked as solved")
        pg.goto(WEB + "/teacher-support", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="My tickets")).to_be_visible(timeout=20000)
        print("help: ok")

        # ---- notifications and search
        pg.goto(WEB + "/notifications", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Notifications", exact=True)).to_be_visible(timeout=20000)
        expect(pg.locator("main")).to_contain_text("review", ignore_case=True)
        shot("notifications")
        if pg.get_by_role("button", name="Mark all as read").count():
            pg.get_by_role("button", name="Mark all as read").click()
            expect(status()).to_contain_text("All marked as read")
        pg.goto(WEB + "/search?q=Brian", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Search", exact=True)).to_be_visible(timeout=20000)
        expect(pg.locator("main")).to_contain_text(f"Brian Mutua{word}")
        expect(pg.locator("main")).to_contain_text("your learner")
        shot("search")
        print("notifications and search: ok")

        assert not errs, errs
        br.close()
    print("all ok")


if __name__ == "__main__":
    main()
