export const categories = ['Pothole', 'Garbage', 'Water leakage', 'Streetlight', 'Drainage', 'Other']
export const statuses = ['Reported', 'In progress', 'Resolved']
export const teams = ['Road maintenance', 'Sanitation', 'Water services', 'Electrical']
export const sites = [
  {id:'park', name:'Park Avenue · Road segment', lat:12.973, lng:77.595},
  {id:'market', name:'Market Square · Drain', lat:12.978, lng:77.602},
  {id:'station', name:'Station Road · Streetlight', lat:12.968, lng:77.608},
]
const day = 86400000
export const days = (from,to=Date.now()) => Math.floor((new Date(to)-new Date(from))/day)
export const date = value => value ? new Date(value).toLocaleDateString() : '—'
const ago = n => new Date(Date.now()-n*day).toISOString()
const demo = [
  {id:'CL-1001', title:'Surface failure at Park Avenue', category:'Pothole', site:sites[0], at:ago(54), status:'Resolved', repair:{at:ago(48),action:'Patched damaged road surface',team:teams[0],complete:true}},
  {id:'CL-1002', title:'Pothole reopened near the crossing', category:'Pothole', site:sites[0], at:ago(36), status:'Resolved', repair:{at:ago(32),action:'Replaced loose asphalt',team:teams[0],complete:true}},
  {id:'CL-1003', title:'Deep pothole at bus stop', category:'Pothole', site:sites[0], at:ago(21),status:'In progress',team:teams[0]},
  {id:'CL-1004', title:'Standing water at the market', category:'Drainage', site:sites[1],at:ago(16),status:'Reported'},
  {id:'CL-1005', title:'Lamp out at station entrance',category:'Streetlight',site:sites[2],at:ago(4),status:'Reported'},
].map(item=>({owner:'demo',severity:'Medium',description:item.title,updates:[{status:'Reported',at:item.at},...(item.status==='Reported'?[]:[{status:item.status,at:item.repair?.at??ago(18)}])],...item}))
const meters = (a,b) => {
  const rad = Math.PI/180
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)))
}
export function related(item, incidents) {
  return incidents.filter(other=>other.id!==item.id && other.at<item.at && other.category===item.category)
    .map(other=>({other, exact:other.site.id===item.site.id, distance:Math.round(meters(item.site,other.site))}))
    .filter(link=>link.exact||link.distance<=75).sort((a,b)=>Number(b.exact)-Number(a.exact)||b.other.at.localeCompare(a.other.at))
}
export function recurrence(item, incidents) {
  const repaired = related(item,incidents).filter(({other})=>other.repair?.complete&&other.repair.at<item.at)
  const link = repaired.sort((a,b)=>Number(b.exact)-Number(a.exact)||b.other.repair.at.localeCompare(a.other.repair.at))[0]
  return link && {...link, interval:days(link.other.repair.at,item.at)}
}
export function hotspots(incidents) {
  const locations = new Map()
  incidents.forEach(item=>{
    const group = locations.get(item.site.id) ?? {site:item.site, items:[]}
    group.items.push(item)
    locations.set(item.site.id,group)
  })
  return [...locations.values()].map(group=>{
    group.items.sort((a,b)=>b.at.localeCompare(a.at))
    const repeats = group.items.map(item=>recurrence(item,incidents)).filter(Boolean)
    const repair = group.items.map(item=>item.repair).filter(r=>r?.complete).sort((a,b)=>b.at.localeCompare(a.at))[0]
    const reasons = []
    if(group.items.length>=3) reasons.push(group.items.length+' reports at this location')
    if(repeats.some(r=>r.interval<=30)) reasons.push('Similar issue returned '+Math.min(...repeats.map(r=>r.interval))+' days after repair')
    if(group.items.some(item=>item.status!=='Resolved'&&days(item.at)>=14)) reasons.push('An incident has been open at least 14 days')
    if(repeats.some(r=>!r.exact)) reasons.push('Similar failure within 75 m of a previous repair')
    return {...group,repeats,repair,reasons}
  }).sort((a,b)=>b.repeats.length-a.repeats.length||b.items.length-a.items.length)
}

const key = 'civiclens.demo.v1'

export const apiBaseUrl = ''

export const service = {
  read() {
    const saved = localStorage.getItem(key)
    return saved
      ? JSON.parse(saved)
      : { incidents: [], accounts: [], session: null, inspections: {} }
  },

  save(data) {
    const localData = {
      accounts: data.accounts,
      session: data.session,
      inspections: data.inspections,
    }
    localStorage.setItem(key, JSON.stringify(localData))
  },

  async getIssues() {
    const response = await fetch('/api/issues')
    if (!response.ok) throw new Error('Could not load issues from the server.')
    const result = await response.json()
    return result.issues
  },

  async createIssue(issue) {
    const response = await fetch('/api/issues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(issue),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.message || 'Could not create issue.')
    return result.issue
  },

  async updateIssue(issue) {
    const response = await fetch(`/api/issues/${encodeURIComponent(issue.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(issue),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.message || 'Could not update issue.')
    return result.issue
  },


    async getInspections() {
    const response = await fetch('/api/inspections')
    if (!response.ok) throw new Error('Could not load inspections.')
    const result = await response.json()
    return result.inspections
  },

  async createInspection(inspection) {
    const response = await fetch('/api/inspections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inspection),
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.error || 'Could not save inspection.')
    }

    return result.inspection
  },
}
export function photo(file) {
  if(!file?.size) return Promise.resolve('')
  if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>700000) return Promise.reject(new Error('Choose a JPEG, PNG, WebP or GIF image under 700 KB.'))
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(new Error('Could not read the selected image.'))
    reader.readAsDataURL(file)
  })
}

