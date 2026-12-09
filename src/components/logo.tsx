export function Logo({ withSlogan = false }: { withSlogan?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" width={32} height={32} className="h-8 w-8" />
      <div className="leading-tight">
        <p className="text-base font-bold tracking-tight text-brand-800 dark:text-brand-200">HABITPRO</p>
        {withSlogan && <p className="text-xs text-gray-500 dark:text-gray-400">A tua disciplina constrói o teu futuro.</p>}
      </div>
    </div>
  );
}
