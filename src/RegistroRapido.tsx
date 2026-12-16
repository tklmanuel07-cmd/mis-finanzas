
import { useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import Movimientos from './Movimientos'

export default function RegistroRapido({ onGuardado }: { onGuardado: () => void }) {
    const ventana = useRef<HTMLDialogElement>(null)
    const [abierto, setAbierto] = useState(false)
    const [tipo, setTipo] = useState<'gasto' | 'ingreso'>('gasto')
    const [aviso, setAviso] = useState(false)

    function abrir() {
        setAbierto(true)
        ventana.current?.showModal()
    }

    function guardado() {
        ventana.current?.close()
        onGuardado()
        setAviso(true)
        setTimeout(() => setAviso(false), 2500)
    }

    return (
        <>
            {/* Botón flotante */}
            <button
                onClick={abrir}
                aria-label="Registrar movimiento"
                className="fixed bottom-24 right-4 z-10 rounded-full bg-[#4F5D85] p-4 text-[#FFFFFF] shadow-lg md:bottom-6 md:right-6"
            >
                <Plus />
            </button>

            {/* Aviso de confirmación */}
            {aviso && (
                <p
                    role="status"
                    className="fixed left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-[#4F5D85] px-4 py-2 text-[#FFFFFF]"
                >
                    Registrado ✓
                </p>
            )}

            {/* Ventana emergente */}
            <dialog
                ref={ventana}
                onClose={() => setAbierto(false)}
                className="m-auto max-h-[90dvh] w-[min(92vw,28rem)] rounded-2xl bg-[#EEF1FA] p-3 text-[#252D43] backdrop:bg-black/40"
            >
                <div className="mb-3 flex items-center gap-2">
                    {(['gasto', 'ingreso'] as const).map(t => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setTipo(t)}
                            className={`rounded-full px-4 py-2 capitalize ${tipo === t
                                    ? 'bg-slate-600 text-white'
                                    : 'bg-slate-800 text-white'
                                }`}
                        >
                            {t}
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={() => ventana.current?.close()}
                        aria-label="Cerrar"
                        className="ml-auto p-2"
                    >
                        <X />
                    </button>
                </div>

                {abierto && (
                    <Movimientos
                        key={tipo}
                        tipo={tipo}
                        soloFormulario
                        onGuardado={guardado}
                    />
                )}
            </dialog>
        </>
    )
}
