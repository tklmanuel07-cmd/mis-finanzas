export default function Anillo({ pct, titulo, detalle }: {
    pct: number; titulo: string; detalle: string
}) {
    const valor = Math.min(100, Math.max(0, pct))
    return (
        <article className="flex flex-col items-center rounded-2xl bg-slate-800 p-4 text-center">
            <svg viewBox="0 0 36 36" className="w-32" role="img" aria-label={`${titulo}: ${Math.floor(pct)} %`}>
                <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3" stroke="var(--color-slate-700)" />
                <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3" strokeLinecap="round"
                    stroke={valor >= 85 && titulo.startsWith('Presupuesto') ? '#C8667C' : '#dc5000'}
                    pathLength="100" strokeDasharray={`${valor} 100`} transform="rotate(-90 18 18)"
                    opacity={valor ? 1 : 0} style={{ animation: 'anillo 1.2s ease-out' }} />
                <text x="18" y="20.5" textAnchor="middle" fontSize="7" fill="currentColor">{Math.floor(pct)}%</text>
            </svg>
            <h3 className="font-bold">{titulo}</h3>
            <p className="text-sm text-slate-400">{detalle}</p>
        </article>
    )
}