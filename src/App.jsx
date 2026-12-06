import {useEffect,useRef,useState} from 'react'
import {createClient} from '@supabase/supabase-js'
const sb=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
const mail=u=>u.toLowerCase()+'@users.xabarchi.app'
const EMO=['😀','😂','😍','👍','🔥','🙏','😢','🎉']
const online=p=>p?.last_seen&&Date.now()-new Date(p.last_seen)<60000

function Auth(){
  const [reg,setReg]=useState(false),[u,setU]=useState(''),[p,setP]=useState(''),[n,setN]=useState(''),[e,setE]=useState('')
  async function go(){
    setE('');const un=u.trim().toLowerCase()
    if(!/^[a-z0-9_]{3,20}$/.test(un))return setE('Login: 3–20 ta lotin harf, raqam yoki _')
    if(p.length<6)return setE('Parol kamida 6 belgi')
    const r=reg?await sb.auth.signUp({email:mail(un),password:p,options:{data:{username:un,full_name:n.trim()}}})
      :await sb.auth.signInWithPassword({email:mail(un),password:p})
    if(r.error)setE(r.error.message)
  }
  return <div className="auth"><h2>Xabarchi</h2>
    {reg&&<input placeholder="To'liq ism" value={n} onChange={x=>setN(x.target.value)}/>}
    <input placeholder="Login" value={u} onChange={x=>setU(x.target.value)}/>
    <input type="password" placeholder="Parol" value={p} onChange={x=>setP(x.target.value)} onKeyDown={x=>x.key==='Enter'&&go()}/>
    <div className="err">{e}</div>
    <button className="pri" onClick={go}>{reg?"Ro'yxatdan o'tish":'Kirish'}</button>
    <button onClick={()=>setReg(!reg)}>{reg?'Hisobim bor':"Hisob yo'q"}</button></div>
}

