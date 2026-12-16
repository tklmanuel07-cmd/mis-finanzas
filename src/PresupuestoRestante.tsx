import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function PresupuestoRestante() {
    const [items, setItems] = useState<{ periodo: string; limite: number; gastado: number }[] | null>(null)
    const [error, setError] = useState(false)

    useEffect(() => {
        async function cargar() {
            const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
            const d = new Date(`${hoy}T12:00:00Z`)
            d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
            const inicio: Record<string, string> = {
                diario: hoy, semanal: d.toISOString().slice(0, 10), mensual: `${hoy.slice(0, 7)}-01`,
            }
            const desde = inicio.semanal < inicio.mensual ? inicio.semanal : inicio.mensual
            const [p, g] = await Promise.all([
                supabase.from('presupuestos').select('periodo, limite'),
                supabase.from('movimientos').select('importe, fecha')
                    .eq('tipo', 'gasto').gte('fecha', desde).lte('fecha', hoy),
            ])
            if (p.error || g.error) return setError(true)
            setItems(p.data.map(x => ({
                periodo: x.periodo,
                limite: Number(x.limite),
                gastado: g.data.filter(m => m.fecha >= inicio[x.periodo])
                    .reduce((s, m) => s + Math.round(Number(m.importe) * 100), 0) / 100,
            })))
        }
        cargar()
    }, [])

    if (error) return <p role="alert">No se pudo cargar el presupuesto.</p>
    if (!items) return null

    return (
        <article className="space-y-3 rounded-2xl bg-slate-800 p-4">
            <h2 className="font-bold">Presupuesto restante</h2>
            {items.length === 0 && <p>Aún no definiste presupuestos.</p>}
            {items.map(i => {
                const pct = (i.gastado / i.limite) * 100
                const resto = i.limite - i.gastado
                return (
                    <div key={i.periodo}>
                        <p className="flex justify-between gap-2 text-sm">
                            <span className="capitalize">{i.periodo}</span>
                            <span>{resto >= 0 ? `Quedan Bs ${resto.toFixed(2)}` : `Excedido Bs ${(-resto).toFixed(2)}`}</span>
                        </p>
                        <div className="h-2 overflow-hidden rounded bg-slate-700">
                            <div className={`h-full ${pct >= 85 ? 'bg-rose-500' : pct >= 70 ? 'bg-[#D9A441]' : 'bg-[#8294BA]'}`}
                                style={{ width: `${Math.min(pct, 100)}%` }} />
                        </div>
                    </div>
                )
            })}
        </article>
    )
}