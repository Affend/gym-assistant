export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-4 py-12">
      <div className="text-center">
        <p className="sys-label mb-2">Sistem Leveling Latihan</p>
        <h1 className="text-4xl font-bold tracking-tight">
          <span className="text-neon text-glow">GYM</span>
          <span className="text-violet text-glow-violet">BOT</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Setiap repetisi tercatat. Setiap hari dihitung.
        </p>
      </div>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
