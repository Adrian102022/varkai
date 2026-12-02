import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
const env=parseEnv(readFileSync(".env.local","utf8"));
const dir="scripts/benchmark/results/";
const low=process.argv.includes("--gpt-low");
const ids=low?["gpt-oss-120b"]:JSON.parse(readFileSync(dir+"cloud.json","utf8")).chosen;
const base="http://127.0.0.1:31415/v1";
if(env.FREELLMAPI_BASE_URL?.replace(/\/$/,"")!==base||!env.FREELLMAPI_API_KEY||
  !process.argv.includes("--free-accounts-confirmed")) throw new Error("Falta confirmar configuración de cuentas gratuitas");
const records=[];
for (const model of ids) {
  const begin=performance.now();
  try {
    const headers={Authorization:"Bearer "+env.FREELLMAPI_API_KEY,"Content-Type":"application/json","X-FreeLLM-Cache":"off","X-FreeLLM-Compress":"off"};
    const payload={model,temperature:0,max_tokens:low?384:192,
      ...(low?{reasoning_effort:"low"}:model.startsWith("gemini")?{reasoning_effort:"minimal"}:{}),stream:false,response_format:{type:"json_object"},
      messages:[{role:"user",content:'Instrucción ficticia: «¿Cuánto me debe Elia?». Devuelve solo JSON con d (read/propose) e i (balance/debt) y customer.'}]};
    const r=await fetch(base+"/chat/completions",{method:"POST",headers,redirect:"error",body:JSON.stringify(payload),signal:AbortSignal.timeout(45_000)});
    const d=await r.json().catch(()=>null);
    const message=String(d?.error?.message??"").replaceAll(env.FREELLMAPI_API_KEY,"[redacted]").replace(/(?:Bearer )?[A-Za-z0-9_-]{32,}/g,"[redacted]").slice(0,240);
    records.push({model,status:r.status,route:r.headers.get("x-routed-via"),returned:d?.model??null,fallback:r.headers.get("x-fallback-attempts"),
      ms:performance.now()-begin, retryAfter:r.headers.get("retry-after"),error:d?.error?.code??null,message});
  } catch (e) { records.push({model,status:0,reason:e.name,ms:performance.now()-begin}); }
  writeFileSync(dir+(low?"cloud-gpt-probe.json":"cloud-probes.json"),JSON.stringify(records,null,2)+"\n");
  console.log(JSON.stringify(records.at(-1)));
}
