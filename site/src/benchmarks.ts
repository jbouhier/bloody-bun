import { existsSync, readFileSync } from 'node:fs'

import modulesDefault from '../public/modules.json'
import packagesDefault from '../public/packages.json'
import runtimeDefault from '../public/results.json'
import reportsDefault from './benchmark-data.json'

export const repo = 'https://github.com/notacatco/bloody-bun'
const base = import.meta.env.BASE_URL

function load(folder: string) {
  const raw = (file: string) =>
    JSON.parse(readFileSync('public/' + folder + file + '.json', 'utf8'))
  const reports: typeof reportsDefault = folder ? raw('benchmark-data') : reportsDefault
  const moduleData: typeof modulesDefault = folder ? raw('modules') : modulesDefault
  const data: typeof runtimeDefault = folder ? raw('results') : runtimeDefault
  const packages: typeof packagesDefault = folder ? raw('packages') : packagesDefault
  const id = data.os.startsWith('Darwin') ? 'macos' : data.os.split(' ')[0].toLowerCase()
  const label = id === 'macos' ? 'macOS' : id === 'windows' ? 'Windows' : 'Linux'
  const arch = data.arch === 'arm64' ? 'ARM64' : 'x64'
  const report = Object.fromEntries(reports.map((suite) => [suite.file, suite]))
  const { bundles, modules, escape: html } = report
  const isolated = report['escape-isolated']
  const moduleIterations = moduleData.results[0].iterations
  const comparisons = [
    {
      source: bundles,
      id: 'bundle',
      title: 'Single-file builds',
      unit: 'milliseconds per build',
      label: 'Graph',
      caseName: 'graphs',
      precision: 2,
      anchor: 'single-file-builds',
      link: 'Build methodology',
      note:
        'Each build starts a fresh process and writes a new output file. ' +
        'The chain has 33 TypeScript files. ' +
        'The other graphs have 32 branches sharing one dependency. ' +
        'Every output ran on Bun. ' +
        'Repeated bbun builds produced identical bytes.',
    },
    {
      source: modules,
      id: 'module',
      title: 'Repeated imports',
      unit: 'nanoseconds per request',
      label: 'Module',
      caseName: 'cached loads',
      precision: 1,
      anchor: 'repeated-module-loads',
      link: 'Import methodology',
      note:
        `Each process loads one module before timing ${moduleIterations}` +
        ' requests from the same file. ' +
        'We check that every request returns the same object. ' +
        'Dynamic import includes awaiting the promise. ' +
        'Startup and the initial load are excluded.',
    },
  ].map((item) => ({ ...item, rows: item.source.rows }))

  const profiles = [isolated, html, report['escape-reverse'], report['escape-boundary']].map(
    (source, i) => {
      // Match the original input order even when the runner measured in reverse.
      const rows = (source === report['escape-boundary'] ? source : html).rows.map(
        ({ name }) => source.rows.find((row) => row.name === name)!,
      )
      return {
        rows,
        wins: source.wins,
        label: ['ISOLATED', 'ORIGINAL', 'REVERSED', 'SHORT'][i],
        url: [
          'escape-isolated.json',
          'escape.json',
          'escape-reverse.json',
          'escape-boundary.json',
        ][i],
        note: [
          'Each input gets a fresh process.',
          'All inputs share a process, starting with short plain text.',
          'All inputs share a process, starting with dense UTF-16.',
          'Separate short-string tests near 16 and 32 UTF-16 units. ' +
            'Wide inputs use non-Latin characters.',
        ][i],
      }
    },
  )
  const packageCases: Record<string, [string, string, string]> = {
    install: [
      'Fresh install',
      'bbun install',
      'Start with an empty cache and a manifest that requests one package with one dependency.',
    ],
    locked: [
      'Cached restore',
      'bbun install',
      'Restore a missing node_modules tree with a populated cache and lockfile.',
    ],
    add: [
      'Add',
      'bbun add bbun-example-pkg',
      'Add a package to an empty project and verify both installed versions.',
    ],
    remove: [
      'Remove',
      'bbun remove bbun-example-pkg',
      'Remove the direct package and verify that its dependency was pruned.',
    ],
    update: [
      'Update',
      'bbun update bbun-example-pkg',
      'Upgrade the installed version from 1.0.0 to 1.1.0 within a caret range.',
    ],
  }
  const groups = [
    report.results.rows.map((row, i) => ({ ...data.results[i], ...row })),
    report.packages.rows.map((row, i) => {
      const [name, code, expected] = packageCases[row.name]
      return {
        ...row,
        name,
        code,
        expected,
        file: undefined,
        samples: packages.results[i].samples,
      }
    }),
  ]
  const wins = [report.results.wins, report.packages.wins]

  const suites = [
    { label: 'Runtime', id: 'bench', file: 'results', unit: 'ms' },
    { label: 'Packages', id: 'package-bench', file: 'packages', unit: 'ms' },
    { label: 'Build', id: 'bundle-bench', file: 'bundles', unit: 'ms' },
    { label: 'Imports', id: 'module-bench', file: 'modules', unit: 'ns' },
    { label: 'HTML', id: 'escape-bench', file: 'escape-isolated', unit: 'ns' },
  ].map((item) => {
    const source = report[item.file]
    const rows = source.rows.map((row) => ({
      ...row,
      name: item.file === 'packages' ? packageCases[row.name][0] : row.name,
      values: [row.times[1], row.times[0]],
    }))
    return { ...item, source, rows }
  })
  return {
    id,
    label,
    arch,
    route: base + id + '/',
    path: base + folder,
    report,
    groups,
    wins,
    comparisons,
    profiles,
    html,
    packages,
    data,
    suites,
  }
}

// Keep the original macOS URLs and allow a checkout with just the saved samples.
const primary = load('')
export const platforms = [
  ...['windows/', 'linux/']
    .filter((folder) => existsSync('public/' + folder + 'benchmark-data.json'))
    .map(load),
  primary,
]
export const platformPaths = () => platforms.map((p) => ({ params: { platform: p.id } }))
export function benchmarkPlatform(id?: string) {
  if (!id) return primary
  const selected = platforms.find((p) => p.id === id)
  if (!selected) throw new Error('Missing benchmark platform ' + id)
  return selected
}
