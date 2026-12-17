import { useEffect, useState } from 'react'
import { PieChart, Pie, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'

type Fila = {
    importe: number; fecha: string; metodo_pago: string | null; fuente: string | null
    tipo_ingreso: string | null; categorias: { nombre: string } | null
}
const colores = ['#e3364a', '#f09bb0', '#23232a', '#8a8f9c', '#f7c6d0', '#b8456b']
const bs = (v: unknown) => `Bs ${Number(v).toFixed(2)}`
const suma = (l: Fila[]) => l.reduce((s, f) => s + Math.round(Number(f.importe) * 100), 0) / 100
const fechaCorta = (f: string) => `${f.slice(8)}/${f.slice(5, 7)}`

function agrupar(filas: Fila[], clave: (f: Fila) => string | null | undefined) {
    const grupos = new Map<string, { name: string; filas: Fila[] }>()
    filas.forEach(f => {
        const name = clave(f)?.trim() || 'Sin especificar'
        const g = grupos.get(name.toLowerCase()) ?? { name, filas: [] }
        g.filas.push(f)
        grupos.set(name.toLowerCase(), g)
    })
    const total = suma(filas)
    return [...grupos.values()]
        .map(g => ({ name: g.name, value: suma(g.filas), pct: total ? Math.round(suma(g.filas) / total * 100) : 0 }))
        .sort((a, b) => b.value - a.value)
        .map((g, i) => ({ ...g, fill: colores[i % colores.length] }))
}

export default function PanelMovimientos({ tipo, cambios }: {
    tipo: 'ingreso' | 'gasto'; cambios: unknown
}) {
    const [filas, setFilas] = useState<Fila[]>([])
    const [error, setError] = useState(false)
    const gasto = tipo === 'gasto'
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const restar = (dias: number) => {
        const d = new Date(`${hoy}T12:00:00Z`)
        d.setUTCDate(d.getUTCDate() - dias)
        return d.toISOString().slice(0, 10)
    }
    const inicioMes = `${hoy.slice(0, 7)}-01`
    const anterior = new Date(`${inicioMes}T12:00:00Z`)
    anterior.setUTCMonth(anterior.getUTCMonth() - 1)
    const inicioAnterior = anterior.toISOString().slice(0, 10)

    useEffect(() => {
        supabase.from('movimientos')
            .select('importe, fecha, metodo_pago, fuente, tipo_ingreso, categorias(nombre)')
            .eq('tipo', tipo).gte('fecha', inicioAnterior).lte('fecha', hoy)
            .then(({ data, error }) => {
                setError(!!error)
                if (data) setFilas(data as unknown as Fila[])
            })
    }, [tipo, cambios, inicioAnterior, hoy])

    const mes = filas.filter(f => f.fecha >= inicioMes)
    const total = suma(mes)
    const totalAnterior = suma(filas.filter(f => f.fecha < inicioMes))
    const categorias = agrupar(mes, f => f.categorias?.nombre)
    const semana = Array.from({ length: 7 }, (_, i) => {
        const f = restar(6 - i)
        return { dia: f.slice(8), total: suma(filas.filter(x => x.fecha === f)) }
    })
    const activos = semana.filter(d => d.total > 0).length
    const totalSemana = suma(filas.filter(f => f.fecha >= restar(6)))
    const promedioSemana = totalSemana / 7
    const ultimo = mes.map(f => f.fecha).sort().at(-1)
    const mayor = Math.max(0, ...mes.map(f => Number(f.importe)))
    const palabra = gasto ? 'gastos' : 'ingresos'
    const caras = gasto ? ['(╥﹏╥)', '(・_・;)', '(>﹏<)', '(@_@)'] : ['(≧▽≦)', '(✧ω✧)', '(^ω^)', '(*°▽°*)']

    const datos = [
        ['Total del mes', bs(total), totalAnterior
            ? `Mes anterior: ${bs(totalAnterior)}` : `Sin ${palabra} el mes anterior`],
        ['Registros', String(mes.length), ultimo ? `Último: ${fechaCorta(ultimo)}` : 'Nada este mes'],
        ['Promedio', bs(mes.length ? total / mes.length : 0), `Por registro · mayor ${bs(mayor)}`],
        ['Categoría principal', categorias[0]?.name ?? 'Sin datos',
            categorias[0] ? `${categorias[0].pct} % del total del mes` : 'Registra para verla'],
    ]

    const reparto = gasto
        ? [{ titulo: 'Método de pago', grupos: agrupar(mes, f => f.metodo_pago) }]
        : [{ titulo: 'Fuente', grupos: agrupar(mes, f => f.fuente) },
        { titulo: 'Tipo', grupos: agrupar(mes, f => f.tipo_ingreso) }]

    return (
        <>
            <div className="mv-kpis">
                {datos.map(([titulo, valor, detalle], i) => (
                    <article key={titulo} className={`mv-card ${i === 0 ? 'mv-oscura' : ''}`}>
                        <h3>{titulo}<em className={gasto ? 'mv-triste' : 'mv-feliz'}>{caras[i]}</em></h3>
                        <strong>{valor}</strong>
                        <small>{detalle}</small>
                    </article>
                ))}
            </div>

            <div className="mv-graficas">
                <article className="mv-card">
                    <h3>分類 · Por categoría</h3>
                    {categorias.length === 0 ? <p className="mv-vacio">(・ω・) Sin datos este mes</p> : (
                        <div className="mv-dona">
                            <ResponsiveContainer width="100%" height={200}>
                                <PieChart>
                                    <Pie data={categorias} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="90%" />
                                    <Tooltip formatter={bs} />
                                </PieChart>
                            </ResponsiveContainer>
                            <ul>
                                {categorias.map(c => (
                                    <li key={c.name}>
                                        <i style={{ background: c.fill }} />
                                        <span>{c.name}<small>{bs(c.value)}</small></span>
                                        <b>{c.pct} %</b>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </article>

                <article className="mv-card">
                    <h3>
                        七日間 · Últimos 7 días
                        <span className="mv-meta-grafica">Prom. {bs(promedioSemana)}/día · {bs(totalSemana)}</span>
                    </h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={semana}>
                            <XAxis dataKey="dia" />
                            <YAxis width={45} />
                            <Tooltip formatter={bs} />
                            <Bar dataKey="total" name="Total" fill={gasto ? '#e3364a' : '#38bdf8'} radius={[8, 8, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                    {activos <= 2 && (
                        <p className="mv-aviso">
                            (・ω・) {activos === 0 ? `Sin ${palabra} en los últimos 7 días.`
                                : `Poca actividad: hubo ${palabra} en ${activos} de 7 días.`}
                        </p>
                    )}
                </article>
            </div>

            <aside className="mv-card mv-lado">
                {error && <p role="alert">No se pudo cargar el resumen.</p>}
                {reparto.map(r => (
                    <div key={r.titulo}>
                        <h3>{r.titulo}</h3>
                        {r.grupos.length === 0 && <p className="mv-vacio">Sin datos este mes</p>}
                        {r.grupos.map(g => (
                            <div key={g.name} className="mv-barra">
                                <p><span>{g.name}</span><b>{g.pct} %</b></p>
                                <div><i style={{ width: `${g.pct}%`, background: g.fill }} /></div>
                                <div className="mv-barra-pie">
                                    <small>{bs(g.value)}</small>
                                </div>
                            </div>
                        ))}
                    </div>
                ))}
            </aside>
        </>
    )
}