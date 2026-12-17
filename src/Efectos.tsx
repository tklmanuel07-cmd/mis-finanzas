import { useEffect, useState } from 'react'
import './Efectos.css'

const caras = {
    ingreso: ['(≧▽≦)', '(✧ω✧)', '(^ω^)', '٩(◕‿◕)۶', '(*°▽°*)'],
    gasto: ['(╥﹏╥)', '(>﹏<)', '(@_@)', '(；ω；)', '(・_・;)'],
}

export default function Efectos() {
    const [petalos] = useState(() => Array.from({ length: 24 }, () => ({
        left: `${Math.random() * 100}%`,
        width: `${9 + Math.random() * 9}px`,
        animationDuration: `${9 + Math.random() * 10}s`,
        animationDelay: `-${Math.random() * 18}s`,
    })))
    const [lluvia, setLluvia] = useState<'ingreso' | 'gasto' | null>(null)

    useEffect(() => {
        let espera = 0
        const mostrar = (e: Event) => {
            clearTimeout(espera)
            setLluvia((e as CustomEvent<'ingreso' | 'gasto'>).detail)
            espera = window.setTimeout(() => setLluvia(null), 2600)
        }
        window.addEventListener('movimiento', mostrar)
        return () => {
            window.removeEventListener('movimiento', mostrar)
            clearTimeout(espera)
        }
    }, [])

    return (
        <>
            <div className="petalos" aria-hidden="true">
                {petalos.map((p, i) => <i key={i} style={p} />)}
            </div>
            {lluvia && (
                <div className={`caritas ${lluvia}`} aria-hidden="true">
                    {[...caras[lluvia], ...caras[lluvia]].map((c, i) => (
                        <span key={i} style={{ left: `${5 + i * 9}%`, animationDelay: `${(i % 5) * .15}s` }}>{c}</span>
                    ))}
                </div>
            )}
        </>
    )
}