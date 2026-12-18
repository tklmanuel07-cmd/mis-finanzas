import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  House, ArrowDownCircle, ArrowUpCircle, Wallet, PiggyBank, CalendarDays, ChartColumn,
  List, LogOut, Ellipsis, Tags, HandCoins, User,
} from 'lucide-react'
import '@fontsource/yomogi'
import { supabase } from './supabase'
import Barra from './Barra'
import Login from './Login'
import NuevaClave from './NuevaClave'
import Dashboard from './Dashboard'
import Movimientos from './Movimientos'
import Presupuestos from './Presupuestos'
import Prestamos from './Prestamos'
import Metas from './Metas'
import Calendario from './Calendario'
import Estadisticas from './Estadisticas'
import Historial from './Historial'
import Categorias from './Categorias'
import Perfil from './Perfil'
import RegistroRapido from './RegistroRapido'
import Avisos from './Avisos'
import Efectos from './Efectos'

const secciones = [
  { id: 'inicio', nombre: 'Inicio', jp: '我が家', Icono: House },
  { id: 'gasto', nombre: 'Gastos', jp: '支出', Icono: ArrowUpCircle },
  { id: 'ingreso', nombre: 'Ingresos', jp: '収入', Icono: ArrowDownCircle },
  { id: 'meta', nombre: 'Metas', jp: '目標', Icono: PiggyBank },
  { id: 'presupuesto', nombre: 'Presupuestos', jp: '予算', Icono: Wallet },
  { id: 'prestamo', nombre: 'Préstamos', jp: '貸借', Icono: HandCoins },
  { id: 'calendario', nombre: 'Calendario', jp: '暦', Icono: CalendarDays },
  { id: 'estadistica', nombre: 'Estadísticas', jp: '統計', Icono: ChartColumn },
  { id: 'historial', nombre: 'Historial', jp: '履歴', Icono: List },
  { id: 'categoria', nombre: 'Categorías', jp: '分類', Icono: Tags },
  { id: 'perfil', nombre: 'Perfil', jp: '自分', Icono: User },
] as const

type Vista = (typeof secciones)[number]['id']

function Contenido({ vista }: { vista: Vista }) {
  switch (vista) {
    case 'inicio': return <Dashboard />
    case 'gasto':
    case 'ingreso': return <Movimientos key={vista} tipo={vista} />
    case 'meta': return <Metas />
    case 'presupuesto': return <Presupuestos />
    case 'prestamo': return <Prestamos />
    case 'calendario': return <Calendario />
    case 'estadistica': return <Estadisticas />
    case 'historial': return <Historial />
    case 'categoria': return <Categorias />
    case 'perfil': return <Perfil />
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [listo, setListo] = useState(false)
  const [vista, setVista] = useState<Vista>('inicio')
  const [mas, setMas] = useState(false)
  const [version, setVersion] = useState(0)
  const [foto, setFoto] = useState('')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      setListo(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    supabase.from('perfiles').select('foto').maybeSingle().then(async ({ data }) => {
      if (!data?.foto) return setFoto('')
      const r = await supabase.storage.from('perfil').createSignedUrl(data.foto, 3600)
      setFoto(r.data?.signedUrl ?? '')
    })
  }, [session, vista])

  useEffect(() => {
    const ir = (e: Event) => { setVista((e as CustomEvent<Vista>).detail); window.scrollTo(0, 0) }
    window.addEventListener('ir-a', ir)
    return () => window.removeEventListener('ir-a', ir)
  }, [])

  if (!listo) return <p className="p-6">Cargando…</p>
  if (!session) return <Login />
  if (new URLSearchParams(window.location.search).has('recuperar')) return <NuevaClave />

  function ir(v: Vista) {
    setVista(v)
    setMas(false)
    window.scrollTo(0, 0)
  }

  const boton = ({ id, nombre, Icono }: (typeof secciones)[number], texto: boolean) => (
    <button key={id} className="br-item" data-activo={vista === id}
      onClick={() => ir(id)} title={nombre} aria-label={nombre}>
      <Icono size={21} />{texto && nombre}
    </button>
  )
  const yo = (
    <button className="br-yo" onClick={() => ir('perfil')} aria-label="Perfil"
      aria-current={vista === 'perfil' ? 'page' : undefined}>
      {foto ? <img src={foto} alt="" /> : <User size={20} />}
    </button>
  )
  const nuevo = <RegistroRapido onGuardado={() => setVersion(v => v + 1)} />
  const actual = secciones.find(s => s.id === vista)!
  const enMenu = secciones.slice(4, 10)

  return (
    <div className="min-h-screen">
      <Efectos />
      <Barra vertical vista={vista}>
        {secciones.slice(0, 5).map(s => boton(s, false))}
        {nuevo}
        {secciones.slice(5, 10).map(s => boton(s, false))}
        <button className="br-item" onClick={() => supabase.auth.signOut()}
          aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={20} /></button>
        {yo}
      </Barra>

      <main className="relative z-10 space-y-4 p-4 pb-32 md:pb-6 md:pl-32">
        <div className="titulo" role="heading" aria-level={1}>
          <b>{actual.jp[0]}</b>{actual.jp.slice(1)}<small>{actual.nombre}</small>
        </div>
        {vista !== 'calendario' && <Avisos key={`${vista}-${version}`} />}
        <Contenido key={version} vista={vista} />
      </main>

      {mas && (
        <div className="br-menu">
          {enMenu.map(({ id, nombre, Icono }) => (
            <button key={id} onClick={() => ir(id)}><Icono size={18} />{nombre}</button>
          ))}
          <button onClick={() => supabase.auth.signOut()}><LogOut size={18} />Cerrar sesión</button>
        </div>
      )}

      <Barra vista={vista}>
        {yo}
        {boton(secciones[0], true)}
        {boton(secciones[1], true)}
        {nuevo}
        {boton(secciones[2], true)}
        {boton(secciones[3], true)}
        <button className="br-item" aria-expanded={mas} onClick={() => setMas(!mas)}
          data-activo={enMenu.some(s => s.id === vista)}>
          <Ellipsis size={21} />Más
        </button>
      </Barra>
    </div>
  )
}