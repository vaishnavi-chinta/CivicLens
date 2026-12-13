import {useEffect,useState} from 'react'
import {categories,statuses,teams,sites,date,days,related,recurrence,hotspots,service,photo} from './memory'
import './App.css'

const nav = [
  ['/citizen','Overview'],['/report','Report an issue'],['/complaints','My complaints'],
  ['/authority','Overview'],['/incidents','Incidents'],['/memory','Infrastructure memory'],['/hotspots','Hotspot map'],['/inspections','Inspections'],
]
const route=()=>location.hash.slice(1)||'/'
const go=path=>{location.hash=path}
const link=path=>'#'+path
const id=()=> 'CL-'+crypto.randomUUID().slice(0,8).toUpperCase()
const now=()=>new Date().toISOString()
const secret=async (email,password)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email+':'+password))),byte=>byte.toString(16).padStart(2,'0')).join('')
function Badge({children}) {return <span className={'badge '+(children==='Resolved'?'green':children==='High'||children==='In progress'?'orange':'')}>{children}</span>}
function Head({label,title,children}) {return <div className="heading"><div className="eyebrow">{label}</div><h1>{title}</h1>{children&&<p>{children}</p>}</div>}
function Empty({children}) {return <div className="card empty">{children}</div>}
function PhotoInput({value,onChange,required=false}) {
  const [error,setError]=useState('')
  return <label>Photograph {required?'':'(optional)'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" required={required&&!value} onChange={async event=>{
    setError('')
    try {onChange(await photo(event.target.files[0]))}catch(err){onChange('');event.target.value='';setError(err.message)}
  }}/>{error&&<small role="alert">{error}</small>}{value&&<img className="preview" alt="Selected evidence" src={value}/>}</label>
}
function Landing({incidents}) {
  return <><section className="hero"><div><div className="eyebrow">CIVIC REPORTING & INFRASTRUCTURE INTELLIGENCE</div><h1>See a problem.<br/>Help fix it.</h1><p>Report infrastructure issues, track repairs, and help your community spot failures that keep coming back.</p><div className="actions"><a className="button" href="#/report">Report an issue <span>↗</span></a><a className="button secondary" href="#/authority">Authority workspace</a></div></div><div className="hero-panel"><span className="eyebrow">INFRASTRUCTURE MEMORY</span><strong>Every repair<br/>has a history.</strong><div className="signal">◉ Report received <span>01</span></div><div className="signal">✓ Repair recorded <span>02</span></div><div className="signal">↻ Repeat failure detected <span>03</span></div></div></section>
  <section className="section"><div className="eyebrow">DEMO ACTIVITY</div><Stats incidents={incidents}/></section><section className="section"><h2>How CivicLens works</h2><div className="cards">{[['Report it','Send a photo and the location of an issue.'],['Track the repair','Follow status changes from the citizen portal.'],['Find repeat failures','Review past repairs and see where inspection is recommended.']].map(([title,body])=><article className="card" key={title}><h3>{title}</h3><p>{body}</p></article>)}</div><a href="#/citizen">Open the citizen portal →</a></section></>
}
function Stats({incidents}) {
  const done=incidents.filter(i=>i.status==='Resolved')
  const duration=done.map(i=>days(i.at,i.repair?.at??i.updates.at(-1).at))
  return <div className="stats">{[['Total incidents',incidents.length],['Pending',incidents.length-done.length],['Resolved',done.length],['Repeat failures',incidents.filter(i=>recurrence(i,incidents)).length],['Avg. resolution',duration.length?(duration.reduce((a,b)=>a+b,0)/duration.length).toFixed(1)+' days':'—']].map(([name,value])=><div className="card metric" key={name}><span>{name}</span><strong>{value}</strong></div>)}</div>
}
function Auth({role,data,save}) {
  const [register,setRegister]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function submit(event) {
    event.preventDefault()
    const fields=new FormData(event.currentTarget)
    const email=fields.get('email').trim().toLowerCase()
    setError('')
    setBusy(true)
    try {
      const digest=await secret(email,fields.get('password'))
      const existing=data.accounts.find(account=>account.email===email)
      if(register&&existing) throw new Error('An account already exists for this email.')
      if(!register&&existing?.digest!==digest) throw new Error('Email or password is incorrect.')
      const account=existing??{id:crypto.randomUUID(),email,digest}
      save({...data,accounts:existing?data.accounts:[...data.accounts,account],session:{role:'citizen',owner:account.id}})
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  return <><Head label="DEMO ACCESS" title={role==='authority'?'Authority workspace':'Citizen portal'}>Accounts and activity are stored in this browser for the demo.</Head><div className="card access"><h2>{role==='authority'?'Maintenance team access':register?'Create your account':'Sign in to your account'}</h2>{role==='citizen'&&<><form onSubmit={submit}><label>Email<input name="email" type="email" required autoComplete="email"/></label><label>Password<input name="password" type="password" minLength={6} required autoComplete={register?'new-password':'current-password'}/></label>{error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?'Working…':register?'Register':'Sign in'}</button></form><button className="text" onClick={()=>{setRegister(!register);setError('')}}>{register?'Already registered? Sign in':'New here? Register'}</button></>}<button className="secondary" onClick={()=>save({...data,session:{role,owner:'demo'}})}>Continue as demo {role}</button></div></>
}
function Report({data,createIncident}) {
  const [image,setImage]=useState('')
  const [site,setSite]=useState(sites[0].id)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
    async function submit(event) {
    event.preventDefault()
    if (busy) return

    const f = new FormData(event.currentTarget)
    const title = f.get('title').trim()
    const description = f.get('description').trim()

    if (!title || !description || !image) {
      setError('Enter a title and description and wait for the photo preview.')
      return
    }

    const lat = Number(f.get('lat'))
    const lng = Number(f.get('lng'))

    const location = sites.find(s => s.id === site) ?? {
      id: 'gps-' + lat.toFixed(5) + ',' + lng.toFixed(5),
      name: f.get('location').trim() || 'Custom location',
      lat,
      lng
    }

    const at = now()

    const item = {
      id: id(),
      title,
      description,
      site: location,
      category: f.get('category'),
      severity: f.get('severity'),
      photo: image,
      owner: data.session.owner,
      at,
      status: 'Reported',
      updates: [{status: 'Reported', at}]
    }

    try {
      setBusy(true)
      const created = await createIncident(item)
      go('/complaints/' + created.id)
    } catch (err) {
      setError(err.message || 'Could not submit report.')
    } finally {
      setBusy(false)
    }
  }
  return <><Head label="CITIZEN PORTAL" title="Report an issue">Share enough detail for a maintenance team to find and assess the issue.</Head><form className="card form" onSubmit={submit}><label>Issue title<input name="title" required maxLength={100}/></label><label>Description<textarea name="description" required maxLength={1000}/></label><div className="pair"><label>Category<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Severity<select name="severity" defaultValue="Medium">{['Low','Medium','High'].map(c=><option key={c}>{c}</option>)}</select></label></div><label>Location<select value={site} onChange={e=>setSite(e.target.value)}>{sites.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}<option value="custom">Enter coordinates</option></select></label>{site==='custom'&&<><label>Location name<input name="location" required maxLength={120}/></label><div className="pair"><label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" required/></label><label>Longitude<input name="lng" type="number" step="any" min="-180" max="180" required/></label></div></>}<PhotoInput required value={image} onChange={setImage}/>{error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy ? 'Submitting…' : 'Submit report →'}</button></form></>
}


  
function Queue({items,authority=false}) {
  const [search,setSearch]=useState('')
  const [status,setStatus]=useState('')
  const [category,setCategory]=useState('')
  const filtered=items.filter(i=>(!status||status===i.status)&&(!category||category===i.category)&&[i.title,i.site.name,i.id].some(v=>v.toLowerCase().includes(search.trim().toLowerCase())))
  return <><div className="filters"><input aria-label="Search incidents" placeholder="Search title, location or ID" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select><select aria-label="Filter by category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(s=><option key={s}>{s}</option>)}</select></div>{filtered.length?<div className="list">{filtered.map(i=><a className="card row" key={i.id} href={link((authority?'/incidents/':'/complaints/')+i.id)}><div><small>{i.id} · {i.category}</small><h3>{i.title}</h3><p>{i.site.name} · {date(i.at)}</p></div><Badge>{i.status}</Badge></a>)}</div>:<Empty>No incidents match this view.</Empty>}</>
}
function Incident({item,data,updateIncident,authority}) {
  const [evidence,setEvidence]=useState(item.repair?.evidence??'')
  const [error,setError]=useState('')
  const links=related(item,data.incidents)
  const repeat=recurrence(item,data.incidents)
  async function update(event) {
    event.preventDefault()
    const f=new FormData(event.currentTarget), status=f.get('status'), team=f.get('team')
    const action=f.get('action').trim(), dateValue=f.get('repairDate'), at=now()
    const complete=f.has('complete')
    if((complete||action||dateValue||evidence)&&(!action||!dateValue||!team)){setError('A repair needs a date, action and responsible team.');return}
    const repairAt=dateValue===item.repair?.at.slice(0,10)?item.repair.at:dateValue===at.slice(0,10)?at:dateValue===item.at.slice(0,10)?item.at:new Date(dateValue||at).toISOString()
    if(dateValue&&(repairAt<item.at||repairAt>at)){setError('Choose a repair date between the report date and today.');return}
    if(status==='Resolved'&&!complete){setError('Mark the repair complete before resolving the incident.');return}
    const repair=action?{action,at:repairAt,team,complete,evidence}:undefined
   const next = {...item, team, status, repair}

setError('')

try {
  await updateIncident(next)
} catch (err) {
  setError(err.message || 'Could not update incident.')
}
  }
  return <><a href={authority?'#/incidents':'#/complaints'}>← Back to {authority?'incidents':'complaints'}</a><Head label={item.id} title={item.title}>{item.site.name} · {item.category} · Reported {date(item.at)}</Head><div className="split"><div className="list"><section className="card"><div className="actions"><Badge>{item.status}</Badge><Badge>{item.severity}</Badge></div><p>{item.description}</p>{item.photo&&<img className="preview" src={item.photo} alt="Reported issue"/>}<p>{item.team&&'Assigned to '+item.team}</p></section><section className="card"><h2>Updates & repair</h2>{[...item.updates].reverse().map((u,n)=><p key={n}><strong>{u.status}</strong> · {date(u.at)} {u.note&&'· '+u.note}</p>)}{item.repair&&<><p><strong>{item.repair.complete?'Repair completed':'Repair planned'}</strong> · {date(item.repair.at)} · {item.repair.team}</p><p>{item.repair.action}</p>{item.repair.evidence&&<img className="preview" alt="Repair evidence" src={item.repair.evidence}/>}</>}</section></div>{authority&&<div className="list"><form className="card form" onSubmit={update}><h2>Manage incident</h2><div className="pair"><label>Status<select name="status" defaultValue={item.status}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label>Team<select name="team" defaultValue={item.team??item.repair?.team??''}><option value="">Unassigned</option>{teams.map(t=><option key={t}>{t}</option>)}</select></label></div><label>Repair date<input name="repairDate" type="date" defaultValue={item.repair?.at.slice(0,10)} max={now().slice(0,10)}/></label><label>Repair action<textarea name="action" defaultValue={item.repair?.action}/></label><PhotoInput value={evidence} onChange={setEvidence}/><label className="check"><input name="complete" type="checkbox" defaultChecked={item.repair?.complete}/> Repair complete</label>{error&&<p role="alert">{error}</p>}<button>Save incident</button></form><section className="card"><h2>Related history</h2>{repeat&&<p className="callout">Similar issue returned {repeat.interval} days after a completed repair.</p>}{links.length?links.map(({other,exact,distance})=><p key={other.id}><a href={link('/incidents/'+other.id)}>{other.title}</a><br/><small>{exact?'Same location and category':'Possible match · same category, '+distance+' m away'} · {date(other.at)}</small></p>):<p>No earlier matching reports.</p>}</section></div>}</div></>
}
function Analytics({items,groups}) {
  const max=Math.max(1,...categories.map(c=>items.filter(i=>i.category===c).length))
  const intervals=items.map(i=>recurrence(i,items)?.interval).filter(n=>n!==undefined)
  return <><Stats incidents={items}/><div className="split section"><section className="card"><h2>Incidents by category</h2>{categories.map(c=>{const count=items.filter(i=>i.category===c).length;return <div className="barrow" key={c}><span>{c}</span><progress max={max} value={count} aria-label={c}/><strong>{count}</strong></div>})}</section><section className="card"><h2>Repeat failures by location</h2>{groups.filter(g=>g.repeats.length).slice(0,5).map(g=><p key={g.site.id}><a href={link('/memory?site='+encodeURIComponent(g.site.id))}>{g.site.name}</a> · {g.repeats.length}</p>)}<p>{intervals.length?'Observed recurrence intervals: '+intervals.sort((a,b)=>a-b).join(', ')+' days':'No recurrence intervals yet.'}</p><a href="#/hotspots">Explore hotspot map →</a></section></div></>
}
function Locations({groups,view,data,siteId,createInspection}) {
  const [selected,setSelected]=useState(siteId||groups[0]?.site.id)
  const group=groups.find(g=>g.site.id===selected)??groups[0]
  if(view==='/inspections') return (

  <div className="list">
    {groups.some(g=>g.reasons.length || data.inspections?.[g.site.id])
      ? groups.filter(g=>g.reasons.length || data.inspections?.[g.site.id]).map(g=>(
        <article className="card" key={g.site.id}>
          <Badge>{g.repeats.length?'Repeat failure':'Review recommended'}</Badge>
          <h3>
            <a href={link('/memory?site='+encodeURIComponent(g.site.id))}>
              {g.site.name}
            </a>
          </h3>

          <ul>
            {g.reasons.map(r=><li key={r}>{r}</li>)}
          </ul>

          <form className="actions" onSubmit={async event=>{
            event.preventDefault()
const form = event.currentTarget
const result = new FormData(form).get('outcome').trim()

            try {
              await createInspection({
                siteId: g.site.id,
                siteName: g.site.name,
                result,
              })
              form.reset()
            } catch(err) {
              alert(err.message || 'Could not save inspection.')
            }
          }}>
            <input
              name="outcome"
              aria-label="Inspection outcome"
              placeholder="Record review outcome"
              defaultValue=""
              required
            />
            <button>Save outcome</button>
          </form>

          {data.inspections[g.site.id] && (
            <p>
              Review recorded {date(data.inspections[g.site.id].at)} ·
              {data.inspections[g.site.id].result}
            </p>
          )}
        </article>
      ))
      : <Empty>No locations currently meet the inspection rules.</Empty>
    }
 </div>
)
  if(!group) return <Empty>Location history will appear after the first report.</Empty>

  const minLat=Math.min(...groups.map(g=>g.site.lat)), minLng=Math.min(...groups.map(g=>g.site.lng))
  const latSpan=Math.max(.002,Math.max(...groups.map(g=>g.site.lat))-minLat)
  const lngSpan=Math.max(.002,Math.max(...groups.map(g=>g.site.lng))-minLng)

  return <div className="split"><div>{view==='/hotspots'?<div className="geo card" aria-label="Geographic plot of reported locations"><span className="north">↑ N</span>{groups.map(g=><button className={'pin '+(g.repeats.length?'hot':'')} key={g.site.id} aria-label={g.site.name} aria-pressed={g===group} title={g.site.name} style={{left:10+80*(g.site.lng-minLng)/lngSpan+'%',top:90-80*(g.site.lat-minLat)/latSpan+'%'}} onClick={()=>setSelected(g.site.id)}>{g.repeats.length||'•'}</button>)}<span className="legend">● Report location &nbsp; <b>● Repeat failure</b></span></div>:null}<div className="list">{groups.map(g=><button className="card choice" aria-pressed={g===group} key={g.site.id} onClick={()=>setSelected(g.site.id)}>{g.site.name}<small>{g.items.length} reports · {g.repeats.length} repeats</small></button>)}</div></div><article className="card"><h2>{group.site.name}</h2><p>{group.site.lat.toFixed(5)}, {group.site.lng.toFixed(5)}</p><p>{group.items.length} incidents · {group.repeats.length} repeat failures</p><p>Last repair {date(group.repair?.at)} · Latest status <Badge>{group.items[0].status}</Badge></p><p>Recurrence intervals {group.repeats.map(r=>r.interval+' days').join(', ')||'—'}</p><h3>Location timeline</h3>{group.items.flatMap(i=>[{at:i.at,label:'Reported',i},...(i.repair?[{at:i.repair.at,label:i.repair.complete?'Repaired':'Repair planned',i}]:[])]).sort((a,b)=>b.at.localeCompare(a.at)).map(({i,at,label})=><div className="timeline" key={i.id+label}><small>{date(at)} · {label}</small><a href={link('/incidents/'+i.id)}>{i.title}</a>{label!=='Reported'&&<p>{i.repair.action} · {i.repair.team}</p>}</div>)}</article></div>
}
export default function App() {
  const [path,setPath]=useState(route)
  const [data,setData]=useState(null)
  const [error,setError]=useState('')
 useEffect(() => {
  const change = () => {
    setPath(route())
    window.scrollTo(0, 0)
  }

  window.addEventListener('hashchange', change)

  async function loadData() {
    try {
     const localData = service.read()
const incidents = await service.getIssues()
const savedInspections = await service.getInspections()

const inspections = {}

savedInspections.forEach(inspection => {
  if (!inspections[inspection.siteId]) {
    inspections[inspection.siteId] = inspection
  }
})

setData({
  ...localData,
  incidents,
  inspections,
})
    } catch (err) {
      setError('Could not load CivicLens data. ' + err.message)
    }
  }

  loadData()

  return () => window.removeEventListener('hashchange', change)
}, [])
  function save(next) {
    try{service.save(next);setData(next);setError('');return true}catch(err){setError('Could not save demo changes. '+err.message);return false}
  }

  async function createIncident(item) {
  const created = await service.createIssue(item)

  setData(prev => ({
    ...prev,
    incidents: [created, ...prev.incidents],
  }))

  return created
}


async function updateIncident(item) {
  const updated = await service.updateIssue({
    id: item.id,
    status: item.status,
    team: item.team || '',
    repair: item.repair ?? null,
  })

  setData(prev => ({
    ...prev,
    incidents: prev.incidents.map(i =>
      i.id === updated.id ? updated : i
    ),
  }))

  return updated
}

async function createInspection(inspection) {
  const created = await service.createInspection(inspection)

  setData(prev => ({
    ...prev,
    inspections: {
      ...prev.inspections,
      [created.siteId]: created,
    },
  }))

  return created
}

  const [view,query]=path.split('?')
  const [,page,itemId]=view.split('/')
  const authority=['authority','incidents','memory','hotspots','inspections'].includes(page)
  const role=authority?'authority':'citizen'
  const active=data?.session?.role===role
  let body
  if(!data) body=error?<Empty>Demo data is unavailable.</Empty>:<p role="status">Loading CivicLens…</p>
  else if(view==='/') body=<Landing incidents={data.incidents}/>
  else if(!active) body=<Auth key={role} role={role} data={data} save={save}/>
  else {
    const mine=data.incidents.filter(i=>i.owner===data.session.owner)
    const groups=authority?hotspots(data.incidents):[]
    const titles={memory:'Infrastructure memory',hotspots:'Failure hotspot map',inspections:'Inspection recommendations'}
    if(itemId&&['incidents','complaints'].includes(page)) {
      const item=(authority?data.incidents:mine).find(i=>i.id===itemId)
     body=item?<Incident key={item.id} item={item} data={data} updateIncident={updateIncident} authority={authority}/>:<Empty>Complaint unavailable. <a href={authority?'#/incidents':'#/complaints'}>Return to list</a></Empty>
    }else if(page==='report') body=<Report data={data} createIncident={createIncident}/>
    else if(page==='citizen') body=<><Head label="CITIZEN PORTAL" title="Your civic activity">Report an issue or follow the latest maintenance updates.</Head><a className="button" href="#/report">Report an issue →</a><section className="section"><h2>Your recent complaints</h2><Queue items={mine.slice(0,4)}/></section></>
    else if(page==='complaints'||page==='incidents') body=<><Head label={authority?'AUTHORITY WORKSPACE':'CITIZEN PORTAL'} title={authority?'Incident management':'My complaints'}>Search by title, location or tracking ID.</Head><Queue key={page} items={authority?data.incidents:mine} authority={authority}/></>
    else if(page==='authority') body=<><Head label="AUTHORITY WORKSPACE" title="Infrastructure overview">Track service activity and identify where failures recur.</Head><Analytics items={data.incidents} groups={groups}/><a className="button" href="#/incidents">Manage incidents →</a></>
    else if(titles[page]) body=<><Head label="AUTHORITY WORKSPACE" title={titles[page]}>{page==='inspections'?'Use the evidence below to prioritize human review.':'Explore reports, completed repairs and similar failures within 75 m.'}</Head><Locations key={path} groups={groups} view={view} data={data} createInspection={createInspection} siteId={new URLSearchParams(query).get('site')}/></>
    else body=<Empty>Page unavailable. <a href="#/">Go home</a></Empty>
  }
  return <><header><a className="brand" href="#/"><span>◈</span> CivicLens</a><div className="actions"><a href="#/citizen">Citizen portal</a><a href="#/authority">Authority</a>{data?.session&&<button className="text" onClick={()=>save({...data,session:null})}>Sign out</button>}</div></header><div className="demo">DEMONSTRATION MODE <span>Sample data and browser-local activity</span></div>{view!=='/'&&active&&<nav aria-label={role+' navigation'}>{(authority?nav.slice(3):nav.slice(0,3)).map(([url,label])=><a aria-current={view===url||view.startsWith(url+'/')?'page':undefined} href={link(url)} key={url}>{label}</a>)}</nav>}<main>{error&&<p role="alert" className="alert">{error}</p>}{body}</main><footer>CivicLens <span>Civic reporting & infrastructure memory</span></footer></>
}


