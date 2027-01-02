// Temporary formatter for the root manifest until Blood implements fmt.
// Reject unfamiliar syntax (including comments) before writing anything.
const file = Bun.file("package.blood")
const source = await file.text()
const tokens = source.match(/"(?:\\.|[^"\\])*"|\.?[\w]+|[{}[\]:,]|\S/g) ?? []
let pos = 0

function take(expected: RegExp) {
  const token = tokens[pos++]
  if (!token || !expected.test(token))
    throw Error(`Unexpected manifest token ${token ?? "at EOF"}`)
  return token
}

function value(indent: string, field = ""): string {
  const child = `${indent}    `
  if (tokens[pos] === "[") {
    pos++
    const items: string[] = []
    while (tokens[pos] !== "]") {
      items.push(value(child))
      if (tokens[pos] !== "]") take(/^,$/)
    }
    pos++
    if (field === "deps" || field === "grants") {
      const key = (item: string) => {
        const match =
          field === "deps" ? /name: "([^"]+)"/.exec(item) : /via: \[([^\]]+)\]/.exec(item)
        if (!match?.[1]) throw Error(`Missing sort key in ${item}`)
        return match[1]
      }
      items.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    }
    if (field === "caps" || field === "allow_callbacks") items.sort()
    if (!items.length || (field !== "deps" && field !== "grants" && field !== "allow_callbacks"))
      return `[${items.join(", ")}]`
    return `[\n${child}${items.join(`,\n${child}`)}\n${indent}]`
  }

  const name = take(/^(?:"[\s\S]*"|\.?\w+)$/)
  if (tokens[pos] !== "{") return name
  pos++
  const fields: string[] = []
  while (tokens[pos] !== "}") {
    const key = take(/^\w+$/)
    take(/^:$/)
    fields.push(`${key}: ${value(child, key)}`)
    if (tokens[pos] === ",") pos++
  }
  pos++
  const inline = `${name} { ${fields.join(", ")} }`
  if (name !== "Package" && !inline.includes("\n") && indent.length + inline.length < 100)
    return inline
  const separator = name === "Package" ? "\n" : ",\n"
  return `${name} {\n${child}${fields.join(separator + child)}\n${indent}}`
}

const output = `${value("")}\n`
if (pos !== tokens.length) throw Error("Unexpected trailing manifest tokens")
if (source !== output) {
  if (Bun.argv.includes("--check")) {
    console.error("Run task fmt to format package.blood")
    process.exit(1)
  }
  await Bun.write(file, output)
}
