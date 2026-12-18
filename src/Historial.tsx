import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from './supabase'
import Panel, { agrupar, total as sumar } from './Panel'
import './Historial.css'

// ─── ARTE DE LAS TARJETAS ─────────────────────────────────────────────
// Coloca tus imágenes en public/assets/anime/ con estos nombres (o ajusta las rutas aquí).
// Se asignan en orden a: Ingresos, Gastos, Balance, Movimientos, Filtros y Categorías.
// Las que no existan se omiten solas. Si hay menos de 6, se repiten en orden.
const ARTES = [
    '/assets/anime/historial-ingresos.webp',
    '/assets/anime/historial-gastos.webp',
    '/assets/anime/historial-balance.webp',
    '/assets/anime/historial-movimientos.webp',
    '/assets/anime/historial-filtros.webp',
    '/assets/anime/historial-categorias.webp',
]

// Encuadre de cada tarjeta (x y), para que el recorte varíe aunque se repita la imagen
const ENCUADRES = ['82% 22%', '60% 35%', '90% 30%', '70% 18%', '85% 25%', '55% 28%']

type Mov = {
    id: string; tipo: 'ingreso' | 'gasto'; importe: number; fecha: string
    descripcion: string | null; fuente: string | null; metodo_pago: string | null
    notas: string | null; tipo_ingreso: string | null; categorias: { nombre: string } | null
}
type Filtros = { desde: string; hasta: string; categoria: string; min: string; max: string }

