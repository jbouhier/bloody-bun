function measure(x,n) {
  let sum=0;
  const a=Bun.nanoseconds();
  for(let i=0;i<n;i++){const s=x;sum+=s.length+s.charCodeAt(i%s.length)}
  const b=Bun.nanoseconds();
  for(let i=0;i<n;i++){const s=Bun.escapeHTML(x);sum+=s.length}
  const c=Bun.nanoseconds();
  for(let i=0;i<n;i++){const s=Bun.escapeHTML(x);sum+=s.length+s.charCodeAt(i%s.length)}
  const d=Bun.nanoseconds();
  console.log(JSON.stringify([(b-a)/n,(c-b)/n,(d-c)/n,sum]));
}
measure("alpha beta",5000);
