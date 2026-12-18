import { useEffect, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PieChart, Pie, Tooltip, BarChart, Bar, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { supabase } from './supabase'
import IconoCategoria from './IconoCategoria'
import './Calendario.css'

// Para cambiar la imagen del encabezado: cambia esta ruta (archivo dentro de /public)
// o pasa la prop `imagen` al componente. Si falla la carga, se muestra un degradado.
const IMAGEN_CALENDARIO = '/assets/anime/login.webp'

type Mov = {
    id: string; tipo: 'ingreso' | 'gasto'; importe: number; fecha: string
    descripcion: string | null; metodo_pago: string | null; fuente: string | null
    creado_en: string; categorias: { nombre: string } | null
}
type Dia = { i: number; g: number }

const colores = ['#e3364a', '#f09bb0', '#23232a', '#8a8f9c', '#f7c6d0', '#b8456b']
const centavos = (v: number) => Math.round(Number(v) * 100)
const bs = (v: number) => `Bs ${v.toFixed(2)}`
const hoyBolivia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
const fechaCorta = (f: string) => f.split('-').reverse().join('/')
const suma = (l: Mov[]) => l.reduce((s, m) => s + centavos(m.importe), 0) / 100

export default function Calendario({ imagen = IMAGEN_CALENDARIO }: { imagen?: string }) {
    const hoy = hoyBolivia()
    const [mes, setMes] = useState(hoy.slice(0, 7))
    const [dia, setDia] = useState(hoy)
    const [movs, setMovs] = useState<Mov[]>([])
    const [error, setError] = useState(false)
    const [imgOk, setImgOk] = useState(true)
    const [diario, setDiario] = useState<{ limite?: number; gastado: number } | null>(null)

    const [anio, num] = mes.split('-').map(Number)
    const total = new Date(Date.UTC(anio, num, 0)).getUTCDate()
    const huecos = (new Date(Date.UTC(anio, num - 1, 1)).getUTCDay() + 6) % 7
    const fechaDe = (d: number) => `${mes}-${String(d).padStart(2, '0')}`
    const titulo = new Date(Date.UTC(anio, num - 1, 1))
        .toLocaleDateString('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })

    useEffect(() => {
        let vigente = true
        setError(false)
        supabase.from('movimientos')
            .select('id, tipo, importe, fecha, descripcion, metodo_pago, fuente, creado_en, categorias(nombre)')
            .gte('fecha', `${mes}-01`).lte('fecha', `${mes}-${String(total).padStart(2, '0')}`)
            .order('creado_en')
            .then(({ data, error }) => {
                if (!vigente) return
                if (error) { setError(true); setMovs([]) } else setMovs(data as unknown as Mov[])
            })
        return () => { vigente = false }
    }, [mes, total])

    useEffect(() => {
        Promise.all([
            supabase.from('presupuestos').select('limite').eq('periodo', 'diario').maybeSingle(),
            supabase.from('movimientos').select('importe').eq('tipo', 'gasto').eq('fecha', hoy),
        ]).then(([p, g]) => {
            if (p.error || g.error) return
            setDiario({
                limite: p.data ? Number(p.data.limite) : undefined,
                gastado: g.data.reduce((s, m) => s + centavos(m.importe), 0) / 100,
            })
        })
    }, [hoy])

    function ir(paso: number) {
        const nuevo = new Date(Date.UTC(anio, num - 1 + paso, 1)).toISOString().slice(0, 7)
        setMes(nuevo)
        setDia(nuevo === hoy.slice(0, 7) ? hoy : `${nuevo}-01`)
    }
    function irHoy() { setMes(hoy.slice(0, 7)); setDia(hoy) }
    function verEnHistorial() {
        sessionStorage.setItem('historial_dia', dia)
        window.dispatchEvent(new CustomEvent('ir-a', { detail: 'historial' }))
    }

    // Totales por día
    const porDia: Record<string, Dia> = {}
    movs.forEach(m => {
        const d = (porDia[m.fecha] ??= { i: 0, g: 0 })
        if (m.tipo === 'ingreso') d.i += centavos(m.importe); else d.g += centavos(m.importe)
    })
    const mayorGasto = Math.max(1, ...Object.values(porDia).map(d => d.g))

    const gastos = movs.filter(m => m.tipo === 'gasto')
    const ingresos = suma(movs.filter(m => m.tipo === 'ingreso'))
    const gastado = suma(gastos)
    const balance = (centavos(ingresos) - centavos(gastado)) / 100

    const categorias = [...new Set(gastos.map(m => m.categorias?.nombre ?? 'Otros'))]
        .map(name => ({ name, value: suma(gastos.filter(m => (m.categorias?.nombre ?? 'Otros') === name)) }))
        .sort((a, b) => b.value - a.value)
        .map((c, i) => ({ ...c, fill: colores[i % colores.length], pct: gastado ? Math.round(c.value / gastado * 100) : 0 }))
    const diario30 = Array.from({ length: total }, (_, i) => ({
        dia: String(i + 1), total: (porDia[fechaDe(i + 1)]?.g ?? 0) / 100,
    }))
    const caros = Object.entries(porDia).filter(([, d]) => d.g > 0)
        .sort((a, b) => b[1].g - a[1].g).slice(0, 5)

    const delDia = movs.filter(m => m.fecha === dia)
    const ingDia = suma(delDia.filter(m => m.tipo === 'ingreso'))
    const gasDia = suma(delDia.filter(m => m.tipo === 'gasto'))
    const nombreDia = new Date(`${dia}T12:00:00Z`)
        .toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    const hora = (iso: string) => new Date(iso)
        .toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/La_Paz' })

    const pct = diario?.limite ? (diario.gastado / diario.limite) * 100 : 0
    const estado = !diario?.limite ? 'sin' : pct > 100 ? 'excedido' : pct >= 80 ? 'alerta' : 'ok'
    const textoEstado = {
        sin: 'Sin límite diario definido', ok: 'Dentro del margen',
        alerta: 'En alerta', excedido: 'Excedido'
    }[estado]

    return (
        <div className="cl">
            <div className="cl-kpis">
                <article className="cl-card cl-oscura">
                    <h3>Balance del mes<em className={balance >= 0 ? 'mv-feliz' : 'mv-triste'}>{balance >= 0 ? '(^ω^)' : '(╥﹏╥)'}</em></h3>
                    <strong>{balance < 0 ? '− ' : ''}{bs(Math.abs(balance))}</strong>
                    <small>Ingresos menos gastos</small>
                </article>
                <article className="cl-card">
                    <h3>Ingresos del mes<em className="mv-feliz">(≧▽≦)</em></h3>
                    <strong>{bs(ingresos)}</strong>
                    <small>{movs.filter(m => m.tipo === 'ingreso').length} registros</small>
                </article>
                <article className="cl-card">
                    <h3>Gastos del mes<em className="mv-triste">(・_・;)</em></h3>
                    <strong>{bs(gastado)}</strong>
                    <small>{gastos.length} registros</small>
                </article>
                <article className="cl-card" data-estado={estado}>
                    <h3>Presupuesto de hoy<em className={estado === 'alerta' || estado === 'excedido' ? 'mv-triste' : 'mv-feliz'}>
                        {estado === 'alerta' || estado === 'excedido' ? '(>﹏<)' : '(✧ω✧)'}</em></h3>
                    <strong>{diario ? bs(diario.gastado) : '…'}</strong>
                    <div className="cl-barra"><i style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                    <small className="cl-estado">{textoEstado}{diario?.limite ? ` · ${Math.floor(pct)} % de ${bs(diario.limite)}` : ''}</small>
                </article>
            </div>

            <div className="cl-izq">
                <article className="cl-card cl-calendario">
                    <header className="cl-cab">
                        <div className="cl-fondo" aria-hidden="true">
                            {imgOk && <img src={imagen} alt="" onError={() => setImgOk(false)} />}
                        </div>
                        <div className="cl-controles">
                            <button type="button" onClick={() => ir(-1)} aria-label="Mes anterior"><ChevronLeft size={20} /></button>
                            <h2>{titulo}</h2>
                            <button type="button" onClick={() => ir(1)} aria-label="Mes siguiente"><ChevronRight size={20} /></button>
                            <button type="button" className="cl-hoy" onClick={irHoy}>Hoy</button>
                        </div>
                    </header>

                    <div className="cl-cuerpo">
                        {error && <p role="alert">No se pudo cargar el mes.</p>}
                        <div className="cl-grid">
                            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => <span key={d} className="cl-semana">{d}</span>)}
                            {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
                            {Array.from({ length: total }, (_, i) => {
                                const f = fechaDe(i + 1)
                                const d = porDia[f]
                                return (
                                    <button key={f} type="button" className="cl-dia" aria-pressed={dia === f}
                                        data-hoy={f === hoy} onClick={() => setDia(f)}
                                        style={{ '--i': d ? d.g / mayorGasto : 0 } as CSSProperties}
                                        aria-label={`${fechaCorta(f)}${d ? `: ingresos ${bs(d.i / 100)}, gastos ${bs(d.g / 100)}` : ''}`}>
                                        <span>{i + 1}</span>
                                        <span className="cl-puntos">
                                            {!!d?.i && <i className="cl-ing" />}{!!d?.g && <i className="cl-gas" />}
                                        </span>
                                        {!!d?.g && <small className="cl-monto">−{Math.round(d.g / 100)}</small>}
                                    </button>
                                )
                            })}
                        </div>
                        <p className="cl-leyenda"><i className="cl-ing" /> Ingresos <i className="cl-gas" /> Gastos · el tono rosado marca los días de más gasto</p>
                    </div>
                </article>

                <article className="cl-card">
                    <h3>{nombreDia}</h3>
                    <div className="cl-totales">
                        <span>Ingresos<b className="mv-feliz">{bs(ingDia)}</b></span>
                        <span>Gastos<b className="mv-triste">{bs(gasDia)}</b></span>
                        <span>Neto<b>{bs((centavos(ingDia) - centavos(gasDia)) / 100)}</b></span>
                    </div>
                    {!delDia.length && <p className="cl-vacio">(・ω・) Sin movimientos este día</p>}
                    {delDia.map(m => (
                        <div key={m.id} className="cl-fila">
                            <IconoCategoria nombre={m.categorias?.nombre} />
                            <div>
                                <b>{m.categorias?.nombre ?? 'Sin categoría'}</b>
                                <small>{[m.descripcion, m.tipo === 'gasto' ? m.metodo_pago : m.fuente, `registrado ${hora(m.creado_en)}`]
                                    .filter(Boolean).join(' · ')}</small>
                            </div>
                            <strong className={m.tipo === 'gasto' ? 'mv-triste' : 'mv-feliz'}>
                                {m.tipo === 'gasto' ? '−' : '+'} {bs(Number(m.importe))}
                            </strong>
                        </div>
                    ))}
                    <button type="button" className="cl-boton" onClick={verEnHistorial}>Ver este día en Historial</button>
                </article>
            </div>

            <div className="cl-der">
                <article className="cl-card">
                    <h3>分類 · Gastos del mes por categoría</h3>
                    {!categorias.length ? <p className="cl-vacio">(・ω・) Sin gastos este mes</p> : (
                        <div className="cl-dona">
                            <ResponsiveContainer width="100%" height={210}>
                                <PieChart>
                                    <Pie data={categorias} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="90%" />
                                    <Tooltip formatter={v => bs(Number(v))} />
                                </PieChart>
                            </ResponsiveContainer>
                            <ul>
                                {categorias.map(c => (
                                    <li key={c.name}><i style={{ background: c.fill }} />
                                        <span>{c.name}<small>{bs(c.value)}</small></span><b>{c.pct} %</b></li>
                                ))}
                            </ul>
                        </div>
                    )}
                </article>

                <article className="cl-card">
                    <h3>日別 · Gasto por día</h3>
                    <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={diario30}>
                            <XAxis dataKey="dia" interval={2} />
                            <YAxis width={40} />
                            <Tooltip formatter={v => bs(Number(v))} labelFormatter={l => `Día ${l}`} />
                            <Bar dataKey="total" name="Gastado" fill="#e3364a" radius={[6, 6, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </article>

                <article className="cl-card">
                    <h3>高 · Días de más gasto</h3>
                    {!caros.length && <p className="cl-vacio">(^ω^) Aún no hay gastos este mes</p>}
                    {caros.map(([f, d]) => (
                        <button key={f} type="button" className="cl-caro" onClick={() => setDia(f)}>
                            <span>{fechaCorta(f)}</span>
                            <div className="cl-barra"><i style={{ width: `${(d.g / caros[0][1].g) * 100}%` }} /></div>
                            <b>{bs(d.g / 100)}</b>
                        </button>
                    ))}
                </article>
            </div>
        </div>
    )
}