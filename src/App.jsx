import React, { useEffect, useMemo, useState } from 'react'
import { Gift, Snowflake, Plus, Trash2, Shuffle, Lock, Unlock, Cloud, Copy, ExternalLink, Heart, PartyPopper, UserRound, Save, RefreshCw, AlertTriangle, Check, Eye, EyeOff, Github, ShoppingBag, Link as LinkIcon } from 'lucide-react'
import Snow from './components/Snow'
import { createDraw } from './utils/draw'
import { loadLocal, saveLocal, newId } from './utils/storage'
import { makeKey, keyToString, keyFromString, encryptGroup, decryptGroup, createGist, updateGist, readGist } from './utils/gist'

const STORES = ['Amazon','Target','Etsy','Walmart','Sephora','Best Buy','Barnes & Noble','Local Boutique','Custom Store']
const STORE_COLORS = {'Amazon':'#f4a340','Target':'#df4a4a','Etsy':'#d66b2e','Walmart':'#4d8dd6','Sephora':'#222','Best Buy':'#e4bf35','Barnes & Noble':'#397b56','Local Boutique':'#9475b9','Custom Store':'#8a8178'}
const blank = () => ({ id:newId(), name:'', github:'', email:'' })
const initial = () => ({groupName:'Holiday Exchange 2026',budget:'50',date:'2026-12-24',participants:[{...blank(),name:'Alex'},{...blank(),name:'Jamie'},{...blank(),name:'Taylor'}],exclusions:[],draw:null,wishlists:{},purchased:{}})
function avatarUrl(username) { return username?.trim() ? `https://github.com/${username.trim().replace(/^@/,'')}.png` : '' }
function App() {
  const [data,setData] = useState(() => loadLocal() || initial())
  const [active,setActive] = useState(data.participants?.[0]?.id || '')
  const [revealed,setRevealed] = useState(false)
  const [showRules,setShowRules] = useState(false)
  const [showSetup,setShowSetup] = useState(true)
  const [newItem,setNewItem] = useState({name:'',store:'Amazon',price:'',url:'',notes:''})
  const [customStore,setCustomStore] = useState('')
  const [token,setToken] = useState('')
  const [gistId,setGistId] = useState(new URLSearchParams(location.search).get('gist') || '')
  const [keyString,setKeyString] = useState(new URLSearchParams(location.hash.slice(1)).get('key') || '')
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [error,setError] = useState('')
  const [celebrate,setCelebrate] = useState(false)
  const [buyerView,setBuyerView] = useState(false)

  useEffect(() => { saveLocal(data) }, [data])
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const id = params.get('gist')
    const key = new URLSearchParams(location.hash.slice(1)).get('key')
    if (id && key) {
      setGistId(id); setKeyString(key)
      // A token is required to read a private Gist; prompt is deliberately not persisted.
      setNotice('Shared encrypted group detected. Enter a GitHub token below to load the private Gist.')
    }
  }, [])
  const participant = data.participants.find(p=>p.id===active)
  const matchId = data.draw?.[active]
  const recipient = data.participants.find(p=>p.id===matchId)
  const wishlist = data.wishlists?.[active] || []
  const buyerWishlist = data.wishlists?.[matchId] || []
  const budget = Number(data.budget) || 0

  function update(patch) { setData(d=>({...d,...patch})) }
  function updatePerson(id,patch) { setData(d=>({...d,participants:d.participants.map(p=>p.id===id?{...p,...patch}:p)})) }
  function addPerson() { update({participants:[...data.participants,blank()]}) }
  function removePerson(id) { update({participants:data.participants.filter(p=>p.id!==id),exclusions:data.exclusions.filter(pair=>!pair.includes(id))}); if(active===id)setActive(data.participants.find(p=>p.id!==id)?.id || '') }
  function toggleExclusion(a,b) {
    if(a===b)return
    const exists=data.exclusions.some(pair=>pair.includes(a)&&pair.includes(b))
    update({exclusions:exists?data.exclusions.filter(pair=>!(pair.includes(a)&&pair.includes(b))):[...data.exclusions,[a,b]]})
  }
  function drawNames() {
    setError('')
    const people=data.participants.filter(p=>p.name.trim())
    if(people.length!==data.participants.length) { setError('Please add a name for every participant.'); return }
    if(new Set(people.map(p=>p.name.trim().toLowerCase())).size!==people.length) { setError('Each participant needs a unique name.'); return }
    try {
      const draw=createDraw(people,data.exclusions)
      update({draw})
      setRevealed(false); setCelebrate(true); setTimeout(()=>setCelebrate(false),2600)
      setNotice('The draw is ready! Pass the device around and let everyone unwrap their match.')
    } catch(e) { setError(e.message) }
  }
  function saveWishlist() {
    if(!newItem.name.trim()) { setError('Add an item name first.'); return }
    const store=newItem.store==='Custom Store'?(customStore.trim()||'Custom Store'):newItem.store
    update({wishlists:{...data.wishlists,[active]:[...wishlist,{...newItem,store,id:newId()}]}})
    setNewItem({name:'',store:'Amazon',price:'',url:'',notes:''}); setCustomStore('')
    setError(''); setCelebrate(true); setTimeout(()=>setCelebrate(false),2200)
    setNotice('Wishlist item saved!')
  }
  function removeWishlistItem(id) { update({wishlists:{...data.wishlists,[active]:wishlist.filter(i=>i.id!==id)}}) }
  function togglePurchased(itemId) {
    const key=`${matchId}:${itemId}`
    update({purchased:{...data.purchased,[key]:!data.purchased?.[key]}})
  }
  async function syncGist() {
    setError(''); setNotice('')
    if(!token.trim()) { setError('Enter a GitHub Personal Access Token with the gist scope.'); return }
    setBusy(true)
    try {
      const rawKey=keyString?keyFromString(keyString):makeKey()
      const encrypted=await encryptGroup(data,rawKey)
      let gist
      if(gistId) { await updateGist(token.trim(),gistId,encrypted); gist={id:gistId} }
      else { gist=await createGist(token.trim(),encrypted); setGistId(gist.id) }
      const k=keyToString(rawKey); setKeyString(k)
      const url=new URL(location.href); url.searchParams.set('gist',gist.id); url.hash=`key=${k}`
      history.replaceState({},'',url)
      setNotice('Encrypted group synced to your private GitHub Gist. Copy the share link below.')
    } catch(e) { setError(`Gist sync failed: ${e.message}`) }
    finally { setBusy(false) }
  }
  async function loadShared() {
    setError('');setBusy(true)
    try {
      if(!token.trim()||!gistId||!keyString) throw new Error('Enter your GitHub token and make sure the share link includes its key.')
      const encrypted=await readGist(token.trim(),gistId)
      const loaded=await decryptGroup(encrypted,keyFromString(keyString))
      setData(loaded);setActive(loaded.participants?.[0]?.id||'');setRevealed(false)
      setNotice('Shared group loaded. Add your own GitHub token to sync wishlist changes from this device.')
    } catch(e) { setError(`Could not load shared group: ${e.message}`) }
    finally { setBusy(false) }
  }
  async function copyLink() { try { await navigator.clipboard.writeText(location.href);setNotice('Share link copied!'); } catch { setNotice('Copy the browser address bar URL to share this group.') } }
  const grouped = useMemo(()=>buyerWishlist.reduce((acc,item)=>{(acc[item.store] ||= []).push(item);return acc},{}),[buyerWishlist])
  const canDraw=data.participants.length>=3
  return <div className="app-shell"><Snow/>{celebrate&&<div className="celebration" aria-hidden="true">{Array.from({length:42},(_,i)=><span key={i} style={{left:`${(i*29)%100}%`,animationDelay:`${(i%8)*.07}s`}}>{['✦','❄','🎄','✨','🎁'][i%5]}</span>)}</div>}
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark"><Gift size={22}/></span><span>holly <b>&</b> cheer</span></a><div className="top-note"><Snowflake size={15}/> A little magic, shared</div></header>
    <main className="main-wrap">
      <section className="hero"><div className="eyebrow"><span/> THE MOST WONDERFUL EXCHANGE OF THE YEAR <span/></div><h1>Make it a <em>Secret</em><br/>Santa season.</h1><p>Gather your favourite people, draw a name, and make someone's Christmas a little brighter.</p><div className="hero-decor">✳ <span>✦</span> ❄</div></section>
      {(notice||error)&&<div className={`notice ${error?'notice-error':''}`}><span>{error?<AlertTriangle size={17}/>:<Check size={17}/>}</span><div>{error||notice}</div><button onClick={()=>{setNotice('');setError('')}} aria-label="Dismiss">×</button></div>}
      <div className="step-heading"><span className="step-number">01</span><div><h2>Set up your celebration</h2><p>The details that make this exchange yours.</p></div><button className="text-button" onClick={()=>setShowSetup(!showSetup)}>{showSetup?'Collapse':'Edit details'}</button></div>
      {showSetup&&<section className="panel setup-panel">
        <div className="form-grid"><label className="field span-2">Group / event name<input value={data.groupName} onChange={e=>update({groupName:e.target.value})} placeholder="Holiday Exchange 2026"/></label><label className="field">Gift budget <div className="input-prefix"><span>$</span><input type="number" min="0" value={data.budget} onChange={e=>update({budget:e.target.value})}/></div></label><label className="field">Exchange date<input type="date" value={data.date} onChange={e=>update({date:e.target.value})}/></label></div>
        <div className="section-divider"><span>THE GUEST LIST</span><span>{data.participants.length} invited · minimum 3</span></div>
        <div className="people-list">{data.participants.map((p,i)=><div className="person-row" key={p.id}><span className="person-index">{String(i+1).padStart(2,'0')}</span><div className="avatar-wrap">{p.github?<img src={avatarUrl(p.github)} onError={e=>e.currentTarget.style.display='none'} alt=""/>:<UserRound size={18}/>}</div><input aria-label="Participant name" value={p.name} onChange={e=>updatePerson(p.id,{name:e.target.value})} placeholder="Participant name"/><input aria-label="GitHub username or email" value={p.github} onChange={e=>updatePerson(p.id,{github:e.target.value})} placeholder="@github username (optional)"/><button className="icon-button danger" onClick={()=>removePerson(p.id)} disabled={data.participants.length<=3} title="Remove participant"><Trash2 size={16}/></button></div>)}</div>
        <button className="add-button" onClick={addPerson}><Plus size={16}/> Add someone to the nice list</button>
        <div className="rules-toggle"><button className="text-button" onClick={()=>setShowRules(!showRules)}>{showRules?'− Hide':'＋ Add'} exclusion rules</button><span>Keep certain pairs from matching</span></div>
        {showRules&&<div className="rules-box"><p>Choose pairs who should not draw each other. The rule works both ways.</p>{data.participants.map((a,i)=>data.participants.slice(i+1).map(b=><label className="rule-pair" key={`${a.id}-${b.id}`}><input type="checkbox" checked={data.exclusions.some(pair=>pair.includes(a.id)&&pair.includes(b.id))} onChange={()=>toggleExclusion(a.id,b.id)}/><span>{a.name||'Unnamed'} <b>↔</b> {b.name||'Unnamed'}</span></label>))}</div>}
        <div className="draw-footer"><span><Lock size={14}/> Names stay on this device unless you sync a private Gist.</span><button className="primary-button" onClick={drawNames} disabled={!canDraw}><Shuffle size={17}/> {data.draw?'Redraw names':'Draw names'} <span>→</span></button></div>
      </section>}
      <div className="step-heading second"><span className="step-number">02</span><div><h2>The big reveal</h2><p>One at a time. No peeking at someone else's surprise.</p></div></div>
      <section className="panel reveal-panel">
        {!data.draw?<div className="empty-state"><div className="empty-gift"><Gift size={30}/></div><h3>Your names are tucked away…</h3><p>Finish your guest list and draw names to reveal the Secret Santa matches.</p></div>:<>
          <div className="reveal-toolbar"><div><span className="live-dot"/> DRAW COMPLETE</div><span>{data.participants.length} secret matches made</span></div>
          <label className="field">Who's holding the device right now?<select value={active} onChange={e=>{setActive(e.target.value);setRevealed(false);setBuyerView(false)}}>{data.participants.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          {!revealed?<div className="unwrap-area"><div className="gift-illustration"><div className="gift-lid"/><div className="gift-box"><span/></div><div className="gift-ribbon">✦</div></div><h3>Ready to unwrap?</h3><p>Make sure nobody else is looking. Your match is a secret!</p><button className="primary-button" onClick={()=>setRevealed(true)}><Gift size={17}/> Unwrap my match</button></div>
          :<div className="match-card"><div className="match-kicker">YOU'RE THE SECRET SANTA FOR</div><div className="match-avatar">{recipient?.github?<img src={avatarUrl(recipient.github)} alt=""/>:<span>{recipient?.name?.[0]?.toUpperCase()}</span>}</div><h3>{recipient?.name}</h3><p>Let the thoughtful gift hunting begin.</p><div className="match-actions"><button className="secondary-button" onClick={()=>setBuyerView(!buyerView)}><ShoppingBag size={16}/> {buyerView?'Hide wishlist':'View their wishlist'}</button><button className="primary-button" onClick={()=>{setRevealed(false);setBuyerView(false)}}><EyeOff size={16}/> Lock & pass</button></div>
            {buyerView&&<div className="buyer-wishlist"><h4>{recipient?.name}'s wishlist</h4>{Object.keys(grouped).length===0?<p className="muted">No wishlist items yet. Check back later!</p>:Object.entries(grouped).map(([store,items])=><div className="store-group" key={store}><span className="store-badge" style={{'--store':STORE_COLORS[store]||'#8a8178'}}>{store}</span>{items.map(item=><div className="buyer-item" key={item.id}><div><b>{item.name}</b><small>{item.notes}</small>{item.url&&<a href={item.url} target="_blank" rel="noreferrer">Open product <ExternalLink size={12}/></a>}</div><div className="buyer-item-side"><b>{item.price?`$${item.price}`:'—'}</b><label className="purchased"><input type="checkbox" checked={!!data.purchased?.[`${matchId}:${item.id}`]} onChange={()=>togglePurchased(item.id)}/> Purchased</label></div></div>)}</div>)}</div>}
          </div>}
        </>}
      </section>
      <div className="step-heading second"><span className="step-number">03</span><div><h2>Wish upon a wishlist</h2><p>Share a few ideas to make gifting that much easier.</p></div></div>
      <section className="panel wishlist-panel">
        <div className="wishlist-head"><div><span className="tiny-label">YOUR LITTLE WISH LIST</span><h3>Add a hint or two</h3></div><Heart size={23}/></div>
        <label className="field">Choose your name<select value={active} onChange={e=>{setActive(e.target.value);setRevealed(false);setBuyerView(false)}}>{data.participants.map(p=><option key={p.id} value={p.id}>{p.name||'Unnamed participant'}</option>)}</select></label>
        <div className="wishlist-items">{wishlist.length===0?<div className="wishlist-empty">Your wishlist is waiting for a little inspiration. ✨</div>:wishlist.map(item=><div className="wish-item" key={item.id}><div className="wish-main"><span className="store-badge" style={{'--store':STORE_COLORS[item.store]||'#8a8178'}}>{item.store}</span><b>{item.name}</b>{item.price&&<span className="price">${item.price}</span>}{Number(item.price)>budget&&<span className="over-budget"><AlertTriangle size={12}/> Over budget</span>}{item.url&&<a href={item.url} target="_blank" rel="noreferrer"><LinkIcon size={13}/></a>}<small>{item.notes}</small></div><button className="icon-button danger" onClick={()=>removeWishlistItem(item.id)} title="Remove wishlist item"><Trash2 size={15}/></button></div>)}</div>
        <div className="add-wishlist"><div className="form-grid"><label className="field span-2">Item name<input value={newItem.name} onChange={e=>setNewItem({...newItem,name:e.target.value})} placeholder="A book, cosy socks, headphones…"/></label><label className="field">Store<select value={newItem.store} onChange={e=>setNewItem({...newItem,store:e.target.value})}>{STORES.map(s=><option key={s}>{s}</option>)}</select></label><label className="field">Estimated price ($)<input type="number" min="0" value={newItem.price} onChange={e=>setNewItem({...newItem,price:e.target.value})} placeholder="25"/></label>{newItem.store==='Custom Store'&&<label className="field span-2">Custom store name<input value={customStore} onChange={e=>setCustomStore(e.target.value)} placeholder="Your favourite local shop"/></label>}<label className="field span-2">Product link (optional)<input type="url" value={newItem.url} onChange={e=>setNewItem({...newItem,url:e.target.value})} placeholder="https://…"/></label><label className="field span-2">Size, colour or notes<input value={newItem.notes} onChange={e=>setNewItem({...newItem,notes:e.target.value})} placeholder="Size M · forest green · any edition"/></label></div><div className="add-item-footer">{Number(newItem.price)>budget&&<span className="over-budget"><AlertTriangle size={13}/> This is above the ${budget} budget</span>}<button className="primary-button" onClick={saveWishlist}><Save size={16}/> Save wishlist item</button></div></div>
        <p className="privacy-note"><Lock size={13}/> Your Secret Santa sees your wishlist. Purchased status is shown only in the buyer view in this app.</p>
      </section>
      <div className="step-heading second"><span className="step-number">04</span><div><h2>Keep the magic in sync</h2><p>Optional encrypted sharing across devices with GitHub Gist.</p></div></div>
      <section className="panel sync-panel">
        <div className="sync-intro"><div className="sync-icon"><Github size={23}/></div><div><h3>Connect with GitHub</h3><p>Save an encrypted copy to a private Gist and share the link with your group.</p></div></div>
        <label className="field">GitHub Personal Access Token <input type="password" value={token} onChange={e=>setToken(e.target.value)} placeholder="github_pat_… (gist scope)"/><small className="field-help">Token stays in memory only and is never saved in localStorage. Use a fine-grained token with Gists access, or a classic token with the gist scope.</small></label>
        <div className="sync-buttons"><button className="primary-button" onClick={syncGist} disabled={busy}><Cloud size={16}/>{busy?'Syncing…':gistId?'Sync encrypted Gist':'Create private Gist'}</button>{gistId&&keyString&&<button className="secondary-button" onClick={copyLink}><Copy size={15}/> Copy share link</button>}</div>
        {gistId&&<div className="gist-meta"><Check size={14}/> Connected Gist: <code>{gistId}</code></div>}
        {gistId&&<div className="load-share"><p>Opening this share link on another device? Enter a GitHub token with access to this private Gist, then load it here.</p><button className="secondary-button" onClick={loadShared} disabled={busy}><RefreshCw size={15}/> Load shared group</button></div>}
        <div className="security-note"><AlertTriangle size={16}/><p><b>Know before you share:</b> the Gist is private (unlisted), not access-controlled. Anyone with the share URL and its key can decrypt the group, including assignments and wishlist data. GitHub requires an authenticated token to read or update a private Gist, so each device that syncs needs its own token with Gist access. This is encrypted client-side with AES-GCM; the key is in the URL fragment, not the Gist. Treat the link and token like passwords.</p></div>
      </section>
      <footer><div className="footer-sprig">✳</div><p>Made with a little <Heart size={12} fill="currentColor"/> and a lot of Christmas spirit.</p><span>HOLLY & CHEER · {new Date().getFullYear()}</span></footer>
    </main>
  </div>
}
export default App
