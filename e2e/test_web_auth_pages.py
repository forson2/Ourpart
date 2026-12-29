"""Sign in and Create account on the learner design's new look (Web-Main, Web-Sign-in-error, Web-Create-account),
on http://localhost:3000: the public top bar and footer, the role cards, the password rules ticking as you type,
the terms check, an account made through the form, a wrong password's message with the email kept, and signing in.

    python e2e/test_web_auth_pages.py
"""
import os
import time

from playwright.sync_api import expect, sync_playwright

WEB = os.environ.get("WEB", "http://localhost:3000")
stamp = int(time.time())
EMAIL = f"au{stamp}@example.com"
PW = "Str0ng!Pass1"


def main():
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--no-sandbox"])
        pg = br.new_page(viewport={"width": 1366, "height": 860})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))

        pg.goto(WEB + "/register", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Create your account")).to_be_visible()
        expect(pg.locator("footer")).to_contain_text("Need help now?")
        expect(pg.locator("nav.navbar, .navbar").first).to_be_visible()
        pg.get_by_role("button", name="Teacher").click()
        expect(pg.locator("#role")).to_have_value("teacher")
        pg.get_by_role("button", name="Learner").click()
        pg.get_by_label("First name").fill("Amani")
        pg.get_by_label("Last name").fill(f"Test{stamp}")
        pg.get_by_label("Email address").fill(EMAIL)
        pg.locator("#country").select_option("KE")
        pg.locator("#password").fill("abc")
        expect(pg.locator('[data-rule="len"]')).not_to_have_class("ok")
        pg.locator("#password").fill(PW)
        for k in ("len", "up", "num", "sym"):
            expect(pg.locator(f'[data-rule="{k}"]')).to_have_class("ok")
        expect(pg.locator("#strengthText")).to_have_text("Strong")
        pg.locator("#confirm_password").fill(PW)
        pg.get_by_role("button", name="Create account").click()
        expect(pg.locator("#regErr")).to_contain_text("Tick the box")
        pg.locator("#terms").check()
        pg.get_by_role("button", name="Create account").click()
        pg.wait_for_url(lambda u: "/register" not in u, timeout=20000)
        print("create account:", pg.url)

        pg.context.clear_cookies()
        pg.goto(WEB + "/Login", wait_until="networkidle")
        expect(pg.get_by_role("heading", name="Welcome Back")).to_be_visible()
        pg.get_by_label("Email address").fill(EMAIL)
        pg.get_by_label("Password", exact=True).fill("Wrong!Pass9")
        pg.locator("#togglePw").click()
        expect(pg.locator("#password")).to_have_attribute("type", "text")
        pg.locator("#submitBtn").click()
        expect(pg.locator(".ac-err")).to_contain_text("Invalid", timeout=15000)
        expect(pg.locator("#email")).to_have_value(EMAIL)
        pg.locator("#password").fill(PW)
        pg.locator("#submitBtn").click()
        pg.wait_for_url(lambda u: "/Login" not in u, timeout=20000)
        print("sign in:", pg.url)
        assert not errs, errs
        br.close()
    print("auth pages: ok")


if __name__ == "__main__":
    main()
