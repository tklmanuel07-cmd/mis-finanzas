import { useEffect, useState, type FormEvent } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'
import Anillo from './Anillo'
import IconoCategoria from './IconoCategoria'
import './Presupuestos.css'

const periodos = ['diario', 'semanal', 'mensual'] as const
type Periodo = (typeof periodos)[number]
type Gasto = { importe: number; fecha: string; categoria_id: string }
type Categoria = { id: string; nombre: string }
type Limites = Record<string, number>

const bs = (v: number) => `Bs ${v.toFixed(2)}`
const suma = (l: Gasto[]) => l.reduce((s, g) => s + Math.round(Number(g.importe) * 100), 0) / 100

function estado(gastado: number, limite?: number) {
    if (!limite) return { clave: 'sin', texto: 'Sin límite definido', pct: 0 }
    const pct = (gastado / limite) * 100
    if (pct > 100) return { clave: 'excedido', texto: 'Excedido', pct }
    if (pct >= 80) return { clave: 'alerta', texto: 'En alerta', pct }
    return { clave: 'ok', texto: 'Dentro del margen', pct }
}

const margen = (gastado: number, limite?: number) =>
    !limite ? 'Sin límite definido'
        : gastado > limite ? `Excedido en ${bs(gastado - limite)}` : `Quedan ${bs(limite - gastado)}`

function FormLimite({ actual, etiqueta, confirmando, onGuardar, onQuitar }: {
    actual?: number; etiqueta: string; confirmando: boolean
    onGuardar: (v: number) => void; onQuitar: () => void
}) {
    const [valor, setValor] = useState(actual ? String(actual) : '')

    function enviar(e: FormEvent) {
        e.preventDefault()
        onGuardar(Number(valor))
    }

    return (
        <form onSubmit={enviar} className="pr-form">
            <div className="pr-chips">
                {[20, 50, 100, 200].map(v => (
                    <button key={v} type="button" aria-pressed={Number(valor) === v}
                        onClick={() => setValor(String(v))}>Bs {v}</button>
                ))}
            </div>
            <div className="pr-linea">
                <input type="number" min="0.01" step="0.01" required value={valor}
                    onChange={e => setValor(e.target.value)} aria-label={etiqueta} placeholder="Límite (Bs)" />
                <button className="pr-boton">Guardar</button>
            </div>
            {!!actual && (
                <button type="button" className="pr-quitar" data-confirmar={confirmando} onClick={onQuitar}>
                    {confirmando ? '¿Confirmar quitar?' : 'Quitar límite'}
                </button>
            )}
        </form>
    )
}

