import {participationLabels,isTaken} from '../../../shared/participation.js';
import {useEffect,useState} from 'react';
import {fetchBacktesting, type BacktestData} from '../api';
import type {Trade} from '../types';
export default function BacktestFields({value,onChange,minimal=false}:{value:Partial<Trade>;onChange:(v:Partial<Trade>)=>void;minimal?:boolean}) {
  const [data,setData]=useState<BacktestData>({strategies:[],batches:[],sessions:[]});
  const [error,setError]=useState('');
  useEffect(()=>{fetchBacktesting().then(setData).catch(e=>setError(e.message));},[]);
  const session=data.sessions.find(s=>s.id===value.sessionId);
  const batch=data.batches.find(b=>b.id===(value.batchId??session?.batchId));
  const strategy=data.strategies.find(s=>s.id===batch?.strategyId);
  const set=(key:keyof Trade,v:unknown)=>onChange({...value,[key]:v});
  return <section><h4>Historical test context</h4>{error&&<p role="alert">{error}</p>}<div className="form-grid">
    <label className="form-field">Test batch *<select className="select" value={value.batchId??session?.batchId??''} onChange={e=>{const id=Number(e.target.value)||null;onChange({...value,batchId:id,sessionId:null});if(id)sessionStorage.setItem('bt-batch',String(id));else sessionStorage.removeItem('bt-batch');}}><option value="">Choose a batch</option>{data.batches.map(b=><option key={b.id} value={b.id}>{b.name} · {b.strategyName} v{b.version} · {b.status}</option>)}</select></label>
    <label className="form-field">Participation<select className="select" value={value.participation||'taken'} onChange={e=>set('participation',e.target.value)}>{Object.entries(participationLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    {!isTaken(value) && <label className="form-field">Skipping reason *<textarea className="textarea" required value={value.skipReason||''} placeholder="Why was this setup skipped or missed?" onChange={e=>set('skipReason',e.target.value)}/></label>}
    <label className="form-field"><span><input type="checkbox" checked={!!value.identifiedAfterOutcome} onChange={e=>set('identifiedAfterOutcome',e.target.checked)}/> Identified after outcome</span></label>
    <p className="sub">{isTaken(value)?'Taken trades count toward backtest results.':'Observed trade: results are hypothetical and excluded from backtest totals. Record your reason before revealing the outcome.'}</p>
    {!minimal && <><label className="form-field">Rule adherence<select className="select" value={value.adherence||'Unreviewed'} onChange={e=>set('adherence',e.target.value)}>{['Unreviewed','Followed','Deviation'].map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="form-field">Setup<input className="input" value={value.setup||''} onChange={e=>set('setup',e.target.value)}/></label>
    <label className="form-field">Market condition<input className="input" placeholder="Trending / range / volatile…" value={value.marketCondition||''} onChange={e=>set('marketCondition',e.target.value)}/></label></>}
  </div>{batch&&<p className="sub">{batch.strategyName} v{batch.version} · {batch.phase} · {batch.status} · Historical period: {batch.startDate} to {batch.endDate}.</p>}{strategy&&<details><summary>Strategy rules and batch assumptions</summary><pre style={{whiteSpace:'pre-wrap'}}>{strategy.rules}</pre><p>{batch?.assumptions}</p></details>}<p className="sub">The historical day is grouped automatically from the trade’s entry date in IST. Daily notes are optional. Use Configuration to add instruments first. Actual costs entered on the trade affect net P&amp;L; batch assumptions document your convention.</p></section>;
}
