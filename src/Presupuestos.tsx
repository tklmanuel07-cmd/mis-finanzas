import { useEffect, useState, type FormEvent } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'
import Anillo from './Anillo'

const periodos = ['diario', 'semanal', 'mensual'] as const
type Periodo = (typeof periodos)[number]
type Gasto = { importe: number; fecha: string }

export default function Presupuestos() {
    const [limites, setLimites] = useState<Partial<Record<Periodo, number>>>({})
    const [gastos, setGastos] = useState<Gasto[]>([])
    const [mensaje, setMensaje] = useState('Cargando…')

    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const d = new Date(`${hoy}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
    const lunes = d.toISOString().slice(0, 10)

    const inicio: Record<Periodo, string> = {
        diario: hoy,
        semanal: lunes,
        mensual: `${hoy.slice(0, 7)}-01`,
    }

    useEffect(() => {
        async function cargar() {
            const desde = lunes < inicio.mensual ? lunes : inicio.mensual
            const [p, g] = await Promise.all([
                supabase.from('presupuestos').select('periodo, limite'),
                supabase.from('movimientos').select('importe, fecha')
                    .eq('tipo', 'gasto').gte('fecha', desde).lte('fecha', hoy),
            ])
            if (p.error || g.error) return setMensaje('No se pudieron cargar los presupuestos.')
            setLimites(Object.fromEntries(p.data.map(x => [x.periodo, Number(x.limite)])))
            setGastos(g.data)
            setMensaje('')
        }
        cargar()
    }, [])

    async function guardar(e: FormEvent<HTMLFormElement>, periodo: Periodo) {
        e.preventDefault()
        const limite = Number(new FormData(e.currentTarget).get('limite'))
        const { error } = await supabase.from('presupuestos')
            .upsert({ periodo, limite }, { onConflict: 'user_id,periodo' })
        if (error) return setMensaje('No se pudo guardar.')
        setLimites(actual => ({ ...actual, [periodo]: limite }))
        setMensaje('Presupuesto guardado.')
    }

    const gastadoDesde = (f: string) =>
        gastos.filter(g => g.fecha >= f).reduce((s, g) => s + Math.round(Number(g.importe) * 100), 0) / 100

    const semana: { dia: string; total: number }[] = []
    for (const x = new Date(`${lunes}T12:00:00Z`); x.toISOString().slice(0, 10) <= hoy;
        x.setUTCDate(x.getUTCDate() + 1)) {
        const f = x.toISOString().slice(0, 10)
        semana.push({
            dia: f.slice(8),
            total: gastos.filter(g => g.fecha === f).reduce((s, g) => s + Number(g.importe), 0),
        })
    }

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[28rem_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4">
                {mensaje && <p role="status">{mensaje}</p>}
                {periodos.map(p => {
                    const gastado = gastos.filter(g => g.fecha >= inicio[p])
                        .reduce((s, g) => s + Math.round(Number(g.importe) * 100), 0) / 100
                    const limite = limites[p]
                    const pct = limite ? (gastado / limite) * 100 : 0
                    const color = pct >= 85 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-500'
                    const alerta = pct >= 100 ? 'Llegaste al límite.'
                        : pct >= 85 ? 'Ya usaste más del 85 %.'
                            : pct >= 70 ? 'Ya usaste más del 70 %.' : ''

                    return (
                        <article key={p} className="space-y-2 rounded-2xl bg-slate-800 p-4">
                            <h2 className="font-bold capitalize">Presupuesto {p}</h2>
                            <p>Gastado: Bs {gastado.toFixed(2)}
                                {limite && ` de Bs ${limite.toFixed(2)} (${Math.floor(pct)} %)`}</p>
                            {limite && (
                                <>
                                    <div className="h-3 overflow-hidden rounded bg-slate-700">
                                        <div className={`h-full ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                                    </div>
                                    <p>{gastado > limite
                                        ? `Excedido en Bs ${(gastado - limite).toFixed(2)}`
                                        : `Restante: Bs ${(limite - gastado).toFixed(2)}`}</p>
                                    {alerta && <p role="alert" className="text-amber-300">{alerta}</p>}
                                </>
                            )}
                            <form onSubmit={e => guardar(e, p)} className="flex gap-2">
                                <input key={limite} name="limite" type="number" min="0.01" step="0.01" required
                                    defaultValue={limite} aria-label={`Límite ${p} en Bs`} placeholder="Límite (Bs)"
                                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 p-2" />
                                <button className="rounded-lg bg-emerald-600 px-4">Guardar</button>
                            </form>
                        </article>
                    )
                })}
            </section>
            <div className="min-w-0 space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                    {periodos.map(p => {
                        const limite = limites[p]
                        const usado = gastadoDesde(inicio[p])
                        return (
                            <Anillo key={p} titulo={`Presupuesto ${p}`} pct={limite ? (usado / limite) * 100 : 0}
                                detalle={limite ? `Bs ${usado.toFixed(2)} de Bs ${limite.toFixed(2)}` : 'Sin límite definido'} />
                        )
                    })}
                </div>
                <article className="rounded-2xl bg-slate-800 p-4">
                    <h2 className="mb-3 font-bold">Gastos de esta semana</h2>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={semana}>
                            <XAxis dataKey="dia" />
                            <YAxis width={50} />
                            <Tooltip formatter={v => `Bs ${Number(v).toFixed(2)}`} />
                            <Bar dataKey="total" name="Gastado" fill="#dc5000" radius={[8, 8, 0, 0]} />
                            {limites.diario && (
                                <ReferenceLine y={limites.diario} stroke="#8294BA" strokeDasharray="5 5"
                                    ifOverflow="extendDomain" />
                            )}
                        </BarChart>
                    </ResponsiveContainer>
                </article>
            </div>
        </div>
    )
}