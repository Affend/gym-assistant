"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/** Tombol dua langkah untuk aksi yang menghapus data: klik sekali → "Yakin?", klik lagi → jalan. */
export function TombolYakin({
  children,
  labelYakin = "Yakin?",
  onYakin,
  disabled,
  size = "sm",
  variant = "ghost",
  className,
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  labelYakin?: string;
  onYakin: () => void;
  disabled?: boolean;
  size?: React.ComponentProps<typeof Button>["size"];
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
  "aria-label"?: string;
}) {
  const [tanya, setTanya] = useState(false);

  useEffect(() => {
    if (!tanya) return;
    const id = window.setTimeout(() => setTanya(false), 4000); // batal sendiri kalau didiamkan
    return () => window.clearTimeout(id);
  }, [tanya]);

  return tanya ? (
    <Button
      type="button"
      size={size}
      variant="destructive"
      className={className}
      disabled={disabled}
      onClick={() => {
        setTanya(false);
        onYakin();
      }}
    >
      {labelYakin}
    </Button>
  ) : (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      disabled={disabled}
      aria-label={ariaLabel}
      onClick={() => setTanya(true)}
    >
      {children}
    </Button>
  );
}
