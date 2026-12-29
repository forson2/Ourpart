"""The teacher website's Schedule from the teacher design (http://localhost:3000, API on 8000): a new event with
subject, grade and online link; the day, week and list views; the event's page (did it happen, delete with a
second tap); a past event answered from "Did these happen?"; a marked day; the Show switches. No page errors.

    python e2e/test_web_teacher_schedule.py
"""
import os
import sys
import time

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "parity"))
from parent_pages import session  # noqa: E402

WEB = os.environ.get("WEB", "http://localhost:3000")
H = {"Origin": WEB, "X-Requested-With": "XMLHttpRequest"}
NOW = time.time() + 3 * 3600
DAY = lambda d: time.strftime("%Y-%m-%d", time.gmtime(NOW + d * 86400))  # noqa: E731


def cookies(s):
    return [{"name": c.name, "value": c.value, "domain": "localhost", "path": c.path or "/", "httpOnly": True, "secure": False,
             "sameSite": "Lax"} for c in s.cookies]


def main():
    t = session(WEB, f"ts{int(time.time())}@example.com", "Wairimu", "teacher")
    past = t.post(WEB + "/api/teacher/events", headers=H, json={"title": "Department meeting", "kind": "meeting", "day": DAY(0), "start_time": "00:00", "minutes": 15, "repeat": "none", "repeat_until": "", "location": "", "notes": "", "plan_id": None, "subject": "", "grade": "", "link": "", "share_with": []}).json()
    assert past.get("success"), past
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1366, "height": 800}, timezone_id="Africa/Nairobi")
        ctx.add_cookies(cookies(t))
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))

        pg.goto(WEB + f"/teacher-schedule", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Schedule", exact=True)).to_be_visible(timeout=20000)
        expect(pg.get_by_role("heading", name="Did these happen?")).to_be_visible()
        pg.locator("aside li", has_text="Department meeting").get_by_role("button", name="Yes").click()
        expect(pg.get_by_role("status")).to_contain_text("Marked as done")
        print("did these happen: ok")

        pg.get_by_role("link", name="New event").click()
        expect(pg.get_by_role("heading", name="Add to schedule")).to_be_visible()
        pg.get_by_label("Title").fill("Grade 10 practical")
        pg.get_by_role("button", name="Practical", exact=True).click()
        pg.get_by_label("Subject").select_option("Chemistry")
        pg.locator("select[name=grade]").select_option("Grade 10")
        pg.get_by_label("Online link (optional)").fill("https://example.com/lab")
        pg.get_by_label("Start").fill("22:00")
        pg.get_by_role("button", name="Save event").click()
        expect(pg.get_by_role("status")).to_contain_text("Added to your schedule")
        ev = [i for i in t.get(WEB + f"/api/teacher/schedule?from={DAY(-7)}&to={DAY(7)}", headers=H).json()["items"] if i["title"] == "Grade 10 practical"][0]
        assert ev["kind"] == "practical" and ev["subject"] == "Chemistry" and ev["grade"] == "Grade 10" and ev["link"], ev
        print("new event: ok")

        for v in ("Day", "List", "Week"):
            pg.get_by_role("button", name=v, exact=True).click()
        pg.get_by_role("switch", name="Marking and meetings").click()
        pg.get_by_role("button", name="Grade 10 practical, 10:00 pm").click()
        expect(pg.get_by_role("heading", name="Grade 10 practical")).to_be_visible()
        expect(pg.get_by_text("Chemistry, Grade 10")).to_be_visible()
        pg.get_by_role("button", name="Yes, done").click()
        expect(pg.get_by_role("status")).to_contain_text("Marked as done")
        pg.get_by_role("button", name="Delete event").click()
        pg.get_by_role("button", name="Tap again to delete").click()
        expect(pg.get_by_role("status")).to_contain_text("Event deleted")
        print("event page: ok")

        pg.get_by_role("link", name="Mark a day").click()
        pg.get_by_label("Name").fill("School trip")
        pg.get_by_role("button", name="Mark this day").click()
        expect(pg.get_by_role("status")).to_contain_text("Day marked")
        expect(pg.locator("main aside")).to_contain_text("School trip")
        print("mark a day: ok")

        pg.goto(WEB + "/teacher-schedule?old=1", wait_until="networkidle")
        assert pg.locator("#tfApp").count() == 0
        assert not errs, errs
        br.close()
    print("teacher schedule: all ok")


if __name__ == "__main__":
    main()
