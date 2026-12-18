import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { PieChart, Pie, Tooltip, BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'
import IconoCategoria from './IconoCategoria'
import './Categorias.css'

// ─── IMÁGENES (public/assets/anime/) ──────────────────────────────────
// Los dos primeros reutilizan los nombres anteriores para compartir arte;
// los demás son los nombres sugeridos para las tarjetas faltantes.
const ARTES = [
    '/assets/anime/login.webp',
    '/assets/anime/gastos-mensuales.webp',
    '/assets/anime/categorias-activas.webp',
    '/assets/anime/categorias-balance.webp',
    '/assets/anime/categorias-form.webp',
    '/assets/anime/categorias-dona.webp',
    '/assets/anime/categorias-evolucion.webp',
]
const ENCUADRES = ['82% 22%', '60% 35%', '90% 30%', '70% 18%', '85% 25%', '55% 28%', '75% 30%']

// CENTROS: imagen circular del centro de la dona. Se usa la primera que exista.
const CENTROS = [
    '/assets/anime/categorias-centro.webp',
    '/assets/anime/login.webp',
    '/assets/anime/gastos-mensuales.webp',
]
const CENTRO_ENCUADRE = '50% 22%'
const DONA_HUECO = 62
const CENTRO_RELLENO = 0.86

type Tipo = 'ingreso' | 'gasto'
type Categoria = { id: string; nombre: string; tipo: Tipo }
type Dia = { fecha: string; tipo: Tipo; categoria: string; total: number }
type Periodo = 'mes' | 'todo'

const colores = ['#e3364a', '#f09bb0', '#23232a', '#8a8f9c', '#f7c6d0', '#b8456b', '#c9788a', '#5d6270']
const bs = (v: number) => `Bs ${v.toFixed(2)}`
const cent = (v: number) => Math.round(Number(v) * 100)
const hoyBolivia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
const moverMes = (ym: string, n: number) => {
    const [a, m] = ym.split('-').map(Number)
    return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7)
}
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

// Devuelve solo las imágenes que realmente existen (así nunca se ve una rota)
function useDisponibles(lista: string[]) {
    const [ok, setOk] = useState<string[]>([])
    useEffect(() => {
        let vigente = true
        Promise.all(lista.map(src => new Promise<string | null>(res => {
            const img = new Image()
            img.onload = () => res(src)
            img.onerror = () => res(null)
            img.src = src
        }))).then(r => { if (vigente) setOk(r.filter((x): x is string => x !== null)) })
        return () => { vigente = false }
    }, [lista])
    return ok
}

