import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Graficos from './Graficos'
import PresupuestoRestante from './PresupuestoRestante'
import IconoCategoria from './IconoCategoria'
import './Dashboard.css'

type Resumen = { saldo: number; ingresos_mes: number; gastos_mes: number }
type Mov = {
    id: string; tipo: 'ingreso' | 'gasto'; importe: number; fecha: string
    categorias: { nombre: string } | null
}
type Dia = { fecha: string; tipo: string; total: number }
type Meta = { id: string; nombre: string; objetivo: number; aportaciones: { importe: number }[] }
const bs = (v: number) => `Bs ${Number(v).toFixed(2)}`

export default function Dashboard() {
    const [r, setR] = useState<Resumen | null>(null)
    const [movs, setMovs] = useState<Mov[]>([])
    const [dias, setDias] = useState<Dia[]>([])
    const [metas, setMetas] = useState<Meta[]>([])
    const [error, setError] = useState(false)
    const [nombre, setNombre] = useState('')
    const [enMetas, setEnMetas] = useState<number | null>(null)

    useEffect(() => {
        supabase.from('perfiles').select('nombre').maybeSingle()
            .then(({ data }) => setNombre(data?.nombre ?? ''))
        supabase.from('aportaciones').select('importe').then(({ data }) => {
            if (data) setEnMetas(data.reduce((s, a) => s + Math.round(Number(a.importe) * 100), 0) / 100)
        })
    }, [])

    useEffect(() => {
        Promise.all([
            supabase.rpc('resumen').single(),
            supabase.from('movimientos').select('id, tipo, importe, fecha, categorias(nombre)')
                .order('fecha', { ascending: false }).order('creado_en', { ascending: false }).limit(5),
            supabase.rpc('totales_diarios'),
            supabase.from('metas').select('id, nombre, objetivo, aportaciones(importe)').limit(4),
        ]).then(([a, b, c, d]) => {
            if (a.error || b.error || c.error || d.error) return setError(true)
            setR(a.data as Resumen)
            setMovs(b.data as unknown as Mov[])
            setDias(c.data as Dia[])
            setMetas(d.data)
        })
    }, [])

    if (error) return <p role="alert">No se pudo cargar el resumen.</p>
    if (!r) return <p>Cargando…</p>

    // Mini barras: últimos 14 días
    const serie = (tipo: string) => Array.from({ length: 14 }, (_, i) => {
        const f = new Date(Date.now() - (13 - i) * 86400000)
            .toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
        return dias.filter(d => d.fecha === f && d.tipo === tipo)
            .reduce((s, d) => s + Number(d.total), 0)
    })
    const barras = (v: number[]) => (
        <div className="db-barras" aria-hidden="true">
            {v.map((x, i) => <i key={i} style={{ height: `${8 + (x / Math.max(1, ...v)) * 92}%` }} />)}
        </div>
    )
    const balance = Number(r.ingresos_mes) - Number(r.gastos_mes)
    const ahorro = Number(r.ingresos_mes) ? Math.round((balance / r.ingresos_mes) * 100) : 0

    return (
        <section className="db">
            <header className="db-banner">
                <p>おかえりなさい</p>
                <h2>{nombre || 'Aquí está tu resumen'}</h2>
                <span>{new Date().toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            </header>

            <div className="db-kpis">
                <article className="db-card db-oscura">
                    <h3>Saldo disponible</h3>
                    <strong>{bs(r.saldo)}</strong>
                    <small>Balance del mes: {bs(balance)}</small>
                </article>
                <article className="db-card">
                    <h3>Ingresos del mes <em className="cara feliz">(≧▽≦)</em></h3>
                    <strong>{bs(r.ingresos_mes)}</strong>
                    {barras(serie('ingreso'))}
                </article>
                <article className="db-card">
                    <h3>Gastos del mes <em className="cara triste">(╥﹏╥)</em></h3>
                    <strong>{bs(r.gastos_mes)}</strong>
                    {barras(serie('gasto'))}
                </article>
                <article className="db-card">
                    <h3>Ahorro del mes</h3>
                    <strong>{ahorro} %</strong>
                    <div className="db-progreso"><i style={{ width: `${Math.max(0, Math.min(ahorro, 100))}%` }} /></div>
                </article>
                <article className="db-card">
                    <h3>Ahorrado en metas <em className="cara feliz">(✧ω✧)</em></h3>
                    <strong>{enMetas === null ? '…' : bs(enMetas)}</strong>
                    <small>Total apartado para tus metas</small>
                </article>
            </div>

            <div className="db-graf"><Graficos /></div>

            <div className="db-abajo">
                <article className="db-card">
                    <h3>Actividad reciente</h3>
                    {movs.length === 0 && <p>Aún no hay movimientos.</p>}
                    {movs.map(m => (
                        <p key={m.id} className="db-fila">
                            <span><IconoCategoria nombre={m.categorias?.nombre} />{m.categorias?.nombre}
                                <small> · {m.fecha}</small></span>
                            <b className={m.tipo === 'gasto' ? 'text-rose-400' : 'db-ingreso'}>
                                {m.tipo === 'gasto' ? '−' : '+'} {bs(m.importe)}
                            </b>
                        </p>
                    ))}
                </article>
                <PresupuestoRestante />
                <article className="db-card">
                    <h3>Tus metas</h3>
                    {metas.length === 0 && <p>Crea tu primera meta en Metas. (^ω^)</p>}
                    {metas.map(m => {
                        const pct = Math.min(100, m.aportaciones.reduce((s, a) => s + Number(a.importe), 0) / m.objetivo * 100)
                        return (
                            <div key={m.id}>
                                <p className="db-fila"><span>{m.nombre}</span><b>{Math.floor(pct)} %</b></p>
                                <div className="db-progreso"><i style={{ width: `${pct}%` }} /></div>
                            </div>
                        )
                    })}
                </article>
            </div>
        </section>
    )
}