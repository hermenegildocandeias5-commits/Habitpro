export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-8 max-w-md">
      <div className="card">
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle && <p className="muted mt-1 mb-4">{subtitle}</p>}
        {!subtitle && <div className="mb-4" />}
        {children}
      </div>
    </div>
  );
}
