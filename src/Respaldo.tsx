import { useState } from 'react'
import { supabase } from './supabase'

// Cada tabla con las columnas que la ordenan sin repetirse
const tablas: Record<string, string[]> = {
    categorias: ['id'], movimientos: ['id'], presupuestos: ['periodo'],
    presupuestos_categoria: ['categoria_id'],
    metas: ['id'], aportaciones: ['id'], prestamos: ['id'],
    pagos_prestamo: ['id'], perfiles: ['user_id'],
}

async function leer(tabla: string, orden: string[]) {
    const filas: unknown[] = []
    for (; ;) {
        let consulta = supabase.from(tabla).select('*')
        for (const columna of orden) consulta = consulta.order(columna)
        const { data, error } = await consulta.range(filas.length, filas.length + 499)
        if (error) throw error
        if (data.length === 0) return filas
        filas.push(...data)
    }
}

export default function Respaldo() {
    const [mensaje, setMensaje] = useState('')
    const [trabajando, setTrabajando] = useState(false)

    async function descargar() {
        setTrabajando(true)
        setMensaje('Preparando copia…')
        try {
            const copia: Record<string, unknown> = { creado: new Date().toISOString() }
            for (const [tabla, orden] of Object.entries(tablas)) {
                copia[tabla] = await leer(tabla, orden)
            }
            const url = URL.createObjectURL(
                new Blob([JSON.stringify(copia, null, 2)], { type: 'application/json' }))
            const a = document.createElement('a')
            a.href = url
            a.download = `respaldo-mis-finanzas-${new Date().toISOString().slice(0, 10)}.json`
            a.click()
            URL.revokeObjectURL(url)
            setMensaje('Copia descargada. Guárdala en un lugar privado.')
        } catch {
            setMensaje('No se pudo completar la copia. Intenta de nuevo.')
        }
        setTrabajando(false)
    }

    return (
        <div className="space-y-2 rounded-2xl bg-slate-800 p-4">
            <h2 className="font-bold">Copia de seguridad</h2>
            <button onClick={descargar} disabled={trabajando}
                className="rounded-xl bg-emerald-600 px-4 py-2 disabled:opacity-50">
                Descargar todos mis datos
            </button>
            {mensaje && <p role="status">{mensaje}</p>}
        </div>
    )
}