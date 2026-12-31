// One independent program per seed. Keep generator changes reproducible by commit.
export function generate(seed) {
  let state = Math.imul(seed ^ 0x85ebca6b, 0x9e3779b1);
  function index(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state * n / 2 ** 32);
  }
  const pick = values => values[index(values.length)];
  const list = fn => Array.from({ length: 2 + index(11) }, fn);
  const number = () => pick([index(101) - 50, 0, -1, 1, 0.5, 2147483647, -2147483648]);
  const char = () => pick(["a", "A", "b", "0", " ", "\n", "é", "🍎", "\u0301", "\u200d"]);
  const array = xs => "[" + xs.join(",") + "]";
  const string = xs => JSON.stringify(xs.join(""));
  const wrap = body => 'function report(x){console.log(typeof x, Object.is(x,-0) ? "-0" : String(x))}\n' +
    'try {\n' + body + '\n} catch(e) { console.log("throw",e.name) }';
  switch (seed % 5) {
    case 0: {
      const op = pick(["+", "-", "*", "^", "|", "%"]);
      const condition = pick(["true", "x>0", "x<0", "i%2===0", "x!==0"]);
      const initial = number();
      return { group: "loops", inputs: list(number), render: xs => wrap(
        'const a=' + array(xs) + '; let sum=' + initial + ';\n' +
        'for(let i=0;i<a.length;i++){const x=a[i]; if(' + condition + ') sum=sum' + op + 'x}\nreport(sum)') };
    }
    case 1: {
      const value = () => pick([String(number()), '"2"', '""', 'true', 'null', 'undefined', '2n', '[]', 'NaN', '(-0)']);
      const op = pick(["+", "-", "*", "/", "==", "<", ">>>", "&"]);
      const rhs = value();
      return { group: "coercion", inputs: list(value), render: xs => wrap(
        'for(const x of ' + array(xs) + '){ report(x ' + op + ' ' + rhs + ') }') };
    }
    case 2: {
      const start = index(12) - 4;
      const end = index(16) - 4;
      return { group: "unicode", inputs: list(char), render: xs => wrap(
        'const s=' + string(xs) + ';\nreport(JSON.stringify([s.length,s.codePointAt(' + start +
        '),s.slice(' + start + ',' + end + '),Array.from(s)]))') };
    }
    case 3: {
      const pattern = pick(["(a+)", "[ab]+", "(a)?b", "^.", "\\d+", "a|🍎", "(.)", "\\s+"]);
      const flags = pick(["g", "gi", "gu", "gim"]);
      return { group: "regex", inputs: list(char), render: xs => wrap(
        'const s=' + string(xs) + ', r=/' + pattern + '/' + flags + ';\n' +
        'report(JSON.stringify([s.match(r),s.replace(r,"<$&>")]))') };
    }
    case 4:
      return { group: "async", inputs: list(() => index(4)), render: xs => wrap(
        xs.map((depth, i) => 'Promise.resolve()' + '.then(()=>0)'.repeat(depth) +
          '.then(()=>report(' + i + '))').join(';\n') + '\nreport("sync")') };
  }
}
