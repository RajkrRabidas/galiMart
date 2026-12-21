import { ArrowUpRight, Leaf, MapPin, ShoppingBasket, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

const AuthLayout = ({ children, heading, description, footer }) => (
  <main className="auth-page">
    <div className="auth-shell">
      <aside className="auth-story" aria-label="About GaliMart">
        <div className="auth-story-glow auth-story-glow-top" />
        <div className="auth-story-glow auth-story-glow-bottom" />

        <Link className="auth-brand" to="/" aria-label="GaliMart home">
          <span className="auth-brand-mark"><ShoppingBasket size={22} strokeWidth={2.2} /></span>
          <span className="auth-brand-copy">
            <strong>GaliMart</strong>
            <span>Your Local Marketplace</span>
          </span>
        </Link>

        <div className="auth-story-content">
          <span className="auth-kicker"><Sparkles size={14} /> GOOD THINGS, CLOSE BY</span>
          <h2>Local finds.<br />A little closer.</h2>
          <p>Discover the shops, makers, and everyday favourites right around your corner.</p>

          <div className="auth-market-card" aria-hidden="true">
            <div className="auth-market-topline">
              <span className="auth-market-icon"><Leaf size={17} /></span>
              <span className="auth-market-status"><i /> OPEN NEAR YOU</span>
              <ArrowUpRight size={17} className="auth-market-arrow" />
            </div>
            <div className="auth-market-art">
              <span className="auth-produce produce-one" />
              <span className="auth-produce produce-two" />
              <span className="auth-produce produce-three" />
              <span className="auth-produce produce-four" />
              <span className="auth-produce produce-five" />
              <span className="auth-market-basket"><ShoppingBasket size={42} strokeWidth={1.4} /></span>
            </div>
            <div className="auth-market-caption">
              <div><strong>From your neighbourhood</strong><span>Fresh picks, familiar faces</span></div>
              <span className="auth-market-pin"><MapPin size={14} /> Nearby</span>
            </div>
          </div>
        </div>

        <div className="auth-story-note">
          <span className="auth-note-dot" />
          <span>Everyday shopping, made local.</span>
        </div>
      </aside>

      <section className="auth-panel">
        <div className="auth-mobile-brand">
          <span className="auth-brand-mark"><ShoppingBasket size={21} strokeWidth={2.2} /></span>
          <span className="auth-brand-copy">
            <strong>GaliMart</strong>
            <span>Your Local Marketplace</span>
          </span>
        </div>

        <div className="auth-content">
          <header className="auth-heading">
            <span className="auth-heading-mark"><Leaf size={16} /></span>
            <h1>{heading}</h1>
            <p>{description}</p>
          </header>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
          <p className="auth-trust"><span><span className="auth-trust-dot" /> </span> A simpler way to shop your neighbourhood</p>
        </div>
      </section>
    </div>
  </main>
);

export default AuthLayout;
