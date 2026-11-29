import express from 'express';
import { Database } from '../db/database.js';
const statuses=['Exploring','Testing','Supported','Rejected','Inconclusive'];
const outcomes=['Supports','Contradicts','Inconclusive'];
function fail(message:string,status=400):never {throw Object.assign(new Error(message),{status});}
function text(v:any,label:string,max=12000,required=false):string {
  if(v==null&&!required)return '';
  if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail(`Invalid ${label}`);
  return v.trim();
}
function id(v:any):number {if(!Number.isInteger(v)||v<=0)fail('Invalid linked record');return v;}
function day(v:any):string {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail('Enter a valid historical market date');
  return v;
}
function images(v:any):string[] {
  if(!Array.isArray(v)||v.length>3)fail('Use at most three screenshots per evidence entry');
  for(const image of v){
    if(typeof image!=='string')fail('Invalid screenshot');
    const m=/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image);
    if(!m)fail('Use PNG, JPEG, WebP or GIF screenshots');
    const b=Buffer.from(m[2],'base64');
    if(b.length>5*1024*1024||b.length<12||b.toString('base64')!==m[2])fail('Screenshot must be a valid image under 5 MB');
    const valid=m[1]==='png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):m[1]==='jpeg'?b[0]===255&&b[1]===216&&b[2]===255:m[1]==='gif'?/^GIF8[79]a$/.test(b.subarray(0,6).toString()):b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';
    if(!valid)fail('Screenshot content does not match its image type');
  }
  return v;
}
export function researchRoutes(db:Database) {
  const router=express.Router();
  router.get('/',async(_req,res,next)=>{try{
    const ideas=await db.all('SELECT * FROM research_ideas ORDER BY updatedAt DESC,id DESC');
    const evidence=await db.all('SELECT * FROM research_evidence ORDER BY marketDate DESC,createdAt DESC,id DESC');
    res.json(ideas.map(idea=>({...idea,tags:JSON.parse(idea.tags),evidence:evidence.filter(e=>e.ideaId===idea.id).map(e=>({...e,screenshots:JSON.parse(e.screenshots)}))})));
  }catch(e){next(e);}});
  async function saveIdea(body:any,ideaId?:number) {
    const title=text(body.title,'title',180,true),hypothesis=text(body.hypothesis,'observation',12000,true),conditions=text(body.conditions,'conditions and exceptions');
    if(!statuses.includes(body.status))fail('Invalid research status');
    if(!Array.isArray(body.tags)||body.tags.length>20)fail('Use at most 20 tags');
    const tags=[...new Set(body.tags.map((t:any)=>text(t,'tag',60,true)))];
    if(ideaId){
      const result=await db.run('UPDATE research_ideas SET title=?,hypothesis=?,conditions=?,status=?,tags=?,updatedAt=CURRENT_TIMESTAMP WHERE id=?',[title,hypothesis,conditions,body.status,JSON.stringify(tags),ideaId]);
      if(!result.changes)fail('Idea not found',404);return ideaId;
    }
    return (await db.run('INSERT INTO research_ideas(title,hypothesis,conditions,status,tags) VALUES(?,?,?,?,?)',[title,hypothesis,conditions,body.status,JSON.stringify(tags)])).lastID;
  }
  router.post('/',async(req,res,next)=>{try{res.json({id:await saveIdea(req.body)});}catch(e){next(e);}});
  router.put('/:id',async(req,res,next)=>{try{res.json({id:await saveIdea(req.body,id(Number(req.params.id)))});}catch(e){next(e);}});
  async function saveEvidence(body:any,ideaId:number,evidenceId?:number) {
    const marketDate=day(body.marketDate),comments=text(body.comments,'evidence notes',12000,true);
    if(!outcomes.includes(body.outcome))fail('Choose Supports, Contradicts or Inconclusive');
    const screenshots=images(body.screenshots??[]),batchId=body.batchId==null?null:id(body.batchId),tradeId=body.tradeId==null?null:id(body.tradeId);
    return db.transaction(async run=>{
      if(!await db.get('SELECT id FROM research_ideas WHERE id=?',[ideaId]))fail('Idea not found',404);
      if(batchId&&!await db.get('SELECT id FROM bt_batches WHERE id=?',[batchId]))fail('Linked batch not found');
      if(tradeId){
        const trade=await db.get('SELECT (SELECT batchId FROM bt_sessions WHERE id=t.sessionId) AS batchId FROM trades t WHERE id=?',[tradeId]);
        if(!trade)fail('Linked trade not found');
        if(batchId&&trade.batchId!==batchId)fail('Linked trade does not belong to that batch');
      }
      let savedId=evidenceId;
      if(evidenceId){
        const result=await run('UPDATE research_evidence SET marketDate=?,comments=?,outcome=?,screenshots=?,batchId=?,tradeId=?,updatedAt=CURRENT_TIMESTAMP WHERE id=? AND ideaId=?',[marketDate,comments,body.outcome,JSON.stringify(screenshots),batchId,tradeId,evidenceId,ideaId]);
        if(!result.changes)fail('Evidence not found',404);
      } else savedId=(await run('INSERT INTO research_evidence(ideaId,marketDate,comments,outcome,screenshots,batchId,tradeId) VALUES(?,?,?,?,?,?,?)',[ideaId,marketDate,comments,body.outcome,JSON.stringify(screenshots),batchId,tradeId])).lastID;
      await run('UPDATE research_ideas SET updatedAt=CURRENT_TIMESTAMP WHERE id=?',[ideaId]);return savedId;
    });
  }
  router.post('/:id/evidence',async(req,res,next)=>{try{res.json({id:await saveEvidence(req.body,id(Number(req.params.id)))});}catch(e){next(e);}});
  router.put('/:id/evidence/:evidenceId',async(req,res,next)=>{try{res.json({id:await saveEvidence(req.body,id(Number(req.params.id)),id(Number(req.params.evidenceId)))});}catch(e){next(e);}});
  return router;
}
