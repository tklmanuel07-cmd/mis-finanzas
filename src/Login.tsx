import { useState, type FormEvent } from 'react'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { supabase } from './supabase'
import './Login.css'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [ver, setVer] = useState(false)
    const [mensaje, setMensaje] = useState('')
    const [cargando, setCargando] = useState(false)

    async function entrar(e: FormEvent) {
        e.preventDefault()
        setCargando(true)
        setMensaje('')
        localStorage.removeItem('recordar') // la sesión queda recordada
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
        <main className="lg">
            <p className="lg-frase" lang="ja">
                <span><b>君</b>だって</span>
                <span>私の理想なんだよ</span>
            </p>

            <form className="lg-panel" onSubmit={entrar}>
                <h1>Iniciar sesión</h1>

                <label className="lg-campo">
                    <input type="email" placeholder="Correo" aria-label="Correo" autoComplete="email"
                        required value={email} onChange={e => setEmail(e.target.value)} />
                    <Mail size={18} className="lg-icono" />
                </label>

                <label className="lg-campo">
                    <input type={ver ? 'text' : 'password'} placeholder="Contraseña" aria-label="Contraseña"
                        autoComplete="current-password" required
                        value={password} onChange={e => setPassword(e.target.value)} />
                    <button type="button" className="lg-icono" onClick={() => setVer(!ver)}
                        aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                        {ver ? <EyeOff size={18} /> : password ? <Eye size={18} /> : <Lock size={18} />}
                    </button>
                </label>

                {mensaje && <p role="alert">{mensaje}</p>}

                <div className="lg-acciones">
                    <button className="lg-boton" disabled={cargando}>
                        {cargando ? 'Entrando…' : 'Iniciar sesión  >'}
                    </button>
                    <button type="button" className="lg-enlace" onClick={recuperar}>
                        ¿Olvidaste tu contraseña?
                    </button>
                </div>
            </form>
        </main>
    )
}