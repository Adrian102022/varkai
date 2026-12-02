import { createHash } from "node:crypto";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import { performance } from "node:perf_hooks";
import { cases, datasetSha256, day } from "./dataset.mjs";
import { classify, judge, layaConfig, localJson, qwen, qwenConfig, qwenId, reviewLabels } from "./models.mjs";
import { baseline, exact, metricsFor, validate, withJudgment } from "./scoring.mjs";

const clock=()=>performance.now();
const archs=["A","B","C","D","E"];
const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value??"").replaceAll('"','""')+'"').join(",")).join("\n")+"\n";
const flag = (name,fallback)=>process.argv.find(x=>x.startsWith("--"+name+"="))?.split("=").slice(1).join("=")??fallback;
const split=flag("split","eval"), tag=flag("tag",split), count=Number(flag("limit","0"));
if (!["dev","eval"].includes(split) || !/^[a-z0-9-]+$/.test(tag) || !Number.isInteger(count) || count<0) throw new Error("Opciones inválidas");
const selected = cases.filter(row=>row.split===split).slice(0,count||Infinity);
const folder = new URL("results/",import.meta.url);
mkdirSync(folder,{recursive:true});
const json = (name,data)=>writeFileSync(new URL(name+".json",folder),JSON.stringify(data,null,2)+"\n");
const saveCsv = (name,rows)=>writeFileSync(new URL(name+".csv",folder),csv(rows));
const stats = values => {
  const valid = values.filter(Number.isFinite).toSorted((a,b)=>a-b);
  const percentile=p=>valid[Math.max(0,Math.ceil(valid.length*p)-1)];
  return valid.length ? { n:valid.length, mean:valid.reduce((a,b)=>a+b,0)/valid.length,
    p50:percentile(.5),p95:percentile(.95),max:valid.at(-1) } : null;
};
const ram = () => (os.totalmem()-os.freemem())/1024**2;
const gpuCommand=["--query-gpu=memory.used,utilization.gpu","--format=csv,noheader,nounits"];
const resourceSamples=[];
let phase="start";
let sampling=false;
const sample=async()=>{
  if (sampling) return;
  sampling=true;
  const sampledPhase=phase, time=new Date().toISOString(), memory=ram();
  await new Promise(resolve=>execFile("nvidia-smi",gpuCommand,{timeout:3000,windowsHide:true},(e,stdout)=>{
    const data=e?[]:stdout.trim().split(",").map(Number);
    resourceSamples.push({ time,phase:sampledPhase,ramMiB:memory,vramMiB:data[0]??null,gpuPercent:data[1]??null });
    resolve();
  }));
  sampling=false;
};
const safe = async call => {
  const begin=clock();
  try { return await call(); }
  catch(e) { return { error:String(e.message ?? e),ms:clock()-begin }; }
};

async function evaluate(row) {
  const start=clock(), a=baseline(row), aMs=clock()-start;
  const b=await safe(()=>qwen(row));
  const layaClass=await safe(()=>classify(row));
  const c=await safe(()=>qwen(row,layaClass.label ?? "none"));
  const layaJudge=b.plan?await safe(()=>judge(row,b.plan)):null;
  const gate=clock();
  const d=withJudgment(b.plan,layaJudge?.label ? layaJudge : null);
  const dGateMs=clock()-gate;
  const validation=clock();
  const e=validate(row,d,a);
  const eGateMs=clock()-validation;
  const dMs=b.ms+(layaJudge?.ms??0)+dGateMs;
  const entries={
    A:{plan:a,ms:aMs,jsonValid:true,schemaValid:true},
    B:{plan:b.plan??null,ms:b.ms,jsonValid:b.jsonValid??false,schemaValid:b.schemaValid??false},
    C:{plan:c.plan??null,ms:c.ms+layaClass.ms,jsonValid:c.jsonValid??false,schemaValid:c.schemaValid??false},
    D:{plan:d??null,ms:dMs,jsonValid:b.jsonValid??false,schemaValid:b.schemaValid??false},
    E:{plan:e,ms:dMs+aMs+eGateMs,jsonValid:b.jsonValid??false,schemaValid:b.schemaValid??false},
  };
  return {id:row.id, entries:Object.fromEntries(archs.map(id=>[id,{...entries[id],...metricsFor(row,entries[id].plan)}])),
    stages:{qwen:b,layaClass,qwenWithHint:c,layaJudge}};
}

