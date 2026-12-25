import {mkdirSync,writeFileSync} from "node:fs";
import {join,dirname} from "node:path";

export const graphs=["Linear chain","Shared TypeScript","Shared package","Mixed aliases"] as const;
export function graph(root:string,name:typeof graphs[number]){
  const write=(file:string,source:string)=>{
    mkdirSync(dirname(join(root,file)),{recursive:true});
    writeFileSync(join(root,file),source);
  };
  const ids=Array.from({length:32},(_,i)=>i);
  if(name==="Linear chain"){
    for(const i of ids)write("m"+i+".ts",i===0?"export const n:number=1;":
      `import {n as prev} from "./m${i-1}";export const n:number=prev+1;`);
    write("index.ts",'import {n} from "./m31";console.log(n)');
    return 32;
  }
  const common=ids.map(i=>`export const n${i}:number=${i+1};`).join("\n");
  if(name==="Shared package"){
    write("node_modules/shared/package.json",JSON.stringify({name:"shared",exports:"./index.ts"}));
    write("node_modules/shared/index.ts",common);
  }else write("shared.ts",common);
  for(const i of ids){
    const target=name==="Shared package"?"shared":name==="Mixed aliases"?
      ["./shared","./shared.ts","././shared","./shared.js"][i%4]:"./shared";
    write("m"+i+".ts",`import {n${i}} from "${target}";export const n:number=n${i};`);
  }
  write("index.ts",ids.map(i=>`import {n as v${i}} from "./m${i}";`).join("\n")+
    "\nconsole.log("+ids.map(i=>"v"+i).join("+")+")");
  return ids.reduce((n,i)=>n+i+1,0);
}
