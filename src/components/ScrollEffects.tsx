import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Thin archival reading-progress bar fixed along the very top of the viewport.
 * Uses GPU-composited scaleX only; stays hidden under reduced-motion preferences.
 */
export function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setProgress(0);
        return;
      }
      const next = Math.min(1, Math.max(0, window.scrollY / scrollable));
      setProgress(next);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-50 pointer-events-none no-print bg-transparent"
    >
      <div
        className="h-full origin-left bg-[#134739]"
        style={{
          transform: `scaleX(${progress})`,
          willChange: 'transform',
        }}
      />
    </div>
  );
}

interface RevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}

/**
 * Gentle scroll-triggered reveal using compositor-only opacity & transform.
 * Content fails safe to visible so critical information is never trapped hidden.
 */
export function Reveal({ children, className = '', delayMs = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.getAttribute('data-motion') === 'reduced';

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.94) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' },
    );

    observer.observe(el);

    // Safety fallback so sections never stay hidden on unusual scroll containers
    const fallback = window.setTimeout(() => setVisible(true), 1200);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-block ${visible ? 'reveal-visible' : ''} ${className}`}
      style={delayMs > 0 && visible ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Subtle Channapatna cluster coordinate pin with gentle concentric lacquer ring pulse.
 */
export function ChannapatnaPin({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-12 h-12 shrink-0 ${className}`}
      aria-hidden="true"
    >
      <circle
        cx="32"
        cy="32"
        r="24"
        fill="none"
        stroke="#B57612"
        strokeWidth="1.25"
        className="heritage-pin-ring"
      />
      <circle
        cx="32"
        cy="32"
        r="16"
        fill="#134739"
        fillOpacity="0.1"
        stroke="#134739"
        strokeWidth="1.25"
      />
      <circle cx="32" cy="32" r="5" fill="#134739" />
      <circle cx="32" cy="32" r="2" fill="#FAF7F2" />
    </svg>
  );
}
