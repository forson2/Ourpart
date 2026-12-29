import type { ReactNode } from "react";

import { PublicLayout } from "@/components/PublicLayout";
import { LOGO_HTML } from "@/lib/brand";

/**
 * Sign in and Create account as the learner design draws them (Web-Main, Web-Sign-in-error, Web-Create-account):
 * the public site's top bar, a white card in the middle of a soft page, and a dark footer. The logo is Eschool's one
 * logo (lib/brand.ts). Styles: /legacy/kit/auth-card.css.
 */
export async function AuthCard({ here, size, children }: { here: string; size: "sm" | "lg"; children: ReactNode }) {
  return (
    <PublicLayout here={here}>
      <link rel="stylesheet" href="/legacy/kit/auth-card.css?v=1" precedence="page" />
      <div className="ac-page">
        <section className={`ac-card ${size}`}>
          <div className="ac-top"><a href="/" aria-label="Eschool home" style={{ textDecoration: "none" }} dangerouslySetInnerHTML={{ __html: LOGO_HTML(22) }} /></div>
          {children}
        </section>
      </div>
      <AuthFooter />
    </PublicLayout>
  );
}

function AuthFooter() {
  return (
    <footer className="ac-foot">
      <div className="in">
        <div>
          <a href="/" aria-label="Eschool home" style={{ textDecoration: "none" }} dangerouslySetInnerHTML={{ __html: LOGO_HTML(20) }} />
          <p style={{ marginTop: 14, lineHeight: "21px" }}>Premium online learning built around real skills, clear video lessons, and a path that actually gets you somewhere.</p>
        </div>
        <nav aria-label="Quick links"><h2>Quick Links</h2><ul><li><a href="/courses">Courses</a></li><li><a href="/aboutus">About us</a></li><li><a href="/services">Services</a></li><li><a href="/earn">Earn</a></li></ul></nav>
        <nav aria-label="Support"><h2>Support</h2><ul><li><a href="/contact">Contact</a></li><li><a href="/policies#privacy">Privacy Policy</a></li><li><a href="/policies#terms">Terms of Service</a></li></ul></nav>
        <div>
          <h2>Need help now?</h2>
          <div className="help">
            <p style={{ margin: 0, lineHeight: "20px" }}>Questions about your account, a payment or a lesson? Our team will help, usually within one working day.</p>
            <a className="go" href="/contact">{I.chat}Contact support</a>
          </div>
        </div>
      </div>
      <p className="copy">© {new Date().getFullYear()} Eschool. All rights reserved. · <a href="/policies#privacy">Privacy</a> · <a href="/policies#terms">Terms</a></p>
    </footer>
  );
}

const svg = (d: ReactNode, s = 18) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
/** The small line icons the design uses. */
export const I = {
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  lock: svg(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  user: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  globe: svg(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>),
  eye: svg(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  chev: svg(<path d="m6 9 6 6 6-6" />, 16),
  arrow: svg(<path d="M5 12h14M13 6l6 6-6 6" />, 16),
  alert: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>, 17),
  check: svg(<path d="m5 12 5 5 9-10" />, 14),
  chat: svg(<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />, 17),
  cap: svg(<><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c3 2.5 9 2.5 12 0v-5" /></>, 26),
  screen: svg(<><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>, 26),
  people: svg(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" /></>, 26),
  award: svg(<><circle cx="12" cy="9" r="6" /><path d="m8.5 14-1.5 8 5-3 5 3-1.5-8" /></>, 22),
  shield: svg(<><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z" /><path d="m9 12 2 2 4-4" /></>, 22),
  google: (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z" /><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" /><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" /></svg>
  ),
};
