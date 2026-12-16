import { useState, type FormEvent } from 'react'
import { supabase } from './supabase'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [cargando, setCargando] = useState(false)

    async function entrar(e: FormEvent) {
        e.preventDefault()
        setCargando(true)
        setError('')
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) setError('No se pudo iniciar sesión. Revisa tu correo, contraseña y conexión.')
        setCargando(false)
    }

    const campo = 'w-full rounded-lg bg-slate-900 border border-slate-700 p-3'

    return (
        <main className="min-h-screen grid place-items-center bg-slate-950 text-white p-4">
            <form onSubmit={entrar} className="w-full max-w-sm space-y-4 rounded-2xl bg-slate-800 p-6">
                <h1 className="text-2xl font-bold">Mis finanzas</h1>
                <label className="block space-y-1">
                    <span className="text-slate-300">Correo</span>
                    <input className={campo} type="email" autoComplete="email" required
                        value={email} onChange={e => setEmail(e.target.value)} />
                </label>
                <label className="block space-y-1">
                    <span className="text-slate-300">Contraseña</span>
                    <input className={campo} type="password" autoComplete="current-password" required
                        value={password} onChange={e => setPassword(e.target.value)} />
                </label>
                {error && <p role="alert" className="text-rose-400">{error}</p>}
                <button disabled={cargando}
                    className="w-full rounded-lg bg-emerald-500 p-3 font-semibold text-slate-950 disabled:opacity-50">
                    {cargando ? 'Entrando…' : 'Iniciar sesión'}
                </button>
            </form>
        </main>
    )
}