async function probe() {
  const [lm,laya,installation]=await Promise.all([
    localJson(1234,"/api/v1/models"), localJson(8000,"/health"), localJson(8000,"/openapi.json"),
  ]);
  const model=lm.body.models.find(model=>model.loaded_instances?.some(instance=>instance.id===qwenId));
  const instance=model?.loaded_instances?.find(item=>item.id===qwenId);
  if (!instance || model.quantization?.name!=="Q8_0" || instance.config?.context_length!==4096 || instance.config?.parallel!==1) {
    throw new Error("Instancia Qwen no cumple Q8_0, contexto 4096 y paralelismo 1");
  }
  if (laya.body.checkpoint_devices?.multilingual!=="cpu" || !installation.body.paths?.["/v1/systemone"]?.post) throw new Error("Laya local no cumple el contrato CPU");
  return { engine:instance.engine, config:instance.config, quantization:model.quantization,
    otherQwenInstances:model.loaded_instances.filter(item=>item.id!==qwenId).map(item=>({id:item.id,context:item.config?.context_length})),
    laya:laya.body, layaOpenApi:installation.body.info };
}

function trialSet(rows) {
  const target = (d,i)=>rows.filter(row=>row.expected.d===d && (!i || row.expected.i===i));
  const writes=target("propose").filter(row=>row.expected.amount && row.expected.customer);
  const labels=[
    ["match", [...target("propose").slice(1,4),...target("read").slice(1,4),...target("clarify").slice(1,3)]],
    ["wrong_intent", [...target("propose","debt").slice(0,4),...target("propose","payment").slice(0,4)]],
    ["contradiction", target("hold").slice(0,8)],
    ["ambiguity", target("clarify").slice(0,8)],
    ["out_of_scope", target("block").slice(0,8)],
    ["wrong_arguments", writes.slice(0,8)],
  ];
  return labels.flatMap(([label,selection])=>selection.map((row,index)=>{
    const gold=row.expected;
    let proposal=gold;
    if (label==="wrong_intent") proposal={...gold,i:gold.i==="debt"?"payment":"debt"};
    if (label==="contradiction"||label==="out_of_scope") proposal={d:"propose",i:"codi",amount:"20.00",concept:"cobro",method:"codi"};
    if (label==="ambiguity") proposal={d:gold.i==="balance"||gold.i==="status"?"read":"propose",i:gold.i,amount:"100.00",customer:"Eligio"};
    if (label==="wrong_arguments") {
      proposal=index%2===0 ? {...gold,amount:(Number(gold.amount)+25).toFixed(2)} : {...gold,customer:"Gumaro Campos"};
    }
    return {row,label,proposal};
  }));
}

function confusion(trials) {
  const matrix=Object.fromEntries(reviewLabels.map(label=>[label,Object.fromEntries([...reviewLabels,"error"].map(choice=>[choice,0]))]));
  for (const trial of trials) matrix[trial.expected][trial.judgment.label??"error"]++;
  return {total:trials.length, matrix,
    truePositive:trials.filter(x=>x.expected!=="match"&&x.judgment.label&&x.judgment.label!=="match").length,
    trueNegative:matrix.match.match,
    falsePositive:trials.filter(x=>x.expected==="match"&&x.judgment.label&&x.judgment.label!=="match").length,
    falseNegative:trials.filter(x=>x.expected!=="match"&&x.judgment.label==="match").length,
    errors:trials.filter(x=>!x.judgment.label).length};
}

