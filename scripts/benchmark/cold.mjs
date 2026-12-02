import { execFile } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import os from "node:os";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { cases } from "./dataset.mjs";
import { localJson, qwen, qwenId } from "./models.mjs";

const measure = async method => {
  const start=performance.now();
  try { return {result:await method(),ms:performance.now()-start}; }
  catch(e) { return {error:String(e.message??e).slice(0,500),ms:performance.now()-start}; }
};
function command(exe,args,settings={}) {
  return new Promise((resolve,reject)=>execFile(exe,args,{windowsHide:true,timeout:90_000,...settings},(error,stdout,stderr)=>{
    if (error) reject(new Error(exe+" terminó "+(error.code??"con error")+" "+stderr.trim().slice(-300)));
    else resolve(stdout);
  }));
}
async function resource() {
  const output=await command("nvidia-smi",["--query-gpu=memory.used","--format=csv,noheader,nounits"]);
  return {ramUsedMiB:(os.totalmem()-os.freemem())/1024**2,ramFreeMiB:os.freemem()/1024**2,vramMiB:Number(output.trim())};
}

const report={started:new Date().toISOString(), scope:"Cold model loads from existing disk caches. Original services remain running."};
const row=cases.find(item=>item.id==="dev-001");
const inventory=async()=> (await localJson(1234,"/api/v1/models")).body.models.flatMap(x=>x.loaded_instances??[]).map(x=>x.id);
const initial=await inventory();
report.initialInventory=initial;
const unload=()=>command("lms",["unload",qwenId]);
if (initial.includes(qwenId)) report.unloadBefore=await measure(unload);
report.withoutBenchmarkQwen=await measure(resource);
try {
  if ((await inventory()).includes(qwenId)) throw new Error("La instancia de benchmark sigue cargada");
  report.qwenLoad=await measure(async()=>{
    const output=await command("lms",["load","qwen3.5-0.8b","--identifier",qwenId,"--context-length","4096","--parallel","1","--gpu","max","--yes"]);
    const announced=output.match(/loaded successfully in ([0-9.]+)s/i);
    return {serverLoadMs:announced?Number(announced[1])*1000:null,instances:await inventory()};
  });
  if (report.qwenLoad.error) throw new Error(report.qwenLoad.error);
  report.qwenFirst=await measure(()=>qwen(row));
  report.bothLoaded=await measure(resource);
  report.qwenWarm=[];
  for(let i=0;i<3;i++) report.qwenWarm.push(await measure(()=>qwen(row)));
  report.qwenV0Stats=await measure(()=>qwen(row,undefined,"/api/v0/chat/completions"));
} catch(error) {
  report.qwenError=String(error.message??error);
} finally {
  if ((await inventory()).includes(qwenId)) report.unloadAfter=await measure(unload);
}
const hfHome="D:\\AI\\HuggingFace";
const python=fileURLToPath(new URL("../../.venv-laya/Scripts/python.exe",import.meta.url));
const layaProbe=fileURLToPath(new URL("cold-laya.py",import.meta.url));
if (os.freemem()<1024**3 || !existsSync(python) || !existsSync(hfHome)) {
  report.layaCold={error:"Caché o entorno local ausente, o menos de 1 GiB de RAM disponible para el segundo proceso CPU."};
} else {
  report.layaCold=await measure(async()=> {
    const stdout=await command(python,[layaProbe],{env:{...process.env,HF_HOME:hfHome,HF_HUB_CACHE:hfHome+"\\hub",
      HF_HUB_OFFLINE:"1",TRANSFORMERS_OFFLINE:"1",HF_TOKEN:"",PYTHONIOENCODING:"utf-8"}});
    return JSON.parse(stdout.trim().split(/\r?\n/).at(-1));
  });
}
report.after=await measure(resource);
report.finalInventory=await inventory();
report.finalLaya=(await localJson(8000,"/health")).body;
report.finished=new Date().toISOString();
writeFileSync(new URL("results/cold.json",import.meta.url),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({qwenLoad:report.qwenLoad?.result?.serverLoadMs,qwenFirst:report.qwenFirst?.result?.ms,
  laya:report.layaCold,benchmarkUnloaded:!report.finalInventory.includes(qwenId)}));
