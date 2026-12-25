const cases=[
  ["short plain","alpha beta",1,5000],
  ["short markup",'<p id="x">a&b</p>',1,3000],
  ["Latin-1 plain","hello world ".repeat(5),1024,24],
  ["Latin-1 sparse","a".repeat(255)+"&",256,16],
  ["Latin-1 dense",'<a href="x">y&z</a>',3200,10],
  ["UTF-16 plain","🐇 hello 東京 ".repeat(5),1024,24],
  ["UTF-16 sparse","東".repeat(255)+"<",256,16],
  ["UTF-16 dense","<a href='x'>&🙂</a>",3200,10]
] as const;
const entities:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#x27;"};
export const fixtures=cases.map(([name,chunk,repeats,iterations])=>({
  name,chunk,repeats,iterations,escaped:chunk.replace(/[&<>"']/g,c=>entities[c])
}));
