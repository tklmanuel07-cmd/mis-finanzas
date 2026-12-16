import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { supabase } from './supabase'

export default function Avisos() {
    const [avisos, setAvisos] = useState<string[]>([])

    useEffect(() => {
        if (localStorage.getItem('avisos') === 'no') return
        async function cargar() {
            const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
            const d = new Date(`${hoy}T12:00:00Z`)
            d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
            const inicio: Record<string, string> = {
                diario: hoy, semanal: d.toISOString().slice(0, 10), mensual: `${hoy.slice(0, 7)}-01`,
            }
            const desde = inicio.semanal < inicio.mensual ? inicio.semanal : inicio.mensual
            const [p, g, m] = await Promise.all([
                supabase.from('presupuestos').select('periodo, limite'),
                supabase.from('movimientos').select('importe, fecha')
                    .eq('tipo', 'gasto').gte('fecha', desde).lte('fecha', hoy),
                supabase.from('metas').select('nombre, objetivo, fecha_estimada, aportaciones(importe)'),
            ])
            if (p.error || g.error || m.error) return setAvisos(['No se pudieron revisar los avisos.'])

            const lista: string[] = []
            p.data.forEach(x => {
                const gastado = g.data.filter(f => f.fecha >= inicio[x.periodo])
                    .reduce((s, f) => s + Math.round(Number(f.importe) * 100), 0) / 100
                const pct = Math.floor((gastado / Number(x.limite)) * 100)
                if (pct >= 70) lista.push(`Presupuesto ${x.periodo}: usaste el ${pct} %.`)
            })
            m.data.forEach(x => {
                if (!x.fecha_estimada) return
                const ahorrado = x.aportaciones.reduce((s, a) => s + Math.round(Number(a.importe) * 100), 0) / 100
                const dias = (Date.parse(x.fecha_estimada) - Date.parse(hoy)) / 86400000
                if (ahorrado < Number(x.objetivo) && dias <= 7) {
                    lista.push(dias < 0 ? `La fecha de "${x.nombre}" ya pasó.`
                        : `"${x.nombre}": faltan ${dias} días para la fecha prevista.`)
                }
            })
            setAvisos(lista)
        }
        cargar()
    }, [])

    if (!avisos.length) return null

    return (
        <div role="status" className="space-y-1 rounded-2xl bg-slate-800 p-4">
            {avisos.map(a => (
                <p key={a} className="flex items-center gap-2 text-amber-300"><Bell size={18} />{a}</p>
            ))}
        </div>
    )
}