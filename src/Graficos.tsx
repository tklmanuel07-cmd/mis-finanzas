import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, PieChart, Pie, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'

type Fila = { importe: number; fecha: string; categorias: { nombre: string } | null }

const colores = ['#4F5D85', '#8294BA', '#A8B4D8', '#252D43', '#B9A7D1',
    '#6F8FB0', '#C9A5B8', '#7E9F9A', '#9A94B8', '#C3CADF']
const bs = (v: unknown) => `Bs ${Number(v).toFixed(2)}`

export default function Graficos() {
    const [filas, setFilas] = useState<Fila[] | null>(null)
    const [error, setError] = useState(false)

    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const dias = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(`${hoy}T12:00:00Z`)
        d.setUTCDate(d.getUTCDate() - (6 - i))
        return d.toISOString().slice(0, 10)
    })
    const inicioMes = `${hoy.slice(0, 7)}-01`
    const desde = dias[0] < inicioMes ? dias[0] : inicioMes

    useEffect(() => {
        supabase.from('movimientos')
            .select('importe, fecha, categorias(nombre)')
            .eq('tipo', 'gasto').gte('fecha', desde).lte('fecha', hoy)
            .then(({ data, error }) => {
                if (error) setError(true)
                else setFilas(data as unknown as Fila[])
            })
    }, [desde, hoy])

    if (error) return <p role="alert">No se pudieron cargar los gráficos.</p>
    if (!filas) return <p>Cargando…</p>

    const sumar = (l: Fila[]) => l.reduce((s, f) => s + Math.round(Number(f.importe) * 100), 0) / 100

    const semana = dias.map(d => ({
        dia: `${d.slice(8)}/${d.slice(5, 7)}`,
        total: sumar(filas.filter(f => f.fecha === d)),
    }))

    const delMes = filas.filter(f => f.fecha >= inicioMes)
    const nombres = [...new Set(delMes.map(f => f.categorias?.nombre ?? 'Sin categoría'))]
    const porCategoria = nombres.map((n, i) => ({
        name: n,
        value: sumar(delMes.filter(f => (f.categorias?.nombre ?? 'Sin categoría') === n)),
        fill: colores[i % colores.length],
    }))

    return (
        <section className="grid gap-4 lg:grid-cols-2">
            <article className="min-w-0 rounded-2xl bg-slate-800 p-4">
                <h2 className="mb-3 font-bold">Gastos de los últimos 7 días</h2>
                <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={semana}>
                        <XAxis dataKey="dia" stroke="#cbd5e1" />
                        <YAxis stroke="#cbd5e1" />
                        <Tooltip formatter={bs} contentStyle={{ color: '#0f172a' }} />
                        <Bar dataKey="total" name="Gastado" fill="#8294BA" radius={[6, 6, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </article>

            <article className="min-w-0 rounded-2xl bg-slate-800 p-4">
                <h2 className="mb-3 font-bold">Gastos del mes por categoría</h2>
                {porCategoria.length === 0 ? <p>Aún no hay gastos este mes.</p> : (
                    <ResponsiveContainer width="100%" height={260}>
                        <PieChart>
                            <Pie data={porCategoria} dataKey="value" nameKey="name" outerRadius={80} />
                            <Tooltip formatter={bs} />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                )}
            </article>
        </section>
    )
}