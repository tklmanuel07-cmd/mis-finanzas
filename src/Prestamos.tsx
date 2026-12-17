import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './supabase'
import Panel, { agrupar, total as sumar } from './Panel'

type Pago = { id: string; importe: number; fecha: string }
type Prestamo = {
    id: string; tipo: 'preste' | 'me_prestaron'; persona: string; importe: number
    fecha: string; vence: string | null; nota: string | null; afecta_saldo: boolean
    pagos_prestamo: Pago[]
}
const campo = 'w-full rounded-xl border border-slate-700 bg-slate-900 p-2'
const centavos = (v: number) => Math.round(Number(v) * 100)
const pagado = (p: Prestamo) => p.pagos_prestamo.reduce((s, g) => s + centavos(g.importe), 0)
const pendiente = (p: Prestamo) => (centavos(p.importe) - pagado(p)) / 100

export default function Prestamos() {
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })
    const [tipo, setTipo] = useState<Prestamo['tipo']>('preste')
    const [lista, setLista] = useState<Prestamo[]>([])
    const [editando, setEditando] = useState<Prestamo | null>(null)
    const [mensaje, setMensaje] = useState('')

    async function cargar() {
        const { data, error } = await supabase.from('prestamos')
            .select('id, tipo, persona, importe, fecha, vence, nota, afecta_saldo, pagos_prestamo(id, importe, fecha)')
            .order('fecha', { ascending: false })
        if (error) setMensaje('No se pudieron cargar los préstamos.')
        else setLista(data as Prestamo[])
    }
    useEffect(() => { cargar() }, [])

    async function terminar(error: unknown, form?: HTMLFormElement) {
        if (error) return setMensaje('No se pudo guardar el cambio.')
        form?.reset()
        setEditando(null)
        setMensaje('Listo.')
        await cargar()
    }

    async function guardar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault()
        const form = e.currentTarget
        const f = new FormData(form)
        const datos = {
            tipo, persona: String(f.get('persona')).trim(), importe: Number(f.get('importe')),
            fecha: f.get('fecha'), vence: f.get('vence') || null,
            nota: String(f.get('nota')).trim() || null, afecta_saldo: f.get('afecta') === 'on',
        }
        if (editando && centavos(datos.importe) < pagado(editando)) {
            return setMensaje('El monto no puede ser menor que lo ya pagado.')
        }
        const { error } = editando
            ? await supabase.from('prestamos').update(datos).eq('id', editando.id)
            : await supabase.from('prestamos').insert(datos)
        terminar(error, form)
    }

    async function pagar(e: FormEvent<HTMLFormElement>, prestamo_id: string) {
        e.preventDefault()
        const form = e.currentTarget
        const importe = Number(new FormData(form).get('pago'))
        const { error } = await supabase.from('pagos_prestamo').insert({ prestamo_id, importe })
        terminar(error, form)
    }

    async function borrar(tabla: 'prestamos' | 'pagos_prestamo', id: string) {
        if (!window.confirm('¿Seguro que quieres eliminarlo? Tu saldo se recalculará.')) return
        const { error } = await supabase.from(tabla).delete().eq('id', id)
        terminar(error)
    }

    const visibles = lista.filter(p => p.tipo === tipo)
    const total = visibles.reduce((s, p) => s + centavos(pendiente(p)), 0) / 100

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4">
                <div className="flex gap-2">
                    {([['preste', 'Presté'], ['me_prestaron', 'Me prestaron']] as const).map(([t, n]) => (
                        <button key={t} onClick={() => { setTipo(t); setEditando(null); setMensaje('') }}
                            className={`rounded-full px-4 py-2 ${tipo === t ? 'bg-slate-600' : 'bg-slate-800'}`}>{n}</button>
                    ))}
                </div>
                <p className="text-lg font-bold">
                    {tipo === 'preste' ? 'Te deben' : 'Debes'}: Bs {total.toFixed(2)}
                </p>

                <form key={editando?.id ?? tipo} onSubmit={guardar} className="space-y-2 rounded-2xl bg-slate-800 p-4">
                    <h2 className="font-bold">{editando ? 'Editar préstamo' : 'Nuevo préstamo'}</h2>
                    <input name="persona" required defaultValue={editando?.persona} className={campo} aria-label="Nombre"
                        placeholder={tipo === 'preste' ? '¿A quién le prestaste?' : '¿Quién te prestó?'} />
                    <input name="importe" type="number" min="0.01" step="0.01" required
                        defaultValue={editando?.importe} className={campo} aria-label="Monto" placeholder="Monto (Bs)" />
                    <label className="block">Fecha
                        <input name="fecha" type="date" required max={hoy}
                            defaultValue={editando?.fecha ?? hoy} className={campo} />
                    </label>
                    <label className="block">Fecha límite (opcional)
                        <input name="vence" type="date" defaultValue={editando?.vence ?? ''} className={campo} />
                    </label>
                    <input name="nota" defaultValue={editando?.nota ?? ''} className={campo}
                        aria-label="Nota" placeholder="Nota (opcional)" />
                    <label className="flex gap-2">
                        <input name="afecta" type="checkbox" defaultChecked={editando?.afecta_saldo ?? true} />
                        Cambiar mi saldo (desmárcalo si es un préstamo antiguo)
                    </label>
                    <button className="rounded-xl bg-emerald-600 px-4 py-2">
                        {editando ? 'Guardar cambios' : 'Guardar préstamo'}
                    </button>
                    {editando && <button type="button" onClick={() => setEditando(null)} className="px-4">Cancelar</button>}
                </form>
                {mensaje && <p role="status">{mensaje}</p>}

                {visibles.map(p => {
                    const falta = pendiente(p)
                    return (
                        <article key={p.id} className="space-y-2 rounded-2xl bg-slate-800 p-4">
                            <h3 className="text-lg font-bold">{p.persona}</h3>
                            <p>Monto: Bs {Number(p.importe).toFixed(2)} · {p.fecha}</p>
                            <p className="font-semibold">
                                {falta <= 0 ? 'Pagado ✓' : `Pendiente: Bs ${falta.toFixed(2)}`}
                            </p>
                            {p.vence && falta > 0 && (
                                <p className={p.vence < hoy ? 'text-rose-400' : 'text-slate-400'}>
                                    {p.vence < hoy ? 'Venció el' : 'Vence el'} {p.vence}
                                </p>
                            )}
                            {p.nota && <p className="text-slate-400">{p.nota}</p>}
                            {falta > 0 && (
                                <form onSubmit={e => pagar(e, p.id)} className="flex gap-2">
                                    <input name="pago" type="number" min="0.01" max={falta} step="0.01" required
                                        className={campo} aria-label="Pago" placeholder="Pago (Bs)" />
                                    <button className="rounded-xl bg-emerald-600 px-4">Registrar</button>
                                </form>
                            )}
                            {p.pagos_prestamo.map(g => (
                                <p key={g.id} className="flex justify-between text-sm">
                                    Pago {g.fecha}: Bs {Number(g.importe).toFixed(2)}
                                    <button onClick={() => borrar('pagos_prestamo', g.id)} className="text-rose-400">Quitar</button>
                                </p>
                            ))}
                            <div className="flex gap-4">
                                <button onClick={() => { setEditando(p); setMensaje(''); window.scrollTo(0, 0) }}
                                    className="text-sky-400">Editar</button>
                                <button onClick={() => borrar('prestamos', p.id)} className="text-rose-400">Eliminar</button>
                            </div>
                        </article>
                    )
                })}
            </section>
            <Panel titulo={tipo === 'preste' ? 'Quién te debe' : 'A quién debes'}
                porciones={agrupar(visibles, p => p.persona, pendiente)}
                datos={[
                    ['Te deben', sumar(lista.filter(p => p.tipo === 'preste'), pendiente)],
                    ['Debes', sumar(lista.filter(p => p.tipo === 'me_prestaron'), pendiente)],
                ]} />
        </div>
    )
}