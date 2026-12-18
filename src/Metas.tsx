import { useEffect, useState, type FormEvent } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'
import Anillo from './Anillo'
import './Metas.css'

type Aporte = { id: string; importe: number; fecha: string }
type Meta = {
    id: string; nombre: string; objetivo: number; fecha_estimada: string | null
    imagen: string | null; aportaciones: Aporte[]
}

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do']
const archivos = () => supabase.storage.from('perfil')
const bs = (v: number) => `Bs ${v.toFixed(2)}`
const centavos = (v: number) => Math.round(Number(v) * 100)
const ahorrado = (m: Meta) => m.aportaciones.reduce((s, a) => s + centavos(a.importe), 0) / 100
const falta = (m: Meta) => Math.max(0, centavos(m.objetivo) - centavos(ahorrado(m))) / 100
const avance = (m: Meta) => Math.min(100, (ahorrado(m) / Number(m.objetivo)) * 100)
const hoyBolivia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
const fechaCorta = (f: string) => f.split('-').reverse().join('/')
const diasHasta = (fecha: string) =>
    Math.round((Date.parse(fecha) - Date.parse(hoyBolivia())) / 86400000)

function ritmo(m: Meta) {
    if (!falta(m)) return '¡Meta lograda!'
    if (!m.aportaciones.length) return 'Haz tu primer aporte para calcular el ritmo.'
    const primero = Math.min(...m.aportaciones.map(a => Date.parse(a.fecha)))
    const dias = Math.max(30, (Date.parse(hoyBolivia()) - primero) / 86400000)
    return `A este ritmo faltan unos ${Math.ceil(falta(m) / (ahorrado(m) / dias))} días.`
}

