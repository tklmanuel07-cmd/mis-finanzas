import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { supabase } from './supabase'
import IconoCategoria from './IconoCategoria'
import PanelMovimientos from './PanelMovimientos'
import './Movimientos.css'

type Categoria = { id: string; nombre: string }
type Movimiento = {
    id: string; importe: number; fecha: string; categoria_id: string
    descripcion: string | null; fuente: string | null; metodo_pago: string | null
    notas: string | null; tipo_ingreso: string | null
    categorias: { nombre: string } | null
}

const TIPOS_INGRESO = ['Ocasional', 'Fijo', 'Extra'] as const
const METODOS_PAGO = ['Efectivo', 'QR', 'Tarjeta', 'Transferencia'] as const
const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do']
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })

function formatoFecha(iso: string) {
    const [y, m, d] = iso.split('-')
    return y && m && d ? `${d}/${m}/${y}` : iso
}

function construirCeldasMes(anio: number, mesIdx: number) {
    const primerDia = new Date(Date.UTC(anio, mesIdx, 1))
    const inicioOffset = (primerDia.getUTCDay() + 6) % 7
    const totalDias = new Date(Date.UTC(anio, mesIdx + 1, 0)).getUTCDate()
    const celdas: { iso: string | null; dia: number | null }[] = []

    for (let i = 0; i < inicioOffset; i++) celdas.push({ iso: null, dia: null })
    for (let dia = 1; dia <= totalDias; dia++) {
        const mm = String(mesIdx + 1).padStart(2, '0')
        const dd = String(dia).padStart(2, '0')
        celdas.push({ iso: `${anio}-${mm}-${dd}`, dia })
    }
    return celdas
}