export default function Categorias() {
    const [lista, setLista] = useState<Categoria[]>([])
    const [totales, setTotales] = useState<Dia[]>([])
    const [tipo, setTipo] = useState<Tipo>('gasto')
    const [periodo, setPeriodo] = useState<Periodo>('todo')
    const [nombre, setNombre] = useState('')
    const [editando, setEditando] = useState<string | null>(null)
    const [confirmar, setConfirmar] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [ocupado, setOcupado] = useState(false)
    const [centroRoto, setCentroRoto] = useState(false)
    const artes = useDisponibles(ARTES)
    const centros = useDisponibles(CENTROS)

    async function cargar() {
        const [c, t] = await Promise.all([
            supabase.from('categorias').select('id, nombre, tipo').order('nombre'),
            supabase.rpc('totales_diarios'),
        ])
        if (c.error) setMensaje('No se pudieron cargar las categorías.')
        else setLista(c.data as Categoria[])
        if (t.error) setMensaje('No se pudieron cargar los totales.')
        else setTotales(t.data as Dia[])
    }
    useEffect(() => { cargar() }, [])

    useEffect(() => {
        if (!confirmar) return
        const t = window.setTimeout(() => setConfirmar(''), 4000)
        return () => clearTimeout(t)
    }, [confirmar])

    const arte = (i: number): CSSProperties => artes.length
        ? ({ '--arte': `url("${artes[i % artes.length]}")`, '--pos': ENCUADRES[i % ENCUADRES.length] } as CSSProperties)
        : {}

    function limpiar() { setEditando(null); setNombre('') }
    function cambiarTipo(t: Tipo) { setTipo(t); limpiar(); setMensaje(''); setConfirmar('') }

    async function guardar(e: FormEvent) {
        e.preventDefault()
        const limpio = nombre.trim()
        if (!limpio) return
        setOcupado(true)
        const { error } = editando
            ? await supabase.from('categorias').update({ nombre: limpio }).eq('id', editando)
            : await supabase.from('categorias').insert({ nombre: limpio, tipo })
        setOcupado(false)
        if (error) {
            return setMensaje(error.code === '23505'
                ? 'Ya existe una categoría con ese nombre.' : 'No se pudo guardar.')
        }
        limpiar()
        setMensaje(editando ? 'Categoría actualizada. (^ω^)' : 'Categoría creada. (≧▽≦)')
        cargar()
    }

    async function eliminar(c: Categoria) {
        if (confirmar !== c.id) return setConfirmar(c.id)
        setConfirmar('')
        const { error } = await supabase.from('categorias').delete().eq('id', c.id)
        if (error) {
            return setMensaje(error.code === '23503'
                ? 'Tiene movimientos registrados. Cámbialos de categoría antes de eliminarla.'
                : 'No se pudo eliminar.')
        }
        if (editando === c.id) limpiar()
        setMensaje('Categoría eliminada.')
        cargar()
    }

    // Cálculos (siempre en centavos)
    const hoy = hoyBolivia()
    const mes = hoy.slice(0, 7)
    const delTipo = totales.filter(t => t.tipo === tipo)
    const sumar = (l: Dia[]) => l.reduce((s, t) => s + cent(t.total), 0)
    const mesActual = sumar(delTipo.filter(t => t.fecha.startsWith(mes)))
    const mesAnterior = sumar(delTipo.filter(t => t.fecha.startsWith(moverMes(mes, -1))))
    const historico = sumar(delTipo)
    const mesesConDatos = new Set(delTipo.map(t => t.fecha.slice(0, 7))).size
    const promedio = mesesConDatos ? historico / mesesConDatos : 0
    const balanceMes =
        sumar(totales.filter(t => t.tipo === 'ingreso' && t.fecha.startsWith(mes))) -
        sumar(totales.filter(t => t.tipo === 'gasto' && t.fecha.startsWith(mes)))

    const filas = lista.filter(c => c.tipo === tipo).map(c => {
        const suyas = delTipo.filter(t => t.categoria === c.nombre)
        const m = sumar(suyas.filter(t => t.fecha.startsWith(mes)))
        const todo = sumar(suyas)
        return { ...c, mes: m, todo, valor: periodo === 'mes' ? m : todo }
    }).sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre))
    const totalPeriodo = filas.reduce((s, f) => s + f.valor, 0)
    const activas = filas.filter(f => f.todo > 0).length
    const dona = filas.filter(f => f.valor > 0).map((f, i) => ({
        name: f.nombre, value: f.valor / 100, fill: colores[i % colores.length],
    }))
    const evolucion = Array.from({ length: 6 }, (_, i) => {
        const m = moverMes(mes, i - 5)
        return {
            mes: `${MESES[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}`,
            total: sumar(delTipo.filter(t => t.fecha.startsWith(m))) / 100,
        }
    })

    const gasto = tipo === 'gasto'
    const centro = centros[0]
    const lado = `${DONA_HUECO * 0.98 * CENTRO_RELLENO}%`

    return (
        <div className="ct">
            <div className="ct-kpis">
                <article className="ct-card ct-conarte" style={arte(0)}>
                    <h3>Este mes<em className={gasto ? 'mv-triste' : 'mv-feliz'}>{gasto ? '(・_・;)' : '(≧▽≦)'}</em></h3>
                    <strong>{bs(mesActual / 100)}</strong>
                    <small>Mes anterior: {bs(mesAnterior / 100)}</small>
                </article>
                <article className="ct-card ct-conarte" style={arte(1)}>
                    <h3>Todo el historial<em className="mv-feliz">(^ω^)</em></h3>
                    <strong>{bs(historico / 100)}</strong>
                    <small>{mesesConDatos} {mesesConDatos === 1 ? 'mes' : 'meses'} con datos</small>
                </article>
                <article className="ct-card ct-conarte" style={arte(2)}>
                    <h3>Categorías activas<em className="mv-feliz">(✧ω✧)</em></h3>
                    <strong>{activas} de {filas.length}</strong>
                    <small>{filas.length - activas} sin movimientos</small>
                </article>
                <article className="ct-card ct-conarte ct-oscura" style={arte(3)}>
                    <h3>Balance del mes<em className={balanceMes >= 0 ? 'mv-feliz' : 'mv-triste'}>{balanceMes >= 0 ? '(^ω^)' : '(╥﹏╥)'}</em></h3>
                    <strong>{balanceMes < 0 ? '− ' : ''}{bs(Math.abs(balanceMes) / 100)}</strong>
                    <small>Promedio mensual de {gasto ? 'gastos' : 'ingresos'}: {bs(promedio / 100)}</small>
                </article>
            </div>

            <div className="ct-izq">
                <div className="ct-tabs" role="tablist">
                    {([['gasto', 'De gastos'], ['ingreso', 'De ingresos']] as const).map(([t, n]) => (
                        <button key={t} type="button" role="tab" aria-selected={tipo === t} onClick={() => cambiarTipo(t)}>{n}</button>
                    ))}
                </div>

                <form onSubmit={guardar} className="ct-card ct-conarte ct-banda ct-form" style={arte(4)}>
                    <div className="ct-cab">
                        <h2>分類 · {editando ? 'Editar categoría' : 'Nueva categoría'}</h2>
                        <small>{gasto ? 'En qué gastas' : 'De dónde viene tu dinero'}</small>
                    </div>
                    <div className="ct-linea">
                        <input value={nombre} onChange={e => setNombre(e.target.value)} required maxLength={30}
                            aria-label="Nombre de la categoría" placeholder="Nombre de la categoría" />
                        <button disabled={ocupado} className="ct-boton">{editando ? 'Guardar' : 'Añadir'}</button>
                    </div>
                    {editando && <button type="button" className="ct-secundario" onClick={limpiar}>Cancelar edición</button>}
                    {mensaje && <p role="status" className="ct-aviso">{mensaje}</p>}
                </form>

                <article className="ct-card ct-lista">
                    <h3>全て · Tus categorías<span>{filas.length}</span></h3>
                    {!filas.length && <p className="ct-vacio">(・ω・) Aún no hay categorías.</p>}
                    {filas.map(f => (
                        <div key={f.id} className="ct-fila">
                            <IconoCategoria nombre={f.nombre} />
                            <div className="ct-dato">
                                <p><b>{f.nombre}</b><span>{bs(f.valor / 100)}</span></p>
                                <div className="ct-barra"><i style={{ width: `${totalPeriodo ? (f.valor / totalPeriodo) * 100 : 0}%` }} /></div>
                                <small>{totalPeriodo ? Math.round((f.valor / totalPeriodo) * 100) : 0} % · este mes {bs(f.mes / 100)}</small>
                            </div>
                            <button type="button" className="ct-icono" aria-label={`Editar ${f.nombre}`}
                                onClick={() => { setEditando(f.id); setNombre(f.nombre); setMensaje('') }}><Pencil size={17} /></button>
                            <button type="button" className="ct-icono ct-borrar" data-confirmar={confirmar === f.id}
                                aria-label={confirmar === f.id ? `Confirmar eliminar ${f.nombre}` : `Eliminar ${f.nombre}`}
                                onClick={() => eliminar(f)}>{confirmar === f.id ? '¿Seguro?' : <Trash2 size={17} />}</button>
                        </div>
                    ))}
                </article>
            </div>

            <div className="ct-der">
                <article className="ct-card ct-conarte ct-banda" style={arte(5)}>
                    <div className="ct-cab ct-cab-fila">
                        <div>
                            <h2>{gasto ? '分類 · En qué gastas más' : '分類 · De dónde vienen tus ingresos'}</h2>
                            <small>{periodo === 'mes' ? 'Este mes' : 'Todo el historial'} · {bs(totalPeriodo / 100)}</small>
                        </div>
                        <div className="ct-chips" role="group" aria-label="Periodo">
                            <button type="button" aria-pressed={periodo === 'mes'} onClick={() => setPeriodo('mes')}>Este mes</button>
                            <button type="button" aria-pressed={periodo === 'todo'} onClick={() => setPeriodo('todo')}>Todo</button>
                        </div>
                    </div>

                    {!dona.length ? <p className="ct-vacio">(・ω・) Todavía no hay datos para mostrar.</p> : (
                        <div className="ct-dona">
                            <div className="ct-caja">
                                <ResponsiveContainer width="100%" aspect={1}>
                                    <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                                        <Pie data={dona} dataKey="value" nameKey="name" cx="50%" cy="50%"
                                            innerRadius={`${DONA_HUECO}%`} outerRadius="98%"
                                            paddingAngle={dona.length > 1 ? 2 : 0} />
                                        <Tooltip formatter={v => bs(Number(v))} />
                                    </PieChart>
                                </ResponsiveContainer>
                                <div className="ct-centro" style={{ width: lado }} aria-hidden="true">
                                    <div className="ct-disco">
                                        {centro && !centroRoto
                                            ? <img src={centro} alt="" onError={() => setCentroRoto(true)}
                                                style={{ objectPosition: CENTRO_ENCUADRE }} />
                                            : <span>分類</span>}
                                    </div>
                                </div>
                            </div>
                            <ul>
                                {filas.filter(f => f.valor > 0).map((f, i) => (
                                    <li key={f.id}>
                                        <i style={{ background: colores[i % colores.length] }} />
                                        <span>{f.nombre}<small>{bs(f.valor / 100)}</small></span>
                                        <b>{totalPeriodo ? Math.round((f.valor / totalPeriodo) * 100) : 0} %</b>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </article>

                <article className="ct-card ct-conarte ct-banda" style={arte(6)}>
                    <div className="ct-cab">
                        <h2>推移 · Últimos 6 meses</h2>
                        <small>{gasto ? 'Gastos' : 'Ingresos'} mensuales</small>
                    </div>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={evolucion}>
                            <XAxis dataKey="mes" />
                            <YAxis width={45} />
                            <Tooltip formatter={v => bs(Number(v))} />
                            <Bar dataKey="total" name={gasto ? 'Gastado' : 'Ingresado'} fill={gasto ? '#e3364a' : '#38bdf8'} radius={[8, 8, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </article>
            </div>
        </div>
    )
}