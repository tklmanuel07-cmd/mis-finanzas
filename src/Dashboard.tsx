
import { useEffect, useState } from 'react'
import { Wallet, ArrowDownCircle, ArrowUpCircle, Scale, PiggyBank } from 'lucide-react'
import { supabase } from './supabase'
import { imagenes } from './imagenes'
import PresupuestoRestante from './PresupuestoRestante'
import IconoCategoria from './IconoCategoria'

type Resumen = {
    saldo: number
    ingresos_mes: number
    gastos_mes: number
    ingresos_ant: number
    gastos_ant: number
}

type Mov = {
    id: string
    tipo: 'ingreso' | 'gasto'
    importe: number
    fecha: string
    descripcion: string | null
    categorias: { nombre: string } | null
}

const bs = (v: number) => `Bs ${Number(v).toFixed(2)}`

function cambio(actual: number, anterior: number) {
    if (!Number(anterior)) return 'Sin datos del mes anterior'
    const p = ((actual - anterior) / anterior) * 100
    return `${p >= 0 ? '+' : ''}${p.toFixed(0)} % vs. mes anterior`
}

export default function Dashboard() {
    const [r, setR] = useState<Resumen | null>(null)
    const [movs, setMovs] = useState<Mov[]>([])
    const [error, setError] = useState(false)

    useEffect(() => {
        supabase.rpc('resumen').single().then(({ data, error }) => {
            if (error) setError(true)
            else setR(data as Resumen)
        })
        supabase.from('movimientos')
            .select('id, tipo, importe, fecha, descripcion, categorias(nombre)')
            .order('fecha', { ascending: false }).order('creado_en', { ascending: false })
            .limit(5)
            .then(({ data, error }) => {
                if (error) setError(true)
                else setMovs(data as unknown as Mov[])
            })
    }, [])

    if (error) return <p role="alert">No se pudo cargar el resumen.</p>
    if (!r) return <p>Cargando…</p>

    const balance = Number(r.ingresos_mes) - Number(r.gastos_mes)
    const ahorro = Number(r.ingresos_mes)
        ? `${Math.round((balance / Number(r.ingresos_mes)) * 100)} %` : 'Sin ingresos'

    const tarjetas = [
        {
            titulo: 'Ingresos del mes', valor: bs(r.ingresos_mes), Icono: ArrowDownCircle,
            nota: cambio(r.ingresos_mes, r.ingresos_ant)
        },
        {
            titulo: 'Gastos del mes', valor: bs(r.gastos_mes), Icono: ArrowUpCircle,
            nota: cambio(r.gastos_mes, r.gastos_ant)
        },
        { titulo: 'Balance mensual', valor: bs(balance), Icono: Scale, nota: 'Ingresos menos gastos' },
        { titulo: 'Porcentaje de ahorro', valor: ahorro, Icono: PiggyBank, nota: 'De tus ingresos del mes' },
    ]

    return (
        <section className="grid gap-4 xl:grid-cols-[1fr_300px]">
            <div className="min-w-0 space-y-4">
                <article className="relative mt-10 min-h-44 rounded-2xl bg-slate-800 p-6">
                    <div className="relative z-10 max-w-[60%] space-y-1">
                        <p className="flex items-center gap-2 text-slate-300"><Wallet size={18} />Saldo disponible</p>
                        <p className="text-3xl font-bold break-words">{bs(r.saldo)}</p>
                        <p className="text-slate-300">¡Bienvenido a Mis Finanzas!</p>
                    </div>
                    <img src={imagenes.dashboard} alt=""
                        onError={e => (e.currentTarget.style.display = 'none')}
                        className="pointer-events-none absolute bottom-0 right-2 h-[125%] max-w-[40%] object-contain object-bottom" />
                </article>

                <div className="grid grid-cols-2 gap-3">
                    {tarjetas.map(({ titulo, valor, nota, Icono }) => (
                        <article key={titulo} className="min-w-0 rounded-2xl bg-slate-800 p-4">
                            <Icono className="mb-2 text-[#8294BA]" />
                            <h2 className="text-sm text-slate-300">{titulo}</h2>
                            <p className="text-lg font-bold break-words">{valor}</p>
                            <p className="text-xs text-slate-400">{nota}</p>
                        </article>
                    ))}
                </div>
            </div>

            <div className="space-y-4 xl:mt-10">
                <PresupuestoRestante />

                <aside className="rounded-2xl bg-slate-800 p-4">
                    <h2 className="mb-2 font-bold">Actividad reciente</h2>
                    {movs.length === 0 && <p>Aún no hay movimientos.</p>}
                    {movs.map(m => (
                        <div key={m.id} className="mb-2 rounded-xl bg-slate-900 p-3">
                            <p className="font-semibold">
                                <IconoCategoria nombre={m.categorias?.nombre} />
                                {m.descripcion || m.categorias?.nombre}
                            </p>
                            <p className="flex justify-between gap-2 text-sm">
                                <span className="text-slate-400">{m.fecha}</span>
                                <span className={m.tipo === 'gasto' ? 'text-rose-400' : 'text-emerald-400'}>
                                    {m.tipo === 'gasto' ? '−' : '+'} {bs(m.importe)}
                                </span>
                            </p>
                        </div>
                    ))}
                </aside>
            </div>
        </section>
    )
}
