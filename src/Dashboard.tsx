import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Resumen = {
    saldo: number
    ingresos_mes: number
    gastos_mes: number
    ingresos_ant: number
    gastos_ant: number
}

const bs = (v: number) => `Bs ${Number(v).toFixed(2)}`

function cambio(actual: number, anterior: number) {
    if (!Number(anterior)) return 'Sin datos del mes anterior'
    const p = ((actual - anterior) / anterior) * 100
    return `${p >= 0 ? '+' : ''}${p.toFixed(0)} % vs. mes anterior`
}

export default function Dashboard() {
    const [r, setR] = useState<Resumen | null>(null)
    const [error, setError] = useState(false)

    useEffect(() => {
        supabase.rpc('resumen').single().then(({ data, error }) => {
            if (error) setError(true)
            else setR(data as Resumen)
        })
    }, [])

    if (error) return <p role="alert">No se pudo cargar el resumen.</p>
    if (!r) return <p>Cargando…</p>

    const tarjetas = [
        { titulo: 'Saldo disponible', valor: r.saldo, color: 'text-sky-400', nota: 'Total histórico' },
        {
            titulo: 'Ingresos del mes',
            valor: r.ingresos_mes,
            color: 'text-emerald-400',
            nota: cambio(r.ingresos_mes, r.ingresos_ant),
        },
        {
            titulo: 'Gastos del mes',
            valor: r.gastos_mes,
            color: 'text-rose-400',
            nota: cambio(r.gastos_mes, r.gastos_ant),
        },
    ]

    return (
        <section className="grid gap-4 sm:grid-cols-3">
            {tarjetas.map(t => (
                <article key={t.titulo} className="rounded-2xl bg-slate-800 p-4">
                    <h2 className="text-slate-300">{t.titulo}</h2>
                    <p className={`text-2xl font-bold ${t.color}`}>{bs(t.valor)}</p>
                    <p className="text-sm text-slate-400">{t.nota}</p>
                </article>
            ))}
        </section>
    )
}