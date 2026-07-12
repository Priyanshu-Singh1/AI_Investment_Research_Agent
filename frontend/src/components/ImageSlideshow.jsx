import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Renders a handful of real photographs of the company (HQ, campus, etc.)
 * as a captioned "exhibit" strip, in the spirit of a figure inserted into a
 * printed research note rather than a glossy marketing carousel.
 */
export default function ImageSlideshow({ images, companyName }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState({});
  const timerRef = useRef(null);

  const usable = (images || []).filter((img) => !failed[img.url]);

  useEffect(() => {
    if (usable.length <= 1) return undefined;
    timerRef.current = setInterval(() => {
      setIndex((i) => (i + 1) % usable.length);
    }, 5000);
    return () => clearInterval(timerRef.current);
  }, [usable.length]);

  if (!images || images.length === 0) return null;
  if (usable.length === 0) return null;

  const current = usable[Math.min(index, usable.length - 1)];

  const goTo = (next) => {
    clearInterval(timerRef.current);
    setIndex(next);
  };

  return (
    <figure className="exhibit-frame">
      <div className="exhibit-plate">
        <img
          key={current.url}
          src={current.url}
          alt={current.title}
          className="exhibit-photo animate-fade"
          onError={() => setFailed((f) => ({ ...f, [current.url]: true }))}
        />
        <div className="exhibit-plate-overlay" />

        {usable.length > 1 && (
          <>
            <button
              type="button"
              className="exhibit-nav exhibit-nav-prev"
              onClick={() => goTo((index - 1 + usable.length) % usable.length)}
              aria-label="Previous photograph"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="exhibit-nav exhibit-nav-next"
              onClick={() => goTo((index + 1) % usable.length)}
              aria-label="Next photograph"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      <figcaption className="exhibit-caption">
        <span className="exhibit-fig-no">Fig. {index + 1}/{usable.length}</span>
        <span className="exhibit-caption-text">{current.title || `${companyName} — reference photograph`}</span>
      </figcaption>

      {usable.length > 1 && (
        <div className="exhibit-dots">
          {usable.map((img, i) => (
            <button
              key={img.url}
              type="button"
              className={`exhibit-dot ${i === index ? 'active' : ''}`}
              onClick={() => goTo(i)}
              aria-label={`Show photograph ${i + 1}`}
            />
          ))}
        </div>
      )}
    </figure>
  );
}
