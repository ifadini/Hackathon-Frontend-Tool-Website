import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Info,
  Layers,
  Mail,
  Menu,
  Rss,
  ShieldCheck,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Device } from '../state/types';

/**
 * The fictional "Lumen" landing page. Pure markup: every colour comes from
 * CSS custom properties set on `.site` by <Preview>. Every recolourable node
 * carries data-el="<element id>". Interactive bits are tabIndex -1 so the
 * mock never steals keyboard focus from the tool. data-el-edge names the
 * element picked when clicking within a few px of a node's edge (its border).
 */
export function MockSite({ device }: { device: Device }) {
  const compact = device === 'mobile';
  return (
    <div className="s-page" data-el="page.bg">
      {/* Navbar */}
      <header className="s-nav" data-el="navbar.bg">
        <a href="#" className="s-logo" data-el="navbar.logo" tabIndex={-1}>
          <Sparkles size={22} strokeWidth={2.4} />
          Lumen
        </a>
        {!compact && (
          <nav className="s-nav-links" aria-label="Preview navigation">
            <a href="#" className="s-nav-link is-active" data-el="navbar.linkActive" tabIndex={-1}>
              Product
            </a>
            <a href="#" className="s-nav-link is-hover" data-el="navbar.linkHover" tabIndex={-1}>
              Features
            </a>
            <a href="#" className="s-nav-link" data-el="navbar.link" tabIndex={-1}>
              Pricing
            </a>
            <a href="#" className="s-nav-link" data-el="navbar.link" tabIndex={-1}>
              Docs
            </a>
          </nav>
        )}
        <div className="s-nav-end">
          {!compact && (
            <a href="#" className="s-nav-link" data-el="navbar.link" tabIndex={-1}>
              Sign in
            </a>
          )}
          <button type="button" className="s-btn s-btn-cta" data-el="navbar.cta.bg" tabIndex={-1}>
            <span data-el="navbar.cta.text">Get started</span>
          </button>
          {compact && (
            <span className="s-menu" data-el="navbar.link">
              <Menu size={22} />
            </span>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="s-hero" data-el="hero.bg">
        <div className="s-hero-copy">
          <h1 data-el="hero.headline">Light up the way your team ships.</h1>
          <p data-el="hero.subtitle">
            Lumen turns scattered tasks, docs and feedback into one calm workspace — so you spend less time searching and more
            time building.
          </p>
          <div className="s-hero-actions">
            <button type="button" className="s-btn s-btn-primary" data-el="hero.primary.bg" tabIndex={-1}>
              <span data-el="hero.primary.text">Start free trial</span>
              <ArrowRight size={18} data-el="hero.primary.text" />
            </button>
            <button type="button" className="s-btn s-btn-secondary" data-el="hero.secondary.bg" tabIndex={-1}>
              <span data-el="hero.secondary.text">Book a demo</span>
            </button>
          </div>
        </div>
        <div className="s-hero-visual" data-el="shadow">
          <div className="s-window" data-el="surface.bg">
            <div className="s-window-bar" data-el="divider">
              <span />
              <span />
              <span />
            </div>
            <div className="s-window-body">
              <div className="s-stat-row">
                <div className="s-stat">
                  <small data-el="content.muted">Shipped this week</small>
                  <strong data-el="content.h2">128</strong>
                </div>
                <div className="s-stat">
                  <small data-el="content.muted">Cycle time</small>
                  <strong data-el="content.h2">2.4d</strong>
                </div>
              </div>
              <div className="s-chart" aria-hidden="true">
                {[38, 62, 45, 80, 56, 92, 70].map((h, i) => (
                  <span
                    key={i}
                    data-el={i % 3 === 0 ? 'hero.primary.bg' : i % 3 === 1 ? 'card.icon' : 'hero.secondary.bg'}
                    className={`s-bar s-bar-${i % 3}`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div className="s-skeleton" data-el="divider">
                <span style={{ width: '82%' }} />
                <span style={{ width: '64%' }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="s-section">
        <div className="s-section-head">
          <h2 data-el="content.h2">Everything in one glowing place</h2>
          <p data-el="content.muted">Three building blocks, zero busywork.</p>
        </div>
        <div className="s-features">
          {[
            { Icon: Zap, title: 'Instant capture', body: 'Drop ideas, bugs and links from anywhere — Lumen files them for you.' },
            { Icon: Layers, title: 'Linked context', body: 'Every task carries the docs, designs and threads that explain it.' },
            { Icon: ShieldCheck, title: 'Private by default', body: 'Granular sharing and SSO keep the right eyes on the right work.' },
          ].map(({ Icon, title, body }) => (
            <article key={title} className="s-card" data-el="card.bg" data-el-edge="card.border">
              <div className="s-card-border" data-el="card.border" aria-hidden="true" />
              <div className="s-card-icon" data-el="card.icon">
                <Icon size={22} />
              </div>
              <h3 data-el="card.title">{title}</h3>
              <p data-el="card.body">{body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Content */}
      <section className="s-section s-content">
        <h1 data-el="content.h1">Designing a calmer workday</h1>
        <p className="s-muted" data-el="content.muted">
          Published 12 March · 6 min read
        </p>
        <h2 data-el="content.h2">Why focus beats speed</h2>
        <p data-el="content.text">
          Most teams don’t lack effort — they lack clarity. When priorities live in five tools, every decision costs a
          context switch. Lumen keeps the <em>why</em> next to the <em>what</em>, so momentum compounds instead of leaking.{' '}
          <a href="#" className="s-link" data-el="content.link" tabIndex={-1}>
            Read the research
          </a>
          .
        </p>
        <blockquote className="s-quote" data-el="quote.bg">
          <span className="s-quote-bar" data-el="quote.border" aria-hidden="true" />
          <p data-el="quote.text">“We cut our weekly status meeting in half within a month. Everyone just knows where things stand.”</p>
          <cite data-el="quote.text">— Priya N., Head of Product at Northwind</cite>
        </blockquote>
        <h3 data-el="content.h3">Three habits to start with</h3>
        <ul className="s-list" data-el="content.text">
          <li>Write the outcome before the task.</li>
          <li>Batch reviews into two daily windows.</li>
          <li>Close the loop in the same place you opened it.</li>
        </ul>
      </section>

      {/* Form */}
      <section className="s-section s-signup">
        <div className="s-signup-copy">
          <h2 data-el="content.h2">Get early access</h2>
          <p data-el="content.text">Join 4,000+ teams on the waitlist. We’ll send one email when your workspace is ready.</p>
          <div className="s-badges">
            <span className="s-badge s-tint-success" data-el="alert.success">
              Free for 14 days
            </span>
            <span className="s-badge s-tint-info" data-el="alert.info">
              New
            </span>
            <span className="s-badge s-tint-warning" data-el="alert.warning">
              Beta
            </span>
          </div>
        </div>
        <form className="s-form" data-el="surface.bg" onSubmit={(e) => e.preventDefault()}>
          <div className="s-field">
            <label data-el="form.label">Full name</label>
            <input data-el-edge="input.border" className="s-input" placeholder="Ada Lovelace" data-el="input.placeholder" tabIndex={-1} readOnly />
          </div>
          <div className="s-field">
            <label data-el="form.label">Work email</label>
            <input data-el-edge="input.border" className="s-input" defaultValue="ada@analytical.io" data-el="input.text" tabIndex={-1} readOnly />
            <p className="s-msg s-msg-success" data-el="form.success">
              <CheckCircle2 size={15} /> Looks good!
            </p>
          </div>
          <div className="s-field">
            <label data-el="form.label">Company</label>
            <input data-el-edge="input.border" className="s-input is-focused" defaultValue="Analytical Eng" data-el="input.focus" tabIndex={-1} readOnly />
          </div>
          <div className="s-field">
            <label data-el="form.label">Team size</label>
            <input data-el-edge="input.border" className="s-input is-invalid" defaultValue="lots" data-el="input.bg" tabIndex={-1} readOnly />
            <p className="s-msg s-msg-error" data-el="form.error">
              <XCircle size={15} /> Please enter a number.
            </p>
          </div>
          <label className="s-check" data-el="form.label">
            <span className="s-checkbox" data-el="input.border" aria-hidden="true" />
            Send me product updates
          </label>
          <button type="submit" className="s-btn s-btn-primary s-btn-block" data-el="hero.primary.bg" tabIndex={-1}>
            <span data-el="hero.primary.text">Join the waitlist</span>
          </button>
        </form>
      </section>

      {/* Alerts */}
      <section className="s-section s-alerts-wrap">
        <h2 data-el="content.h2">Status messages</h2>
        <div className="s-alerts">
          <div className="s-alert s-tint-success" data-el="alert.success">
            <CheckCircle2 size={20} />
            <div>
              <strong>Workspace created</strong>
              <p>Your team can sign in now.</p>
            </div>
          </div>
          <div className="s-alert s-tint-warning" data-el="alert.warning">
            <AlertTriangle size={20} />
            <div>
              <strong>Trial ends in 3 days</strong>
              <p>Add billing to keep your history.</p>
            </div>
          </div>
          <div className="s-alert s-tint-error" data-el="alert.error">
            <XCircle size={20} />
            <div>
              <strong>Sync failed</strong>
              <p>We couldn’t reach GitHub. Retrying…</p>
            </div>
          </div>
          <div className="s-alert s-tint-info" data-el="alert.info">
            <Info size={20} />
            <div>
              <strong>New: keyboard shortcuts</strong>
              <p>Press ? anywhere to see them.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="s-footer" data-el="footer.bg">
        <div className="s-footer-top">
          <div className="s-footer-brand">
            <span className="s-footer-logo" data-el="footer.link">
              <Sparkles size={20} /> Lumen
            </span>
            <p data-el="footer.text">Calm software for focused teams.</p>
          </div>
          {[
            ['Product', ['Features', 'Pricing', 'Changelog']],
            ['Company', ['About', 'Careers', 'Press']],
            ['Resources', ['Docs', 'Guides', 'Status']],
          ].map(([head, items]) => (
            <div key={head as string} className="s-footer-col">
              <h4 data-el="footer.text">{head as string}</h4>
              {(items as string[]).map((it) => (
                <a key={it} href="#" data-el="footer.link" tabIndex={-1}>
                  {it}
                </a>
              ))}
            </div>
          ))}
        </div>
        <hr className="s-footer-divider" data-el="footer.divider" />
        <div className="s-footer-bottom">
          <small data-el="footer.text">© 2026 Lumen Labs, Inc.</small>
          <span className="s-footer-social">
            <a href="#" aria-label="Website" data-el="footer.link" tabIndex={-1}>
              <Globe size={18} />
            </a>
            <a href="#" aria-label="Email" data-el="footer.link" tabIndex={-1}>
              <Mail size={18} />
            </a>
            <a href="#" aria-label="RSS" data-el="footer.link" tabIndex={-1}>
              <Rss size={18} />
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
