import {
    Utensils, Bus, House, Lightbulb, GraduationCap, Gamepad2, HeartPulse, ShoppingBag,
    Repeat, PartyPopper, Candy, Banknote, Laptop, Box, Store, Tag,
} from 'lucide-react'

const iconos: Record<string, typeof Tag> = {
    'Alimentación': Utensils, 'Transporte': Bus, 'Vivienda': House, 'Servicios': Lightbulb,
    'Educación': GraduationCap, 'Entretenimiento': Gamepad2, 'Salud': HeartPulse,
    'Compras': ShoppingBag, 'Suscripciones': Repeat, 'Salidas': PartyPopper,
    'Antojos': Candy, 'Dinero recibido': Banknote, 'Trabajo independiente': Laptop,
    'Modelado 3D': Box, 'Ventas': Store,
}

export default function IconoCategoria({ nombre }: { nombre?: string }) {
    const Icono = iconos[nombre ?? ''] ?? Tag
    return <Icono size={18} className="mr-2 inline shrink-0 text-[#8294BA]" />
}