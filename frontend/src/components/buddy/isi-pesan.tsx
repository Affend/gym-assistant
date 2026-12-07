import { Fragment } from "react";

/** **tebal** di dalam satu baris. */
function Sebaris({ teks }: { teks: string }) {
  const potong = teks.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {potong.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} className="font-semibold text-foreground">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

const BUTIR = /^\s*(?:[-*•]|\d+[.)])\s+/;

/**
 * Markdown ringan untuk jawaban Buddy: paragraf, daftar (- / 1.), dan **tebal**.
 * Sengaja tanpa library: jawaban model pendek dan formatnya sederhana.
 */
export function IsiPesan({ teks }: { teks: string }) {
  const blok = teks.trim().split(/\n{2,}/);
  return (
    <div className="space-y-2">
      {blok.map((b, i) => {
        const baris = b.split("\n").filter((l) => l.trim());
        const semuaButir = baris.length > 0 && baris.every((l) => BUTIR.test(l));
        if (semuaButir) {
          const bernomor = /^\s*\d/.test(baris[0]);
          const Daftar = bernomor ? "ol" : "ul";
          return (
            <Daftar key={i} className={bernomor ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}>
              {baris.map((l, j) => (
                <li key={j}>
                  <Sebaris teks={l.replace(BUTIR, "")} />
                </li>
              ))}
            </Daftar>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            <Sebaris teks={b} />
          </p>
        );
      })}
    </div>
  );
}
