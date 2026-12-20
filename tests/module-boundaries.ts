// Публичный API снят с исходников b403e2b, до первого переноса реализаций.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import ts from 'typescript'

const expected = JSON.parse(readFileSync(new URL('./fixtures/public-api.json', import.meta.url), 'utf8')) as Record<string, string[]>
const config = ts.readConfigFile('tsconfig.test.json', ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd())
const program = ts.createProgram(parsed.fileNames, parsed.options)
const checker = program.getTypeChecker()
let exports = 0
for (const [file, names] of Object.entries(expected)) {
  const source = program.getSourceFile(resolve('src', file))
  assert.ok(source, `Исчез прежний import path: ${file}`)
  const symbol = checker.getSymbolAtLocation(source)
  assert.ok(symbol, `${file}: потерян модуль`)
  const actual = checker.getExportsOfModule(symbol).map(s => s.name).sort()
  assert.deepEqual(actual, names, `${file}: изменён публичный API (включая type exports)`)
  exports += names.length
}

// tsc не проверяет строковый путь внутри new URL(..., import.meta.url).
// Этот контракт ловит потерянные ассеты при переносе UI в подпапку.
let assetPaths = 0
for (const source of program.getSourceFiles().filter(s => s.fileName.includes('/src/') && !s.fileName.includes('/node_modules/'))) {
  const visit = (node: ts.Node) => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'URL') {
      const [asset, base] = node.arguments ?? []
      if (asset && ts.isStringLiteral(asset) && asset.text.startsWith('.') && base?.getText(source) === 'import.meta.url') {
        assert.ok(existsSync(resolve(dirname(source.fileName), asset.text)), `${source.fileName}: не найден ассет ${asset.text}`)
        assetPaths++
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}
assert.ok(assetPaths > 0, 'Не проверен ни один URL ассета')
console.log(`MODULE BOUNDARIES OK: ${Object.keys(expected).length} прежних точек входа, ${exports} экспортов, ${assetPaths} URL ассетов`)
