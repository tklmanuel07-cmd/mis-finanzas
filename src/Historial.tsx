import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Panel, { agrupar, total as sumar } from './Panel'

type Mov = {
    id: string
    tipo: string
    importe: number
    fecha: string
    descripcion: string | null
    fuente: string | null
    metodo_pago: string | null
    notas: string | null
    tipo_ingreso: string | null
    categorias: { nombre: string } | null
}

// Supabase entrega los datos por tandas: las pedimos hasta que no queden más
async function traerTodo() {
    const todo: Mov[] = []

    for (; ;) {
        const { data, error } = await supabase.from('movimientos')
            .select('id, tipo, importe, fecha, descripcion, fuente, metodo_pago, notas, tipo_ingreso, categorias(nombre)')
            .order('fecha', { ascending: false })
            .order('id')
            .range(todo.length, todo.length + 499)

        if (error) throw error
        if (data.length === 0) return todo

        todo.push(...(data as unknown as Mov[]))
    }
}

function celda(v: unknown) {
    let t = String(v ?? '')
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`
    return `"${t.replace(/"/g, '""')}"`
}

function exportar(lista: Mov[]) {
    const filas = [
        [
            'fecha',
            'tipo',
            'categoria',
            'importe',
            'descripcion',
            'fuente',
            'metodo_pago',
            'notas',
            'tipo_ingreso'
        ],
        ...lista.map(m => [
            m.fecha,
            m.tipo,
            m.categorias?.nombre,
            m.importe,
            m.descripcion,
            m.fuente,
            m.metodo_pago,
            m.notas,
            m.tipo_ingreso
        ]),
    ]

    const csv = '\uFEFF' + filas.map(f => f.map(celda).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')

    a.href = url
    a.download = `movimientos-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()

    URL.revokeObjectURL(url)
}

export default function Historial() {
    const [movs, setMovs] = useState<Mov[] | null>(null)
    const [error, setError] = useState(false)

    const [f, setF] = useState({
        desde: '',
        hasta: '',
        categoria: '',
        min: '',
        max: ''
    })

    useEffect(() => {
        traerTodo().then(setMovs).catch(() => setError(true))
    }, [])

    if (error) return <p role="alert">No se pudo cargar el historial.</p>
    if (!movs) return <p>Cargando…</p>

    const categorias = [...new Set(movs.map(m => m.categorias?.nombre ?? ''))].sort()

    const lista = movs.filter(m =>
        (!f.desde || m.fecha >= f.desde) &&
        (!f.hasta || m.fecha <= f.hasta) &&
        (!f.categoria || m.categorias?.nombre === f.categoria) &&
        (!f.min || Number(m.importe) >= Number(f.min)) &&
        (!f.max || Number(m.importe) <= Number(f.max))
    )

    const campo = 'w-full rounded-lg bg-slate-900 p-2'

    const cambiar = (clave: keyof typeof f) =>
        (e: { target: { value: string } }) =>
            setF({ ...f, [clave]: e.target.value })

    return (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,32rem)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-4">
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-800 p-4">
                    <label>
                        Desde
                        <input
                            type="date"
                            className={campo}
                            value={f.desde}
                            onChange={cambiar('desde')}
                        />
                    </label>

                    <label>
                        Hasta
                        <input
                            type="date"
                            className={campo}
                            value={f.hasta}
                            onChange={cambiar('hasta')}
                        />
                    </label>

                    <label>
                        Mínimo (Bs)
                        <input
                            type="number"
                            className={campo}
                            value={f.min}
                            onChange={cambiar('min')}
                        />
                    </label>

                    <label>
                        Máximo (Bs)
                        <input
                            type="number"
                            className={campo}
                            value={f.max}
                            onChange={cambiar('max')}
                        />
                    </label>

                    <label className="col-span-2">
                        Categoría
                        <select
                            className={campo}
                            value={f.categoria}
                            onChange={cambiar('categoria')}
                        >
                            <option value="">Todas</option>
                            {categorias.map(c => (
                                <option key={c}>{c}</option>
                            ))}
                        </select>
                    </label>

                    <button
                        onClick={() => exportar(movs)}
                        className="col-span-2 rounded-lg bg-emerald-600 p-2"
                    >
                        Descargar copia de todos los movimientos
                    </button>
                </div>

                <div className="overflow-x-auto rounded-2xl bg-slate-800 p-4">
                    <p className="mb-2">{lista.length} movimientos</p>

                    <table className="w-full whitespace-nowrap text-left">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Categoría</th>
                                <th>Descripción</th>
                                <th>Importe</th>
                            </tr>
                        </thead>

                        <tbody>
                            {lista.map(m => (
                                <tr key={m.id} className="border-t border-slate-700">
                                    <td className="py-2 pr-3">{m.fecha}</td>
                                    <td className="pr-3">{m.categorias?.nombre}</td>
                                    <td className="pr-3">{m.descripcion}</td>
                                    <td className={m.tipo === 'gasto' ? 'text-rose-400' : 'text-emerald-400'}>
                                        {m.tipo === 'gasto' ? '−' : '+'} Bs {Number(m.importe).toFixed(2)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
            <Panel titulo="Gastos filtrados por categoría"
                porciones={agrupar(lista.filter(m => m.tipo === 'gasto'),
                    m => m.categorias?.nombre ?? 'Otros', m => Number(m.importe))}
                datos={[
                    ['Ingresos', sumar(lista.filter(m => m.tipo === 'ingreso'), m => Number(m.importe))],
                    ['Gastos', sumar(lista.filter(m => m.tipo === 'gasto'), m => Number(m.importe))],
                ]} />
        </div>
    )
}