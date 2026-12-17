import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { supabase } from './supabase'
import Panel, { agrupar, total as sumar } from './Panel'

type Categoria = { id: string; nombre: string; tipo: 'ingreso' | 'gasto' }

export default function Categorias() {
    const [lista, setLista] = useState<Categoria[]>([])
    const [tipo, setTipo] = useState<Categoria['tipo']>('gasto')
    const [nombre, setNombre] = useState('')
    const [editando, setEditando] = useState<string | null>(null)
    const [mensaje, setMensaje] = useState('')
    const [totales, setTotales] = useState<
        { fecha: string; tipo: string; categoria: string; total: number }[]
    >([])

    async function cargar() {
        const { data, error } = await supabase.from('categorias')
            .select('id, nombre, tipo').order('nombre')
        if (error) setMensaje('No se pudieron cargar las categorías.')
        else setLista(data)
    }

    useEffect(() => { cargar() }, [])

    useEffect(() => {
        supabase.rpc('totales_diarios').then(({ data, error }) => {
            if (error) setMensaje('No se pudieron cargar los totales.')
            else setTotales(data ?? [])
        })
    }, [lista])

    function limpiar() { setEditando(null); setNombre('') }

    async function guardar(e: FormEvent) {
        e.preventDefault()
        const limpio = nombre.trim()
        if (!limpio) return
        const { error } = editando
            ? await supabase.from('categorias').update({ nombre: limpio }).eq('id', editando)
            : await supabase.from('categorias').insert({ nombre: limpio, tipo })
        if (error) {
            return setMensaje(error.code === '23505'
                ? 'Ya existe una categoría con ese nombre.' : 'No se pudo guardar.')
        }
        limpiar()
        setMensaje('Guardado.')
        cargar()
    }

    async function eliminar(c: Categoria) {
        if (!window.confirm(`¿Eliminar la categoría "${c.nombre}"?`)) return
        const { error } = await supabase.from('categorias').delete().eq('id', c.id)
        if (error) {
            return setMensaje(error.code === '23503'
                ? 'Tiene movimientos registrados. Cámbialos de categoría antes de eliminarla.'
                : 'No se pudo eliminar.')
        }
        if (editando === c.id) limpiar()
        setMensaje('Eliminada.')
        cargar()
    }

    const delTipo = totales.filter(t => t.tipo === tipo)
    const mes = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' }).slice(0, 7)

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4">
                <div className="flex gap-2">
                    {(['gasto', 'ingreso'] as const).map(t => (
                        <button key={t} onClick={() => { setTipo(t); limpiar(); setMensaje('') }}
                            className={`rounded-full px-4 py-2 ${tipo === t ? 'bg-slate-600' : 'bg-slate-800'}`}>
                            {t === 'gasto' ? 'De gastos' : 'De ingresos'}
                        </button>
                    ))}
                </div>

                <form onSubmit={guardar} className="flex flex-wrap gap-2 rounded-2xl bg-slate-800 p-4">
                    <input value={nombre} onChange={e => setNombre(e.target.value)} required maxLength={30}
                        aria-label="Nombre de la categoría" placeholder="Nombre de la categoría"
                        className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 p-3" />
                    <button className="rounded-xl bg-emerald-600 px-4">{editando ? 'Guardar' : 'Añadir'}</button>
                    {editando && <button type="button" onClick={limpiar} className="px-2">Cancelar</button>}
                </form>

                {mensaje && <p role="status">{mensaje}</p>}

                <ul className="rounded-2xl bg-slate-800 px-4">
                    {lista.filter(c => c.tipo === tipo).map(c => (
                        <li key={c.id} className="flex items-center justify-between border-b border-slate-700 py-3">
                            {c.nombre}
                            <span className="flex gap-4">
                                <button onClick={() => { setEditando(c.id); setNombre(c.nombre) }}
                                    aria-label={`Editar ${c.nombre}`}><Pencil size={18} /></button>
                                <button onClick={() => eliminar(c)} aria-label={`Eliminar ${c.nombre}`}
                                    className="text-rose-400"><Trash2 size={18} /></button>
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
            <Panel titulo={tipo === 'gasto' ? 'En qué gastas más' : 'De dónde viene tu dinero'}
                porciones={agrupar(delTipo, t => t.categoria, t => Number(t.total))}
                datos={[
                    ['Este mes', sumar(delTipo.filter(t => t.fecha.startsWith(mes)), t => Number(t.total))],
                    ['Todo el historial', sumar(delTipo, t => Number(t.total))],
                ]} />
        </div>
    )
}