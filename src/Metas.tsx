import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './supabase'
import Anillo from './Anillo'

type Aporte = { id: string; importe: number; fecha: string }
type Meta = {
    id: string; nombre: string; objetivo: number; fecha_estimada: string | null
    imagen: string | null; aportaciones: Aporte[]
}
const campo = 'w-full rounded-xl border border-slate-700 bg-slate-900 p-2'
const boton = 'rounded-xl bg-emerald-600 px-4 py-2'
const archivos = () => supabase.storage.from('perfil')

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
    const [urls, setUrls] = useState<Record<string, string>>({})
    const [editando, setEditando] = useState<Meta | null>(null)
    const [mensaje, setMensaje] = useState('')
    const [guardando, setGuardando] = useState(false)

    async function cargar() {
        const { data, error } = await supabase.from('metas')
            .select('id, nombre, objetivo, fecha_estimada, imagen, aportaciones(id, importe, fecha)')
            .order('nombre')
        if (error) return setMensaje('No se pudieron cargar las metas.')
        setMetas(data)
        const rutas = data.flatMap(m => m.imagen ? [m.imagen] : [])
        if (!rutas.length) return
        const r = await archivos().createSignedUrls(rutas, 3600)
        const mapa: Record<string, string> = {}
        for (const x of r.data ?? []) {
            if (x.signedUrl) mapa[x.path ?? ''] = x.signedUrl
        }
        setUrls(mapa)
    }
    useEffect(() => { cargar() }, [])

    async function guardar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()
        const form = e.currentTarget
        const f = new FormData(form)
        const archivo = f.get('imagen') as File
        setGuardando(true)
        let imagen = editando?.imagen ?? null

        if (archivo.size) {
            const { data: u } = await supabase.auth.getUser()
            const ruta = `${u.user?.id}/meta-${Date.now()}.${archivo.type.split('/')[1]}`
            const { error } = await archivos().upload(ruta, archivo)
            if (error) {
                setGuardando(false)
                return setMensaje('No se pudo subir la imagen. Usa JPG, PNG o WebP de menos de 20 MB.')
            }
            imagen = ruta
        }

        const datos = {
            nombre: String(f.get('nombre')).trim(), objetivo: Number(f.get('objetivo')),
            fecha_estimada: f.get('fecha') || null, imagen,
        }
        const { error } = editando
            ? await supabase.from('metas').update(datos).eq('id', editando.id)
            : await supabase.from('metas').insert(datos)
        setGuardando(false)
        if (error) return setMensaje('No se pudo guardar la meta.')
        if (editando?.imagen && editando.imagen !== imagen) await archivos().remove([editando.imagen])
        form.reset()
        setEditando(null)
        setMensaje('Meta guardada.')
        cargar()
    }

    async function aportar(e: FormEvent<HTMLFormElement>, meta_id: string) {
        e.preventDefault()
        const form = e.currentTarget
        const importe = Number(new FormData(form).get('importe'))
        const { error } = await supabase.from('aportaciones').insert({ meta_id, importe })
        if (error) return setMensaje('No se pudo guardar el aporte.')
        form.reset()
        setMensaje('Aporte registrado.')
        cargar()
    }

    async function quitarAporte(id: string) {
        if (!window.confirm('¿Quitar este aporte?')) return
        const { error } = await supabase.from('aportaciones').delete().eq('id', id)
        if (error) return setMensaje('No se pudo quitar.')
        cargar()
    }

    async function eliminar(m: Meta) {
        if (!window.confirm(`¿Eliminar la meta "${m.nombre}" y sus aportes?`)) return
        const { error } = await supabase.from('metas').delete().eq('id', m.id)
        if (error) return setMensaje('No se pudo eliminar.')
        if (m.imagen) await archivos().remove([m.imagen])
        if (editando?.id === m.id) setEditando(null)
        cargar()
    }

    const ahorro = (m: Meta) =>
        m.aportaciones.reduce((s, a) => s + Math.round(Number(a.importe) * 100), 0) / 100
    const objetivoTotal = metas.reduce((s, m) => s + Number(m.objetivo), 0)
    const ahorroTotal = metas.reduce((s, m) => s + ahorro(m), 0)

    function plan(m: Meta) {
        const falta = Number(m.objetivo) - ahorro(m)
        if (falta <= 0) return '¡Lograda!'
        const dias = m.fecha_estimada
            ? Math.ceil((Date.parse(m.fecha_estimada) - Date.now()) / 86400000) : 0
        return dias > 0 ? `Ahorra Bs ${(falta / dias).toFixed(2)} por día`
            : `Faltan Bs ${falta.toFixed(2)}`
    }

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[28rem_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4">
                <form key={editando?.id ?? 'nueva'} onSubmit={guardar}
                    className="space-y-2 rounded-2xl bg-slate-800 p-4">
                    <h2 className="text-xl font-bold">{editando ? 'Editar meta' : 'Nueva meta'}</h2>
                    <input name="nombre" required defaultValue={editando?.nombre}
                        aria-label="Nombre" placeholder="¿Qué quieres comprar?" className={campo} />
                    <input name="objetivo" type="number" min="0.01" step="0.01" required
                        defaultValue={editando?.objetivo} aria-label="Importe objetivo"
                        placeholder="Cuánto cuesta (Bs)" className={campo} />
                    <label className="block">Fecha estimada
                        <input name="fecha" type="date" defaultValue={editando?.fecha_estimada ?? ''} className={campo} />
                    </label>
                    <label className="block">Imagen (opcional)
                        <input name="imagen" type="file" accept="image/jpeg,image/png,image/webp" className={campo} />
                    </label>
                    <button disabled={guardando} className={boton}>
                        {guardando ? 'Guardando…' : 'Guardar meta'}
                    </button>
                    {editando && <button type="button" onClick={() => setEditando(null)} className="px-4">Cancelar</button>}
                </form>

                {mensaje && <p role="status">{mensaje}</p>}

                {metas.map(m => {
                    const ahorrado = ahorro(m)
                    const pct = Math.min(100, (ahorrado / Number(m.objetivo)) * 100)
                    return (
                        <article key={m.id} className="space-y-2 overflow-hidden rounded-2xl bg-slate-800 p-4">
                            {m.imagen && urls[m.imagen] &&
                                <img src={urls[m.imagen]} alt={m.nombre} className="h-44 w-full rounded-xl object-cover" />}
                            <h3 className="text-lg font-bold">{m.nombre}</h3>
                            <p>Bs {ahorrado.toFixed(2)} de Bs {Number(m.objetivo).toFixed(2)} ({Math.floor(pct)} %)</p>
                            <div className="h-3 overflow-hidden rounded bg-slate-700">
                                <div className="h-full bg-[#8294BA]" style={{ width: `${pct}%` }} />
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
                                        <button onClick={() => quitarAporte(a.id)} className="text-rose-400">Quitar</button>
                                    </p>
                                ))}
                            </details>
                            <div className="flex gap-4">
                                <button onClick={() => { setEditando(m); window.scrollTo(0, 0) }} className="text-sky-400">Editar</button>
                                <button onClick={() => eliminar(m)} className="text-rose-400">Eliminar</button>
                            </div>
                        </article>
                    )
                })}
            </section>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                <Anillo titulo="Todas tus metas" pct={objetivoTotal ? (ahorroTotal / objetivoTotal) * 100 : 0}
                    detalle={`Bs ${ahorroTotal.toFixed(2)} de Bs ${objetivoTotal.toFixed(2)}`} />
                {metas.map(m => (
                    <Anillo key={m.id} titulo={m.nombre} detalle={plan(m)}
                        pct={(ahorro(m) / Number(m.objetivo)) * 100} />
                ))}
            </div>
        </div>
    )
}