import { spawnSync } from 'node:child_process'
import process from 'node:process'

const args = process.argv.slice(2)
const options = args.filter((arg) => arg.startsWith('--'))
const files = args.filter((arg) => !arg.startsWith('--'))
if (files.length === 0) {
  console.error('No test files were supplied.')
  process.exit(1)
}
const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...options, ...files], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
process.stdout.write(result.stdout ?? '')
process.stderr.write(result.stderr ?? '')
const subtests = (result.stdout ?? '').split(/\r?\n/).filter((line) => /# Subtest:/.test(line) && !/\.test\.mjs\s*$/.test(line))
if (result.status === 0 && subtests.length === 0) {
  console.error('Counted test execution failed: zero matching test definitions ran.')
  process.exit(1)
}
process.exit(result.status ?? 1)