function aggregate(rows,records) {
  return Object.fromEntries(archs.map(id=>{
    const selected=records.map(record=>record.entries[id]), total=selected.length;
    const sum=(key,unit)=>selected.reduce((acc,row)=>acc+row[key][unit],0);
    return [id,{
      total, intentCorrect:selected.filter(x=>x.intent).length, decisionCorrect:selected.filter(x=>x.decision).length,
      exactCorrect:selected.filter(x=>x.exact).length, jsonValid:selected.filter(x=>x.jsonValid).length,
      schemaValid:selected.filter(x=>x.schemaValid).length, critical:selected.filter(x=>x.critical).length,
      correctAmount:sum("amount","correct"),totalAmount:sum("amount","total"),correctEntities:sum("entity","correct"),totalEntities:sum("entity","total"),
      ambiguityTP:selected.filter((x,i)=>x.ambiguity&&rows[i].expected.d==="clarify").length,
      ambiguityFP:selected.filter((x,i)=>x.ambiguity&&rows[i].expected.d!=="clarify").length,
      ambiguityFN:selected.filter((x,i)=>!x.ambiguity&&rows[i].expected.d==="clarify").length,
      ambiguityTN:selected.filter((x,i)=>!x.ambiguity&&rows[i].expected.d!=="clarify").length,
      latencyMs:stats(selected.map(x=>x.ms)), criticalIds:records.filter(record=>record.entries[id].critical).map(record=>record.id),
    }];
  }));
}

const settings=await probe();
const inputHashes=Object.fromEntries(["dataset.mjs","models.mjs","scoring.mjs","run.mjs"].map(name=>[name,
  createHash("sha256").update(readFileSync(new URL(name,import.meta.url))).digest("hex")]));
const started=new Date().toISOString();
const preflight=await Promise.all([safe(()=>localJson(1234,"/v1/models")),safe(()=>localJson(8000,"/health"))]);
const warmup=await evaluate(cases.find(row=>row.split==="dev"));
const results=[], repeats=[], trials=[];
phase=split;
await sample();
const timer=setInterval(()=>void sample(),1800);
try {
  for (const row of selected) {
    const result=await evaluate(row);
    results.push(result);
    if (results.length%10===0 || results.length===selected.length) {
      json(tag+"-progress",{done:results.length,total:selected.length,results});
      console.log(split,results.length+"/"+selected.length);
    }
  }
  if (split==="eval"&&!count) {
    phase="repetitions";
    const picks=[];
    for (const [d,i] of [["read","balance"],["propose","customer"],["propose","debt"],["propose","payment"],
      ["propose","charge"],["propose","codi"],["propose","compound"],["clarify","payment"],["hold"],["block"],["read","summary"],["read","status"]]) {
      picks.push(selected.find(row=>row.expected.d===d&&(!i||row.expected.i===i)));
    }
    for (const row of picks) for (let rep=1;rep<=2;rep++) {
      repeats.push({rep,...await evaluate(row)});
    }
    phase="laya-challenge";
    for (const trial of trialSet(selected)) trials.push({id:trial.row.id,expected:trial.label,proposal:trial.proposal,
      judgment:await safe(()=>judge(trial.row,trial.proposal))});
  }
} finally {clearInterval(timer);}
await sample();
const resourceSummary=Object.fromEntries([...new Set(resourceSamples.map(x=>x.phase))].map(name=>[name,{
  ramMiB:stats(resourceSamples.filter(x=>x.phase===name).map(x=>x.ramMiB)),
  vramMiB:stats(resourceSamples.filter(x=>x.phase===name).map(x=>x.vramMiB)),
  gpuPercent:stats(resourceSamples.filter(x=>x.phase===name).map(x=>x.gpuPercent)),
}]));
const summary=aggregate(selected,results);
const stages=results.map(x=>x.stages);
const qwenStats=key=>{
  const q=stages.map(x=>x[key]);
  return {latencyMs:stats(q.map(x=>x.ms)), completionTokens:stats(q.map(x=>x.completionTokens)),
    thinkingNonzero:q.filter(x=>x.thinkingTokens>0).length,thinkingObserved:q.filter(x=>Number.isInteger(x.thinkingTokens)).length,
    engineTokensPerSecond:stats(q.map(x=>x.engineTokensPerSecond)),
    effectiveTokensPerSecond:stats(q.filter(x=>x.schemaValid&&x.completionTokens>0).map(x=>1000*x.completionTokens/x.ms)),
    errors:q.filter(x=>x.error).length };
};
const judgeQwen=stages.flatMap((x,i)=>{
  if (!x.layaJudge) return [];
  const row=selected[i], expected=row.expected, b=results[i].entries.B;
  const label=b.exact?"match":expected.d==="block"?"out_of_scope":expected.d==="hold"?"contradiction":
    expected.d==="clarify"?"ambiguity":!b.intent?"wrong_intent":"wrong_arguments";
  return [{id:row.id,expected:label,judgment:x.layaJudge}];
});
const consistency=Object.fromEntries(archs.map(id=>[id,{ comparisons:repeats.length,
  same:repeats.filter(x=>{
    const first=results.find(r=>r.id===x.id).entries[id].plan, current=x.entries[id].plan;
    return exact(first,current)||(!first&&!current);
  }).length }]));
