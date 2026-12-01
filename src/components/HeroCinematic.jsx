import { Link } from "react-router-dom";
import { heroMedia as defaultHeroMedia } from "../data";

/**
 * Full-bleed cinematic hero. Ships with an on-brand animated gradient backdrop
 * (pure CSS, no external media) and a drop-in <video> slot: when `media.videoSrc`
 * is set it mounts a muted/looping clip above the backdrop, otherwise the
 * animated gradient carries the section. A soft scrim keeps the copy legible over
 * whichever backdrop is active. Motion is suppressed on mobile and for
 * `prefers-reduced-motion` in CSS.
 *
 * `media` is a prop (defaulting to the `heroMedia` config in data.js) so the
 * video path is testable without touching global config.
 */
function HeroCinematic({ media = defaultHeroMedia }) {
  const videoSrc = media?.videoSrc || "";
  const poster = media?.poster || "";
  const posterSmall = media?.posterSmall || poster;

  return (
    <section className="hero-cinematic" aria-label="Premium print shop">
      <div className="hero-cinematic-bg" aria-hidden="true">
        <span className="hero-mesh hero-mesh-1" />
        <span className="hero-mesh hero-mesh-2" />
        <span className="hero-mesh hero-mesh-3" />
        {videoSrc ? (
          <video
            className="hero-video"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={poster || undefined}
            data-testid="hero-video"
          >
            <source src={videoSrc} />
          </video>
        ) : null}
        {/* Phones and reduced motion get a still photo instead of the video
            (the hero used to have no picture at all on a phone). */}
        {posterSmall ? (
          <img
            className="hero-poster"
            src={posterSmall}
            srcSet={poster && posterSmall !== poster ? `${posterSmall} 800w, ${poster} 1800w` : undefined}
            sizes="100vw"
            alt=""
            decoding="async"
            fetchPriority="high"
          />
        ) : null}
        <div className="hero-scrim" />
      </div>

      <div className="hero-cinematic-inner">
        <div className="hero-cinematic-copy">
          <p className="eyebrow">Bihar Press · Manjhili Chowk, Purnia</p>
          <h1 className="hero-cinematic-title">Purnia&rsquo;s printing press.</h1>
          <p className="hero-cinematic-lead">
            Wedding cards, visiting cards and school supplies, delivered across India.
          </p>
          <p className="hero-cinematic-hindi" lang="hi">
            पूर्णिया का प्रिंटिंग प्रेस — शादी कार्ड, विज़िटिंग कार्ड और स्कूल का सामान
          </p>
          <p className="section-copy hero-cinematic-sub">
            Order online or on WhatsApp, see a proof before we print, and pay on delivery or pick up free from our shop.
          </p>
          <div className="hero-feature-row">
            <span className="meta-pill">Free design help</span>
            <span className="meta-pill">Proof before printing</span>
            <span className="meta-pill">Cash on delivery</span>
            <span className="meta-pill">Free pickup in Purnia</span>
          </div>
          <div className="action-row">
            <Link className="primary-button" to="/products">
              Shop all products
            </Link>
            <Link className="secondary-button" to="/customize">
              Start customizing
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroCinematic;
