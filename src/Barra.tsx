import { useEffect, useRef, useState, type ReactNode } from 'react'
import './Barra.css'

export default function Barra({ vertical, vista, children }: {
    vertical?: boolean; vista: string; children: ReactNode
}) {
    const ref = useRef<HTMLElement>(null)
    const [g, setG] = useState({ w: 0, h: 0, c: 0, activo: false })
    const [c, setC] = useState(0)
    const actual = useRef(0)

    useEffect(() => {
        const nav = ref.current!
        const medir = () => {
            const n = nav.getBoundingClientRect()
            const e = nav.querySelector('[data-activo="true"]')?.getBoundingClientRect()
            setG(antes => ({
                w: n.width, h: n.height, activo: !!e,
                c: e ? (vertical ? e.top - n.top + e.height / 2 : e.left - n.left + e.width / 2) : antes.c,
            }))
        }
        medir()
        const observador = new ResizeObserver(medir)
        observador.observe(nav)
        return () => observador.disconnect()
    }, [vertical, vista])

    // Desliza la curva hasta la opción elegida
    useEffect(() => {
        let id = 0
        const desde = actual.current || g.c
        const t0 = performance.now()
        const paso = (t: number) => {
            const p = Math.max(0, Math.min(1, (t - t0) / 450))
            actual.current = desde + (g.c - desde) * (1 - (1 - p) ** 3)
            setC(actual.current)
            if (p < 1) id = requestAnimationFrame(paso)
        }
        id = requestAnimationFrame(paso)
        return () => cancelAnimationFrame(id)
    }, [g.c])

    const B = 14, a = 15, r = 22
    const L = vertical ? g.h : g.w
    const T = (vertical ? g.w : g.h) - B
    const m = Math.max(r + 2 * a, Math.min(c, L - r - 2 * a))
    const pico = g.activo ? 0 : B
    const P = (u: number, v: number) => vertical ? `${T + B - v} ${u}` : `${u} ${v}`
    const d = `M${P(r, B)} L${P(m - 2 * a, B)} C${P(m - a, B)} ${P(m - a, pico)} ${P(m, pico)}
    C${P(m + a, pico)} ${P(m + a, B)} ${P(m + 2 * a, B)} L${P(L - r, B)}
    Q${P(L, B)} ${P(L, B + T / 2)} Q${P(L, B + T)} ${P(L - r, B + T)} L${P(r, B + T)}
    Q${P(0, B + T)} ${P(0, B + T / 2)} Q${P(0, B)} ${P(r, B)}Z`.replace(/\s+/g, ' ')

    return (
        <nav ref={ref} className={`br ${vertical ? 'br-v' : 'br-h'}`}>
            {g.w > 0 && (
                <>
                    <div className="br-fondo" style={{ clipPath: `path("${d}")` }} />
                    <svg className="br-linea" aria-hidden="true"><path d={d} /></svg>
                </>
            )}
            <div className="br-items">{children}</div>
        </nav>
    )
}