const bs = (v: number) => `Bs ${v.toFixed(2)}`
const hoyBolivia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
const fechaCorta = (f: string) => f.split('-').reverse().join('/')
const restarDias = (f: string, n: number) => {
    const d = new Date(`${f}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() - n)
    return d.toISOString().slice(0, 10)
}

// Supabase entrega los datos por tandas: las pedimos hasta que no queden más
async function traerTodo() {
    const todo: Mov[] = []
    for (; ;) {
        const { data, error } = await supabase.from('movimientos')
            .select('id, tipo, importe, fecha, descripcion, fuente, metodo_pago, notas, tipo_ingreso, categorias(nombre)')
            .order('fecha', { ascending: false }).order('id')
            .range(todo.length, todo.length + 499)
        if (error) throw error
        if (data.length === 0) return todo
        todo.push(...(data as unknown as Mov[]))
    }
}

function celda(v: unknown) {
    let t = String(v ?? '')
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}` // evita que Excel lo ejecute como fórmula
    return `"${t.replace(/"/g, '""')}"`
}

function exportar(lista: Mov[], nombre: string) {
    const filas = [
        ['fecha', 'tipo', 'categoria', 'importe', 'descripcion', 'fuente', 'metodo_pago', 'notas', 'tipo_ingreso'],
        ...lista.map(m => [m.fecha, m.tipo, m.categorias?.nombre, m.importe,
        m.descripcion, m.fuente, m.metodo_pago, m.notas, m.tipo_ingreso]),
    ]
    const csv = '\uFEFF' + filas.map(f => f.map(celda).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `movimientos-${nombre}-${hoyBolivia()}.csv`
    a.click()
    URL.revokeObjectURL(url)
}

export default function Historial() {
    const [movs, setMovs] = useState<Mov[] | null>(null)
    const [error, setError] = useState(false)
    const [mostrar, setMostrar] = useState(100)
    const [artes, setArtes] = useState<string[]>([])
    const [f, setF] = useState<Filtros>(() => {
        const dia = sessionStorage.getItem('historial_dia') ?? ''
        return { desde: dia, hasta: dia, categoria: '', min: '', max: '' }
    })

    useEffect(() => { sessionStorage.removeItem('historial_dia') }, [])
    useEffect(() => { traerTodo().then(setMovs).catch(() => setError(true)) }, [])
    useEffect(() => { setMostrar(100) }, [f])

    // Comprueba qué imágenes existen de verdad (así nunca se ve una rota)
    useEffect(() => {
        let vigente = true
        Promise.all(ARTES.map(src => new Promise<string | null>(res => {
            const img = new Image()
            img.onload = () => res(src)
            img.onerror = () => res(null)
            img.src = src
        }))).then(r => { if (vigente) setArtes(r.filter((x): x is string => x !== null)) })
        return () => { vigente = false }
    }, [])

    const arte = (i: number): CSSProperties => artes.length
        ? ({ '--arte': `url("${artes[i % artes.length]}")`, '--pos': ENCUADRES[i % ENCUADRES.length] } as CSSProperties)
        : {}

    if (error) return <p role="alert">No se pudo cargar el historial.</p>
    if (!movs) return <p>Cargando…</p>

    const hoy = hoyBolivia()
    const inicioMes = `${hoy.slice(0, 7)}-01`
    const categorias = [...new Set(movs.map(m => m.categorias?.nombre ?? ''))].sort()
    const lista = movs.filter(m =>
        (!f.desde || m.fecha >= f.desde) && (!f.hasta || m.fecha <= f.hasta) &&
        (!f.categoria || m.categorias?.nombre === f.categoria) &&
        (!f.min || Number(m.importe) >= Number(f.min)) && (!f.max || Number(m.importe) <= Number(f.max)))

    const ingresos = lista.filter(m => m.tipo === 'ingreso')
    const gastos = lista.filter(m => m.tipo === 'gasto')
    const totalIng = sumar(ingresos, m => Number(m.importe))
    const totalGas = sumar(gastos, m => Number(m.importe))
    const balance = (Math.round(totalIng * 100) - Math.round(totalGas * 100)) / 100
    const mayorGasto = Math.max(0, ...gastos.map(m => Number(m.importe)))
    const hayFiltros = Object.values(f).some(Boolean)
    const poner = (c: Partial<Filtros>) => setF({ ...f, ...c })
    const campo = (k: keyof Filtros) => ({
        value: f[k],
        onChange: (e: { target: { value: string } }) => poner({ [k]: e.target.value }),
    })

    const detalle = (m: Mov) => [
        m.descripcion,
        m.tipo === 'gasto' ? m.metodo_pago : m.fuente,
        m.tipo_ingreso,
        m.notas,
    ].filter(Boolean).join(' · ')

    return (
        <div className="hs">
            <div className="hs-kpis">
                <article className="hs-card hs-conarte" style={arte(0)}>
                    <h3>Ingresos<em className="mv-feliz">(≧▽≦)</em></h3>
                    <strong>{bs(totalIng)}</strong>
                    <small>{ingresos.length} {ingresos.length === 1 ? 'registro' : 'registros'} · con los filtros actuales</small>
                </article>
                <article className="hs-card hs-conarte" style={arte(1)}>
                    <h3>Gastos<em className="mv-triste">(・_・;)</em></h3>
                    <strong>{bs(totalGas)}</strong>
                    <small>{gastos.length} {gastos.length === 1 ? 'registro' : 'registros'} · con los filtros actuales</small>
                </article>
                <article className="hs-card hs-conarte hs-oscura" style={arte(2)}>
                    <h3>Balance neto<em className={balance >= 0 ? 'mv-feliz' : 'mv-triste'}>{balance >= 0 ? '(^ω^)' : '(╥﹏╥)'}</em></h3>
                    <strong>{balance < 0 ? '− ' : ''}{bs(Math.abs(balance))}</strong>
                    <small>Ingresos menos gastos</small>
                </article>
                <article className="hs-card hs-conarte" style={arte(3)}>
                    <h3>Movimientos filtrados<em className="mv-feliz">(✧ω✧)</em></h3>
                    <strong>{lista.length}</strong>
                    <small>de {movs.length} en total</small>
                </article>
            </div>

            <div className="hs-izq">
                <section className="hs-card hs-conarte hs-banda" style={arte(4)}>
                    <div className="hs-cab">
                        <h2>履歴 · Historial</h2>
                        <small>Filtra y exporta tus movimientos</small>
                    </div>
                    <div className="hs-chips" role="group" aria-label="Fechas rápidas">
                        <button type="button" aria-pressed={f.desde === hoy && f.hasta === hoy}
                            onClick={() => poner({ desde: hoy, hasta: hoy })}>Hoy</button>
                        <button type="button" aria-pressed={f.desde === restarDias(hoy, 6) && f.hasta === hoy}
                            onClick={() => poner({ desde: restarDias(hoy, 6), hasta: hoy })}>7 días</button>
                        <button type="button" aria-pressed={f.desde === inicioMes && f.hasta === hoy}
                            onClick={() => poner({ desde: inicioMes, hasta: hoy })}>Este mes</button>
                        <button type="button" disabled={!hayFiltros}
                            onClick={() => setF({ desde: '', hasta: '', categoria: '', min: '', max: '' })}>Limpiar</button>
                    </div>
                    <div className="hs-campos">
                        <label>Desde<input type="date" {...campo('desde')} /></label>
                        <label>Hasta<input type="date" {...campo('hasta')} /></label>
                        <label>Mínimo (Bs)<input type="number" min="0" step="0.01" {...campo('min')} /></label>
                        <label>Máximo (Bs)<input type="number" min="0" step="0.01" {...campo('max')} /></label>
                        <label className="hs-ancho">Categoría
                            <select {...campo('categoria')}>
                                <option value="">Todas</option>
                                {categorias.map(c => <option key={c} value={c}>{c || 'Sin categoría'}</option>)}
                            </select>
                        </label>
                    </div>
                    <div className="hs-exportar">
                        <button type="button" className="hs-boton" onClick={() => exportar(movs, 'todos')}>
                            Descargar copia de todo
                        </button>
                        <button type="button" className="hs-secundario" disabled={!lista.length}
                            onClick={() => exportar(lista, 'filtrados')}>
                            Exportar filtrados ({lista.length})
                        </button>
                    </div>
                </section>

                <div className="hs-panel hs-banda" style={arte(5)}>
                    <Panel titulo="Gastos filtrados por categoría"
                        porciones={agrupar(gastos, m => m.categorias?.nombre ?? 'Otros', m => Number(m.importe))}
                        datos={[
                            ['Gasto promedio', gastos.length ? totalGas / gastos.length : 0],
                            ['Mayor gasto', mayorGasto],
                        ]} />
                </div>
            </div>

            <section className="hs-card hs-tabla">
                <h3>全て · Movimientos<span>{lista.length} {lista.length === 1 ? 'resultado' : 'resultados'}</span></h3>
                {!lista.length ? <p className="hs-vacio">(・ω・) No hay movimientos con estos filtros.</p> : (
                    <div className="hs-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Fecha</th>
                                    <th>Tipo</th>
                                    <th>Categoría</th>
                                    <th>Detalle</th>
                                    <th className="hs-num">Importe</th>
                                </tr>
                            </thead>
                            <tbody>
                                {lista.slice(0, mostrar).map(m => (
                                    <tr key={m.id}>
                                        <td>{fechaCorta(m.fecha)}</td>
                                        <td><span className={`hs-badge ${m.tipo}`}>{m.tipo === 'gasto' ? 'Gasto' : 'Ingreso'}</span></td>
                                        <td>{m.categorias?.nombre}</td>
                                        <td className="hs-detalle">{detalle(m)}</td>
                                        <td className={`hs-num ${m.tipo === 'gasto' ? 'mv-triste' : 'mv-feliz'}`}>
                                            {m.tipo === 'gasto' ? '−' : '+'} {bs(Number(m.importe))}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {lista.length > mostrar && (
                    <button type="button" className="hs-secundario hs-mas" onClick={() => setMostrar(mostrar + 100)}>
                        Ver más ({lista.length - mostrar} restantes)
                    </button>
                )}
            </section>
        </div>
    )
}