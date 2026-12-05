"use client";

import { useEffect, useState } from "react";

/** Waktu sekarang (ms) yang diperbarui berkala — untuk "5 menit lalu", hitung mundur, dll. */
export function useKini(setiapMs = 30_000) {
  const [kini, setKini] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setKini(Date.now()), setiapMs);
    return () => window.clearInterval(id);
  }, [setiapMs]);
  return kini;
}