function Chat({me}){
  const [people,setPeople]=useState([]),[q,setQ]=useState(''),[peer,setPeer]=useState(null)
  const [msgs,setMsgs]=useState([]),[txt,setTxt]=useState(''),[reply,setReply]=useState(null),[edit,setEdit]=useState(null)
  const [typing,setTyping]=useState(false),[blocked,setBlocked]=useState([]),[dark,setDark]=useState(false)
  const [sq,setSq]=useState(''),[hits,setHits]=useState(null),chan=useRef(null),end=useRef(null),tt=useRef(null)
  const peerRef=useRef(null);peerRef.current=peer

  const loadPeople=async()=>{const{data}=await sb.from('profiles').select('*').neq('id',me.id).order('full_name');setPeople(data||[])}
  const loadBlocks=async()=>{const{data}=await sb.from('blocks').select('blocked').eq('blocker',me.id);setBlocked((data||[]).map(x=>x.blocked))}
  const loadMsgs=async()=>{const p=peerRef.current;if(!p)return
    const{data}=await sb.from('messages').select('*').or(`and(sender.eq.${me.id},receiver.eq.${p.id}),and(sender.eq.${p.id},receiver.eq.${me.id})`).order('created_at')
    setMsgs(data||[])
    if((data||[]).some(m=>m.sender===p.id&&!m.read_at))await sb.from('messages').update({read_at:new Date().toISOString()}).eq('sender',p.id).eq('receiver',me.id).is('read_at',null)}

  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light'},[dark])
  useEffect(()=>{loadPeople();loadBlocks()
    const beat=()=>sb.from('profiles').update({last_seen:new Date().toISOString()}).eq('id',me.id);beat()
    const iv=setInterval(()=>{beat();loadPeople()},30000)
    const ch=sb.channel('db').on('postgres_changes',{event:'*',schema:'public',table:'messages'},pl=>{
      loadMsgs();const m=pl.new;if(pl.eventType==='INSERT'&&m.receiver===me.id&&m.sender!==peerRef.current?.id&&'Notification'in window&&Notification.permission==='granted')new Notification('Yangi xabar',{body:m.body||'Fayl'})}).subscribe()
    if('Notification'in window&&Notification.permission==='default')Notification.requestPermission()
    return()=>{clearInterval(iv);sb.removeChannel(ch)}},[])
  useEffect(()=>{setMsgs([]);setReply(null);setEdit(null);setTyping(false);loadMsgs()
    if(!peer)return
    const k=[me.id,peer.id].sort().join('_')
    const c=sb.channel('t'+k,{config:{broadcast:{self:false}}}).on('broadcast',{event:'typing'},({payload})=>{
      if(payload.from===peer.id){setTyping(true);clearTimeout(tt.current);tt.current=setTimeout(()=>setTyping(false),2000)}}).subscribe()
    chan.current=c;return()=>sb.removeChannel(c)},[peer?.id])
  useEffect(()=>{end.current?.scrollIntoView({behavior:'smooth'})},[msgs,typing])

  async function send(file){
    if(!peer)return
    if(edit){if(txt.trim())await sb.from('messages').update({body:txt.trim(),edited:true}).eq('id',edit.id);setEdit(null);setTxt('');return}
    let row={sender:me.id,receiver:peer.id,body:txt.trim(),reply_to:reply?.id||null}
    if(file){const path=`${me.id}/${Date.now()}-${file.name.replace(/[^\w.]/g,'_')}`
      const up=await sb.storage.from('files').upload(path,file);if(up.error)return alert(up.error.message)
      row.file_url=sb.storage.from('files').getPublicUrl(path).data.publicUrl
      row.file_type=file.type.startsWith('image')?'image':file.type.startsWith('video')?'video':'file';row.body=row.body||file.name}
    if(!row.body&&!row.file_url)return
    const{error}=await sb.from('messages').insert(row);if(error)return alert('Yuborilmadi (bloklangan bo\'lishi mumkin): '+error.message)
    setTxt('');setReply(null)}
  async function toggleBlock(){
    if(blocked.includes(peer.id))await sb.from('blocks').delete().eq('blocker',me.id).eq('blocked',peer.id)
    else await sb.from('blocks').insert({blocker:me.id,blocked:peer.id});loadBlocks()}
  async function searchMsgs(v){setSq(v);if(v.trim().length<2)return setHits(null)
    const{data}=await sb.from('messages').select('*').ilike('body',`%${v.trim()}%`).order('created_at',{ascending:false}).limit(20);setHits(data||[])}
  const nameOf=id=>people.find(p=>p.id===id)?.full_name||'Siz'
  const shown=people.filter(p=>(p.full_name+p.username).toLowerCase().includes(q.toLowerCase()))
  const byId=Object.fromEntries(msgs.map(m=>[m.id,m]))

  return <div className={'app'+(peer?' chat':'')}>
    <div className="side">
      <div style={{display:'flex',gap:6}}><button onClick={()=>setDark(!dark)}>{dark?'☀️':'🌙'}</button><button onClick={()=>sb.auth.signOut()}>Chiqish</button></div>
      <input placeholder="Odam qidirish" value={q} onChange={e=>setQ(e.target.value)}/>
      <input placeholder="Xabarlardan qidirish" value={sq} onChange={e=>searchMsgs(e.target.value)}/>
      <div className="list">
        {hits?hits.map(m=><div key={m.id} className="u" onClick={()=>{setPeer(people.find(p=>p.id===(m.sender===me.id?m.receiver:m.sender)));setHits(null);setSq('')}}><span>{m.body}</span></div>)
        :shown.map(p=><div key={p.id} className={'u'+(peer?.id===p.id?' on':'')} onClick={()=>setPeer(p)}>
          <span>{online(p)&&<i className="dot"/>}{p.full_name||p.username}</span><small>@{p.username}</small></div>)}
        {!hits&&!shown.length&&<div className="u mu">Hozircha boshqa foydalanuvchi yo'q</div>}
      </div></div>
    <div className="main">{!peer?<div className="mu" style={{margin:'auto'}}>Suhbatni tanlang</div>:<>
      <div className="head"><div><button onClick={()=>setPeer(null)}>←</button> <b>{peer.full_name||peer.username}</b><div className="mu" style={{fontSize:12}}>
        {online(peer)?'onlayn':'oxirgi marta '+new Date(peer.last_seen).toLocaleString()}</div></div>
        <button onClick={toggleBlock}>{blocked.includes(peer.id)?'Blokdan chiqarish':'Bloklash'}</button></div>
      <div className="msgs">{msgs.map(m=><div key={m.id} className={'m'+(m.sender===me.id?' me':'')}>
        {m.reply_to&&byId[m.reply_to]&&<div className="rp">{nameOf(byId[m.reply_to].sender)}: {byId[m.reply_to].body}</div>}
        {m.file_type==='image'?<img src={m.file_url}/>:m.file_type==='video'?<video src={m.file_url} controls/>:m.file_url?<a href={m.file_url} target="_blank" rel="noreferrer">📎 {m.body}</a>:null}
        {m.file_type!=='file'&&m.body&&<div>{m.body}</div>}
        <div className="act"><span>{new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}{m.edited&&' · tahrirlangan'}{m.sender===me.id&&(m.read_at?' ✓✓':' ✓')}</span>
          <span onClick={()=>setReply(m)}>Javob</span>
          {m.sender===me.id&&<><span onClick={()=>{setEdit(m);setTxt(m.body)}}>Tahrir</span><span onClick={()=>sb.from('messages').delete().eq('id',m.id)}>O'chirish</span></>}</div></div>)}
        <div ref={end}/></div>
      {typing&&<div className="tag">yozmoqda…</div>}
      {(reply||edit)&&<div className="tag">{edit?'Tahrirlanmoqda':'Javob: '+reply.body} <span style={{cursor:'pointer'}} onClick={()=>{setReply(null);setEdit(null);setTxt('')}}>✕</span></div>}
      <div className="bar">
        <label style={{cursor:'pointer'}}>📎<input type="file" hidden onChange={e=>{if(e.target.files[0])send(e.target.files[0]);e.target.value=''}}/></label>
        <select onChange={e=>{if(e.target.value)setTxt(txt+e.target.value);e.target.value=''}} style={{width:44}}><option value="">😀</option>{EMO.map(x=><option key={x}>{x}</option>)}</select>
        <input placeholder="Xabar yozing…" value={txt} onChange={e=>{setTxt(e.target.value);chan.current?.send({type:'broadcast',event:'typing',payload:{from:me.id}})}} onKeyDown={e=>e.key==='Enter'&&send()}/>
        <button className="pri" onClick={()=>send()}>➤</button></div></>}</div></div>
}

export default function App(){
  const [s,setS]=useState(undefined)
  useEffect(()=>{sb.auth.getSession().then(({data})=>setS(data.session));const{data}=sb.auth.onAuthStateChange((_,x)=>setS(x))
    return()=>data.subscription.unsubscribe()},[])
  if(s===undefined)return null
  return s?<Chat me={s.user}/>:<Auth/>
}
