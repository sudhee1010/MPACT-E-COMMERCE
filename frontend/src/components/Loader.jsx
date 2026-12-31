import { useEffect, useRef, useState } from "react";
import logo from "../assets/mpact-loader.jpg";

const LOCK_CLASS = "mpact-loader-scroll-lock";
const MAX_WAIT_MS = 2500;

export default function Loader({ onFinish }) {
  const [progress, setProgress] = useState(12);
  const [hide, setHide] = useState(false);

  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    // Lock scroll on BOTH <html> and <body> using a dedicated CSS class with !important
    // so Navbar / SideCart inline style resets cannot unlock background scrolling.
    html.classList.add(LOCK_CLASS);
    body.classList.add(LOCK_CLASS);

    const preventScrollEvent = (e) => {
      e.preventDefault();
    };
    const preventScrollKeys = (e) => {
      const blocked = [
        "ArrowUp",
        "ArrowDown",
        "PageUp",
        "PageDown",
        "Space",
        " ",
        "Home",
        "End",
      ];
      if (blocked.includes(e.key) || blocked.includes(e.code)) {
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", preventScrollEvent, { passive: false });
    window.addEventListener("touchmove", preventScrollEvent, { passive: false });
    window.addEventListener("keydown", preventScrollKeys, { passive: false });

    const unlockScroll = () => {
      html.classList.remove(LOCK_CLASS);
      body.classList.remove(LOCK_CLASS);
      window.removeEventListener("wheel", preventScrollEvent);
      window.removeEventListener("touchmove", preventScrollEvent);
      window.removeEventListener("keydown", preventScrollKeys);
    };

    let finished = false;
    let progressInterval = null;
    let step1Timer = null;
    let step2Timer = null;
    let maxWaitTimer = null;
    const imageCleanupFns = [];

    const finishLoading = () => {
      if (finished) return;
      finished = true;

      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
      if (maxWaitTimer) {
        clearTimeout(maxWaitTimer);
        maxWaitTimer = null;
      }

      setProgress(100);

      step1Timer = setTimeout(() => {
        setHide(true);
        unlockScroll();

        step2Timer = setTimeout(() => {
          onFinishRef.current?.();
        }, 550);
      }, 250);
    };

    // Smoothly advance progress while page assets load so bar never freezes at 0%
    progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 88) return prev;
        const step = prev < 50 ? 8 : prev < 75 ? 4 : 2;
        return Math.min(prev + step, 88);
      });
    }, 150);

    // Track already-present images to reflect actual asset load progress
    const images = Array.from(document.images || []);
    if (images.length > 0) {
      let loadedCount = 0;
      const onImgSettled = () => {
        loadedCount += 1;
        const imgPercent = Math.round((loadedCount / images.length) * 90);
        setProgress((prev) => Math.max(prev, Math.min(imgPercent, 92)));
      };

      images.forEach((img) => {
        if (img.complete) {
          onImgSettled();
        } else {
          img.addEventListener("load", onImgSettled, { once: true });
          img.addEventListener("error", onImgSettled, { once: true });
          imageCleanupFns.push(() => {
            img.removeEventListener("load", onImgSettled);
            img.removeEventListener("error", onImgSettled);
          });
        }
      });
    }

    const handleWindowLoad = () => {
      finishLoading();
    };

    if (document.readyState === "complete") {
      step1Timer = setTimeout(finishLoading, 300);
    } else {
      window.addEventListener("load", handleWindowLoad, { once: true });
      // Hard safety fallback so first-time visitors with slow/stalled external assets
      // are NEVER stuck on the loading screen.
      maxWaitTimer = setTimeout(finishLoading, MAX_WAIT_MS);
    }

    return () => {
      finished = true;
      window.removeEventListener("load", handleWindowLoad);
      imageCleanupFns.forEach((fn) => fn());
      if (progressInterval) clearInterval(progressInterval);
      if (step1Timer) clearTimeout(step1Timer);
      if (step2Timer) clearTimeout(step2Timer);
      if (maxWaitTimer) clearTimeout(maxWaitTimer);
      unlockScroll();
    };
  }, []);

  return (
    <div
      className={`loader ${hide ? "hide" : ""}`}
      aria-busy={!hide}
      aria-hidden={hide}
    >
      <style>{`
        html.${LOCK_CLASS},
        body.${LOCK_CLASS} {
          overflow: hidden !important;
          overscroll-behavior: none !important;
          touch-action: none !important;
        }

        .logo-container {
          animation: revealLogo 0.9s ease forwards;
          transform: scale(0.75);
          opacity: 0;
        }

        .loader-logo {
          width: 220px;
          object-fit: contain;
        }

        @keyframes revealLogo {
          to {
            transform: scale(1);
            opacity: 1;
          }
        }

        .loader {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100dvh;
          background: #000;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          z-index: 99999;
          overscroll-behavior: contain;
          touch-action: none;
          user-select: none;
          transition: opacity 0.5s ease, visibility 0.5s ease;
        }

        .loader.hide {
          opacity: 0;
          visibility: hidden;
          pointer-events: none;
        }

        .tagline {
          margin-top: 18px;
          font-size: 14px;
          letter-spacing: 6px;
          color: #aaa;
          text-transform: uppercase;
        }

        .bar {
          width: 280px;
          max-width: 80vw;
          height: 3px;
          background: #222;
          margin-top: 40px;
          overflow: hidden;
          border-radius: 2px;
        }

        .bar-fill {
          height: 100%;
          background: #ffd400;
          width: ${progress}%;
          transition: width 0.25s ease;
        }

        .percent {
          margin-top: 14px;
          font-size: 12px;
          letter-spacing: 4px;
          color: #777;
        }

        @media (max-width: 768px) {
          .tagline {
            font-size: 10px;
            letter-spacing: 4px;
          }
        }
      `}</style>

      <div className="logo-container">
        <img src={logo} alt="MPACT Logo" className="loader-logo" />
      </div>

      <div className="tagline">FUEL YOUR FITNESS WITH MPACT</div>

      <div className="bar">
        <div className="bar-fill" />
      </div>

      <div className="percent">{progress}%</div>
    </div>
  );
}
