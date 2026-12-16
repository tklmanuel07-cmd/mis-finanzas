import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  House, ArrowDownCircle, ArrowUpCircle, Wallet, PiggyBank,
  CalendarDays, ChartColumn, List, LogOut, Ellipsis, Tags, User, HandCoins,
} from 'lucide-react'

import { supabase } from './supabase'
import Login from './Login'
import Dashboard from './Dashboard'
import Graficos from './Graficos'
import Movimientos from './Movimientos'
import Presupuestos from './Presupuestos'
import Metas from './Metas'
import Prestamos from './Prestamos'
import Calendario from './Calendario'
import Estadisticas from './Estadisticas'
import Historial from './Historial'
import Categorias from './Categorias'
import Perfil from './Perfil'
import RegistroRapido from './RegistroRapido'
import NuevaClave from './NuevaClave'
import Avisos from './Avisos'

const secciones = [
  { id: 'inicio', nombre: 'Inicio', Icono: House },
  { id: 'gasto', nombre: 'Gastos', Icono: ArrowUpCircle },
  { id: 'ingreso', nombre: 'Ingresos', Icono: ArrowDownCircle },
  { id: 'meta', nombre: 'Metas', Icono: PiggyBank },
  { id: 'presupuesto', nombre: 'Presupuestos', Icono: Wallet },
  { id: 'prestamo', nombre: 'Préstamos', Icono: HandCoins },
  { id: 'calendario', nombre: 'Calendario', Icono: CalendarDays },
  { id: 'estadistica', nombre: 'Estadísticas', Icono: ChartColumn },
  { id: 'historial', nombre: 'Historial', Icono: List },
  { id: 'categoria', nombre: 'Categorías', Icono: Tags },
  { id: 'perfil', nombre: 'Perfil', Icono: User },
] as const

type Vista = (typeof secciones)[number]['id']

function Contenido({ vista }: { vista: Vista }) {
  switch (vista) {
    case 'inicio':
      return (
        <div className="space-y-4">
          <Dashboard />
          <Graficos />
        </div>
      )

    case 'gasto':
    case 'ingreso':
      return <Movimientos key={vista} tipo={vista} />

    case 'meta':
      return <Metas />

    case 'presupuesto':
      return <Presupuestos />

    case 'prestamo':
      return <Prestamos />

    case 'calendario':
      return <Calendario />

    case 'estadistica':
      return <Estadisticas />

    case 'historial':
      return <Historial />

    case 'categoria':
      return <Categorias />

    case 'perfil':
      return <Perfil />
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [listo, setListo] = useState(false)
  const [vista, setVista] = useState<Vista>('inicio')
  const [mas, setMas] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSession(s)
      setListo(true)
    })

    return () => data.subscription.unsubscribe()
  }, [])

  if (!listo) return <p className="p-6">Cargando…</p>

  if (!session) return <Login />

  if (new URLSearchParams(window.location.search).has('recuperar')) {
    return <NuevaClave />
  }

  function ir(v: Vista) {
    setVista(v)
    setMas(false)
    window.scrollTo(0, 0)
  }

  const activo = 'bg-[#8294BA]/30 text-[#252D43] dark:text-[#EEF1FA]'
  const inactivo = 'text-[#5F6880] dark:text-[#AEB6CC]'

  return (
    <div className="min-h-screen">

      {/* Computadora: barra lateral */}
      <aside className="fixed left-4 top-4 bottom-4 hidden w-16 flex-col items-center gap-2 overflow-y-auto rounded-full border border-[#E1E6F0] bg-[#DCE1F0] py-4 md:flex dark:border-[#343D5C] dark:bg-[#222941]">

        {secciones.map(({ id, nombre, Icono }) => (
          <button
            key={id}
            onClick={() => ir(id)}
            title={nombre}
            aria-label={nombre}
            aria-current={vista === id ? 'page' : undefined}
            className={`shrink-0 rounded-full p-3 transition-colors ${vista === id ? activo : inactivo
              }`}
          >
            <Icono size={22} />
          </button>
        ))}

        <button
          onClick={() => supabase.auth.signOut()}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className={`mt-auto shrink-0 rounded-full p-3 ${inactivo}`}
        >
          <LogOut size={22} />
        </button>
      </aside>

      {/* Contenido principal */}
      <main className="space-y-4 p-4 pb-28 md:pb-6 md:pl-28">

        <h1 className="text-lg font-bold">
          Mis Finanzas / {secciones.find(s => s.id === vista)?.nombre}
        </h1>

        {/* Avisos de presupuestos */}
        <Avisos key={`${vista}-${version}`} />

        <Contenido key={version} vista={vista} />

        {/* Registro rápido */}
        <RegistroRapido
          onGuardado={() => setVersion(v => v + 1)}
        />

      </main>

      {/* Teléfono: barra inferior */}
      <nav className="fixed inset-x-0 bottom-0 border-t border-[#E1E6F0] bg-[#FFFFFF] pb-[env(safe-area-inset-bottom)] md:hidden dark:border-[#343D5C] dark:bg-[#222941]">

        {mas && (
          <div className="grid grid-cols-2 gap-2 border-b border-[#E1E6F0] p-3 dark:border-[#343D5C]">

            {secciones.slice(4).map(({ id, nombre, Icono }) => (
              <button
                key={id}
                onClick={() => ir(id)}
                className={`flex items-center gap-2 rounded-xl p-3 ${vista === id ? activo : inactivo
                  }`}
              >
                <Icono size={20} />
                {nombre}
              </button>
            ))}

            <button
              onClick={() => supabase.auth.signOut()}
              className={`col-span-2 flex items-center justify-center gap-2 p-3 ${inactivo}`}
            >
              <LogOut size={20} />
              Cerrar sesión
            </button>

          </div>
        )}

        <div className="grid grid-cols-5 text-xs">

          {secciones.slice(0, 4).map(({ id, nombre, Icono }) => (
            <button
              key={id}
              onClick={() => ir(id)}
              className={`flex flex-col items-center gap-1 py-2 ${vista === id ? activo : inactivo
                }`}
            >
              <Icono size={22} />
              {nombre}
            </button>
          ))}

          <button
            onClick={() => setMas(!mas)}
            aria-expanded={mas}
            className={`flex flex-col items-center gap-1 py-2 ${mas ? activo : inactivo
              }`}
          >
            <Ellipsis size={22} />
            Más
          </button>

        </div>
      </nav>

    </div>
  )
}