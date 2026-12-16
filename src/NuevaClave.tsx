import { useState, type FormEvent } from 'react'
import { supabase } from './supabase'

export default function NuevaClave() {
    const [clave, setClave] = useState('')
    const [mensaje, setMensaje] = useState('')

    async function guardar(e: FormEvent) {
        e.preventDefault()
        const { error } = await supabase.auth.updateUser({ password: clave })
        if (error) return setMensaje('No se pudo cambiar. Usa una contraseña distinta y más segura.')
        window.location.replace('/')
    }

    return (
        <form onSubmit={guardar} className="mx-auto max-w-sm space-y-3 p-6">
            <h1 className="text-xl font-bold">Nueva contraseña</h1>
            <input type="password" autoComplete="new-password" minLength={8} required
                aria-label="Nueva contraseña" value={clave} onChange={e => setClave(e.target.value)}
                className="w-full rounded-xl border border-[#E1E6F0] bg-[#FFFFFF] p-3 text-[#252D43]" />
            <button className="w-full rounded-xl bg-emerald-500 p-3 text-[#FFFFFF]">Guardar</button>
            {mensaje && <p role="alert">{mensaje}</p>}
        </form>
    )
}