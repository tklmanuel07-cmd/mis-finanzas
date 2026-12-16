import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import Login from './Login'
import Dashboard from './Dashboard'
import Graficos from './Graficos'
import Movimientos from './Movimientos'
import Presupuestos from './Presupuestos'
import Metas from './Metas'
import Calendario from './Calendario'
import Estadisticas from './Estadisticas'
import Historial from './Historial'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [listo, setListo] = useState(false)
  const [vista, setVista] = useState<'inicio' | 'gasto' | 'ingreso' | 'presupuesto' | 'meta' | 'calendario' | 'estadistica' | 'historial'>('inicio')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSession(s)
      setListo(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!listo) return <p className="p-6">Cargando…</p>
  if (!session) return <Login />

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6 space-y-4">
      <p>Sesión iniciada como {session.user.email}</p>
      <button
        className="rounded-lg bg-slate-700 px-4 py-2"
        onClick={() => supabase.auth.signOut()}
      >
        Cerrar sesión
      </button>
      <nav className="flex flex-wrap gap-2">
        {(['inicio', 'gasto', 'ingreso', 'presupuesto', 'meta', 'calendario', 'estadistica', 'historial'] as const).map(v => (
          <button
            key={v}
            onClick={() => setVista(v)}
            className={`rounded-lg px-4 py-2 ${vista === v ? 'bg-emerald-600' : 'bg-slate-800'}`}
          >
            {{
              inicio: 'Inicio',
              gasto: 'Gastos',
              ingreso: 'Ingresos',
              presupuesto: 'Presupuestos',
              meta: 'Metas',
              calendario: 'Calendario',
              estadistica: 'Estadísticas',
              historial: 'Historial',
            }[v]}
          </button>
        ))}
      </nav>
      {vista === 'inicio'
        ? <div className="space-y-4"><Dashboard /><Graficos /></div>
        : vista === 'presupuesto'
          ? <Presupuestos />
          : vista === 'meta'
            ? <Metas />
            : vista === 'calendario'
              ? <Calendario />
              : vista === 'estadistica'
                ? <Estadisticas />
                : vista === 'historial'
                  ? <Historial />
                  : <Movimientos key={vista} tipo={vista} />}
    </main>
  )
}