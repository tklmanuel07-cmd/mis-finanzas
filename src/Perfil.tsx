import { useEffect, useState, type ChangeEvent } from 'react'
import { supabase } from './supabase'
import RecorteFoto from './RecorteFoto'
import { ponerTema } from './tema'
import Respaldo from './Respaldo'

type Campo = 'foto' | 'fondo' | 'banner'

const inicial = {
    nombre: '',
    foto: null as string | null,
    fondo: null as string | null,
    banner: null as string | null,
    fondo_y: 50,
    banner_y: 50,
}

const caja = 'rounded-xl border border-slate-700 bg-slate-900 p-3'

export default function Perfil() {
    const [p, setP] = useState(inicial)
    const [urls, setUrls] = useState<Partial<Record<Campo, string>>>({})
    const [previa, setPrevia] = useState<{ campo: Campo; file: File; url: string } | null>(null)
    const [uid, setUid] = useState('')
    const [email, setEmail] = useState('')
    const [clave, setClave] = useState('')
    const [fallo, setFallo] = useState(false)
    const [mensaje, setMensaje] = useState('')
    const [tema, setTema] = useState(
        document.documentElement.dataset.tema ?? 'claro'
    )
    const [avisosActivos, setAvisosActivos] = useState(
        localStorage.getItem('avisos') !== 'no'
    )

    async function cargar() {
        const { data: u } = await supabase.auth.getUser()
        setUid(u.user?.id ?? '')
        setEmail(u.user?.email ?? '')

        const { data, error } = await supabase.from('perfiles')
            .select('nombre, foto, fondo, banner, fondo_y, banner_y')
            .maybeSingle()

        if (error) return setMensaje('No se pudo cargar el perfil.')
        if (!data) return

        setP(data)

        const nuevas: Partial<Record<Campo, string>> = {}

        for (const c of ['foto', 'fondo', 'banner'] as const) {
            if (!data[c]) continue

            const r = await supabase.storage.from('perfil').createSignedUrl(data[c], 3600)
            nuevas[c] = r.data?.signedUrl
        }

        setFallo(false)
        setUrls(nuevas)
    }

    useEffect(() => {
        cargar()
    }, [])

    async function actualizar(cambios: Partial<typeof inicial>) {
        const { error } = await supabase.from('perfiles')
            .upsert({ user_id: uid, ...cambios }, { onConflict: 'user_id' })

        setMensaje(error ? 'No se pudo guardar.' : 'Guardado.')
        return !error
    }

    async function subir(campo: Campo, archivo: Blob) {
        setMensaje('Subiendo…')

        const ruta = `${uid}/${campo}-${Date.now()}.${archivo.type.split('/')[1]}`

        const { error } = await supabase.storage.from('perfil').upload(ruta, archivo)

        if (error) return setMensaje('No se pudo subir el archivo.')

        const anterior = p[campo]

        if (!(await actualizar({ [campo]: ruta }))) return

        if (anterior) await supabase.storage.from('perfil').remove([anterior])

        setPrevia(null)
        cargar()
    }

    async function quitar(campo: Campo) {
        const ruta = p[campo]

        if (!ruta || !window.confirm('¿Eliminar este archivo?')) return

        if (!(await actualizar({ [campo]: null }))) return

        await supabase.storage.from('perfil').remove([ruta])
        cargar()
    }

    function elegir(campo: Campo, e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        e.target.value = ''

        if (!file) return

        if (file.size > 20 * 1024 * 1024) {
            return setMensaje('El archivo supera los 20 MB.')
        }

        if (previa) URL.revokeObjectURL(previa.url)

        setFallo(false)

        setPrevia({
            campo,
            file,
            url: URL.createObjectURL(file),
        })
    }

    async function cambiarClave() {
        if (clave.length < 8) {
            return setMensaje('Usa al menos 8 caracteres.')
        }

        const { error } = await supabase.auth.updateUser({ password: clave })

        setClave('')
        setMensaje(error ? 'No se pudo cambiar la contraseña.' : 'Contraseña cambiada.')
    }

    function cambiarTema() {
        const nuevoTema = tema === 'oscuro' ? 'claro' : 'oscuro'
        ponerTema(nuevoTema)
        setTema(nuevoTema)
    }

    function cambiarAvisos(activados: boolean) {
        localStorage.setItem('avisos', activados ? 'si' : 'no')
        setAvisosActivos(activados)
    }

    const ver = (c: Campo) =>
        previa?.campo === c ? previa.url : urls[c]

    return (
        <section className="grid items-start gap-4 xl:grid-cols-2">

            {/* Vista previa del perfil */}
            <div
                className="overflow-hidden rounded-2xl bg-slate-800 bg-cover xl:col-span-2"
                style={ver('fondo') ? {
                    backgroundImage: `linear-gradient(var(--velo), var(--velo)), url("${ver('fondo')}")`,
                    backgroundPosition: `50% ${p.fondo_y}%`,
                } : undefined}
            >
                <div className="relative h-56 xl:h-80 [mask-image:linear-gradient(to_bottom,black_45%,transparent)]">
                    {ver('banner') && !fallo ? (
                        <video
                            key={ver('banner')}
                            src={ver('banner')}
                            poster={ver('fondo')}
                            autoPlay
                            muted
                            loop
                            playsInline
                            disablePictureInPicture
                            disableRemotePlayback
                            tabIndex={-1}
                            aria-hidden="true"
                            onError={() => setFallo(true)}
                            className="pointer-events-none h-full w-full object-cover"
                            style={{ objectPosition: `50% ${p.banner_y}%` }}
                        />
                    ) : ver('fondo') ? (
                        <img
                            src={ver('fondo')}
                            alt=""
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        <div className="h-full bg-slate-600" />
                    )}
                </div>

                <div className="p-4">
                    <div className="relative -mt-16 h-24 w-24 overflow-hidden rounded-full border-4 border-slate-800 bg-slate-700">
                        {urls.foto && (
                            <img
                                src={urls.foto}
                                alt="Foto de perfil"
                                className="h-full w-full object-cover"
                            />
                        )}
                    </div>

                    <p className="mt-2 text-xl font-bold">
                        {p.nombre || 'Tu nombre'}
                    </p>

                    <p className="text-slate-400">{email}</p>
                </div>
            </div>

            {mensaje && <p role="status">{mensaje}</p>}

            {/* Recorte de fotografía */}
            {previa?.campo === 'foto' && (
                <RecorteFoto
                    archivo={previa.file}
                    onCancelar={() => setPrevia(null)}
                    onGuardar={b => subir('foto', b)}
                />
            )}

            {previa && previa.campo !== 'foto' && (
                <div className="flex gap-3">
                    <button
                        onClick={() => subir(previa.campo, previa.file)}
                        className="rounded-xl bg-emerald-600 px-4 py-2"
                    >
                        Guardar {previa.campo}
                    </button>

                    <button onClick={() => setPrevia(null)}>
                        Cancelar
                    </button>
                </div>
            )}

            {/* Archivos del perfil */}
            <div className="space-y-4 rounded-2xl bg-slate-800 p-4">
                {([
                    ['foto', 'Foto de perfil', 'image/jpeg,image/png,image/webp'],
                    ['fondo', 'Fondo', 'image/jpeg,image/png,image/webp'],
                    ['banner', 'Banner de vídeo (MP4 o WebM)', 'video/mp4,video/webm'],
                ] as const).map(([c, titulo, tipos]) => (
                    <div key={c}>
                        <label className="block font-semibold">
                            {titulo}

                            <input
                                type="file"
                                accept={tipos}
                                onChange={e => elegir(c, e)}
                                className="block w-full text-sm font-normal"
                            />
                        </label>

                        {p[c] && (
                            <button
                                onClick={() => quitar(c)}
                                className="text-rose-400"
                            >
                                Eliminar
                            </button>
                        )}

                        {c !== 'foto' && p[c] && (
                            <label className="block text-sm">
                                Encuadre vertical

                                <input
                                    type="range"
                                    min="0"
                                    max="100"
                                    className="w-full"
                                    value={p[`${c}_y`]}
                                    onChange={e => setP({
                                        ...p,
                                        [`${c}_y`]: Number(e.target.value),
                                    })}
                                />
                            </label>
                        )}
                    </div>
                ))}
            </div>

            {/* Datos personales */}
            <div className="flex flex-col gap-2 rounded-2xl bg-slate-800 p-4">
                <input
                    className={caja}
                    aria-label="Nombre"
                    placeholder="Tu nombre"
                    value={p.nombre}
                    onChange={e => setP({ ...p, nombre: e.target.value })}
                />

                <button
                    className="rounded-xl bg-emerald-600 p-2"
                    onClick={() => actualizar({
                        nombre: p.nombre.trim(),
                        fondo_y: p.fondo_y,
                        banner_y: p.banner_y,
                    })}
                >
                    Guardar nombre y encuadre
                </button>

                <input
                    className={caja}
                    type="password"
                    autoComplete="new-password"
                    aria-label="Nueva contraseña"
                    placeholder="Nueva contraseña"
                    value={clave}
                    onChange={e => setClave(e.target.value)}
                />

                <button
                    className="rounded-xl bg-emerald-600 p-2"
                    onClick={cambiarClave}
                >
                    Cambiar contraseña
                </button>
            </div>

            {/* Apariencia y avisos */}
            <div className="space-y-4 rounded-2xl bg-slate-800 p-4">

                <div>
                    <p className="font-bold">Apariencia</p>
                    <p className="text-sm text-slate-400">
                        Personaliza los colores de la aplicación.
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-3">
                        <div>
                            <p className="font-semibold">
                                Tema {tema === 'oscuro' ? 'oscuro' : 'claro'}
                            </p>

                            <p className="text-sm text-slate-400">
                                {tema === 'oscuro'
                                    ? 'Azul grisáceo oscuro'
                                    : 'Paleta clara original'}
                            </p>
                        </div>

                        <button
                            className="rounded-xl bg-emerald-600 px-4 py-2"
                            onClick={cambiarTema}
                        >
                            Cambiar tema
                        </button>
                    </div>
                </div>

                <div className="border-t border-slate-700 pt-4">
                    <label className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={avisosActivos}
                            onChange={e => cambiarAvisos(e.target.checked)}
                        />
                        <span>Mostrar avisos en este dispositivo</span>
                    </label>

                    <p className="mt-1 text-sm text-slate-400">
                        Recibe alertas cuando tus gastos se acerquen al límite de tus presupuestos.
                    </p>
                </div>

            </div>

        </section>
    )
}