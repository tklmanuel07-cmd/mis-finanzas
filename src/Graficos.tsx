import { useEffect, useState } from 'react'
import {
    BarChart, Bar, AreaChart, Area, PieChart, Pie,
    XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { supabase } from './supabase'

type Fila = { fecha: string; tipo: 'ingreso' | 'gasto'; categoria: string; total: number }
type Aporte = { fecha: string; importe: number }
type Periodo = 'semana' | 'mes' | 'año'

const colores = ['#4F5D85', '#8294BA', '#A8B4D8', '#252D43', '#B9A7D1',
    '#6F8FB0', '#C9A5B8', '#7E9F9A', '#9A94B8', '#C3CADF']
const bs = (v: unknown) => `Bs ${Number(v).toFixed(2)}`
const iso = (d: Date) => d.toISOString().slice(0, 10)
const suma = (l: number[]) => l.reduce((s, v) => s + Math.round(Number(v) * 100), 0) / 100

// Primer día del periodo; "salto = -1" da el periodo anterior
function inicioDe(hoy: string, periodo: Periodo, salto = 0) {
    const d = new Date(`${hoy}T12:00:00Z`)
    if (periodo === 'semana') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + salto * 7)
    if (periodo === 'mes') { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + salto) }
    if (periodo === 'año') { d.setUTCMonth(0, 1); d.setUTCFullYear(d.getUTCFullYear() + salto) }
    return iso(d)
}

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
    return (
        <article className="min-w-0 rounded-2xl bg-slate-800 p-4">
            <h2 className="mb-3 font-bold">{titulo}</h2>
            {children}
        </article>
    )
}

export default function Graficos() {
    const [datos, setDatos] = useState<{ filas: Fila[]; aportes: Aporte[] } | null>(null)
    const [periodo, setPeriodo] = useState<Periodo>('semana')
    const [error, setError] = useState(false)

    useEffect(() => {
        Promise.all([
            supabase.rpc('totales_diarios'),
            supabase.from('aportaciones').select('fecha, importe'),
            supabase.from('flujo_prestamos').select('fecha, cambio'),
        ]).then(([m, a, p]) => {
            if (m.error || a.error || p.error) return setError(true)
            const prestamos = (p.data ?? []).map(x => ({ fecha: x.fecha, importe: -Number(x.cambio) }))
            setDatos({ filas: (m.data ?? []) as Fila[], aportes: [...(a.data ?? []), ...prestamos] })
        })
    }, [])

    if (error) return <p role="alert">No se pudieron cargar las gráficas.</p>
    if (!datos) return <p className="animate-pulse">Cargando gráficas…</p>

    const { filas, aportes } = datos
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const desde = inicioDe(hoy, periodo)
    const animar = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const claves: string[] = []
    for (const d = new Date(`${desde}T12:00:00Z`); iso(d) <= hoy; d.setUTCDate(d.getUTCDate() + 1)) {
        const clave = periodo === 'año' ? iso(d).slice(0, 7) : iso(d)
        if (!claves.includes(clave)) claves.push(clave)
    }

    const serie = claves.map(k => {
        const delTramo = filas.filter(f => f.fecha.startsWith(k) && f.fecha <= hoy)
        const fin = periodo === 'año' ? `${k}-31` : k
        const corte = fin < hoy ? fin : hoy
        const saldo = suma([
            ...filas.filter(f => f.fecha <= corte)
                .map(f => (f.tipo === 'ingreso' ? Number(f.total) : -Number(f.total))),
            ...aportes.filter(a => a.fecha <= corte).map(a => -Number(a.importe)),
        ])
        return {
            nombre: periodo === 'año' ? k.slice(5) : `${k.slice(8)}/${k.slice(5, 7)}`,
            Ingresos: suma(delTramo.filter(f => f.tipo === 'ingreso').map(f => f.total)),
            Gastos: suma(delTramo.filter(f => f.tipo === 'gasto').map(f => f.total)),
            Saldo: saldo,
        }
    })

    const gastos = filas.filter(f => f.tipo === 'gasto')
    const actuales = gastos.filter(f => f.fecha >= desde && f.fecha <= hoy)
    const anteriores = gastos.filter(f => f.fecha >= inicioDe(hoy, periodo, -1) && f.fecha < desde)
    const porCategoria = [...new Set(actuales.map(f => f.categoria))].map((name, i) => ({
        name,
        value: suma(actuales.filter(f => f.categoria === name).map(f => f.total)),
        fill: colores[i % colores.length],
    }))

    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                {(['semana', 'mes', 'año'] as const).map(p => (
                    <button key={p} onClick={() => setPeriodo(p)}
                        className={`rounded-full px-4 py-2 capitalize ${periodo === p ? 'bg-slate-600' : 'bg-slate-800'}`}>
                        {p}
                    </button>
                ))}
                <p className="text-sm text-slate-400">
                    Gastado: {bs(suma(actuales.map(f => f.total)))} · Periodo anterior completo:{' '}
                    {bs(suma(anteriores.map(f => f.total)))}
                </p>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
                <Tarjeta titulo="Ingresos y gastos">
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={serie}>
                            <XAxis dataKey="nombre" />
                            <YAxis width={50} />
                            <Tooltip formatter={bs} />
                            <Legend />
                            <Bar dataKey="Ingresos" fill="#A8B4D8" radius={[8, 8, 0, 0]} isAnimationActive={animar} />
                            <Bar dataKey="Gastos" fill="#4F5D85" radius={[8, 8, 0, 0]} isAnimationActive={animar} />
                        </BarChart>
                    </ResponsiveContainer>
                </Tarjeta>

                <Tarjeta titulo="Evolución del saldo">
                    <ResponsiveContainer width="100%" height={260}>
                        <AreaChart data={serie}>
                            <XAxis dataKey="nombre" />
                            <YAxis width={50} />
                            <Tooltip formatter={bs} />
                            <Area dataKey="Saldo" stroke="#4F5D85" fill="#DCE1F0" strokeWidth={3}
                                dot isAnimationActive={animar} />
                        </AreaChart>
                    </ResponsiveContainer>
                </Tarjeta>

                <Tarjeta titulo="Gastos por categoría">
                    {porCategoria.length === 0 ? <p>No hay gastos en este periodo.</p> : (
                        <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                                <Pie data={porCategoria} dataKey="value" nameKey="name" cx="50%"
                                    innerRadius="55%" outerRadius="85%" isAnimationActive={animar} />
                                <Tooltip formatter={bs} />
                                <Legend layout="vertical" align="right" verticalAlign="middle" />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </Tarjeta>
            </div>
        </section>
    )
}