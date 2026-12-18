import { useEffect, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { supabase } from './supabase'
import './Prestamos.css'

type Tipo = 'preste' | 'me_prestaron'
type Pago = { id: string; importe: number; fecha: string }
type Prestamo = {
    id: string; tipo: Tipo; persona: string; importe: number; fecha: string
    vence: string | null; nota: string | null; afecta_saldo: boolean; pagos_prestamo: Pago[]
}
type Estado = 'pendiente' | 'saldado' | 'todos'

const centavos = (v: number) => Math.round(Number(v) * 100)
const bs = (v: number) => `Bs ${v.toFixed(2)}`
const pagado = (p: Prestamo) => p.pagos_prestamo.reduce((s, g) => s + centavos(g.importe), 0) / 100
const pendiente = (p: Prestamo) => Math.max(0, centavos(p.importe) - centavos(pagado(p))) / 100
const hoyBolivia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
const fechaCorta = (f: string) => f.split('-').reverse().join('/')
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const sumarDias = (f: string, n: number) => {
    const d = new Date(`${f}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
}

function SelectorFecha({ etiqueta, valor, onCambio, min, max, opcional }: {
    etiqueta: string; valor: string; onCambio: (f: string) => void
    min?: string; max?: string; opcional?: boolean
}) {
    const [abierto, setAbierto] = useState(false)
    const [mes, setMes] = useState((valor || hoyBolivia()).slice(0, 7))
    const [anio, num] = mes.split('-').map(Number)
    const huecos = (new Date(Date.UTC(anio, num - 1, 1)).getUTCDay() + 6) % 7
    const total = new Date(Date.UTC(anio, num, 0)).getUTCDate()
    const titulo = new Date(Date.UTC(anio, num - 1, 1))
        .toLocaleDateString('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    const mover = (p: number) =>
        setMes(new Date(Date.UTC(anio, num - 1 + p, 1)).toISOString().slice(0, 7))

    function alternar() {
        if (!abierto) setMes((valor || hoyBolivia()).slice(0, 7))
        setAbierto(!abierto)
    }
    function elegir(f: string) {
        onCambio(f)
        setAbierto(false)
    }

    return (
        <div className="pm-fecha"
            onKeyDown={e => { if (e.key === 'Escape' && abierto) { e.preventDefault(); setAbierto(false) } }}
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false) }}>
            <span className="pm-etiqueta">{etiqueta}</span>
            <button type="button" className="pm-campo" aria-expanded={abierto} aria-haspopup="dialog"
                onClick={alternar}>
                <span>{valor ? fechaCorta(valor) : 'Sin fecha'}</span>
                <CalendarDays size={18} />
            </button>
            {abierto && (
                <div className="pm-cal" role="dialog" aria-label={etiqueta}
                    onMouseDown={e => e.preventDefault()}>
                    <div className="pm-cal-cab">
                        <button type="button" onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
                        <b>{titulo}</b>
                        <button type="button" onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
                    </div>
                    <div className="pm-cal-grid">
                        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => <span key={d} className="pm-dia-nombre">{d}</span>)}
                        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
                        {Array.from({ length: total }, (_, i) => {
                            const f = `${mes}-${String(i + 1).padStart(2, '0')}`
                            const fuera = (!!min && f < min) || (!!max && f > max)
                            return (
                                <button key={f} type="button" disabled={fuera} aria-pressed={f === valor}
                                    data-hoy={f === hoyBolivia()} onClick={() => elegir(f)}>{i + 1}</button>
                            )
                        })}
                    </div>
                    <div className="pm-cal-pie">
                        {(!max || hoyBolivia() <= max) && (!min || hoyBolivia() >= min) &&
                            <button type="button" onClick={() => elegir(hoyBolivia())}>Hoy</button>}
                        {opcional && !!valor && <button type="button" onClick={() => elegir('')}>Quitar fecha</button>}
                    </div>
                </div>
            )}
        </div>
    )
}

export default function Prestamos() {
    const hoy = hoyBolivia()
    const [lista, setLista] = useState<Prestamo[]>([])
    const [cargado, setCargado] = useState(false)
    const [tipo, setTipo] = useState<Tipo>('preste')
    const [editando, setEditando] = useState<Prestamo | null>(null)
    const [persona, setPersona] = useState('')
    const [monto, setMonto] = useState('')
    const [fecha, setFecha] = useState(hoy)
    const [vence, setVence] = useState('')
    const [nota, setNota] = useState('')
    const [afecta, setAfecta] = useState(true)
    const [estado, setEstado] = useState<Estado>('pendiente')
    const [filtroPersona, setFiltroPersona] = useState('')
    const [pagos, setPagos] = useState<Record<string, string>>({})
    const [confirmar, setConfirmar] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [ocupado, setOcupado] = useState(false)

    async function cargar() {
        const { data, error } = await supabase.from('prestamos')
            .select('id, tipo, persona, importe, fecha, vence, nota, afecta_saldo, pagos_prestamo(id, importe, fecha)')
            .order('fecha', { ascending: false })
        setCargado(true)
        if (error) setMensaje('No se pudieron cargar los préstamos.')
        else setLista(data as Prestamo[])
    }
    useEffect(() => { cargar() }, [])

    useEffect(() => {
        if (!confirmar) return
        const t = window.setTimeout(() => setConfirmar(''), 4000)
        return () => clearTimeout(t)
    }, [confirmar])

    function limpiar() {
        setEditando(null); setPersona(''); setMonto(''); setFecha(hoy)
        setVence(''); setNota(''); setAfecta(true)
    }

    function cambiarTipo(t: Tipo) {
        setTipo(t); limpiar(); setFiltroPersona(''); setMensaje('')
    }

    function editar(p: Prestamo) {
        setTipo(p.tipo); setEditando(p); setPersona(p.persona); setMonto(String(p.importe))
        setFecha(p.fecha); setVence(p.vence ?? ''); setNota(p.nota ?? ''); setAfecta(p.afecta_saldo)
        setMensaje('')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function guardar(e: FormEvent) {
        e.preventDefault()
        if (!persona.trim()) return setMensaje('Escribe el nombre de la persona.')
        if (vence && vence < fecha) return setMensaje('La fecha límite no puede ser anterior al préstamo.')
        if (editando && centavos(Number(monto)) < centavos(pagado(editando))) {
            return setMensaje('El monto no puede ser menor que lo ya pagado.')
        }
        setOcupado(true)
        const datos = {
            tipo, persona: persona.trim(), importe: Number(monto), fecha,
            vence: vence || null, nota: nota.trim() || null, afecta_saldo: afecta,
        }
        const { error } = editando
            ? await supabase.from('prestamos').update(datos).eq('id', editando.id)
            : await supabase.from('prestamos').insert(datos)
        if (error) setMensaje('No se pudo guardar el préstamo.')
        else {
            limpiar()
            setMensaje('Préstamo guardado. (≧▽≦)')
            await cargar()
        }
        setOcupado(false)
    }

    async function pagar(e: FormEvent, p: Prestamo) {
        e.preventDefault()
        setOcupado(true)
        const { error } = await supabase.from('pagos_prestamo')
            .insert({ prestamo_id: p.id, importe: Number(pagos[p.id]) })
        if (error) setMensaje('No se pudo registrar el pago.')
        else {
            setPagos(a => ({ ...a, [p.id]: '' }))
            setMensaje('Pago registrado. (✧ω✧)')
            await cargar()
        }
        setOcupado(false)
    }

    async function borrar(tabla: 'prestamos' | 'pagos_prestamo', id: string) {
        const clave = `${tabla}:${id}`
        if (confirmar !== clave) return setConfirmar(clave)
        setConfirmar('')
        const { error } = await supabase.from(tabla).delete().eq('id', id)
        if (error) return setMensaje('No se pudo eliminar.')
        if (tabla === 'prestamos' && editando?.id === id) limpiar()
        setMensaje(tabla === 'prestamos' ? 'Préstamo eliminado.' : 'Pago quitado.')
        cargar()
    }

    // Resumen general
    const activos = lista.filter(p => pendiente(p) > 0)
    const resumen = (t: Tipo) => {
        const l = activos.filter(p => p.tipo === t)
        return {
            total: l.reduce((s, p) => s + centavos(pendiente(p)), 0) / 100,
            cuantos: l.length,
            personas: new Set(l.map(p => p.persona.trim().toLowerCase())).size,
        }
    }
    const cobrar = resumen('preste')
    const pagar_ = resumen('me_prestaron')
    const neto = (centavos(cobrar.total) - centavos(pagar_.total)) / 100
    const vencidos = activos.filter(p => p.vence && p.vence < hoy)
    const proximo = activos.filter(p => p.vence && p.vence >= hoy)
        .sort((a, b) => (a.vence ?? '').localeCompare(b.vence ?? ''))[0]

    // Vista del modo actual
    const delTipo = lista.filter(p => p.tipo === tipo)
    const personas = [...new Set(delTipo.map(p => p.persona.trim()))].sort((a, b) => a.localeCompare(b))
    const visibles = delTipo
        .filter(p => (estado === 'todos' || (estado === 'pendiente') === pendiente(p) > 0)
            && (!filtroPersona || p.persona.trim() === filtroPersona))
        .sort((a, b) =>
            Number(pendiente(b) > 0) - Number(pendiente(a) > 0)
            || (a.vence ?? '9999').localeCompare(b.vence ?? '9999')
            || b.fecha.localeCompare(a.fecha))
    const porPersona = personas
        .map(n => ({
            nombre: n,
            total: delTipo.filter(p => p.persona.trim() === n && pendiente(p) > 0)
                .reduce((s, p) => s + centavos(pendiente(p)), 0) / 100,
        }))
        .filter(x => x.total > 0).sort((a, b) => b.total - a.total)
    const totalTipo = porPersona.reduce((s, x) => s + centavos(x.total), 0) / 100
    const historial = delTipo
        .flatMap(p => p.pagos_prestamo.map(g => ({ ...g, persona: p.persona })))
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
    const quien = tipo === 'preste'

    return (
        <div className="pm">
            <div className="pm-kpis">
                <article className="pm-card">
                    <h3>Te deben<em className="mv-feliz">(≧▽≦)</em></h3>
                    <strong>{bs(cobrar.total)}</strong>
                    <small>{cobrar.cuantos} {cobrar.cuantos === 1 ? 'préstamo' : 'préstamos'} · {cobrar.personas} {cobrar.personas === 1 ? 'persona' : 'personas'}</small>
                </article>
                <article className="pm-card">
                    <h3>Debes<em className="mv-triste">(・_・;)</em></h3>
                    <strong>{bs(pagar_.total)}</strong>
                    <small>{pagar_.cuantos} {pagar_.cuantos === 1 ? 'deuda' : 'deudas'} · {pagar_.personas} {pagar_.personas === 1 ? 'persona' : 'personas'}</small>
                </article>
                <article className="pm-card pm-oscura">
                    <h3>Balance neto<em className={neto >= 0 ? 'mv-feliz' : 'mv-triste'}>{neto >= 0 ? '(^ω^)' : '(╥﹏╥)'}</em></h3>
                    <strong>{neto < 0 ? '− ' : ''}{bs(Math.abs(neto))}</strong>
                    <small>{neto > 0 ? 'A tu favor' : neto < 0 ? 'En tu contra' : 'Estás a mano'}</small>
                </article>
                <article className="pm-card">
                    <h3>Próximo vencimiento<em className={vencidos.length ? 'mv-triste' : 'mv-feliz'}>{vencidos.length ? '(>﹏<)' : '(✧ω✧)'}</em></h3>
                    <strong>{proximo ? proximo.persona : vencidos.length ? `${vencidos.length} vencido${vencidos.length > 1 ? 's' : ''}` : 'Sin fechas'}</strong>
                    <small>{[
                        proximo?.vence && `${fechaCorta(proximo.vence)} · en ${diasEntre(hoy, proximo.vence)} días`,
                        proximo && vencidos.length && `${vencidos.length} vencido${vencidos.length > 1 ? 's' : ''}`,
                        !proximo && !vencidos.length && 'Ningún préstamo con fecha límite',
                    ].filter(Boolean).join(' · ')}</small>
                </article>
            </div>

            <div className="pm-izq">
                <div className="pm-tabs" role="tablist">
                    {([['preste', 'Presté'], ['me_prestaron', 'Me prestaron']] as const).map(([t, n]) => (
                        <button key={t} type="button" role="tab" aria-selected={tipo === t}
                            onClick={() => cambiarTipo(t)}>{n}</button>
                    ))}
                </div>

                <form onSubmit={guardar} className="pm-card pm-form">
                    <h2>貸借 · {editando ? 'Editar préstamo' : 'Nuevo préstamo'}</h2>
                    <input required value={persona} onChange={e => setPersona(e.target.value)} list="pm-personas"
                        aria-label="Nombre" placeholder={quien ? '¿A quién le prestaste?' : '¿Quién te prestó?'} />
                    <datalist id="pm-personas">{personas.map(n => <option key={n} value={n} />)}</datalist>
                    <input type="number" min="0.01" step="0.01" required value={monto}
                        onChange={e => setMonto(e.target.value)} aria-label="Monto" placeholder="Monto (Bs)" />
                    <div className="pm-chips">
                        {[20, 50, 100, 200].map(v => (
                            <button key={v} type="button" aria-pressed={Number(monto) === v}
                                onClick={() => setMonto(String(v))}>Bs {v}</button>
                        ))}
                    </div>
                    <SelectorFecha etiqueta="Fecha del préstamo" valor={fecha} max={hoy}
                        onCambio={f => { setFecha(f); if (vence && vence < f) setVence('') }} />
                    <SelectorFecha etiqueta="Fecha límite (opcional)" valor={vence} min={fecha} opcional onCambio={setVence} />
                    <div className="pm-chips pm-chips-3">
                        {[7, 15, 30].map(n => (
                            <button key={n} type="button" aria-pressed={vence === sumarDias(fecha, n)}
                                onClick={() => setVence(sumarDias(fecha, n))}>+{n} días</button>
                        ))}
                    </div>
                    <input value={nota} onChange={e => setNota(e.target.value)} aria-label="Nota" placeholder="Nota (opcional)" />
                    <label className="pm-switch">
                        <input type="checkbox" checked={afecta} onChange={e => setAfecta(e.target.checked)} />
                        <span>Cambiar mi saldo<small>Desmárcalo si es un préstamo antiguo.</small></span>
                    </label>
                    <button disabled={ocupado} className="pm-boton">{ocupado ? 'Guardando…' : 'Guardar préstamo'}</button>
                    {editando && <button type="button" onClick={limpiar}>Cancelar edición</button>}
                </form>

                <article className="pm-card">
                    <h3>{quien ? '誰が · Quién te debe' : '誰に · A quién debes'}</h3>
                    {!porPersona.length && <p className="pm-vacio">(^ω^) Sin saldos pendientes</p>}
                    {porPersona.map(x => (
                        <div key={x.nombre} className="pm-persona">
                            <p><span>{x.nombre}</span><b>{bs(x.total)}</b></p>
                            <div className="pm-barra"><i style={{ width: `${totalTipo ? (x.total / totalTipo) * 100 : 0}%` }} /></div>
                        </div>
                    ))}
                </article>
            </div>

            <div className="pm-der">
                {mensaje && <p role="status" className="pm-aviso">{mensaje}</p>}

                <div className="pm-filtros">
                    <div className="pm-chips pm-chips-3">
                        {([['pendiente', 'Pendientes'], ['saldado', 'Saldados'], ['todos', 'Todos']] as const).map(([e, n]) => (
                            <button key={e} type="button" aria-pressed={estado === e} onClick={() => setEstado(e)}>{n}</button>
                        ))}
                    </div>
                    <select value={filtroPersona} onChange={e => setFiltroPersona(e.target.value)} aria-label="Filtrar por persona">
                        <option value="">Todas las personas</option>
                        {personas.map(n => <option key={n}>{n}</option>)}
                    </select>
                </div>

                {cargado && !visibles.length && (
                    <p className="pm-card pm-vacio">(・ω・) {delTipo.length ? 'No hay préstamos con este filtro.' : 'Todavía no hay préstamos. Registra el primero.'}</p>
                )}

                <div className="pm-lista">
                    {visibles.map(p => {
                        const falta = pendiente(p)
                        const pct = Math.min(100, (pagado(p) / Number(p.importe)) * 100)
                        const dias = p.vence ? diasEntre(hoy, p.vence) : null
                        const clave = falta <= 0 ? 'saldado' : dias === null ? 'sin' : dias < 0 ? 'vencido' : dias <= 7 ? 'pronto' : 'ok'
                        return (
                            <article key={p.id} className="pm-card pm-prestamo" data-estado={clave}>
                                <h3>{p.persona}<span>{falta <= 0 ? 'Saldado ✓' : bs(falta)}</span></h3>
                                <p><b>{bs(pagado(p))}</b> de {bs(Number(p.importe))} · {fechaCorta(p.fecha)}</p>
                                <div className="pm-barra"><i style={{ width: `${pct}%` }} /></div>
                                <small className="pm-venc">
                                    {falta <= 0 ? 'Sin deuda pendiente'
                                        : dias === null ? 'Sin fecha límite'
                                            : dias < 0 ? `Venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}`
                                                : dias === 0 ? 'Vence hoy' : `Vence en ${dias} ${dias === 1 ? 'día' : 'días'} (${fechaCorta(p.vence ?? '')})`}
                                </small>
                                {p.nota && <small>{p.nota}</small>}
                                {falta > 0 && (
                                    <>
                                        <div className="pm-chips">
                                            {[20, 50, 100].map(v => (
                                                <button key={v} type="button" disabled={v > falta} aria-pressed={Number(pagos[p.id]) === v}
                                                    onClick={() => setPagos(a => ({ ...a, [p.id]: String(v) }))}>Bs {v}</button>
                                            ))}
                                            <button type="button" aria-pressed={Number(pagos[p.id]) === falta}
                                                onClick={() => setPagos(a => ({ ...a, [p.id]: String(falta) }))}>Saldar</button>
                                        </div>
                                        <form onSubmit={e => pagar(e, p)} className="pm-pago">
                                            <input type="number" min="0.01" max={falta} step="0.01" required value={pagos[p.id] ?? ''}
                                                onChange={e => setPagos(a => ({ ...a, [p.id]: e.target.value }))}
                                                aria-label={`Abono de ${p.persona}`} placeholder="Abono (Bs)" />
                                            <button disabled={ocupado} className="pm-boton">Abonar</button>
                                        </form>
                                    </>
                                )}
                                <div className="pm-acciones">
                                    <button type="button" onClick={() => editar(p)}>Editar</button>
                                    <button type="button" className="pm-borrar" data-confirmar={confirmar === `prestamos:${p.id}`}
                                        onClick={() => borrar('prestamos', p.id)}>
                                        {confirmar === `prestamos:${p.id}` ? '¿Borrar préstamo y pagos?' : 'Eliminar'}
                                    </button>
                                </div>
                            </article>
                        )
                    })}
                </div>

                <article className="pm-card">
                    <h3>履歴 · Pagos recientes</h3>
                    <div className="pm-historial">
                        {!historial.length && <p className="pm-vacio">(・ω・) Aún no hay pagos registrados.</p>}
                        {historial.map(g => (
                            <div key={g.id} className="pm-fila">
                                <span><b>{g.persona}</b><small>{fechaCorta(g.fecha)}</small></span>
                                <strong className={quien ? 'mv-feliz' : 'mv-triste'}>{quien ? '+' : '−'} {bs(Number(g.importe))}</strong>
                                <button type="button" className="pm-borrar" data-confirmar={confirmar === `pagos_prestamo:${g.id}`}
                                    onClick={() => borrar('pagos_prestamo', g.id)}>
                                    {confirmar === `pagos_prestamo:${g.id}` ? '¿Confirmar?' : 'Quitar'}
                                </button>
                            </div>
                        ))}
                    </div>
                </article>
            </div>
        </div>
    )
}