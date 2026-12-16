import { createClient } from '@supabase/supabase-js'

const almacen = {
    getItem: (k: string) => localStorage.getItem(k) ?? sessionStorage.getItem(k),
    setItem: (k: string, v: string) => {
        const recordar = localStorage.getItem('recordar') !== 'no'
            ; (recordar ? sessionStorage : localStorage).removeItem(k)
            ; (recordar ? localStorage : sessionStorage).setItem(k, v)
    },
    removeItem: (k: string) => {
        localStorage.removeItem(k)
        sessionStorage.removeItem(k)
    },
}

export const supabase = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { storage: almacen } },
)