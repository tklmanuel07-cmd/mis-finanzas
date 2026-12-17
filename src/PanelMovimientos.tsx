import { useEffect, useState } from 'react'
import { PieChart, Pie, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'

type Fila = { importe: number; fecha: string; categorias: { nombre: string } | null }

const colores = ['#dc5000', '#b98a5f', '#8294BA', '#7f9c70', '#e7a46b', '#6c5f51', '#c9788a', '#d9b66f']
const bs = (v: unknown) => `Bs ${Number(v).toFixed(2)}`
const suma = (l: Fila[]) => l.reduce((s, f) => s + Math.round(Number(f.importe) * 100), 0) / 100

export default function PanelMovimientos({ tipo, cambios }: {
    tipo: 'ingreso' | 'gasto'; cambios: unknown
}) {
    const [filas, setFilas] = useState<Fila[]>([])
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
            .eq('tipo', tipo).gte('fecha', desde).lte('fecha', hoy)
            .then(({ data, error }) => {
                setError(!!error)
                if (data) setFilas(data as unknown as Fila[])
            })
    }, [tipo, cambios, desde, hoy])

    const mes = filas.filter(f => f.fecha >= inicioMes)
    const categorias = [...new Set(mes.map(f => f.categorias?.nombre ?? 'Sin categoría'))]
        .map(name => ({ name, value: suma(mes.filter(f => (f.categorias?.nombre ?? 'Sin categoría') === name)) }))
        .sort((a, b) => b.value - a.value)
        .map((c, i) => ({ ...c, fill: colores[i % colores.length] }))
    const semana = dias.map(d => ({ dia: d.slice(8), total: suma(filas.filter(f => f.fecha === d)) }))
    const total = suma(mes)
    const animar = !window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const datos = [
        ['Total del mes', bs(total)],
        ['Registros', String(mes.length)],
        ['Promedio', bs(mes.length ? total / mes.length : 0)],
        ['Categoría principal', categorias[0]?.name ?? 'Sin datos'],
    ]

    if (error) return <p role="alert">No se pudo cargar el resumen.</p>

    return (
        <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3">
                {datos.map(([titulo, valor]) => (
                    <article key={titulo} className="rounded-2xl bg-slate-800 p-4">
                        <h2 className="text-sm text-slate-400">{titulo}</h2>
                        <p className="break-words text-xl font-bold">{valor}</p>
                    </article>
                ))}
            </div>

            <div className="grid gap-4 2xl:grid-cols-2">
                <article className="min-w-0 rounded-2xl bg-slate-800 p-4">
                    <h2 className="font-bold">Por categoría</h2>
                    {categorias.length === 0 ? <p className="py-10 text-slate-400">Sin datos este mes.</p> : (
                        <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                                <Pie data={categorias} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}
                                    isAnimationActive={animar} animationDuration={900} />
                                <Tooltip formatter={bs} />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </article>

                <article className="min-w-0 rounded-2xl bg-slate-800 p-4">
                    <h2 className="mb-3 font-bold">Últimos 7 días</h2>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={semana}>
                            <XAxis dataKey="dia" />
                            <YAxis width={50} />
                            <Tooltip formatter={bs} />
                            <Bar dataKey="total" name="Total" fill={tipo === 'gasto' ? '#dc5000' : '#7f9c70'}
                                radius={[8, 8, 0, 0]} isAnimationActive={animar} animationDuration={900} />
                        </BarChart>
                    </ResponsiveContainer>
                </article>
            </div>
        </div>
    )
}