import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, PieChart, Pie, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'
import './Estadisticas.css'

type Fila = { fecha: string; tipo: 'ingreso' | 'gasto'; categoria: string; total: number }
type Rango = 'mes' | '3m' | '6m' | 'anio' | 'todo'

const RANGOS: { id: Rango; texto: string; meses: number }[] = [
    { id: 'mes', texto: 'Este mes', meses: 1 },
    { id: '3m', texto: '3 meses', meses: 3 },
    { id: '6m', texto: '6 meses', meses: 6 },
    { id: 'anio', texto: 'Este año', meses: 12 },
    { id: 'todo', texto: 'Todo el historial', meses: 0 },
]
const SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const colores = ['#e3364a', '#f09bb0', '#23232a', '#8a8f9c', '#f7c6d0', '#b8456b']

const bs = (v: number) => `Bs ${v.toFixed(2)}`
const cent = (v: number) => Math.round(Number(v) * 100)
const hoyBolivia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
const fechaCorta = (f: string) => f.split('-').reverse().join('/')
const mesCorto = (ym: string) => `${MESES[Number(ym.slice(5)) - 1]} ${ym.slice(2, 4)}`
const mesLargo = (ym: string) => `${MESES[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`
const moverMes = (ym: string, n: number) => {
    const [a, m] = ym.split('-').map(Number)
    return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7)
}
const diaSemana = (f: string) => (new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)

// Suma en centavos agrupando por una clave; devuelve [clave, centavos] de mayor a menor
function agrupar(filas: Fila[], clave: (f: Fila) => string) {
    const r: Record<string, number> = {}
    filas.forEach(f => { r[clave(f)] = (r[clave(f)] ?? 0) + cent(f.total) })
    return Object.entries(r).sort((a, b) => b[1] - a[1])
}
const total = (filas: Fila[], tipo: Fila['tipo']) =>
    filas.filter(f => f.tipo === tipo).reduce((s, f) => s + cent(f.total), 0)

