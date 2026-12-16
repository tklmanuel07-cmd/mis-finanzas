import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'

type Fila = { fecha: string; tipo: 'ingreso' | 'gasto'; categoria: string; total: number }
const dias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const bs = (v: unknown) => `Bs ${Number(v).toFixed(2)}`

function agrupar(filas: Fila[], clave: (f: Fila) => string) {
    const r: Record<string, number> = {}
    filas.forEach(f => { r[clave(f)] = (r[clave(f)] ?? 0) + Number(f.total) })
    return Object.entries(r).sort((a, b) => b[1] - a[1])
}

export default function Estadisticas() {
    const [filas, setFilas] = useState<Fila[] | null>(null)
    const [anio, setAnio] = useState('')
    const [error, setError] = useState(false)

    useEffect(() => {
        supabase.rpc('totales_diarios').then(({ data, error }) => {
            if (error) setError(true)
            else setFilas(data as Fila[])
        })
    }, [])

    if (error) return <p role="alert">No se pudieron cargar las estadísticas.</p>
    if (!filas) return <p>Cargando…</p>

    const anios = [...new Set(filas.map(f => f.fecha.slice(0, 4)))].sort().reverse()
    const vistas = filas.filter(f => f.fecha.startsWith(anio))
    const gastos = vistas.filter(f => f.tipo === 'gasto')

    const porFecha = agrupar(gastos, f => f.fecha)
    const porSemana = agrupar(gastos, f => dias[(new Date(`${f.fecha}T12:00:00Z`).getUTCDay() + 6) % 7])
    const porMes = agrupar(gastos, f => f.fecha.slice(0, 7))
    const porCategoria = agrupar(gastos, f => f.categoria)
    const promedio = porFecha.length
        ? porFecha.reduce((s, x) => s + x[1], 0) / porFecha.length : 0

    const meses = [...new Set(vistas.map(f => f.fecha.slice(0, 7)))].sort().map(mes => {
        const suma = (tipo: Fila['tipo']) => vistas
            .filter(f => f.tipo === tipo && f.fecha.startsWith(mes))
            .reduce((s, f) => s + Number(f.total), 0)
        return { mes, Ingresos: suma('ingreso'), Gastos: suma('gasto') }
    })

    const texto = (x?: [string, number]) => x ? `${x[0]}: ${bs(x[1])}` : 'Sin datos'
    const datos = [
        ['Fecha con mayor gasto', texto(porFecha[0])],
        ['Día de la semana que más gastas', texto(porSemana[0])],
        ['Día de la semana que menos gastas', texto(porSemana.at(-1))],
        ['Mes que más gastaste', texto(porMes[0])],
        ['Mes que menos gastaste', texto(porMes.at(-1))],
        ['Categoría principal', texto(porCategoria[0])],
        ['Promedio por día con gastos', bs(promedio)],
    ]

    return (
        <section className="space-y-4">
            <select value={anio} onChange={e => setAnio(e.target.value)} aria-label="Periodo"
                className="rounded-lg bg-slate-800 p-2">
                <option value="">Todo el historial</option>
                {anios.map(a => <option key={a}>{a}</option>)}
            </select>

            <div className="grid gap-3 sm:grid-cols-2">
                {datos.map(([titulo, valor]) => (
                    <article key={titulo} className="rounded-2xl bg-slate-800 p-4">
                        <h2 className="text-slate-300">{titulo}</h2>
                        <p className="text-lg font-bold">{valor}</p>
                    </article>
                ))}
            </div>

            <article className="min-w-0 rounded-2xl bg-slate-800 p-4">
                <h2 className="mb-3 font-bold">Ingresos y gastos por mes</h2>
                <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={meses}>
                        <XAxis dataKey="mes" stroke="#cbd5e1" />
                        <YAxis stroke="#cbd5e1" />
                        <Tooltip formatter={bs} contentStyle={{ color: '#0f172a' }} />
                        <Legend />
                        <Bar dataKey="Ingresos" fill="#34d399" />
                        <Bar dataKey="Gastos" fill="#fb7185" />
                    </BarChart>
                </ResponsiveContainer>
            </article>
        </section>
    )
}