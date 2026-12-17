import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {seed} from './src/seed.js';
import {attachV2} from './server-v2.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(root, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match=line.match(/^\s*([\w]+)\s*=\s*(.*)\s*$/);
    if(match && !process.env[match[1]]) process.env[match[1]]=match[2].replace(/^['"]|['"]$/g,'');
  }
}
const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'2mb'}));

// Hackathon-only real-time shared demo store, NOT authenticated production storage.
const storeFile=path.join(root,'hostelverse-demo-data.json');
const fields=['profiles','listings','bookings','rides','requests','skills','lost','groups','events','chats','reviews','notifications','reports'];
let data=structuredClone(seed),revision=0;
try {if(fs.existsSync(storeFile)){const parsed=JSON.parse(fs.readFileSync(storeFile,'utf8'));if(parsed?.state?.listings) {data=parsed.state;revision=Number(parsed.revision)||0;}}}catch(e){console.warn('Starting from fresh demo data:',e.message)}
const listeners=new Set();
function emit(payload){const wire=`data: ${JSON.stringify(payload)}\n\n`;for(const res of listeners){try{res.write(wire)}catch{listeners.delete(res)}}}
app.get('/api/sync',(req,res)=>res.json({state:data,revision,mode:'shared-demo'}));
app.get('/api/live',(req,res)=>{
 res.setHeader('Content-Type','text/event-stream');res.setHeader('Cache-Control','no-cache, no-transform');res.setHeader('Connection','keep-alive');res.flushHeaders?.();
 res.write(`data: ${JSON.stringify({type:'connected',revision})}\n\n`);
 listeners.add(res);const ping=setInterval(()=>res.write(': ping\n\n'),25000);
 req.on('close',()=>{listeners.delete(res);clearInterval(ping)});
});
app.post('/api/change',(req,res)=>{
 if(process.env.NODE_ENV==='production' && process.env.ALLOW_LEGACY_DEMO!=='true') return res.status(403).json({error:'Legacy demo mutations are disabled in production.'});
 const changes=req.body?.changes;
 if(!Array.isArray(changes)||changes.length>30) return res.status(400).json({error:'Invalid update batch.'});
 for(const change of changes){if(!fields.includes(change?.collection)||typeof change?.item?.id!=='string'||change.item.id.length>110)return res.status(400).json({error:'Invalid update.'});}
 for(const change of changes){const arr=data[change.collection];const index=arr.findIndex(x=>x.id===change.item.id);if(index===-1)arr.unshift(change.item);else arr[index]=change.item;}
 revision++;
 try{fs.writeFileSync(storeFile,JSON.stringify({state:data,revision}));}catch(e){console.error('Demo data not persisted:',e.message)}
 emit({type:'changes',changes,revision});return res.json({ok:true,revision});
});

// The V2 upgrade is rule-based and does not call generative AI.
attachV2(app,root);
const dist=path.join(root,'dist');
if(fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*',(req,res)=>res.sendFile(path.join(dist,'index.html')));
} else {app.get('/',(req,res)=>res.type('text/plain').send('Start the Vite frontend with npm run dev, or build it with npm run build.'));}
const port=Number(process.env.PORT || 8787);
app.listen(port,()=>console.log(`Hostelverse AI/server running on http://localhost:${port}`));
