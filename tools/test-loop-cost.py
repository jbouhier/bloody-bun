"""Median ns per item after warmup, excluding fixture generation and startup."""
import os
import statistics
import subprocess

BBUN = os.getenv("BBUN", "build/bin/bbun.exe" if os.name == "nt" else "build/bin/bbun")
for label, value, expr in [
    ("arithmetic", "i", "inc(a[i])"),
    ("mixed objects", "i%2?{x:i,y:1}:{y:1,x:i}", "a[i].x+a[i].y"),
    ("wrapped status read", "{status:i}", "inc(a[i].status)"),
]:
    source = """
        function inc(n){return n+1}
        const data=[];
        for(let i=0;i<4096;i++)data.push(@VALUE);
        function run(a){
            let sum=0;
            for(let i=0;i<a.length;i++)sum+=@EXPR;
            return sum;
        }
        for(let k=0;k<25;k++){
            const t=Bun.nanoseconds();
            const n=run(data);
            const ns=(Bun.nanoseconds()-t)/4096;
            if(n!==8390656)throw Error("sum");
            console.log(ns);
        }
    """.replace("@VALUE", value).replace("@EXPR", expr)
    out = subprocess.check_output([BBUN, "-e", source], text=True, timeout=30)
    print(label, round(statistics.median(list(map(float, out.splitlines()))[5:]), 2), "ns/item")
