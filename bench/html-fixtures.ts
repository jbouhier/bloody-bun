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

// Compare the original 16-unit cutoff with a proposed 32-unit cutoff. Keep these
// diagnostics separate so the original eight workloads remain comparable.
const boundaryCases=[
  ["ASCII 15","a".repeat(15)],
  ["ASCII 16","a".repeat(16)],
  ["Wide 15","東".repeat(15)],
  ["Wide 16","東".repeat(16)],
  ["ASCII 31","a".repeat(31)],
  ["ASCII 32","a".repeat(32)],
  ["Wide 31","東".repeat(31)],
  ["Wide 32","東".repeat(32)],
  ["Late match 31","a".repeat(30)+"&"],
  ["Astral and markup","🙂東𐀀<"],
  ["Apostrophe","o'connor"],
  ["Early match","<"+"a".repeat(14)],
  ["Late match","a".repeat(14)+">"],
  ["Entity lookalikes","ĢĦħļľ".repeat(3)]
] as const;
export const boundaryFixtures=boundaryCases.map(([name,chunk])=>({
  name,chunk,repeats:1,iterations:5000,escaped:chunk.replace(/[&<>"']/g,c=>entities[c])
}));
