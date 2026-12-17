import { PieChart, Pie, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const colores = ['#dc5000', '#b98a5f', '#8294BA', '#7f9c70', '#e7a46b', '#6c5f51', '#c9788a', '#d9b66f']
const bs = (v: unknown) => `Bs ${Number(v).toFixed(2)}`

export function agrupar<T>(lista: T[], nombre: (x: T) => string, valor: (x: T) => number) {
    const r: Record<string, number> = {}
    lista.forEach(x => { r[nombre(x)] = (r[nombre(x)] ?? 0) + Math.round(valor(x) * 100) })
    return Object.entries(r)
        .map(([name, centavos]) => ({ name, value: centavos / 100 }))
        .filter(x => x.value > 0)
        .sort((a, b) => b.value - a.value)
}

export const total = <T,>(lista: T[], valor: (x: T) => number) =>
    lista.reduce((s, x) => s + Math.round(valor(x) * 100), 0) / 100

export default function Panel({ datos, titulo, porciones }: {
    datos: [string, number][]; titulo: string; porciones: { name: string; value: number }[]
}) {
    return (
        <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3">
                {datos.map(([nombre, valor]) => (
                    <article key={nombre} className="rounded-2xl bg-slate-800 p-4">
                        <h2 className="text-sm text-slate-400">{nombre}</h2>
                        <p className="break-words text-xl font-bold">{bs(valor)}</p>
                    </article>
                ))}
            </div>
            <article className="rounded-2xl bg-slate-800 p-4">
                <h2 className="font-bold">{titulo}</h2>
                {porciones.length === 0 ? <p className="py-8 text-slate-400">Todavía no hay datos.</p> : (
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie data={porciones.map((p, i) => ({ ...p, fill: colores[i % colores.length] }))}
                                dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} />
                            <Tooltip formatter={bs} />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                )}
            </article>
        </div>
    )
}