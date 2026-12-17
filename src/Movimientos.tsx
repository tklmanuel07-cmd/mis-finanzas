import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './supabase'
import IconoCategoria from './IconoCategoria'
import PanelMovimientos from './PanelMovimientos'

type Categoria = { id: string; nombre: string }

type Movimiento = {
    id: string
    importe: number
    fecha: string
    categoria_id: string
    descripcion: string | null
    fuente: string | null
    metodo_pago: string | null
    notas: string | null
    tipo_ingreso: string | null
    categorias: { nombre: string } | null
}

const hoy = () =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })

export default function Movimientos({ tipo, soloFormulario, onGuardado }: {
    tipo: 'ingreso' | 'gasto'
    soloFormulario?: boolean
    onGuardado?: () => void
}) {
    const columna = tipo === 'gasto' ? 'metodo_pago' : 'fuente'

    const [categorias, setCategorias] = useState<Categoria[]>([])
    const [lista, setLista] = useState<Movimiento[]>([])
    const [editando, setEditando] = useState<string | null>(null)
    const [importe, setImporte] = useState('')
    const [categoria, setCategoria] = useState('')
    const [fecha, setFecha] = useState(hoy())
    const [extra, setExtra] = useState('')
    const [descripcion, setDescripcion] = useState('')
    const [mensaje, setMensaje] = useState('')
    const [guardando, setGuardando] = useState(false)

    const [notas, setNotas] = useState('')
    const [clase, setClase] = useState('')

    async function cargar() {
        const { data, error } = await supabase
            .from('movimientos')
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

    function limpiar() {
        setEditando(null)
        setImporte('')
        setCategoria('')
        setFecha(hoy())
        setExtra('')
        setDescripcion('')
        setNotas('')
        setClase('')
    }

    async function guardar(e: FormEvent) {
        e.preventDefault()
        setGuardando(true)

        const datos = {
            tipo,
            categoria_id: categoria,
            importe: Number(importe),
            fecha,
            descripcion: descripcion.trim() || null,
            [columna]: extra.trim() || null,
            notas: notas.trim() || null,
            tipo_ingreso: tipo === 'ingreso' ? clase || null : null,
        }

        const { error } = editando
            ? await supabase.from('movimientos').update(datos).eq('id', editando)
            : await supabase.from('movimientos').insert(datos)

        setGuardando(false)

        if (error) return setMensaje('No se pudo guardar.')

        limpiar()
        setMensaje('Guardado.')
        cargar()
        onGuardado?.()
    }

    function editar(m: Movimiento) {
        setEditando(m.id)
        setImporte(String(m.importe))
        setCategoria(m.categoria_id)
        setFecha(m.fecha)
        setExtra(m[columna] ?? '')
        setDescripcion(m.descripcion ?? '')
        setNotas(m.notas ?? '')
        setClase(m.tipo_ingreso ?? '')
        setMensaje('')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function eliminar(m: Movimiento) {
        if (!window.confirm(`¿Eliminar Bs ${m.importe} del ${m.fecha}?`)) return

        const { error } = await supabase.from('movimientos').delete().eq('id', m.id)

        if (error) return setMensaje('No se pudo eliminar.')

        if (editando === m.id) limpiar()

        setMensaje('Eliminado.')
        cargar()
        onGuardado?.()
    }

    const campo = 'w-full rounded-lg bg-slate-900 border border-slate-700 p-3'

    return (
        <div className={soloFormulario ? '' : 'grid items-start gap-4 xl:grid-cols-[28rem_minmax(0,1fr)]'}>
            <section className="min-w-0 space-y-4">
                <form onSubmit={guardar} className="space-y-3 rounded-2xl bg-slate-800 p-4">
                    <h2 className="text-xl font-bold">
                        {editando ? 'Editar' : 'Nuevo'} {tipo}
                    </h2>

                    <input
                        className={campo}
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        aria-label="Importe en Bs"
                        placeholder="Importe (Bs)"
                        value={importe}
                        onChange={e => setImporte(e.target.value)}
                    />

                    <select
                        className={campo}
                        required
                        aria-label="Categoría"
                        value={categoria}
                        onChange={e => setCategoria(e.target.value)}
                    >
                        <option value="">Elige una categoría</option>
                        {categorias.map(c => (
                            <option key={c.id} value={c.id}>{c.nombre}</option>
                        ))}
                    </select>

                    <input
                        className={campo}
                        type="date"
                        required
                        aria-label="Fecha"
                        value={fecha}
                        onChange={e => setFecha(e.target.value)}
                    />

                    <input
                        className={campo}
                        aria-label={tipo === 'gasto' ? 'Método de pago' : 'Fuente del ingreso'}
                        placeholder={tipo === 'gasto' ? 'Método de pago (efectivo, QR…)' : 'Fuente del ingreso'}
                        value={extra}
                        onChange={e => setExtra(e.target.value)}
                    />

                    <input
                        className={campo}
                        aria-label="Descripción"
                        placeholder="Descripción (opcional)"
                        value={descripcion}
                        onChange={e => setDescripcion(e.target.value)}
                    />

                    {tipo === 'ingreso' && (
                        <select className={campo} aria-label="Tipo de ingreso"
                            value={clase} onChange={e => setClase(e.target.value)}>
                            <option value="">Tipo de ingreso (opcional)</option>
                            <option>Ocasional</option>
                            <option>Fijo</option>
                            <option>Extra</option>
                        </select>
                    )}

                    <textarea className={campo} aria-label="Notas" placeholder="Notas (opcional)" rows={2}
                        value={notas} onChange={e => setNotas(e.target.value)} />

                    <button
                        disabled={guardando}
                        className="w-full rounded-lg bg-emerald-500 p-3 font-semibold text-slate-950 disabled:opacity-50"
                    >
                        {guardando ? 'Guardando…' : 'Guardar'}
                    </button>

                    {editando && (
                        <button
                            type="button"
                            onClick={limpiar}
                            className="w-full rounded-lg bg-slate-700 p-3"
                        >
                            Cancelar edición
                        </button>
                    )}

                    {mensaje && <p role="status">{mensaje}</p>}
                </form>

                {!soloFormulario && (
                    <ul className="divide-y divide-slate-700 rounded-2xl bg-slate-800 px-4">
                        {lista.length === 0 && (
                            <li className="py-3">Aún no hay registros.</li>
                        )}

                        {lista.map(m => (
                            <li key={m.id} className="flex flex-wrap justify-between gap-3 py-3">
                                <span className="flex items-center gap-2">
                                    <IconoCategoria nombre={m.categorias?.nombre} />
                                    {m.fecha} · {m.categorias?.nombre} {m[columna]} {m.descripcion}
                                    {m.tipo_ingreso && <small className="block">{m.tipo_ingreso}</small>}
                                    {m.notas && <small className="block text-slate-400">{m.notas}</small>}
                                </span>

                                <strong className={tipo === 'gasto' ? 'text-rose-400' : 'text-emerald-400'}>
                                    Bs {Number(m.importe).toFixed(2)}
                                </strong>

                                <span className="flex gap-3">
                                    <button
                                        type="button"
                                        onClick={() => editar(m)}
                                        className="text-sky-400"
                                    >
                                        Editar
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => eliminar(m)}
                                        className="text-rose-400"
                                    >
                                        Eliminar
                                    </button>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {!soloFormulario && <PanelMovimientos tipo={tipo} cambios={lista} />}
        </div>
    )
}