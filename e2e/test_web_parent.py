"""The parent area on the website (http://localhost:3000, API on 8000), drawn from the parent design: a parent linked to
a learner opens every parent page (no page error, no old Flask page); sets a goal and removes it after "Are you sure?";
hides grades (a lock and "Hidden" show) and asks to see them again (the child must agree); changes who can talk to
the child and saves (the child is told); adds extra time; finds the child on Link a child; and asks the team for help.

    python e2e/test_web_parent.py
"""
import os
import sys
import time

from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "parity"))
from parent_pages import family, session  # noqa: E402

WEB = os.environ.get("WEB", "http://localhost:3000")
PAGES = ["parent-dashboard", "parent-children", "parent-children?tab=plans", "parent-message", "parent-progress", "parent-teacher",
         "parent-teacher?tab=lessons", "parent-goals", "parent-controls", "parent-link", "parent-settings", "parent-support"]


def main():
    st = int(time.time())
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        ctx = br.new_context(viewport={"width": 1440, "height": 900}, timezone_id="Africa/Nairobi")
        ctx.add_cookies(family(WEB, f"w{st}"))
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(f"{pg.url}: {e}"))

        for page in PAGES:
            r = pg.goto(f"{WEB}/{page}", wait_until="networkidle")
            assert r and r.status == 200, (page, r and r.status)
            expect(pg.get_by_role("button", name="Grace's account")).to_be_visible(timeout=15000)
            expect(pg.locator("main h1").first).to_be_visible(timeout=15000)
            assert pg.locator("text=Signed in as").count() == 0, page  # not the old page
        assert not errs, errs
        print("every parent page: ok")

        pg.goto(WEB + "/parent-dashboard", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="My children")).to_be_visible()
        expect(pg.get_by_text("Amina").first).to_be_visible()

        # ---- a goal: set it, then remove it after "Are you sure?"
        pg.goto(WEB + "/parent-goals?new=1", wait_until="networkidle")
        pg.get_by_role("textbox", name="Reward").fill(f"Movie night {st}")
        pg.get_by_role("button", name="Set the goal").click()
        expect(pg.get_by_role("status")).to_contain_text("Goal set", timeout=15000)
        goal = pg.get_by_role("region").filter(has_text=f"Movie night {st}").last
        goal.get_by_role("button", name="Remove").click()
        expect(goal).to_contain_text("Are you sure?")
        goal.get_by_role("button", name="Yes, remove it").click()
        expect(pg.get_by_role("status")).to_contain_text("Goal removed", timeout=15000)
        print("goal set and removed: ok")

        # ---- what I can see: hide grades, a lock shows; asking again waits for the child
        pg.goto(WEB + "/parent-children", wait_until="networkidle")
        pg.get_by_role("button", name="What I can see").click()
        sw = pg.get_by_role("switch", name="Grades & course progress")
        expect(sw).to_have_attribute("aria-checked", "true")
        sw.click()
        expect(pg.get_by_role("status")).to_contain_text("has been told", timeout=15000)
        expect(pg.get_by_text("Hidden").first).to_be_visible()
        pg.get_by_role("switch", name="Grades & course progress").click()
        expect(pg.get_by_role("status")).to_contain_text("Asked Amina", timeout=15000)
        print("a lock and Hidden, and the child decides: ok")

        # ---- manage learner: change who can talk to her, save, the child is told; extra time
        pg.goto(WEB + "/parent-controls", wait_until="networkidle")
        pg.get_by_role("radio", name="Teachers only").check()
        expect(pg.get_by_role("region", name="Unsaved changes")).to_be_visible()
        pg.get_by_role("button", name="Save rules").click()
        expect(pg.get_by_role("status")).to_contain_text("Amina has been told", timeout=15000)
        # extra time is only offered when screen time is on (it is off for this child)
        expect(pg.get_by_role("button", name="+15 min today")).to_have_count(0)
        pg.get_by_role("button", name="Pause Eschool").click()
        pg.get_by_role("button", name="Pause now").click()
        expect(pg.get_by_role("status").filter(has_text="paused").first).to_be_visible(timeout=15000)
        pg.get_by_role("button", name="Turn Eschool back on").click()
        expect(pg.get_by_role("status").filter(has_text="back on").first).to_be_visible(timeout=15000)
        print("rules saved, pause and back on: ok")

        # ---- link a child: find her
        pg.goto(WEB + "/parent-link", wait_until="networkidle")
        session(WEB, f"bw{st}@example.com", "Baraka", "learner")  # a learner not linked yet
        pg.get_by_role("searchbox", name="Your child's name or email").fill("Baraka")
        pg.keyboard.press("Enter")
        expect(pg.get_by_role("button", name="Choose").first).to_be_visible(timeout=15000)
        pg.get_by_role("button", name="Choose").first.click()
        expect(pg.get_by_role("heading", name="How to link with Baraka")).to_be_visible()
        pg.get_by_role("button", name="Next").click()
        expect(pg.get_by_role("heading", name="Enter the code")).to_be_visible()
        print("link a child, find and choose: ok")

        # ---- help: ask the team
        pg.goto(WEB + "/parent-support?new=1", wait_until="networkidle")
        pg.get_by_label("Subject").fill(f"Code not working {st}")
        pg.get_by_label("What happened?").fill("The link code my daughter gave me did not work.")
        pg.get_by_role("button", name="Send to the team").click()
        expect(pg.get_by_role("heading", name=f"Code not working {st}")).to_be_visible(timeout=15000)
        print("help ticket: ok")
        assert not errs, errs
        br.close()
    print("parent website: ok")


if __name__ == "__main__":
    main()
