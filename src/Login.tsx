import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, PiggyBank } from 'lucide-react'
import { supabase } from './supabase'
import { imagenes } from './imagenes'

const campo = 'w-full rounded-xl border border-[#E1E6F0] bg-[#F5F7FD] p-3'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [ver, setVer] = useState(false)
    const [recordar, setRecordar] = useState(true)
    const [mensaje, setMensaje] = useState('')
    const [cargando, setCargando] = useState(false)

    async function entrar(e: FormEvent) {
        e.preventDefault()
        setCargando(true)
        setMensaje('')
        localStorage.setItem('recordar', recordar ? 'si' : 'no')
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) setMensaje('No se pudo iniciar sesión. Revisa tu correo, contraseña y conexión.')
        setCargando(false)
    }

    async function recuperar() {
        if (!email) return setMensaje('Escribe tu correo y vuelve a pulsar el enlace.')
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/?recuperar=1`,
        })
        setMensaje(error ? 'No se pudo enviar el correo. Intenta más tarde.'
            : 'Si el correo existe, recibirás un enlace.')
    }

    return (
        <main className="grid min-h-screen place-items-center bg-[#A8B4D8] p-4">
            <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl bg-[#FFFFFF] shadow-xl md:grid-cols-2">
                <div className="relative h-44 bg-[#DCE1F0] md:h-auto">
                    <img src={imagenes.login} alt=""
                        onError={e => (e.currentTarget.style.display = 'none')}
                        className="absolute inset-0 h-full w-full object-cover object-top" />
                </div>

                <form onSubmit={entrar} className="space-y-4 p-6 md:p-10">
                    <div className="flex items-center gap-2 text-[#4F5D85]">
                        <PiggyBank size={32} />
                        <h1 className="text-2xl font-bold">Mis Finanzas</h1>
                    </div>

                    <label className="block space-y-1">
                        <span>Correo</span>
                        <input className={campo} type="email" autoComplete="email" required
                            value={email} onChange={e => setEmail(e.target.value)} />
                    </label>

                    <label className="block space-y-1">
                        <span>Contraseña</span>
                        <span className="relative block">
                            <input className={`${campo} pr-12`} type={ver ? 'text' : 'password'}
                                autoComplete="current-password" required
                                value={password} onChange={e => setPassword(e.target.value)} />
                            <button type="button" onClick={() => setVer(!ver)}
                                aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                className="absolute right-3 top-3 text-[#5F6880]">
                                {ver ? <EyeOff /> : <Eye />}
                            </button>
                        </span>
                    </label>

                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)} />
                        Recordar sesión
                    </label>

                    {mensaje && <p role="alert" className="rounded-xl bg-[#F5F7FD] p-3">{mensaje}</p>}

                    <button disabled={cargando}
                        className="w-full rounded-xl bg-[#4F5D85] p-3 font-semibold text-[#FFFFFF] disabled:opacity-50">
                        {cargando ? 'Entrando…' : 'Iniciar sesión'}
                    </button>
                    <button type="button" onClick={recuperar} className="w-full text-sm text-[#4F5D85] underline">
                        ¿Olvidaste tu contraseña?
                    </button>
                </form>
            </div>
        </main>
    )
}