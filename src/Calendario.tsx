import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Panel, { agrupar, total as sumar } from './Panel'

type Mov = {
    id: string; tipo: 'ingreso' | 'gasto'; importe: number; fecha: string
    descripcion: string | null; categorias: { nombre: string } | null
}

export default function Calendario() {
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const [mes, setMes] = useState(hoy.slice(0, 7))
    const [dia, setDia] = useState(hoy)
    const [movs, setMovs] = useState<Mov[]>([])
    const [error, setError] = useState(false)

    const [anio, numMes] = mes.split('-').map(Number)
    const total = new Date(Date.UTC(anio, numMes, 0)).getUTCDate()
    const huecos = (new Date(Date.UTC(anio, numMes - 1, 1)).getUTCDay() + 6) % 7
    const fechaDe = (d: number) => `${mes}-${String(d).padStart(2, '0')}`

    useEffect(() => {
        let vigente = true
        setMovs([])
        setError(false)
        supabase.from('movimientos')
            .select('id, tipo, importe, fecha, descripcion, categorias(nombre)')
            .gte('fecha', fechaDe(1)).lte('fecha', fechaDe(total))
            .then(({ data, error }) => {
                if (!vigente) return
                if (error) setError(true)
                else setMovs(data as unknown as Mov[])
            })
        return () => { vigente = false }
    }, [mes])

    function mover(paso: number) {
        const nuevo = new Date(Date.UTC(anio, numMes - 1 + paso, 1)).toISOString().slice(0, 7)
        setMes(nuevo)
        setDia(`${nuevo}-01`)
    }

    const delDia = movs.filter(m => m.fecha === dia)
    const suma = (tipo: Mov['tipo']) =>
        (delDia.filter(m => m.tipo === tipo)
            .reduce((s, m) => s + Math.round(Number(m.importe) * 100), 0) / 100).toFixed(2)

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4">
                <div className="rounded-2xl bg-slate-800 p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <button onClick={() => mover(-1)} aria-label="Mes anterior" className="px-3">‹</button>
                        <h2 className="font-bold">{mes}</h2>
                        <button onClick={() => mover(1)} aria-label="Mes siguiente" className="px-3">›</button>
                    </div>
                    <div className="grid grid-cols-7 gap-1 text-center">
                        {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => <span key={d} className="text-slate-400">{d}</span>)}
                        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
                        {Array.from({ length: total }, (_, i) => {
                            const f = fechaDe(i + 1)
                            return (
                                <button key={f} onClick={() => setDia(f)}
                                    className={`rounded-lg py-2 ${dia === f ? 'bg-slate-600' : 'bg-slate-900'}`}>
                                    {i + 1}
                                    <span className="flex h-2 justify-center gap-1">
                                        {movs.some(m => m.fecha === f && m.tipo === 'ingreso') &&
                                            <i className="h-2 w-2 rounded-full bg-emerald-400" />}
                                        {movs.some(m => m.fecha === f && m.tipo === 'gasto') &&
                                            <i className="h-2 w-2 rounded-full bg-rose-400" />}
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </div>

                <div className="rounded-2xl bg-slate-800 p-4">
                    <h3 className="font-bold">{dia}</h3>
                    {error && <p role="alert">No se pudo cargar el mes.</p>}
                    <p>Ingresos: Bs {suma('ingreso')} | Gastos: Bs {suma('gasto')}</p>
                    {delDia.map(m => (
                        <p key={m.id} className="flex justify-between gap-3 py-1">
                            <span>{m.categorias?.nombre} {m.descripcion}</span>
                            <span className={m.tipo === 'gasto' ? 'text-rose-400' : 'text-emerald-400'}>
                                Bs {Number(m.importe).toFixed(2)}
                            </span>
                        </p>
                    ))}
                </div>
            </section>
            <Panel titulo="Gastos del mes por categoría"
                porciones={agrupar(movs.filter(m => m.tipo === 'gasto'),
                    m => m.categorias?.nombre ?? 'Otros', m => Number(m.importe))}
                datos={[
                    ['Ingresos del mes', sumar(movs.filter(m => m.tipo === 'ingreso'), m => Number(m.importe))],
                    ['Gastos del mes', sumar(movs.filter(m => m.tipo === 'gasto'), m => Number(m.importe))],
                ]} />
        </div>
    )
}