export default function Presupuestos() {
    const [limites, setLimites] = useState<Limites>({})
    const [porCategoria, setPorCategoria] = useState<Limites>({})
    const [categorias, setCategorias] = useState<Categoria[]>([])
    const [gastos, setGastos] = useState<Gasto[]>([])
    const [abierta, setAbierta] = useState('')
    const [confirmar, setConfirmar] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [cargando, setCargando] = useState(true)
    const [sinTabla, setSinTabla] = useState(false)

    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const d = new Date(`${hoy}T12:00:00Z`)
    const diaSemana = (d.getUTCDay() + 6) % 7
    const semana = Array.from({ length: 7 }, (_, i) => {
        const x = new Date(d)
        x.setUTCDate(x.getUTCDate() - diaSemana + i)
        return x.toISOString().slice(0, 10)
    })
    const inicioMes = `${hoy.slice(0, 7)}-01`

    useEffect(() => {
        async function leerGastos() {
            const desde = semana[0] < inicioMes ? semana[0] : inicioMes
            const todo: Gasto[] = []
            for (; ;) {
                const { data, error } = await supabase.from('movimientos')
                    .select('importe, fecha, categoria_id')
                    .eq('tipo', 'gasto').gte('fecha', desde).lte('fecha', hoy)
                    .order('id').range(todo.length, todo.length + 499)
                if (error) throw error
                if (!data.length) return todo
                todo.push(...(data as Gasto[]))
            }
        }

        async function cargar() {
            try {
                const [g, p, c, pc] = await Promise.all([
                    leerGastos(),
                    supabase.from('presupuestos').select('periodo, limite'),
                    supabase.from('categorias').select('id, nombre').eq('tipo', 'gasto').order('nombre'),
                    supabase.from('presupuestos_categoria').select('categoria_id, limite'),
                ])
                if (p.error || c.error) throw new Error()
                setGastos(g)
                setLimites(Object.fromEntries(p.data.map(x => [String(x.periodo), Number(x.limite)])))
                setCategorias(c.data as Categoria[])
                if (pc.error) setSinTabla(true)
                else setPorCategoria(Object.fromEntries(
                    pc.data.map(x => [String(x.categoria_id), Number(x.limite)])))
            } catch {
                setMensaje('No se pudieron cargar los presupuestos. Recarga la página.')
            }
            setCargando(false)
        }
        cargar()
    }, [])

    useEffect(() => {
        if (!confirmar) return
        const t = window.setTimeout(() => setConfirmar(''), 4000)
        return () => clearTimeout(t)
    }, [confirmar])

    async function guardarPeriodo(periodo: Periodo, limite: number) {
        const { error } = await supabase.from('presupuestos')
            .upsert({ periodo, limite }, { onConflict: 'user_id,periodo' })
        if (error) return setMensaje('No se pudo guardar el límite.')
        setLimites(a => ({ ...a, [periodo]: limite }))
        setMensaje(`Límite ${periodo} guardado. (^ω^)`)
    }

    async function quitarPeriodo(periodo: Periodo) {
        if (confirmar !== periodo) return setConfirmar(periodo)
        setConfirmar('')
        const { error } = await supabase.from('presupuestos').delete().eq('periodo', periodo)
        if (error) return setMensaje('No se pudo quitar el límite.')
        setLimites(a => { const n = { ...a }; delete n[periodo]; return n })
        setMensaje(`Límite ${periodo} quitado.`)
    }

    async function guardarCategoria(categoria_id: string, limite: number) {
        const { error } = await supabase.from('presupuestos_categoria')
            .upsert({ categoria_id, limite }, { onConflict: 'user_id,categoria_id' })
        if (error) return setMensaje('No se pudo guardar el límite de la categoría.')
        setPorCategoria(a => ({ ...a, [categoria_id]: limite }))
        setAbierta('')
        setMensaje('Límite de categoría guardado. (✧ω✧)')
    }

    async function quitarCategoria(id: string) {
        if (confirmar !== id) return setConfirmar(id)
        setConfirmar('')
        const { error } = await supabase.from('presupuestos_categoria').delete().eq('categoria_id', id)
        if (error) return setMensaje('No se pudo quitar el límite.')
        setPorCategoria(a => { const n = { ...a }; delete n[id]; return n })
        setAbierta('')
        setMensaje('Límite de categoría quitado.')
    }

    if (cargando) return <p>Cargando presupuestos…</p>

    const delMes = gastos.filter(g => g.fecha >= inicioMes)
    const gastado: Record<Periodo, number> = {
        diario: suma(gastos.filter(g => g.fecha === hoy)),
        semanal: suma(gastos.filter(g => g.fecha >= semana[0])),
        mensual: suma(delMes),
    }
    const promedio = gastado.semanal / (diaSemana + 1)

    const filas = categorias.map(c => {
        const usado = suma(delMes.filter(g => g.categoria_id === c.id))
        const limite = porCategoria[c.id]
        return { ...c, usado, limite, ...estado(usado, limite) }
    }).sort((a, b) => b.pct - a.pct || b.usado - a.usado)

    const activos = periodos.filter(p => limites[p]).length
    const conTope = filas.filter(f => f.limite)
    const enRiesgo = conTope.filter(f => f.clave !== 'ok').length
    const periodosEnRiesgo = periodos
        .filter(p => ['alerta', 'excedido'].includes(estado(gastado[p], limites[p]).clave)).length
    const datosSemana = semana.map((f, i) => ({
        dia: `${'LMXJVSD'[i]} ${f.slice(8)}`, total: suma(gastos.filter(g => g.fecha === f)),
    }))
    const cara = (p: Periodo) => {
        const e = estado(gastado[p], limites[p]).clave
        return e === 'alerta' || e === 'excedido'
            ? <em className="mv-triste">(╥﹏╥)</em> : <em className="mv-feliz">(≧▽≦)</em>
    }

    return (
        <div className="pr">
            <div className="pr-kpis">
                <article className="pr-card pr-oscura">
                    <h3>Gastado hoy{cara('diario')}</h3>
                    <strong>{bs(gastado.diario)}</strong>
                    <small>{margen(gastado.diario, limites.diario)}</small>
                </article>
                <article className="pr-card">
                    <h3>Esta semana{cara('semanal')}</h3>
                    <strong>{bs(gastado.semanal)}</strong>
                    <small>{limites.semanal ? margen(gastado.semanal, limites.semanal)
                        : `Promedio diario ${bs(promedio)}`}</small>
                </article>
                <article className="pr-card">
                    <h3>Este mes{cara('mensual')}</h3>
                    <strong>{bs(gastado.mensual)}</strong>
                    <small>{limites.mensual
                        ? `${Math.floor(estado(gastado.mensual, limites.mensual).pct)} % usado · ${margen(gastado.mensual, limites.mensual)}`
                        : 'Sin límite mensual'}</small>
                </article>
                <article className="pr-card">
                    <h3>Estado{periodosEnRiesgo + enRiesgo
                        ? <em className="mv-triste">(・_・;)</em> : <em className="mv-feliz">(^ω^)</em>}</h3>
                    <strong>{activos} de 3</strong>
                    <small>límites activos · {enRiesgo} de {conTope.length} categorías en alerta o excedidas</small>
                </article>
            </div>

            {mensaje && <p role="status" className="pr-aviso">{mensaje}</p>}

            <div className="pr-periodos">
                {periodos.map(p => {
                    const e = estado(gastado[p], limites[p])
                    return (
                        <section key={p} className="pr-periodo" data-estado={e.clave}>
                            <Anillo titulo={`Presupuesto ${p}`} pct={e.pct}
                                detalle={limites[p] ? `${bs(gastado[p])} de ${bs(limites[p])}` : `Gastado ${bs(gastado[p])}`} />
                            <div className="pr-card">
                                <p className="pr-estado">{e.texto}</p>
                                <FormLimite key={limites[p] ?? 'vacio'} actual={limites[p]} etiqueta={`Límite ${p} en Bs`}
                                    confirmando={confirmar === p}
                                    onGuardar={v => guardarPeriodo(p, v)} onQuitar={() => quitarPeriodo(p)} />
                            </div>
                        </section>
                    )
                })}
            </div>

            <div className="pr-abajo">
                <article className="pr-card">
                    <h3>七日間 · Gastos de esta semana</h3>
                    <div className="pr-datos">
                        <span>Total<b>{bs(gastado.semanal)}</b></span>
                        <span>Promedio diario<b>{bs(promedio)}</b></span>
                    </div>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={datosSemana}>
                            <XAxis dataKey="dia" />
                            <YAxis width={45} />
                            <Tooltip formatter={v => bs(Number(v))} />
                            <Bar dataKey="total" name="Gastado" fill="#e3364a" radius={[8, 8, 0, 0]} />
                            {!!limites.diario && (
                                <ReferenceLine y={limites.diario} stroke="#23232a" strokeDasharray="6 4"
                                    ifOverflow="extendDomain" />
                            )}
                            {!!limites.semanal && (
                                <ReferenceLine y={limites.semanal / 7} stroke="#38bdf8" strokeDasharray="3 3"
                                    ifOverflow="extendDomain" />
                            )}
                        </BarChart>
                    </ResponsiveContainer>
                    <small>
                        {limites.diario ? `Línea oscura: límite diario ${bs(limites.diario)}. ` : ''}
                        {limites.semanal ? `Línea celeste: límite semanal repartido en 7 días (${bs(limites.semanal / 7)}).` : ''}
                        {!limites.diario && !limites.semanal ? 'Define un límite para ver la línea de referencia.' : ''}
                    </small>
                </article>

                <article className="pr-card">
                    <h3>分類 · Presupuestos por categoría (mes)</h3>
                    {sinTabla ? <p className="pr-vacio">Falta crear la tabla. Ejecuta el archivo SQL en Supabase.</p> : (
                        <div className="pr-categorias">
                            {filas.map(f => (
                                <div key={f.id} className="pr-categoria" data-estado={f.clave}>
                                    <div className="pr-cabeza">
                                        <span><IconoCategoria nombre={f.nombre} />{f.nombre}</span>
                                        <button type="button" aria-expanded={abierta === f.id}
                                            onClick={() => setAbierta(abierta === f.id ? '' : f.id)}>
                                            {abierta === f.id ? 'Cerrar' : f.limite ? 'Editar' : 'Definir'}
                                        </button>
                                    </div>
                                    <p>{bs(f.usado)}{f.limite ? ` de ${bs(f.limite)} · ${Math.floor(f.pct)} %` : ''}</p>
                                    <div className="pr-barra"><i style={{ width: `${Math.min(f.pct, 100)}%` }} /></div>
                                    <small>{margen(f.usado, f.limite)}</small>
                                    {abierta === f.id && (
                                        <FormLimite actual={f.limite} etiqueta={`Límite de ${f.nombre} en Bs`}
                                            confirmando={confirmar === f.id}
                                            onGuardar={v => guardarCategoria(f.id, v)} onQuitar={() => quitarCategoria(f.id)} />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </article>
            </div>
        </div>
    )
}