const results=[];
function batch(x,n){
  let total=0;
  for(let i=0;i<n;i++){
    const y=Bun.escapeHTML(x);
    total+=y.length+y.charCodeAt(i%y.length);
  }
  return total;
}
for(const {name,chunk,repeats,iterations,escaped} of fixtures){
  const x=chunk.repeat(repeats),want=escaped.repeat(repeats);
  if(Bun.escapeHTML(x)!==want)throw Error(name);
  const expected=batch(x,iterations);
  const t=Bun.nanoseconds();
  const sum=batch(x,iterations);
  const elapsed=Bun.nanoseconds()-t;
  if(sum!==expected)throw Error(name);
  results.push(elapsed/iterations);
}
console.log(JSON.stringify(results));