export default function Estadisticas() {
    const [filas, setFilas] = useState<Fila[] | null>(null)
    const [rango, setRango] = useState<Rango>('mes')
    const [error, setError] = useState(false)

    useEffect(() => {
        supabase.rpc('totales_diarios').then(({ data, error }) => {
            if (error) setError(true)
            else setFilas(data as Fila[])
        })
    }, [])

    const hoy = hoyBolivia()
    const mesActual = hoy.slice(0, 7)
    const todas = filas ?? []
    const primera = todas.map(f => f.fecha).sort()[0] ?? hoy
    const info = RANGOS.find(r => r.id === rango)!

    const inicioMes = rango === 'anio' ? `${hoy.slice(0, 4)}-01`
        : rango === 'todo' ? primera.slice(0, 7) : moverMes(mesActual, 1 - info.meses)
    const desde = rango === 'todo' ? '' : `${inicioMes}-01`
    const actuales = todas.filter(f => f.fecha >= desde)
    const previas = rango === 'todo' ? [] : todas.filter(f =>
        f.fecha >= `${moverMes(inicioMes, -info.meses)}-01` && f.fecha < desde)

    // KPIs
    const ingresos = total(actuales, 'ingreso')
    const gastos = total(actuales, 'gasto')
    const balance = ingresos - gastos
    const dias = Math.max(1, diasEntre(desde || primera, hoy) + 1)
    const tasa = ingresos > 0 ? Math.round((balance / ingresos) * 100) : null

    // Gráficas
    const gastosFilas = actuales.filter(f => f.tipo === 'gasto')
    const meses: string[] = []
    for (let m = inicioMes; m <= mesActual; m = moverMes(m, 1)) meses.push(m)
    const flujo = meses.map(m => ({
        mes: mesCorto(m),
        Ingresos: total(actuales.filter(f => f.fecha.startsWith(m)), 'ingreso') / 100,
        Gastos: total(actuales.filter(f => f.fecha.startsWith(m)), 'gasto') / 100,
    }))
    const porCategoria = agrupar(gastosFilas, f => f.categoria)
        .map(([name, v], i) => ({
            name, value: v / 100, fill: colores[i % colores.length], pct: gastos ? Math.round((v / gastos) * 100) : 0,
        }))
    const porDia = agrupar(gastosFilas, f => f.fecha)
    const porSemana = SEMANA.map((_, i) => ({
        dia: SEMANA[i],
        v: gastosFilas.filter(f => diaSemana(f.fecha) === i).reduce((s, f) => s + cent(f.total), 0),
    }))
    const picoSemana = Math.max(0, ...porSemana.map(d => d.v))
    const datosSemana = porSemana.map(d => ({
        dia: d.dia,
        resto: d.v === picoSemana && d.v > 0 ? null : d.v / 100,
        pico: d.v === picoSemana && d.v > 0 ? d.v / 100 : null,
    }))

    // Hallazgos
    const semanaActiva = porSemana.filter(d => d.v > 0).sort((a, b) => b.v - a.v)
    const porMes = agrupar(gastosFilas, f => f.fecha.slice(0, 7))
    const promedioDia = porDia.length ? gastos / porDia.length : 0
    const hallazgos: [string, string][] = [
        ['Fecha con mayor gasto', porDia[0] ? `${fechaCorta(porDia[0][0])} · ${bs(porDia[0][1] / 100)}` : 'Sin datos'],
        ['Día de la semana pico', semanaActiva[0] ? `${semanaActiva[0].dia} · ${bs(semanaActiva[0].v / 100)}` : 'Sin datos'],
        ['Día de la semana más tranquilo', semanaActiva.length > 1
            ? `${semanaActiva.at(-1)!.dia} · ${bs(semanaActiva.at(-1)!.v / 100)}`
            : 'Faltan datos de más días'],
        ['Categoría principal', porCategoria[0] ? `${porCategoria[0].name} · ${porCategoria[0].pct} %` : 'Sin datos'],
        ['Promedio por día con gastos', bs(promedioDia / 100)],
        ['Mes que más gastaste', porMes.length > 1 ? `${mesLargo(porMes[0][0])} · ${bs(porMes[0][1] / 100)}` : ''],
        ['Mes que menos gastaste', porMes.length > 1 ? `${mesLargo(porMes.at(-1)![0])} · ${bs(porMes.at(-1)![1] / 100)}` : ''],
    ]
    const unSoloMes = porMes.length <= 1

    return (
        <div className="es">
            <div className="es-kpis">
                <article className="es-card">
                    <h3>Ingresos totales<em className="mv-feliz">(≧▽≦)</em></h3>
                    <strong>{bs(ingresos / 100)}</strong>
                    <small>{rango === 'todo' ? 'Todo el historial' : `Periodo anterior: ${bs(total(previas, 'ingreso') / 100)}`}</small>
                </article>
                <article className="es-card">
                    <h3>Gastos totales<em className="mv-triste">(・_・;)</em></h3>
                    <strong>{bs(gastos / 100)}</strong>
                    <small>{rango === 'todo' ? `${porDia.length} días con gastos` : `Periodo anterior: ${bs(total(previas, 'gasto') / 100)}`}</small>
                </article>
                <article className="es-card es-oscura">
                    <h3>Balance neto<em className={balance >= 0 ? 'mv-feliz' : 'mv-triste'}>{balance >= 0 ? '(^ω^)' : '(╥﹏╥)'}</em></h3>
                    <strong>{balance < 0 ? '− ' : ''}{bs(Math.abs(balance) / 100)}</strong>
                    <small>{tasa === null ? 'Sin ingresos en el rango' : `Tasa de ahorro: ${tasa} %`}</small>
                </article>
                <article className="es-card">
                    <h3>Promedio diario<em className="mv-feliz">(✧ω✧)</em></h3>
                    <strong>{bs(gastos / dias / 100)}</strong>
                    <small>Gasto por día · {dias} {dias === 1 ? 'día' : 'días'} en el rango</small>
                </article>
            </div>

            <div className="es-chips" role="group" aria-label="Rango de fechas">
                {RANGOS.map(r => (
                    <button key={r.id} type="button" aria-pressed={rango === r.id} onClick={() => setRango(r.id)}>{r.texto}</button>
                ))}
            </div>

            {error && <p role="alert" className="es-card">No se pudieron cargar las estadísticas. Recarga la página.</p>}

            <div className="es-grid">
                <article className="es-card es-flujo">
                    <h3>流れ · Flujo mensual</h3>
                    {!filas ? <p className="es-vacio">Cargando…</p> : (
                        <ResponsiveContainer width="100%" height={270}>
                            <BarChart data={flujo}>
                                <XAxis dataKey="mes" />
                                <YAxis width={50} />
                                <Tooltip formatter={v => bs(Number(v))} />
                                <Legend />
                                <Bar dataKey="Ingresos" fill="#38bdf8" radius={[8, 8, 0, 0]} />
                                <Bar dataKey="Gastos" fill="#e3364a" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    )}
                </article>

                <article className="es-card es-dona">
                    <h3>分類 · Gastos por categoría</h3>
                    {!porCategoria.length ? <p className="es-vacio">(・ω・) Sin gastos en este rango</p> : (
                        <div className="es-dona-fila">
                            <ResponsiveContainer width="100%" height={220}>
                                <PieChart>
                                    <Pie data={porCategoria} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="90%" />
                                    <Tooltip formatter={v => bs(Number(v))} />
                                </PieChart>
                            </ResponsiveContainer>
                            <ul>
                                {porCategoria.map(c => (
                                    <li key={c.name}><i style={{ background: c.fill }} />
                                        <span>{c.name}<small>{bs(c.value)}</small></span><b>{c.pct} %</b></li>
                                ))}
                            </ul>
                        </div>
                    )}
                </article>

                <article className="es-card es-semana">
                    <h3>曜日 · Ritmo por día de la semana</h3>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={datosSemana}>
                            <XAxis dataKey="dia" />
                            <YAxis width={45} />
                            <Tooltip formatter={v => bs(Number(v))} />
                            <Bar dataKey="resto" name="Gastado" stackId="s" fill="#f09bb0" />
                            <Bar dataKey="pico" name="Día más fuerte" stackId="s" fill="#e3364a" radius={[8, 8, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                    <small>El día más fuerte se marca en rojo (total acumulado del rango).</small>
                </article>

                <div className="es-lado">
                    <article className="es-card">
                        <h3>発見 · Extremos y hallazgos</h3>
                        <dl>
                            {hallazgos.filter(([, v]) => v).map(([k, v]) => (
                                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                            ))}
                        </dl>
                        {unSoloMes && <p className="es-nota">(・ω・) Hay gastos en un solo mes en este rango, así que no se comparan meses. Elige un rango más largo.</p>}
                    </article>

                    <article className="es-card">
                        <h3>高 · Días de mayor gasto</h3>
                        {!porDia.length && <p className="es-vacio">(^ω^) Aún no hay gastos</p>}
                        {porDia.slice(0, 5).map(([f, v]) => (
                            <div key={f} className="es-top">
                                <span>{fechaCorta(f)}</span>
                                <div className="es-barra"><i style={{ width: `${(v / porDia[0][1]) * 100}%` }} /></div>
                                <b>{bs(v / 100)}</b>
                            </div>
                        ))}
                    </article>
                </div>
            </div>
        </div>
    )
}