function sumarMeses(meses: number) {
    const d = new Date(`${hoyBolivia()}T12:00:00Z`)
    const dia = d.getUTCDate()
    d.setUTCDate(1)
    d.setUTCMonth(d.getUTCMonth() + meses)
    const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
    d.setUTCDate(Math.min(dia, ultimo))
    return d.toISOString().slice(0, 10)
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

export default function Metas() {
    const [metas, setMetas] = useState<Meta[]>([])
    const [urls, setUrls] = useState<Record<string, string>>({})
    const [cargado, setCargado] = useState(false)
    const [editando, setEditando] = useState<Meta | null>(null)
    const [nombre, setNombre] = useState('')
    const [objetivo, setObjetivo] = useState('')
    const [fecha, setFecha] = useState('')
    const [calendarioAbierto, setCalendarioAbierto] = useState(false)
    const [vistaMes, setVistaMes] = useState(() => {
        const [y, m] = hoyBolivia().split('-').map(Number)
        return { anio: y, mes: m - 1 }
    })
    const [archivo, setArchivo] = useState<File | null>(null)
    const [previa, setPrevia] = useState('')
    const [montos, setMontos] = useState<Record<string, string>>({})
    const [filtro, setFiltro] = useState('')
    const [confirmar, setConfirmar] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [ocupado, setOcupado] = useState(false)

    const fechaHoy = hoyBolivia()

    async function cargar() {
        const { data, error } = await supabase.from('metas')
            .select('id, nombre, objetivo, fecha_estimada, imagen, aportaciones(id, importe, fecha)')
            .order('nombre')
        setCargado(true)
        if (error) return setMensaje('No se pudieron cargar las metas.')
        const lista = data as Meta[]
        setMetas(lista)
        const rutas = lista.flatMap(m => (m.imagen ? [m.imagen] : []))
        if (!rutas.length) return
        const r = await archivos().createSignedUrls(rutas, 3600)
        setUrls(Object.fromEntries((r.data ?? []).flatMap(x =>
            x.path && x.signedUrl ? [[x.path, x.signedUrl] as const] : [])))
    }
    useEffect(() => { cargar() }, [])

    useEffect(() => {
        if (!archivo) return setPrevia('')
        const url = URL.createObjectURL(archivo)
        setPrevia(url)
        return () => URL.revokeObjectURL(url)
    }, [archivo])

    // La confirmación de borrado se cancela sola
    useEffect(() => {
        if (!confirmar) return
        const t = window.setTimeout(() => setConfirmar(''), 4000)
        return () => clearTimeout(t)
    }, [confirmar])

    function sincronizarMes(isoFecha: string) {
        const base = isoFecha || fechaHoy
        const [y, m] = base.split('-').map(Number)
        if (y && m) setVistaMes({ anio: y, mes: m - 1 })
    }

    function limpiar() {
        setEditando(null); setNombre(''); setObjetivo(''); setFecha('')
        setCalendarioAbierto(false); sincronizarMes(fechaHoy); setArchivo(null)
    }

    function editar(m: Meta) {
        setEditando(m); setNombre(m.nombre); setObjetivo(String(m.objetivo))
        setFecha(m.fecha_estimada ?? ''); sincronizarMes(m.fecha_estimada ?? fechaHoy)
        setCalendarioAbierto(false); setArchivo(null); setMensaje('')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    function cambiarMes(delta: number) {
        setVistaMes(prev => {
            const d = new Date(Date.UTC(prev.anio, prev.mes + delta, 1))
            return { anio: d.getUTCFullYear(), mes: d.getUTCMonth() }
        })
    }

    function elegirImagen(f: File | undefined) {
        if (!f) return
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 20 * 1024 * 1024) {
            return setMensaje('Usa una imagen JPG, PNG o WebP de menos de 20 MB.')
        }
        setArchivo(f); setMensaje('')
    }

    async function guardar(e: FormEvent) {
        e.preventDefault()
        if (!nombre.trim()) return setMensaje('Escribe el nombre de la meta.')
        setOcupado(true)
        let imagen = editando?.imagen ?? null
        if (archivo) {
            const { data } = await supabase.auth.getUser()
            const ruta = `${data.user?.id}/meta-${Date.now()}.${archivo.type.split('/')[1]}`
            const { error } = await archivos().upload(ruta, archivo)
            if (error) {
                setOcupado(false)
                return setMensaje('No se pudo subir la imagen.')
            }
            imagen = ruta
        }
        const datos = {
            nombre: nombre.trim(), objetivo: Number(objetivo), fecha_estimada: fecha || null, imagen,
        }
        const { error } = editando
            ? await supabase.from('metas').update(datos).eq('id', editando.id)
            : await supabase.from('metas').insert(datos)
        if (error) {
            if (archivo && imagen) await archivos().remove([imagen])
            setOcupado(false)
            return setMensaje('No se pudo guardar la meta.')
        }
        if (editando?.imagen && editando.imagen !== imagen) await archivos().remove([editando.imagen])
        limpiar()
        setMensaje('Meta guardada. (≧▽≦)')
        await cargar()
        setOcupado(false)
    }

    async function aportar(e: FormEvent, meta_id: string) {
        e.preventDefault()
        setOcupado(true)
        const { error } = await supabase.from('aportaciones')
            .insert({ meta_id, importe: Number(montos[meta_id]) })
        if (error) setMensaje('No se pudo guardar el aporte.')
        else {
            setMontos(a => ({ ...a, [meta_id]: '' }))
            setMensaje('Aporte registrado. (✧ω✧)')
            await cargar()
        }
        setOcupado(false)
    }

    async function quitarAporte(id: string) {
        if (confirmar !== id) return setConfirmar(id)
        setConfirmar('')
        const { error } = await supabase.from('aportaciones').delete().eq('id', id)
        if (error) return setMensaje('No se pudo quitar el aporte.')
        setMensaje('Aporte quitado.')
        cargar()
    }

    async function eliminar(m: Meta) {
        if (confirmar !== m.id) return setConfirmar(m.id)
        setConfirmar('')
        const { error } = await supabase.from('metas').delete().eq('id', m.id)
        if (error) return setMensaje('No se pudo eliminar la meta.')
        if (m.imagen) await archivos().remove([m.imagen])
        if (editando?.id === m.id) limpiar()
        if (filtro === m.id) setFiltro('')
        setMensaje('Meta eliminada.')
        cargar()
    }

    // Resumen
    const totalObjetivo = metas.reduce((s, m) => s + centavos(m.objetivo), 0) / 100
    const totalAhorrado = metas.reduce((s, m) => s + centavos(ahorrado(m)), 0) / 100
    const totalFalta = metas.reduce((s, m) => s + centavos(falta(m)), 0) / 100
    const global = totalObjetivo ? Math.min(100, (totalAhorrado / totalObjetivo) * 100) : 0
    const pendientes = metas.filter(m => falta(m) > 0)
    const logradas = metas.length - pendientes.length
    const proxima = [...pendientes].sort((a, b) =>
        (a.fecha_estimada ?? '9999').localeCompare(b.fecha_estimada ?? '9999') || avance(b) - avance(a))[0]

    const historial = metas
        .flatMap(m => m.aportaciones.map(a => ({ ...a, meta: m.nombre, metaId: m.id })))
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
    const visibles = historial.filter(a => !filtro || a.metaId === filtro)

    const meses = Array.from({ length: 6 }, (_, i) => {
        const clave = sumarMeses(i - 5).slice(0, 7)
        return {
            mes: `${clave.slice(5)}/${clave.slice(2, 4)}`,
            total: historial.filter(a => a.fecha.startsWith(clave))
                .reduce((s, a) => s + centavos(a.importe), 0) / 100,
        }
    })

    const celdas = construirCeldasMes(vistaMes.anio, vistaMes.mes)
    const etiquetaMes = new Date(Date.UTC(vistaMes.anio, vistaMes.mes, 15))
        .toLocaleDateString('es-BO', { month: 'long', year: 'numeric', timeZone: 'UTC' })

    return (
        <div className="mt">
            <div className="mt-kpis">
                <article className="mt-card mt-oscura">
                    <h3>Total ahorrado<em className="mv-feliz">(≧▽≦)</em></h3>
                    <strong>{bs(totalAhorrado)}</strong>
                    <small>{Math.floor(global)} % de {bs(totalObjetivo)}</small>
                </article>
                <article className="mt-card">
                    <h3>Metas activas<em className="mv-feliz">(^ω^)</em></h3>
                    <strong>{pendientes.length}</strong>
                    <small>{logradas} {logradas === 1 ? 'lograda' : 'logradas'} de {metas.length}</small>
                </article>
                <article className="mt-card">
                    <h3>Falta por ahorrar<em className="mv-triste">(・_・;)</em></h3>
                    <strong>{bs(totalFalta)}</strong>
                    <small>Suma de las metas pendientes</small>
                </article>
                <article className="mt-card">
                    <h3>Próxima meta<em className="mv-feliz">(✧ω✧)</em></h3>
                    <strong>{proxima?.nombre ?? 'Ninguna'}</strong>
                    <small>{!proxima ? 'Crea una meta nueva'
                        : proxima.fecha_estimada ? `${fechaCorta(proxima.fecha_estimada)} · ${Math.floor(avance(proxima))} %`
                            : `Sin fecha · ${Math.floor(avance(proxima))} %`}</small>
                </article>
            </div>

            <div className="mt-col">
                <form onSubmit={guardar} className="mt-card mt-form">
                    <h2>目標 · {editando ? 'Editar meta' : 'Nueva meta'}</h2>
                    <input required value={nombre} onChange={e => setNombre(e.target.value)}
                        aria-label="Nombre" placeholder="¿Qué quieres comprar?" />
                    <input type="number" min="0.01" step="0.01" required value={objetivo}
                        onChange={e => setObjetivo(e.target.value)} aria-label="Importe objetivo"
                        placeholder="Cuánto cuesta (Bs)" />

                    <div className="mt-etiqueta">
                        <span>Fecha estimada (opcional)</span>
                        <div className="cal"
                            onKeyDown={e => {
                                if (e.key === 'Escape' && calendarioAbierto) { e.preventDefault(); setCalendarioAbierto(false) }
                            }}
                            onBlur={e => {
                                if (!e.currentTarget.contains(e.relatedTarget)) setCalendarioAbierto(false)
                            }}>
                            <button type="button" className="cal-boton" aria-label="Fecha estimada" aria-expanded={calendarioAbierto}
                                onClick={() => {
                                    sincronizarMes(fecha)
                                    setCalendarioAbierto(!calendarioAbierto)
                                }}>
                                <span><CalendarDays size={17} />{fecha ? fechaCorta(fecha) : 'Elige una fecha'}</span>
                                <ChevronDown size={18} />
                            </button>
                            {calendarioAbierto && (
                                <div className="cal-menu" role="dialog" aria-label="Elegir fecha estimada">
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
                                        {fecha && (
                                            <button type="button" className="cal-limpiar"
                                                onClick={() => { setFecha(''); setCalendarioAbierto(false) }}>
                                                Quitar fecha
                                            </button>
                                        )}
                                        <button type="button" onClick={() => {
                                            setFecha(fechaHoy); sincronizarMes(fechaHoy); setCalendarioAbierto(false)
                                        }}>Hoy</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mt-chips">
                        {([[1, '1 mes'], [3, '3 meses'], [6, '6 meses'], [12, '1 año']] as const).map(([n, t]) => (
                            <button key={n} type="button" aria-pressed={fecha === sumarMeses(n)}
                                onClick={() => {
                                    const nueva = sumarMeses(n)
                                    setFecha(nueva)
                                    sincronizarMes(nueva)
                                }}>{t}</button>
                        ))}
                    </div>

                    <label className="mt-imagen">
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-oculto"
                            onChange={e => { elegirImagen(e.target.files?.[0]); e.target.value = '' }} />
                        {previa || (editando?.imagen && urls[editando.imagen])
                            ? <img src={previa || urls[editando?.imagen ?? '']} alt="Vista previa" />
                            : <span>画像 · Elegir imagen (opcional)</span>}
                    </label>
                    {archivo && <button type="button" onClick={() => setArchivo(null)}>Quitar selección</button>}
                    <button disabled={ocupado} className="mt-boton">
                        {ocupado ? 'Guardando…' : 'Guardar meta'}
                    </button>
                    {editando && <button type="button" onClick={limpiar}>Cancelar edición</button>}
                </form>

                {mensaje && <p role="status" className="mt-aviso">{mensaje}</p>}

                {metas.map(m => (
                    <article key={m.id} className="mt-card mt-meta">
                        {m.imagen && urls[m.imagen] && <img src={urls[m.imagen]} alt={m.nombre} />}
                        <h3>{m.nombre}<span>{Math.floor(avance(m))} %</span></h3>
                        <p><b>{bs(ahorrado(m))}</b> de {bs(Number(m.objetivo))}</p>
                        <div className="mt-barra"><i style={{ width: `${avance(m)}%` }} /></div>
                        <small>{ritmo(m)}
                            {m.fecha_estimada && ` Fecha prevista: ${fechaCorta(m.fecha_estimada)}.`}</small>
                        {falta(m) > 0 && (
                            <>
                                <div className="mt-chips">
                                    {[10, 20, 50, 100].map(v => (
                                        <button key={v} type="button" aria-pressed={Number(montos[m.id]) === v}
                                            onClick={() => setMontos(a => ({ ...a, [m.id]: String(v) }))}>Bs {v}</button>
                                    ))}
                                </div>
                                <form onSubmit={e => aportar(e, m.id)} className="mt-aporte">
                                    <input type="number" min="0.01" step="0.01" required value={montos[m.id] ?? ''}
                                        onChange={e => setMontos(a => ({ ...a, [m.id]: e.target.value }))}
                                        aria-label={`Aporte para ${m.nombre}`} placeholder="Aporte (Bs)" />
                                    <button disabled={ocupado} className="mt-boton">Aportar</button>
                                </form>
                            </>
                        )}
                        <div className="mt-acciones">
                            <button type="button" onClick={() => editar(m)}>Editar</button>
                            <button type="button" className="mt-borrar" data-confirmar={confirmar === m.id}
                                onClick={() => eliminar(m)}>
                                {confirmar === m.id ? '¿Borrar meta y aportes?' : 'Eliminar'}
                            </button>
                        </div>
                    </article>
                ))}
            </div>

            <div className="mt-col">
                {cargado && !metas.length && (
                    <p className="mt-card mt-vacio">(^ω^) Crea tu primera meta para ver tu plan de ahorro.</p>
                )}
                <div className="mt-anillos">
                    <Anillo titulo="Todas tus metas" pct={global}
                        detalle={`${bs(totalAhorrado)} de ${bs(totalObjetivo)}`} />
                    {metas.map(m => (
                        <Anillo key={m.id} titulo={m.nombre} pct={avance(m)}
                            detalle={falta(m) ? `Faltan ${bs(falta(m))}` : '¡Lograda!'} />
                    ))}
                </div>

                <div className="mt-doble">
                    <article className="mt-card">
                        <h3>積立 · Aportes de 6 meses</h3>
                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={meses}>
                                <XAxis dataKey="mes" />
                                <YAxis width={45} />
                                <Tooltip formatter={v => bs(Number(v))} />
                                <Bar dataKey="total" name="Aportado" fill="#e3364a" radius={[8, 8, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </article>

                    <article className="mt-card">
                        <h3>計画 · Plan de ahorro</h3>
                        {!pendientes.length && <p className="mt-vacio">No hay metas pendientes.</p>}
                        {pendientes.map(m => {
                            const dias = m.fecha_estimada ? diasHasta(m.fecha_estimada) : null
                            const cuota = (periodo: number) =>
                                bs(Math.min(falta(m), falta(m) / Math.max(1, dias ?? 1) * periodo))
                            return (
                                <div key={m.id} className="mt-plan">
                                    <b>{m.nombre}</b>
                                    {dias === null ? <small>Añade una fecha estimada para calcular el plan.</small>
                                        : dias <= 0 ? <small className="mv-triste">La fecha ya llegó. Edita la fecha.</small>
                                            : (
                                                <dl>
                                                    <div><dt>Al día</dt><dd>{cuota(1)}</dd></div>
                                                    <div><dt>Semana</dt><dd>{cuota(7)}</dd></div>
                                                    <div><dt>Mes</dt><dd>{cuota(30)}</dd></div>
                                                </dl>
                                            )}
                                </div>
                            )
                        })}
                    </article>
                </div>

                <article className="mt-card">
                    <h3>履歴 · Aportes recientes</h3>
                    <select value={filtro} onChange={e => setFiltro(e.target.value)} aria-label="Filtrar por meta">
                        <option value="">Todas las metas</option>
                        {metas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                    </select>
                    <div className="mt-historial">
                        {!visibles.length && <p className="mt-vacio">(・ω・) Aún no hay aportes.</p>}
                        {visibles.map(a => (
                            <div key={a.id} className="mt-fila">
                                <span><b>{a.meta}</b><small>{fechaCorta(a.fecha)}</small></span>
                                <strong className="mv-feliz">+ {bs(Number(a.importe))}</strong>
                                <button type="button" className="mt-borrar" data-confirmar={confirmar === a.id}
                                    onClick={() => quitarAporte(a.id)}>
                                    {confirmar === a.id ? '¿Confirmar?' : 'Quitar'}
                                </button>
                            </div>
                        ))}
                    </div>
                </article>
            </div>
        </div>
    )
}