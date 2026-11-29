"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { Download, X, Share, PlusSquare, Check } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export default function InstallPrompt() {
  const [isVisible, setIsVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // 1. Register service worker safely
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => console.debug("JuiceWala PWA SW registered:", reg.scope))
        .catch((err) => console.debug("JuiceWala PWA SW registration error:", err));
    }

    // 2. Check installation eligibility after initial mount
    const checkTimer = setTimeout(() => {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes("android-app://");

      if (isStandalone) {
        setIsInstalled(true);
        return;
      }

      try {
        const previouslyInstalled = localStorage.getItem("juicewala_pwa_installed");
        if (previouslyInstalled === "true") {
          setIsInstalled(true);
          return;
        }

        // Check session dismissal
        const sessionDismissed = sessionStorage.getItem("juicewala_pwa_session_dismissed");
        if (sessionDismissed === "true") {
          return;
        }

        // Check 3-day cooldown dismissal
        const dismissedTimestamp = localStorage.getItem("juicewala_pwa_dismissed");
        if (dismissedTimestamp) {
          const elapsed = Date.now() - parseInt(dismissedTimestamp, 10);
          const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
          if (!isNaN(elapsed) && elapsed < THREE_DAYS_MS) {
            return;
          }
        }
      } catch {
        // Storage access restricted; proceed gracefully
      }

      // Detect iOS device
      const userAgent = window.navigator.userAgent.toLowerCase();
      const isIOSDevice =
        /iphone|ipad|ipod/.test(userAgent) &&
        !(window as unknown as { MSStream?: unknown }).MSStream;

      setIsIOS(isIOSDevice);

      // On iOS Safari, show prompt after initial delay
      if (isIOSDevice) {
        setIsVisible(true);
      }
    }, 1800);

    // 3. Handle beforeinstallprompt (Android / Chrome / Edge)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;

      try {
        if (
          sessionStorage.getItem("juicewala_pwa_session_dismissed") === "true" ||
          localStorage.getItem("juicewala_pwa_installed") === "true"
        ) {
          return;
        }
        const dismissedTimestamp = localStorage.getItem("juicewala_pwa_dismissed");
        if (dismissedTimestamp) {
          const elapsed = Date.now() - parseInt(dismissedTimestamp, 10);
          if (!isNaN(elapsed) && elapsed < 3 * 24 * 60 * 60 * 1000) {
            return;
          }
        }
      } catch {}

      setTimeout(() => {
        setIsVisible(true);
      }, 1600);
    };

    // 4. Handle appinstalled event
    const handleAppInstalled = () => {
      setIsVisible(false);
      setIsInstalled(true);
      try {
        localStorage.setItem("juicewala_pwa_installed", "true");
      } catch {}
      deferredPromptRef.current = null;
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      clearTimeout(checkTimer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    try {
      sessionStorage.setItem("juicewala_pwa_session_dismissed", "true");
      localStorage.setItem("juicewala_pwa_dismissed", Date.now().toString());
    } catch {}
  };

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSInstructions(true);
      return;
    }

    const promptEvent = deferredPromptRef.current;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          setIsVisible(false);
          setIsInstalled(true);
          try {
            localStorage.setItem("juicewala_pwa_installed", "true");
          } catch {}
        } else {
          handleDismiss();
        }
      } catch (err) {
        console.debug("PWA install error:", err);
      } finally {
        deferredPromptRef.current = null;
      }
    } else {
      setShowIOSInstructions(true);
    }
  };

  if (isInstalled || !isVisible) {
    return null;
  }

  return (
    <aside
      aria-label="Install JuiceWala App"
      style={{
        position: "fixed",
        top: 14,
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(calc(100% - 24px), 480px)",
        zIndex: 99999,
        background: "linear-gradient(135deg, rgba(16, 38, 27, 0.97) 0%, rgba(22, 53, 38, 0.95) 100%)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1px solid rgba(255, 255, 255, 0.16)",
        borderRadius: "16px",
        boxShadow: "0 16px 38px rgba(0, 0, 0, 0.42), 0 4px 12px rgba(0, 0, 0, 0.25)",
        padding: "13px 15px",
        color: "#ffffff",
        animation: "pwaSlideDown 0.45s cubic-bezier(0.16, 1, 0.3, 1) both",
        boxSizing: "border-box",
      }}
    >
      <style>{`
        @keyframes pwaSlideDown {
          0% {
            opacity: 0;
            transform: translate(-50%, -24px) scale(0.97);
          }
          100% {
            opacity: 1;
            transform: translate(-50%, 0) scale(1);
          }
        }
        .juicewala-pwa-btn-primary:hover {
          background-color: #e6f299 !important;
          transform: translateY(-1px);
        }
        .juicewala-pwa-btn-secondary:hover {
          color: #ffffff !important;
          background-color: rgba(255, 255, 255, 0.08) !important;
        }
        .juicewala-pwa-close:hover {
          background-color: rgba(255, 255, 255, 0.15) !important;
          color: #ffffff !important;
        }
      `}</style>

      {/* Main Top Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 12,
        }}
      >
        {/* App Icon */}
        <div
          style={{
            flexShrink: 0,
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "#183b2b",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
            border: "1px solid rgba(255,255,255,0.18)",
            overflow: "hidden",
            marginTop: 2,
          }}
        >
          <Image
            src="/icon-192.png"
            alt="JuiceWala Logo"
            width={44}
            height={44}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            priority
          />
        </div>

        {/* Text Area */}
        <div style={{ flex: 1, minWidth: 0, paddingRight: 4 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: 14.5,
                fontWeight: 700,
                color: "#ffffff",
                letterSpacing: "-0.01em",
              }}
            >
              Install Juicewala App
            </h2>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close install prompt"
              className="juicewala-pwa-close"
              style={{
                background: "transparent",
                border: "none",
                color: "#9eb4a3",
                cursor: "pointer",
                padding: 4,
                borderRadius: "50%",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.18s ease",
              }}
            >
              <X size={16} />
            </button>
          </div>

          <p
            style={{
              margin: "3px 0 10px 0",
              fontSize: 12,
              lineHeight: 1.38,
              color: "#c2d4c6",
            }}
          >
            Get fresh juices delivered faster. Install our app for a better shopping experience!
          </p>

          {/* Action Buttons */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={handleInstallClick}
              className="juicewala-pwa-btn-primary"
              style={{
                background: "#d9e68c",
                color: "#12261b",
                border: "none",
                borderRadius: "20px",
                padding: "7px 15px",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.25)",
                transition: "all 0.18s ease",
              }}
            >
              <Download size={13} strokeWidth={2.6} />
              <span>Install App</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              className="juicewala-pwa-btn-secondary"
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                color: "#a9bea4",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "20px",
                padding: "6px 13px",
                fontSize: 11.5,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all 0.18s ease",
              }}
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>

      {/* iOS / Fallback Instructions Drawer */}
      {showIOSInstructions && (
        <div
          style={{
            marginTop: 12,
            paddingTop: 11,
            borderTop: "1px solid rgba(255, 255, 255, 0.12)",
            fontSize: 12,
            color: "#e2ece4",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <span style={{ fontWeight: 700, color: "#d9e68c", fontSize: 12 }}>
              {isIOS ? "How to install on iOS Safari:" : "How to install:"}
            </span>
            <button
              type="button"
              onClick={() => setShowIOSInstructions(false)}
              style={{
                background: "transparent",
                border: "none",
                color: "#9eb4a3",
                fontSize: 11,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Hide
            </button>
          </div>

          <ol
            style={{
              margin: 0,
              paddingLeft: 18,
              lineHeight: 1.6,
              fontSize: 11.5,
            }}
          >
            {isIOS ? (
              <>
                <li style={{ marginBottom: 4 }}>
                  Tap the <strong>Share</strong> button <Share size={13} style={{ display: "inline", verticalAlign: "middle", margin: "0 2px" }} /> in Safari&apos;s bottom toolbar.
                </li>
                <li style={{ marginBottom: 4 }}>
                  Scroll down and tap <strong>Add to Home Screen</strong> <PlusSquare size={13} style={{ display: "inline", verticalAlign: "middle", margin: "0 2px" }} />.
                </li>
                <li>
                  Tap <strong>Add</strong> in the top-right corner.
                </li>
              </>
            ) : (
              <>
                <li style={{ marginBottom: 4 }}>
                  Tap the browser menu <strong>(⋮ or ⋯)</strong> at the top right.
                </li>
                <li style={{ marginBottom: 4 }}>
                  Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  Follow the on-screen prompt to confirm.
                </li>
              </>
            )}
          </ol>

          <div style={{ marginTop: 10, textAlign: "right" }}>
            <button
              type="button"
              onClick={handleDismiss}
              style={{
                background: "#d9e68c",
                color: "#12261b",
                border: "none",
                borderRadius: "14px",
                padding: "5px 12px",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Check size={12} strokeWidth={3} /> Got it
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
