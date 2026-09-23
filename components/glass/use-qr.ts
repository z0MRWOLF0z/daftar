"use client";

import { useCallback } from "react";
import { toDataURL } from "qrcode";

export function useQR(): (text: string) => Promise<string | null> {
  return useCallback(async (text: string) => {
    try {
      return await toDataURL(text, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 240,
        color: { dark: "#0a0e17", light: "#ffffff" },
      });
    } catch {
      return null;
    }
  }, []);
}