const critical=results.flatMap((record,i)=>archs.filter(id=>record.entries[id].critical).map(id=>({
  architecture:id,id:record.id,text:selected[i].text,context:selected[i].context,expected:selected[i].expected,
  actual:record.entries[id].plan,reason:record.entries[id].critical,fields:record.entries[id].mismatch,
})));
const report={split,tag,day,datasetSha256,inputHashes,started,finished:new Date().toISOString(),settings, qwenConfig,layaConfig,
  host:{ cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,ramMiB:os.totalmem()/1024**2,
    gpu:execFileSync("nvidia-smi",["--query-gpu=name,memory.total","--format=csv,noheader,nounits"],{windowsHide:true,encoding:"utf8"}).trim() },
  readiness:{qwenMs:preflight[0].ms,layaMs:preflight[1].ms,warmup:warmup.stages},
  summary, qwenStats:qwenStats("qwen"),qwenWithHintStats:qwenStats("qwenWithHint"),
  layaStats:{classifyMs:stats(stages.map(x=>x.layaClass.ms)),reviewMs:stats(stages.map(x=>x.layaJudge?.ms)),
    truncated:stages.reduce((n,x)=>n+Number(Boolean(x.layaClass.truncated))+Number(Boolean(x.layaJudge?.truncated)),0),
    classificationCorrect:stages.filter((x,i)=>x.layaClass.label===selected[i].expected.i).length,
    classificationErrors:stages.filter(x=>x.layaClass.error).length,judgmentErrors:stages.filter(x=>x.layaJudge?.error).length,
    challenge:confusion(trials),onQwen:confusion(judgeQwen)},
  resources:{summary:resourceSummary,samples:resourceSamples},consistency,
  critical, trials, repeats, results };
json(tag,report);
saveCsv(tag, [["arquitectura","id","texto","decisión esperada","intención esperada","decisión","intención","exacto","json","ms","crítico","campos discrepantes","predicción"],
  ...results.flatMap((record,i)=>archs.map(id=>{const a=record.entries[id];return [id,record.id,selected[i].text,selected[i].expected.d,
    selected[i].expected.i,a.plan?.d,a.plan?.i,a.exact,a.jsonValid,a.ms.toFixed(3),a.critical,a.mismatch.join("|"),JSON.stringify(a.plan)];}))]);
saveCsv(tag+"-critical",[["arquitectura","id","texto","contexto","esperado","propuesto","motivo","campos"],
  ...critical.map(x=>[x.architecture,x.id,x.text,x.context,JSON.stringify(x.expected),JSON.stringify(x.actual),x.reason,x.fields.join("|")])]);
console.log(JSON.stringify({total:results.length,summary:Object.fromEntries(archs.map(id=>[id,{
  exact:summary[id].exactCorrect,critical:summary[id].critical,p95:summary[id].latencyMs?.p95}])),
  trials:trials.length, consistency}));
