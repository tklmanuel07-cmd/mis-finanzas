import { useEffect, useRef, useState } from 'react'

export default function RecorteFoto({ archivo, onGuardar, onCancelar }: {
    archivo: File; onGuardar: (b: Blob) => void; onCancelar: () => void
}) {
    const lienzo = useRef<HTMLCanvasElement>(null)
    const [img, setImg] = useState<HTMLImageElement | null>(null)
    const [zoom, setZoom] = useState(1)
    const [x, setX] = useState(50)
    const [y, setY] = useState(50)

    useEffect(() => {
        const url = URL.createObjectURL(archivo)
        const i = new Image()
        i.onload = () => setImg(i)
        i.src = url
        return () => URL.revokeObjectURL(url)
    }, [archivo])

    useEffect(() => {
        const ctx = lienzo.current?.getContext('2d')
        if (!ctx || !img) return
        const lado = Math.min(img.width, img.height) / zoom
        ctx.clearRect(0, 0, 400, 400)
        ctx.drawImage(img, (img.width - lado) * x / 100, (img.height - lado) * y / 100,
            lado, lado, 0, 0, 400, 400)
    }, [img, zoom, x, y])

    const control = (texto: string, v: number, set: (n: number) => void, min: number, max: number) => (
        <label className="block">{texto}
            <input type="range" className="w-full" min={min} max={max} step="0.01"
                value={v} onChange={e => set(Number(e.target.value))} />
        </label>
    )

    return (
        <div className="space-y-2 rounded-2xl bg-slate-800 p-4">
            <canvas ref={lienzo} width={400} height={400} className="mx-auto w-40 rounded-full" />
            {control('Acercar', zoom, setZoom, 1, 3)}
            {control('Horizontal', x, setX, 0, 100)}
            {control('Vertical', y, setY, 0, 100)}
            <button disabled={!img} className="rounded-xl bg-emerald-600 px-4 py-2"
                onClick={() => lienzo.current?.toBlob(b => b && onGuardar(b), 'image/webp', 0.9)}>
                Guardar foto
            </button>
            <button className="px-4" onClick={onCancelar}>Cancelar</button>
        </div>
    )
}