export default function Movimientos({ tipo, soloFormulario, onGuardado }: {
    tipo: 'ingreso' | 'gasto'; soloFormulario?: boolean; onGuardado?: () => void
}) {
    const gasto = tipo === 'gasto'
    const columna = gasto ? 'metodo_pago' : 'fuente'
    const [categorias, setCategorias] = useState<Categoria[]>([])
    const [lista, setLista] = useState<Movimiento[]>([])
    const [editando, setEditando] = useState<string | null>(null)
    const [confirmarBorrar, setConfirmarBorrar] = useState<string | null>(null)
    const [importe, setImporte] = useState('')
    const [categoria, setCategoria] = useState('')
    const [abierto, setAbierto] = useState(false)
    const [fecha, setFecha] = useState(hoy())
    const [calendarioAbierto, setCalendarioAbierto] = useState(false)
    const [vistaMes, setVistaMes] = useState(() => {
        const [y, m] = hoy().split('-').map(Number)
        return { anio: y, mes: m - 1 }
    })
    const [extra, setExtra] = useState('')
    const [descripcion, setDescripcion] = useState('')
    const [notas, setNotas] = useState('')
    const [clase, setClase] = useState('')
    const [tipoAbierto, setTipoAbierto] = useState(false)
    const [mensaje, setMensaje] = useState('')
    const [guardando, setGuardando] = useState(false)
    const elegida = categorias.find(c => c.id === categoria)
    const fechaHoy = hoy()

    async function cargar() {
        const { data, error } = await supabase.from('movimientos')
            .select('id, importe, fecha, categoria_id, descripcion, fuente, metodo_pago, notas, tipo_ingreso, categorias(nombre)')
            .eq('tipo', tipo)
            .order('fecha', { ascending: false })
            .order('creado_en', { ascending: false })
            .limit(50)
        if (error) setMensaje('No se pudo cargar la lista.')
        else setLista(data as unknown as Movimiento[])
    }

    useEffect(() => {
        supabase.from('categorias').select('id, nombre').eq('tipo', tipo).order('nombre')
            .then(({ data, error }) => {
                if (error) setMensaje('No se pudieron cargar las categorías.')
                else setCategorias(data)
            })
        cargar()
    }, [])

    useEffect(() => {
        if (!mensaje) return
        const timer = window.setTimeout(() => setMensaje(''), 3500)
        return () => window.clearTimeout(timer)
    }, [mensaje])

    function sincronizarMes(isoFecha: string) {
        const [y, m] = isoFecha.split('-').map(Number)
        if (y && m) setVistaMes({ anio: y, mes: m - 1 })
    }

    function limpiar() {
        const f = hoy()
        setEditando(null); setConfirmarBorrar(null); setImporte(''); setCategoria(''); setAbierto(false)
        setFecha(f); setCalendarioAbierto(false); sincronizarMes(f)
        setExtra(''); setDescripcion(''); setNotas(''); setClase(''); setTipoAbierto(false)
    }

    async function guardar(e: FormEvent) {
        e.preventDefault()
        if (!categoria) {
            setAbierto(true)
            return setMensaje('Elige una categoría.')
        }
        setGuardando(true)
        const datos = {
            tipo, categoria_id: categoria, importe: Number(importe), fecha,
            descripcion: descripcion.trim() || null, [columna]: extra.trim() || null,
            notas: notas.trim() || null, tipo_ingreso: gasto ? null : clase || null,
        }
        const { error } = editando
            ? await supabase.from('movimientos').update(datos).eq('id', editando)
            : await supabase.from('movimientos').insert(datos)
        setGuardando(false)
        if (error) return setMensaje('No se pudo guardar.')
        if (!editando) window.dispatchEvent(new CustomEvent('movimiento', { detail: tipo }))
        limpiar()
        setMensaje('Guardado.')
        cargar()
        onGuardado?.()
    }

    function editar(m: Movimiento) {
        setEditando(m.id); setConfirmarBorrar(null); setImporte(String(m.importe)); setCategoria(m.categoria_id)
        setFecha(m.fecha); sincronizarMes(m.fecha); setCalendarioAbierto(false)
        setExtra(m[columna] ?? ''); setDescripcion(m.descripcion ?? '')
        setNotas(m.notas ?? ''); setClase(m.tipo_ingreso ?? ''); setTipoAbierto(false); setMensaje('')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function eliminar(m: Movimiento) {
        const { error } = await supabase.from('movimientos').delete().eq('id', m.id)
        setConfirmarBorrar(null)
        if (error) return setMensaje('No se pudo eliminar.')
        if (editando === m.id) limpiar()
        setMensaje('Eliminado.')
        cargar()
        onGuardado?.()
    }

    function cambiarMes(delta: number) {
        setVistaMes(prev => {
            const d = new Date(Date.UTC(prev.anio, prev.mes + delta, 1))
            return { anio: d.getUTCFullYear(), mes: d.getUTCMonth() }
        })
    }

    const celdas = construirCeldasMes(vistaMes.anio, vistaMes.mes)
    const etiquetaMes = new Date(Date.UTC(vistaMes.anio, vistaMes.mes, 15))
        .toLocaleDateString('es-BO', { month: 'long', year: 'numeric', timeZone: 'UTC' })

    return (
        <div className={soloFormulario ? '' : 'mv'}>
            <form onSubmit={guardar} className="mv-card mv-form">
                <h2>{gasto ? '支出' : '収入'} · {editando ? 'Editar' : 'Nuevo'} {tipo}</h2>
                <input className="mv-importe" type="number" min="0.01" step="0.01" required
                    aria-label="Importe en Bs" placeholder="Bs 0.00"
                    value={importe} onChange={e => setImporte(e.target.value)} />
                <div className="mv-rapidos">
                    {[5, 10, 20, 50].map(v => (
                        <button key={v} type="button" aria-pressed={Number(importe) === v}
                            onClick={() => setImporte(String(v))}>Bs {v}</button>
                    ))}
                </div>

                <div className="cat"
                    onKeyDown={e => { if (e.key === 'Escape' && abierto) { e.preventDefault(); setAbierto(false) } }}
                    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false) }}>
                    <button type="button" className="cat-boton" aria-expanded={abierto}
                        onClick={() => { setAbierto(!abierto); setCalendarioAbierto(false); setTipoAbierto(false) }}>
                        <span><IconoCategoria nombre={elegida?.nombre} />{elegida?.nombre ?? 'Elige una categoría'}</span>
                        <ChevronDown size={18} />
                    </button>
                    {abierto && (
                        <div className="cat-menu">
                            {categorias.map(c => (
                                <button key={c.id} type="button" aria-pressed={c.id === categoria}
                                    onClick={e => { e.currentTarget.focus(); setCategoria(c.id); setAbierto(false); setMensaje('') }}>
                                    <IconoCategoria nombre={c.nombre} />{c.nombre}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="cal"
                    onKeyDown={e => {
                        if (e.key === 'Escape' && calendarioAbierto) { e.preventDefault(); setCalendarioAbierto(false) }
                    }}
                    onBlur={e => {
                        if (!e.currentTarget.contains(e.relatedTarget)) setCalendarioAbierto(false)
                    }}>
                    <button type="button" className="cal-boton" aria-label="Fecha" aria-expanded={calendarioAbierto}
                        onClick={() => {
                            sincronizarMes(fecha || fechaHoy)
                            setCalendarioAbierto(!calendarioAbierto)
                            setAbierto(false)
                            setTipoAbierto(false)
                        }}>
                        <span><CalendarDays size={17} />{formatoFecha(fecha)}</span>
                        <ChevronDown size={18} />
                    </button>
                    {calendarioAbierto && (
                        <div className="cal-menu" role="dialog" aria-label="Elegir fecha">
                            <div className="cal-cabecera">
                                <button type="button" aria-label="Mes anterior" onClick={() => cambiarMes(-1)}>
                                    <ChevronLeft size={16} />
                                </button>
                                <b>{etiquetaMes}</b>
                                <button type="button" aria-label="Mes siguiente" onClick={() => cambiarMes(1)}>
                                    <ChevronRight size={16} />
                                </button>
                            </div>
                            <div className="cal-dias-semana">
                                {DIAS_SEMANA.map(d => <span key={d}>{d}</span>)}
                            </div>
                            <div className="cal-grid">
                                {celdas.map((c, idx) => !c.iso ? (
                                    <span key={`v-${idx}`} className="cal-vacio" />
                                ) : (
                                    <button key={c.iso} type="button"
                                        className={c.iso === fecha ? 'cal-dia seleccionada' : c.iso === fechaHoy ? 'cal-dia hoy' : 'cal-dia'}
                                        onClick={() => { setFecha(c.iso!); setCalendarioAbierto(false) }}>
                                        {c.dia}
                                    </button>
                                ))}
                            </div>
                            <div className="cal-pie">
                                <button type="button" onClick={() => {
                                    setFecha(fechaHoy); sincronizarMes(fechaHoy); setCalendarioAbierto(false)
                                }}>Hoy</button>
                            </div>
                        </div>
                    )}
                </div>

                <input aria-label={gasto ? 'Método de pago' : 'Fuente'} value={extra}
                    placeholder={gasto ? 'Método de pago (efectivo, QR…)' : 'Fuente del ingreso'}
                    onChange={e => setExtra(e.target.value)} />
                {gasto && (
                    <div className="mv-chips" role="group" aria-label="Métodos de pago rápidos">
                        {METODOS_PAGO.map(m => (
                            <button key={m} type="button" aria-pressed={extra.toLowerCase() === m.toLowerCase()}
                                onClick={() => setExtra(extra.toLowerCase() === m.toLowerCase() ? '' : m)}>
                                {m}
                            </button>
                        ))}
                    </div>
                )}

                <input aria-label="Descripción" placeholder="Descripción (opcional)"
                    value={descripcion} onChange={e => setDescripcion(e.target.value)} />
                {!gasto && (
                    <div className="cat"
                        onKeyDown={e => { if (e.key === 'Escape' && tipoAbierto) { e.preventDefault(); setTipoAbierto(false) } }}
                        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setTipoAbierto(false) }}>
                        <button type="button" className="cat-boton" aria-label="Tipo de ingreso" aria-expanded={tipoAbierto}
                            onClick={() => { setTipoAbierto(!tipoAbierto); setAbierto(false); setCalendarioAbierto(false) }}>
                            <span>{clase || 'Tipo de ingreso (opcional)'}</span>
                            <ChevronDown size={18} />
                        </button>
                        {tipoAbierto && (
                            <div className="cat-menu cat-menu-lista">
                                {clase && (
                                    <button type="button" aria-pressed={false}
                                        onClick={() => { setClase(''); setTipoAbierto(false) }}>
                                        Sin especificar
                                    </button>
                                )}
                                {TIPOS_INGRESO.map(op => (
                                    <button key={op} type="button" aria-pressed={clase === op}
                                        onClick={() => { setClase(op); setTipoAbierto(false) }}>
                                        {op}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                <textarea aria-label="Notas" placeholder="Notas (opcional)" rows={2}
                    value={notas} onChange={e => setNotas(e.target.value)} />
                <button disabled={guardando} className="mv-boton">
                    {guardando ? 'Guardando…' : `Guardar ${tipo}`}
                </button>
                {editando && <button type="button" className="mv-cancelar" onClick={limpiar}>Cancelar edición</button>}
                {mensaje && <p className="mv-estado" role="status">{mensaje}</p>}
            </form>

            {!soloFormulario && (
                <>
                    <PanelMovimientos tipo={tipo} cambios={lista} />
                    <section className="mv-card mv-lista">
                        <h3>履歴 · Historial de {gasto ? 'gastos' : 'ingresos'}</h3>
                        {lista.length === 0 && <p className="mv-vacio">(^ω^) Aún no hay registros</p>}
                        {lista.map(m => (
                            <div key={m.id} className="mv-fila">
                                <IconoCategoria nombre={m.categorias?.nombre} />
                                <div>
                                    <b>{m.categorias?.nombre}</b>
                                    <small>{[m.fecha, m[columna], m.descripcion, m.tipo_ingreso, m.notas].filter(Boolean).join(' · ')}</small>
                                </div>
                                <strong className={gasto ? 'mv-triste' : 'mv-feliz'}>
                                    {gasto ? '−' : '+'} Bs {Number(m.importe).toFixed(2)}
                                </strong>
                                <div className="mv-acciones">
                                    {confirmarBorrar === m.id ? (
                                        <>
                                            <button type="button" className="mv-btn-confirmar" onClick={() => eliminar(m)}>Borrar</button>
                                            <button type="button" className="mv-btn-accion" onClick={() => setConfirmarBorrar(null)}>No</button>
                                        </>
                                    ) : (
                                        <>
                                            <button type="button" className="mv-btn-accion" onClick={() => editar(m)}>Editar</button>
                                            <button type="button" className="mv-btn-borrar" onClick={() => setConfirmarBorrar(m.id)}>Eliminar</button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </section>
                </>
            )}
        </div>
    )
}