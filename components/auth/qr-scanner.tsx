"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { X } from "lucide-react";
import { GlassButton } from "@/components/glass/glass-button";

const SCANNER_ID = "hodhour-qr-scanner";

export function QRScannerModal({
  onClose,
  onScan,
}: {
  onClose: () => void;
  onScan: (key: string) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const stop = useCallback(async () => {
    try {
      await scannerRef.current?.stop();
    } catch {
      // la caméra est déjà arrêtée
    }
    scannerRef.current = null;
    const el = document.getElementById(SCANNER_ID);
    if (el) el.innerHTML = "";
  }, []);

  useEffect(() => {
    let mounted = true;
    const scanner = new Html5Qrcode(SCANNER_ID);
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: "environment" },
        { fps: 12, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          onScan(decodedText.trim());
        },
        () => {
          // frames sans QR : rien à faire
        },
      )
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch((e: unknown) => {
        if (mounted) {
          setError(
            e instanceof Error && /NotFoundError|NotAllowedError/.test(e.message)
              ? "Impossible d'accéder à la caméra. Vérifiez l'autorisation."
              : "Erreur caméra : " + (e instanceof Error ? e.message : "inconnue"),
          );
        }
      });

    return () => {
      mounted = false;
      void stop();
    };
  }, [onScan, stop]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="glass-strong w-full max-w-sm rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Scanner le QR code</h2>
          <GlassButton variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
            <X className="h-5 w-5" />
          </GlassButton>
        </div>

        {error ? (
          <div className="rounded-xl border border-danger/40 bg-danger-soft p-4 text-sm text-danger">
            {error}
          </div>
        ) : (
          <>
            <div
              id={SCANNER_ID}
              className="w-full overflow-hidden rounded-xl border border-border-strong bg-black [&_video]:w-full"
            />
            {!ready && <p className="mt-3 text-center text-xs text-muted">Activation de la caméra…</p>}
            <p className="mt-3 text-center text-xs text-muted">
              Pointez la caméra vers le QR code de votre clé d'accès.
            </p>
          </>
        )}
      </div>
    </div>
  );
}