import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './supabase'

type Aporte = { id: string; importe: number; fecha: string }
type Meta = {
    id: string
    nombre: string
    objetivo: number
    fecha_estimada: string | null
    aportaciones: Aporte[]
}

const campo = 'w-full rounded-lg border border-slate-700 bg-slate-900 p-2'
const boton = 'rounded-lg bg-emerald-600 px-4 py-2'

function estimar(m: Meta, ahorrado: number) {
    const falta = Number(m.objetivo) - ahorrado
    if (falta <= 0) return '¡Meta lograda!'
    if (!ahorrado) return 'Haz un aporte para calcular el tiempo.'
    const primero = Math.min(...m.aportaciones.map(a => Date.parse(a.fecha)))
    const dias = Math.max(30, (Date.now() - primero) / 86400000)
    return `A este ritmo, faltan unos ${Math.ceil(falta / (ahorrado / dias))} días.`
}

export default function Metas() {
    const [metas, setMetas] = useState<Meta[]>([])
    const [mensaje, setMensaje] = useState('')

    async function cargar() {
        const { data, error } = await supabase.from('metas')
            .select('id, nombre, objetivo, fecha_estimada, aportaciones(id, importe, fecha)')
            .order('nombre')
        if (error) setMensaje('No se pudieron cargar las metas.')
        else setMetas(data)
    }

    useEffect(() => { cargar() }, [])

    async function terminar(error: unknown, form?: HTMLFormElement) {
        if (error) return setMensaje('No se pudo guardar el cambio.')
        form?.reset()
        setMensaje('Listo.')
        await cargar()
    }

    async function crear(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()
        const form = e.currentTarget
        const f = new FormData(form)
        const { error } = await supabase.from('metas').insert({
            nombre: String(f.get('nombre')).trim(),
            objetivo: Number(f.get('objetivo')),
            fecha_estimada: f.get('fecha') || null,
        })
        terminar(error, form)
    }

    async function aportar(e: FormEvent<HTMLFormElement>, meta_id: string) {
        e.preventDefault()
        const form = e.currentTarget
        const importe = Number(new FormData(form).get('importe'))
        const { error } = await supabase.from('aportaciones').insert({ meta_id, importe })
        terminar(error, form)
    }

    async function borrar(tabla: 'metas' | 'aportaciones', id: string) {
        if (!window.confirm('¿Seguro que quieres eliminarlo?')) return
        const { error } = await supabase.from(tabla).delete().eq('id', id)
        terminar(error)
    }

    return (
        <section className="max-w-xl space-y-4">
            <form onSubmit={crear} className="space-y-2 rounded-2xl bg-slate-800 p-4">
                <h2 className="text-xl font-bold">Nueva meta</h2>
                <input name="nombre" required aria-label="Nombre" placeholder="¿Qué quieres comprar?" className={campo} />
                <input name="objetivo" type="number" min="0.01" step="0.01" required
                    aria-label="Importe objetivo" placeholder="Cuánto cuesta (Bs)" className={campo} />
                <input name="fecha" type="date" aria-label="Fecha estimada" className={campo} />
                <button className={boton}>Crear meta</button>
            </form>
            {mensaje && <p role="status">{mensaje}</p>}

            {metas.map(m => {
                const ahorrado = m.aportaciones.reduce((s, a) => s + Math.round(Number(a.importe) * 100), 0) / 100
                const pct = Math.min(100, (ahorrado / Number(m.objetivo)) * 100)
                return (
                    <article key={m.id} className="space-y-2 rounded-2xl bg-slate-800 p-4">
                        <h3 className="text-lg font-bold">{m.nombre}</h3>
                        <p>Bs {ahorrado.toFixed(2)} de Bs {Number(m.objetivo).toFixed(2)} ({Math.floor(pct)} %)</p>
                        <div className="h-3 overflow-hidden rounded bg-slate-700">
                            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-slate-300">{estimar(m, ahorrado)}
                            {m.fecha_estimada && ` Fecha prevista: ${m.fecha_estimada}.`}</p>
                        <form onSubmit={e => aportar(e, m.id)} className="flex gap-2">
                            <input name="importe" type="number" min="0.01" step="0.01" required
                                aria-label="Aporte en Bs" placeholder="Aporte (Bs)" className={campo} />
                            <button className={boton}>Aportar</button>
                        </form>
                        <details>
                            <summary>Historial de aportes</summary>
                            {m.aportaciones.map(a => (
                                <p key={a.id} className="flex justify-between">
                                    {a.fecha}: Bs {Number(a.importe).toFixed(2)}
                                    <button onClick={() => borrar('aportaciones', a.id)} className="text-rose-400">Quitar</button>
                                </p>
                            ))}
                        </details>
                        <button onClick={() => borrar('metas', m.id)} className="text-rose-400">Eliminar meta</button>
                    </article>
                )
            })}
        </section>
    )
}