import type { Metadata } from "next";

import COUNTRIES from "@/legacy/markup/countries.json";
import { AuthCard, I } from "@/legacy/markup/AuthCard";
import { AuthScript } from "@/legacy/scripts/AuthScript";
import { readFlash } from "@/lib/session";

export const metadata: Metadata = { title: "Create your account | Eschool" };
export const dynamic = "force-dynamic";

const ROLES = [
  ["learner", "Learner", "Take courses, join live classes and track my progress", I.cap],
  ["teacher", "Teacher", "Teach classes, manage learners and share lessons", I.screen],
  ["parent", "Parent", "Follow my child’s progress and stay in touch with teachers", I.people],
] as const;
const RULES = [["len", "At least 8 characters"], ["up", "One uppercase letter"], ["num", "One number"], ["sym", "One special character"]] as const;

/** Create an account, from the learner design (Web-Create-account). The form posts to /register as before, with the
 *  same fields; on a problem it comes back here with the message, and the country stays chosen. */
export default async function RegisterPage() {
  const flash = await readFlash();
  const country = flash.country || "KE";
  const pw = (id: string, label: string, auto: string) => (
    <div className="fi pw">{I.lock}<input type="password" id={id} name={id} placeholder=" " autoComplete={auto} required minLength={8} /><label htmlFor={id}>{label}</label><button type="button" className="eye" aria-pressed="false" aria-label="Show password">{I.eye}</button></div>
  );
  return (
    <AuthCard here="/register" size="lg">
      <h1>Create your account</h1>
      <p className="ac-sub">Join thousands of students, teachers and parents in Eschool.</p>
      {flash.message ? <p className="ac-err errt" role="alert">{I.alert}{flash.message}</p> : null}
      <form id="regForm" method="post" action="/register" noValidate>
        <p className="ac-lab" id="roleLab">I am a…</p>
        <div className="ac-roles" role="group" aria-labelledby="roleLab">
          {ROLES.map(([v, l, d, ic]) => (
            <button key={v} type="button" className="ac-role" data-role={v} aria-pressed={v === "learner"} aria-label={l}>{ic}<b>{l}</b><span>{d}</span></button>
          ))}
        </div>
        <input type="hidden" id="role" name="role" defaultValue="learner" />
        <div className="ac-stack">
          <div className="ac-two">
            <div className="fi">{I.user}<input id="firstname" name="firstname" maxLength={40} placeholder=" " autoComplete="given-name" required /><label htmlFor="firstname">First name</label></div>
            <div className="fi">{I.user}<input id="lastname" name="lastname" maxLength={40} placeholder=" " autoComplete="family-name" required /><label htmlFor="lastname">Last name</label></div>
          </div>
          <div className="fi">{I.mail}<input type="email" id="email" name="email" maxLength={120} placeholder=" " autoComplete="email" required /><label htmlFor="email">Email address</label></div>
          <div className="fi">{I.globe}
            <select id="country" name="country" defaultValue={country} required aria-describedby="countryHint">
              {(COUNTRIES as [string, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select><label htmlFor="country">Country</label><span className="chev">{I.chev}</span>
          </div>
          <div>
            {pw("password", "Password", "new-password")}
            <span className="ac-meter" id="strength" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} />)}</span>
            <p className="ac-strength"><span>Password strength</span><span id="strengthText" aria-live="polite">—</span></p>
            <ul className="ac-rules" id="pwRules">{RULES.map(([k, t]) => <li key={k} data-rule={k}>{I.check}{t}</li>)}</ul>
          </div>
          {pw("confirm_password", "Confirm password", "new-password")}
        </div>
        <p className="ac-msg errt" id="matchMsg" aria-live="polite" />
        <p className="sr-only" id="countryHint">Your country decides which courses you see.</p>
        <label className="ac-terms"><input type="checkbox" id="terms" /><span>I agree to the <a href="/policies#terms">Terms &amp; Conditions</a> and <a href="/policies#privacy">Privacy Policy</a>.</span></label>
        <p className="ac-msg errt" id="regErr" role="alert" />
        <button type="submit" className="ac-btn" id="submitBtn" style={{ marginTop: 12 }}>Create account</button>
      </form>
      <p className="ac-or">Or</p>
      <div className="ac-box ac-have">
        <p><b>Already have an account?</b><span style={{ color: "#5A6278", fontSize: 13 }}>Sign in to continue learning.</span></p>
        <a className="ac-dark" href="/Login">Log in</a>
      </div>
      <div className="ac-feats">
        <div>{I.cap}<b>Learn anywhere</b><span>Access courses anytime on any device.</span></div>
        <div>{I.award}<b>Earn certificates</b><span>Receive certificates after completing courses.</span></div>
        <div>{I.shield}<b>Build real skills</b><span>Gain practical knowledge for school and career.</span></div>
      </div>
      <p className="ac-trust"><span>{I.shield}Secure registration</span><span>{I.lock}Encrypted data</span><span>{I.check}Privacy protected</span></p>
      <p className="ac-links"><a href="/policies#privacy">Privacy Policy</a><a href="/policies#terms">Terms of Service</a><a href="/support">Help Center</a><a href="/contact">Contact Us</a></p>
      <AuthScript kind="register" />
    </AuthCard>
  );
}
