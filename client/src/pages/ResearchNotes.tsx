import {useEffect,useMemo,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {fetchResearch,saveResearch,saveEvidence,fetchBacktesting,fetchTrades,type ResearchIdea,type ResearchEvidence,type Batch} from '../api';
import type {Trade} from '../types';
import {fmtIST} from '../utils/format';
import '../backtesting.css';
import './research.css';

const statuses=['Exploring','Testing','Supported','Rejected','Inconclusive'];
const outcomes=['Supports','Contradicts','Inconclusive'];
const blankIdea=()=>({title:'',hypothesis:'',conditions:'',status:'Exploring',tags:''});
type EvidenceDraft={marketDate:string;comments:string;outcome:string;screenshots:string[];batchId:string;tradeId:string};
const timestamp=(value:string)=>fmtIST(value.endsWith('Z')?value:value.replace(' ','T')+'Z');
export default function ResearchNotes(){
  const [params]=useSearchParams();
  const [ideas,setIdeas]=useState<ResearchIdea[]>([]),[batches,setBatches]=useState<Batch[]>([]),[trades,setTrades]=useState<Trade[]>([]);
  const [selected,setSelected]=useState<number|null>(null),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[tag,setTag]=useState('');
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
  const [editing,setEditing]=useState(false),[newIdea,setNewIdea]=useState(false),[ideaDraft,setIdeaDraft]=useState(blankIdea);
  const emptyEvidence=():EvidenceDraft=>({marketDate:'',comments:'',outcome:'Inconclusive',screenshots:[],batchId:params.get('batch')||'',tradeId:params.get('trade')||''});
  const [evidenceDraft,setEvidenceDraft]=useState<EvidenceDraft>(emptyEvidence),[evidenceId,setEvidenceId]=useState<number|undefined>(),[evidenceOpen,setEvidenceOpen]=useState(false);
  const [preview,setPreview]=useState('');
  useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setPreview('');};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close);},[]);
  async function refresh(){setIdeas(await fetchResearch());}
  useEffect(()=>{let active=true;Promise.all([fetchResearch(),fetchBacktesting(),fetchTrades()]).then(([i,b,t])=>{if(active){setIdeas(i);setBatches(b.batches);setTrades(t);}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  const idea=ideas.find(i=>i.id===selected);
  const filtered=useMemo(()=>ideas.filter(i=>(!status||i.status===status)&&(!tag||i.tags.includes(tag))&&(!search||[i.title,i.hypothesis,i.conditions,...i.tags,...i.evidence.flatMap(e=>[e.comments,e.marketDate])].join(' ').toLowerCase().includes(search.toLowerCase()))),[ideas,status,tag,search]);
  const allTags=[...new Set(ideas.flatMap(i=>i.tags))].sort();
  function choose(i:ResearchIdea){
    if((editing||evidenceOpen)&&!window.confirm('Discard the unsaved research draft?'))return;
    setSelected(i.id);setEditing(false);setNewIdea(false);setEvidenceOpen(false);setError('');setMessage('');
  }
  function startIdea(){
    if((editing||evidenceOpen)&&!window.confirm('Discard the unsaved research draft?'))return;
    setNewIdea(true);setEditing(true);setSelected(null);setIdeaDraft(blankIdea());setEvidenceOpen(false);setError('');
  }
  async function submitIdea(e:React.FormEvent){
    e.preventDefault();setSaving(true);setError('');
    try {const saved=await saveResearch({...ideaDraft,tags:ideaDraft.tags.split(',').map(t=>t.trim()).filter(Boolean)},newIdea?undefined:selected!);setSelected(saved.id);setNewIdea(false);await refresh();setEditing(false);setMessage('Idea saved. Add dated evidence as you continue testing.');}
    catch(e){setError((e as Error).message);}finally{setSaving(false);}
  }
  function startEvidence(existing?:ResearchEvidence){
    if(evidenceOpen&&!window.confirm('Discard the unsaved evidence draft?'))return;
    setEvidenceId(existing?.id);setEvidenceDraft(existing?{marketDate:existing.marketDate,comments:existing.comments,outcome:existing.outcome,screenshots:existing.screenshots,batchId:String(existing.batchId||''),tradeId:String(existing.tradeId||'')}:emptyEvidence());setEvidenceOpen(true);setError('');
  }
  async function paste(e:React.ClipboardEvent){
    const files=Array.from(e.clipboardData.items).filter(i=>i.type.startsWith('image/')).map(i=>i.getAsFile()).filter((f):f is File=>!!f);
    if(!files.length||saving)return;e.preventDefault();
    if(files.length+evidenceDraft.screenshots.length>3)return setError('Use at most three screenshots per evidence entry.');
    if(files.some(f=>f.size>5*1024*1024||!['image/png','image/jpeg','image/webp','image/gif'].includes(f.type)))return setError('Paste PNG, JPEG, WebP or GIF images under 5 MB.');
    setSaving(true);
    try {const images=await Promise.all(files.map(file=>new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Could not read the pasted image'));reader.readAsDataURL(file);})));setEvidenceDraft(d=>({...d,screenshots:[...d.screenshots,...images]}));}
    catch(e){setError((e as Error).message);}finally{setSaving(false);}
  }
  async function submitEvidence(e:React.FormEvent){
    e.preventDefault();if(!idea)return;setSaving(true);setError('');
    try {const saved=await saveEvidence(idea.id,{...evidenceDraft,batchId:Number(evidenceDraft.batchId)||null,tradeId:Number(evidenceDraft.tradeId)||null},evidenceId);setEvidenceId(saved.id);await refresh();setEvidenceOpen(false);setMessage('Evidence saved to the idea timeline.');}
    catch(e){setError((e as Error).message);}finally{setSaving(false);}
  }
  function exportNotes(){const url=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),ideas},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='research-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  if(loading)return <div className="loading">Loading research notes…</div>;
  return <div className="bt-page research-page">
    <header className="page-header"><div><div className="bt-eyebrow">RESEARCH / IDEA LIBRARY</div><h2>Research Notes</h2><p className="sub">Keep an idea. Collect evidence. Refine the rule.</p></div><div><button className="btn" onClick={exportNotes} disabled={saving||!ideas.length}>Export notes</button><button className="btn btn-primary" onClick={startIdea} disabled={saving}>New idea</button></div></header>
    {error&&<p className="rule-warning" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
    <div className="filters-bar"><label className="form-field">Search ideas and evidence<input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pattern, market date, notes…"/></label><label className="form-field">Status<select className="select" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label className="form-field">Tag<select className="select" value={tag} onChange={e=>setTag(e.target.value)}><option value="">All tags</option>{allTags.map(t=><option key={t}>{t}</option>)}</select></label></div>
    <div className="research-layout"><section aria-label="Idea cards"><p className="sub">{filtered.length} of {ideas.length} ideas · Status is your assessment, not an automatic conclusion.</p>
      {!filtered.length&&<div className="bt-panel"><h3>{ideas.length?'No matching ideas':'Start with a pattern you noticed'}</h3><p>Give the observation a short title. Add a dated note each time you see it again, including examples that contradict it.</p>{!ideas.length&&<button className="btn btn-primary" onClick={startIdea}>Create your first idea</button>}</div>}
      <div className="research-cards">{filtered.map(i=>{const supports=i.evidence.filter(e=>e.outcome==='Supports').length,contradicts=i.evidence.filter(e=>e.outcome==='Contradicts').length;return <button key={i.id} disabled={saving} className={`research-card ${selected===i.id?'selected':''}`} onClick={()=>choose(i)}><span className={'research-status status-'+i.status.toLowerCase()}>{i.status}</span><h3>{i.title}</h3><p className="research-excerpt">{i.hypothesis}</p><div className="research-tags">{i.tags.map(t=><span key={t} className="tag-pill">{t}</span>)}</div><div className="research-counts"><span>{supports} supports</span><span>{contradicts} contradicts</span><span>{i.evidence.length-supports-contradicts} inconclusive</span></div><small>{i.evidence.length?`Latest market date: ${i.evidence[0].marketDate}`:'No evidence yet'} · {i.evidence.length} notes</small></button>;})}</div>
    </section><section className="research-detail" aria-label="Idea details">
      {editing?<form className="bt-panel" onSubmit={submitIdea}><h3>{newIdea?'New idea':'Edit idea'}</h3><label className="form-field">Title *<input className="input" required maxLength={180} value={ideaDraft.title} onChange={e=>setIdeaDraft({...ideaDraft,title:e.target.value})}/></label><label className="form-field">Observation / hypothesis *<textarea className="textarea" required maxLength={12000} rows={5} value={ideaDraft.hypothesis} onChange={e=>setIdeaDraft({...ideaDraft,hypothesis:e.target.value})}/></label><label className="form-field">Conditions and exceptions<textarea className="textarea" maxLength={12000} rows={4} value={ideaDraft.conditions} onChange={e=>setIdeaDraft({...ideaDraft,conditions:e.target.value})}/></label><label className="form-field">Status<select className="select" value={ideaDraft.status} onChange={e=>setIdeaDraft({...ideaDraft,status:e.target.value})}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label className="form-field">Tags (comma separated)<input className="input" value={ideaDraft.tags} onChange={e=>setIdeaDraft({...ideaDraft,tags:e.target.value})} placeholder="S/R overlap, option selling"/></label><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save idea'}</button><button type="button" className="btn" disabled={saving} onClick={()=>{setEditing(false);setNewIdea(false);}}>Cancel</button></form>:idea?<>
        <article className="bt-panel"><span className={'research-status status-'+idea.status.toLowerCase()}>{idea.status}</span><h3>{idea.title}</h3><h4>Observation / hypothesis</h4><p className="bt-rules">{idea.hypothesis}</p>{idea.conditions&&<><h4>Conditions and exceptions</h4><p className="bt-rules">{idea.conditions}</p></>}<div className="research-tags">{idea.tags.map(t=><span className="tag-pill" key={t}>{t}</span>)}</div><p className="sub">Created {timestamp(idea.createdAt)} IST · Updated {timestamp(idea.updatedAt)} IST</p><button className="btn" disabled={saving} onClick={()=>{setIdeaDraft({...idea,tags:idea.tags.join(', ')});setEditing(true);setNewIdea(false);setEvidenceOpen(false);}}>Edit idea</button><button className="btn btn-primary" disabled={saving} onClick={()=>startEvidence()}>Add evidence</button><p className="sub">When the idea becomes a testable rule, create a new strategy version and batch. <Link to="/strategies">Open strategy library</Link></p></article>
        {evidenceOpen&&<form className="bt-panel" onSubmit={submitEvidence} onPaste={paste}><h3>{evidenceId?'Edit evidence':'Add dated evidence'}</h3><label className="form-field">Historical market date *<input className="input" type="date" required value={evidenceDraft.marketDate} onChange={e=>setEvidenceDraft({...evidenceDraft,marketDate:e.target.value})}/></label><label className="form-field">Evidence outcome<select className="select" value={evidenceDraft.outcome} onChange={e=>setEvidenceDraft({...evidenceDraft,outcome:e.target.value})}>{outcomes.map(o=><option key={o}>{o}</option>)}</select></label><label className="form-field">Observation / comments *<textarea className="textarea" required maxLength={12000} rows={5} value={evidenceDraft.comments} onChange={e=>setEvidenceDraft({...evidenceDraft,comments:e.target.value})} placeholder="What happened? What supports or contradicts this idea?"/></label>
          <label className="form-field">Linked batch (optional)<select className="select" value={evidenceDraft.batchId} onChange={e=>setEvidenceDraft({...evidenceDraft,batchId:e.target.value,tradeId:''})}><option value="">No batch link</option>{batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label className="form-field">Linked trade (optional)<select className="select" value={evidenceDraft.tradeId} onChange={e=>setEvidenceDraft({...evidenceDraft,tradeId:e.target.value})}><option value="">No trade link</option>{trades.filter(t=>!evidenceDraft.batchId||t.batchId===Number(evidenceDraft.batchId)).map(t=><option key={t.id} value={t.id}>#{t.id} · {t.instrumentName} · {fmtIST(t.entryDateTime)}</option>)}</select></label>
          <div className="dropzone" tabIndex={0} role="button" aria-label="Paste evidence screenshot" onClick={e=>e.currentTarget.focus()}>Copy an image, click here and press Ctrl+V. Up to 3 images, 5 MB each.</div><div className="research-images">{evidenceDraft.screenshots.map((image,i)=><div key={i}><img src={image} alt={`Evidence draft screenshot ${i+1}`}/><button className="btn" type="button" disabled={saving} onClick={()=>setEvidenceDraft(d=>({...d,screenshots:d.screenshots.filter((_,n)=>n!==i)}))}>Remove image</button></div>)}</div><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save evidence'}</button><button className="btn" type="button" disabled={saving} onClick={()=>setEvidenceOpen(false)}>Cancel</button><p className="sub">The recorded date is saved automatically, separately from the historical market date. Images are saved with your research database.</p></form>}
        <h3>Evidence timeline · {idea.evidence.length} notes</h3>{!idea.evidence.length&&<p className="bt-empty">No evidence yet. Add a historical date, notes, and optional screenshots.</p>}<div className="research-timeline">{idea.evidence.map(e=><article className="bt-panel" key={e.id}><div className="research-evidence-heading"><strong>{e.marketDate}</strong><span className={'research-status outcome-'+e.outcome.toLowerCase()}>{e.outcome}</span></div><p className="bt-rules">{e.comments}</p><div className="research-images">{e.screenshots.map((image,i)=><button className="research-image" key={i} onClick={()=>setPreview(image)} aria-label={`Enlarge evidence screenshot ${i+1}`}><img src={image} alt={`Evidence screenshot ${i+1}`}/></button>)}</div><p>{e.batchId&&<Link to={`/trades?batch=${e.batchId}`}>{batches.find(b=>b.id===e.batchId)?.name||'Linked batch'}</Link>}{e.tradeId&&<> · <Link to={`/trades?trade=${e.tradeId}`}>Trade #{e.tradeId}</Link></>}</p><small>Recorded {timestamp(e.createdAt)} IST{e.updatedAt!==e.createdAt?` · Edited ${timestamp(e.updatedAt)} IST`:''}</small><button className="btn" disabled={saving} onClick={()=>startEvidence(e)}>Edit evidence</button></article>)}</div>
      </>:<div className="bt-panel"><h3>A growing library of observations</h3><p>Select a card to read its evidence timeline, or create an idea. Supporting and contradicting examples help you decide what deserves a controlled test.</p></div>}
    </section></div>{preview&&<div className="research-lightbox" role="dialog" aria-modal="true" aria-label="Evidence screenshot" onClick={()=>setPreview('')}><button className="btn" autoFocus onClick={()=>setPreview('')}>Close screenshot · Esc</button><img src={preview} alt="Enlarged evidence screenshot"/></div>}
  </div>;
}
