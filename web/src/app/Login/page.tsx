import type { Metadata } from "next";

import { AuthCard, I } from "@/legacy/markup/AuthCard";
import { AuthScript } from "@/legacy/scripts/AuthScript";
import { readFlash } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in | Eschool" };
export const dynamic = "force-dynamic";

/**
 * Sign in, from the learner design (Web-Main, Web-Sign-in-error): a card between the public site's top bar and
 * footer. The form posts to /Login as before; the proxy hands the post to /web-auth/login, which comes back here
 * with the message (and the email typed) when something is wrong. Its address, fields and Google button are the same.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const flash = await readFlash();
  const message = flash.message ?? sp.message ?? "";
  const ok = flash.ok === "1" || (!flash.message && sp.ok === "1");
  return (
    <AuthCard here="/Login" size="sm">
      <h1>Welcome <em>Back</em></h1>
      <p className="ac-sub">Sign in to continue learning with Eschool.</p>
      <form id="loginForm" method="post" action="/Login" noValidate>
        {message ? <p className={`ac-err errt${ok ? " ac-ok" : ""}`} role={ok ? "status" : "alert"}>{I.alert}{message}</p> : null}
        <div className="ac-stack">
          <div className={`fi${message && !ok ? " bad" : ""}`}>{I.mail}<input type="email" id="email" name="email" defaultValue={flash.email ?? ""} placeholder=" " autoComplete="email" required /><label htmlFor="email">Email address</label></div>
          <div className="fi pw">{I.lock}<input type="password" id="password" name="password" placeholder=" " autoComplete="current-password" required /><label htmlFor="password">Password</label><button type="button" className="eye" id="togglePw" aria-pressed="false" aria-label="Show password">{I.eye}</button></div>
        </div>
        <div className="ac-row">
          <label><input type="checkbox" id="remember" name="remember" defaultChecked />Remember me</label>
          <a href="/forgot-password">Forgot password?</a>
        </div>
        <button type="submit" className="ac-btn" id="submitBtn">Sign In</button>
      </form>
      <p className="ac-or">Or continue with</p>
      <a className="ac-google" id="googleBtn" href="/login/google">{I.google}Continue with Google</a>
      <div className="ac-box">
        <b>New to Eschool?</b>
        <p>Create your free account and start learning today.</p>
        <a className="ac-pill" href="/register">Create free account {I.arrow}</a>
      </div>
      <AuthScript kind="login" />
    </AuthCard>
  );
}
