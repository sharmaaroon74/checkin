
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import Login from './Login'

type SchoolName = 'Bain' | 'QG' | 'MHE' | 'MC'
type Status = 'not_picked' | 'picked' | 'arrived' | 'checked' | 'skipped'

type Student = {
  id: string
  first_name: string
  last_name: string
  room_id: number | null
  school: SchoolName
  approved_pickups: string[]
  no_bus_days: string[]
  active: boolean
}

const todayKey = () => new Date().toISOString().slice(0,10)

export default function App() {
  const [ready, setReady] = useState(false)
  const [session, setSession] = useState<any>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [roster, setRoster] = useState<Record<string, Status>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string|null>(null)

  // Auth gate
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session ?? null); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  // Initial fetch (students + today roster), and make sure daily roster exists
  useEffect(() => {
    if (!session) return
    (async () => {
      setLoading(true); setError(null)
      const today = todayKey()

      // Ensure daily roster exists (auto-skip applied) — safe to call multiple times
      const reset = await supabase.rpc('api_daily_reset', { p_date: today })
      if (reset.error) console.warn('api_daily_reset:', reset.error.message)

      const sRes = await supabase.from('students').select('*').eq('active', true).order('last_name')
      if (sRes.error) { setError(sRes.error.message); setLoading(false); return }
      setStudents((sRes.data || []) as any)

      const rRes = await supabase.from('roster_status').select('*').eq('roster_date', today)
      if (rRes.error) { setError(rRes.error.message); setLoading(false); return }
      const map: Record<string, Status> = {}
      ;(rRes.data||[]).forEach((r:any)=>{ map[r.student_id] = r.current_status })
      setRoster(map)

      setLoading(false)
    })()
  }, [session])

  // Realtime updates – remember to enable Realtime for public.roster_status in Supabase
  useEffect(() => {
    if (!session) return
    const today = todayKey()
    const channel = supabase.channel('roster')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roster_status', filter: `roster_date=eq.${today}` },
        async (_payload) => {
          const rRes = await supabase.from('roster_status').select('*').eq('roster_date', today)
          const map: Record<string, Status> = {}
          ;(rRes.data||[]).forEach((r:any)=>{ map[r.student_id] = r.current_status })
          setRoster(map)
        })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session])

  // Action helpers (optimistic UI update)
  async function setStatus(studentId: string, status: Status, pickupPerson?: string) {
    const today = todayKey()
    const { error } = await supabase.rpc('api_set_status', {
      p_student_id: studentId,
      p_roster_date: today,
      p_new_status: status,
      p_pickup_person: pickupPerson ?? null,
      p_meta: { source: 'ui' }
    })
    if (error) {
      alert(error.message)
      return
    }
    // Optimistic UI update
    setRoster(prev => ({ ...prev, [studentId]: status }))
  }

  if (!ready) return null
  if (!session) return <Login onDone={()=>{}} />

  return (
    <div className="container" style={{paddingBottom:24}}>
      <div className="row spread" style={{marginTop:16}}>
        <div className="row" style={{gap:10}}>
          <div className="pill">Roster: <b>{todayKey()}</b></div>
          <button className="btn small" onClick={async ()=>{
            const { error } = await supabase.rpc('api_daily_reset', { p_date: todayKey() })
            if (error) alert(error.message)
          }}>Daily Reset</button>
        </div>
        <button className="btn" onClick={async ()=>{ await supabase.auth.signOut() }}>Sign Out</button>
      </div>

      <div className="card" style={{marginTop:16}}>
        <h2 className="heading">Students</h2>
        <p className="muted">Minimal skeleton wired to Supabase. Buttons call RPCs; roster updates optimistically and via realtime.</p>
        {loading && <p>Loading…</p>}
        {error && <p style={{color:'crimson'}}>{error}</p>}

        <div className="list" style={{marginTop:12}}>
          {students.map(s => {
            const st = roster[s.id] ?? 'not_picked'
            return (
              <div className="item" key={s.id}>
                <div>
                  <div className="heading">{s.first_name} {s.last_name}</div>
                  <div className="muted" style={{fontSize:13}}>Room {s.room_id ?? '-'} • {s.school} • Status: <b>{st}</b></div>
                </div>
                <div className="row">
                  <button className="btn small" onClick={()=>setStatus(s.id, 'picked')}>Picked</button>
                  <button className="btn small" onClick={()=>setStatus(s.id, 'arrived')}>Arrived</button>
                  <button className="btn small" onClick={()=>setStatus(s.id, 'checked')}>Checked</button>
                  <button className="btn small" onClick={()=>setStatus(s.id, 'skipped')}>Skip</button>
                </div>
              </div>
            )
          })}
          {!students.length && !loading && <div className="muted">No students yet. Insert rows in Supabase → <code>students</code>, then reload.</div>}
        </div>
      </div>
    </div>
  )
}
