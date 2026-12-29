"""The last learner design screens on the website (http://localhost:3000, API on 8000), with a learner and their
linked parent: the progress report (sent to the parent), Edit bio, reporting a person, Switch account, the
"Eschool is paused" banner and page when the parent pauses (asking for more time reaches the parent), the public
Privacy policy and Terms, and the new sign in, welcome steps and leaderboard. No page may show a page error.

    python e2e/test_web_learner_last.py
"""
import os
import re
import sys
import time

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "parity"))
from parent_pages import session  # noqa: E402

WEB = os.environ.get("WEB", "http://localhost:3000")
H = {"Origin": WEB, "X-Requested-With": "XMLHttpRequest"}


def cookies(s):
    return [{"name": c.name, "value": c.value, "domain": "localhost", "path": c.path or "/", "httpOnly": True, "secure": False,
             "sameSite": "Lax"} for c in s.cookies]


def main():
    st = int(time.time())
    kid_email = f"lf{st}@example.com"
    kid = session(WEB, kid_email, "Amina", "learner")
    mum = session(WEB, f"lg{st}@example.com", "Grace", "parent")
    other = session(WEB, f"lh{st}@example.com", "Brian", "learner")
    code = kid.post(WEB + "/api/student/link-code", headers=H).json()["code"]
    assert mum.post(WEB + "/api/parent/link", json={"email": kid_email, "code": code.replace("-", ""), "relationship": "mother", "consent": True}, headers=H).json().get("success")
    kid_id = kid.get(WEB + "/api/whoami", headers=H).json()["user_id"]
    mum_id = mum.get(WEB + "/api/whoami", headers=H).json()["user_id"]
    o_id = other.get(WEB + "/api/whoami", headers=H).json()["user_id"]
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1366, "height": 800}, timezone_id="Africa/Nairobi")
        ctx.add_cookies(cookies(kid))
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))

        pg.goto(WEB + "/progres", wait_until="networkidle")
        pg.get_by_role("link", name="Progress report").click()
        expect(pg.get_by_role("heading", name="Progress report")).to_be_visible(timeout=20000)
        expect(pg.locator("#report")).to_contain_text("Learner: Amina Otieno")
        pg.get_by_role("button", name="Send to Grace").click()
        expect(pg.get_by_role("status")).to_contain_text("Sent to Grace")
        assert "progress report" in kid.get(WEB + f"/messages/conversation/{mum_id}", headers=H).json()[-1]["text"]
        print("progress report: ok")

        pg.goto(WEB + "/profile", wait_until="networkidle")
        pg.get_by_role("link", name="Edit bio").click()
        pg.get_by_label("About you").fill("I love chemistry and football.")
        expect(pg.locator("#bioP")).to_have_text("I love chemistry and football.")
        pg.get_by_role("button", name="Save").click()
        expect(pg.get_by_role("status")).to_contain_text("Bio saved")
        assert kid.get(WEB + "/api/profile/details", headers=H).json()["details"]["bio"] == "I love chemistry and football."
        print("edit bio: ok")

        pg.goto(WEB + f"/messages?u={o_id}&report=1", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="What happened?")).to_be_visible(timeout=20000)
        pg.get_by_role("radio", name="Spam or someone I don\u2019t know").click()
        pg.get_by_role("button", name="Send report").click()
        expect(pg.get_by_role("status")).to_contain_text(re.compile(r"Report sent"))
        print("report a person: ok")

        pg.goto(WEB + "/switch-account", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Who is learning now?")).to_be_visible(timeout=20000)
        expect(pg.get_by_text("You now")).to_be_visible()
        pg.get_by_role("button", name="Add account").click()
        expect(pg.get_by_label("Email")).to_be_visible()
        print("switch account: ok")

        assert mum.post(WEB + f"/api/parent/children/{kid_id}/pause", headers=H, json={"minutes": 60, "message": "Dinner time"}).json().get("success")
        pg.goto(WEB + "/dashboard", wait_until="networkidle")
        expect(pg.locator("#esPause")).to_contain_text("Eschool is paused", timeout=20000)
        pg.get_by_role("link", name="What this means").click()
        expect(pg.get_by_role("heading", name="Eschool is paused")).to_be_visible(timeout=20000)
        expect(pg.get_by_text("Dinner time")).to_be_visible()
        pg.get_by_label("Ask Grace for more time").fill("Can I finish my chemistry quiz first?")
        pg.get_by_role("button", name="Send to Grace").click()
        expect(pg.get_by_role("status")).to_contain_text("Sent to Grace")
        mum.delete(WEB + f"/api/parent/children/{kid_id}/pause", headers=H)
        print("paused: ok")

        pg.goto(WEB + "/policies", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Privacy policy", exact=True)).to_be_visible()
        expect(pg.get_by_role("heading", name="Terms of service")).to_be_visible()
        pg.goto(WEB + "/leaderboard", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Leaderboard", exact=True)).to_be_visible(timeout=20000)
        print("policies and leaderboard: ok")

        anon = br.new_context(viewport={"width": 1366, "height": 800}).new_page()
        anon.on("pageerror", lambda e: errs.append(str(e)))
        anon.goto(WEB + "/Login", wait_until="networkidle")
        expect(anon.get_by_role("heading", name="Welcome back")).to_be_visible()
        expect(anon.get_by_text("Education")).to_be_visible()
        anon.goto(WEB + "/policies", wait_until="networkidle")
        expect(anon.get_by_role("heading", name="Privacy policy", exact=True)).to_be_visible()
        print("signed out pages: ok")

        assert not errs, errs
        br.close()
    print("last learner screens: all ok")


if __name__ == "__main__":
    main()
