import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const defaultRegistry = fileURLToPath(new URL('../../../Projects/Dystopia/Dystopia/05_Data/LinkedIn 1M Sprint/external-source-registry.json', import.meta.url))
const registryPath = process.argv[2] ?? defaultRegistry
const registry = JSON.parse(await readFile(registryPath, 'utf8'))
const errors = []
const sources = Array.isArray(registry.sources) ? registry.sources : []
const governance = registry.sourceGovernance ?? {}
const required = Array.isArray(governance.requiredRegistryFields) ? governance.requiredRegistryFields : []
const active = Array.isArray(governance.activeAutomatedSources) ? governance.activeAutomatedSources : []
const gated = Array.isArray(governance.manualOrPermissionGatedSources) ? governance.manualOrPermissionGatedSources : []
const ids = sources.map((source) => source?.id).filter(Boolean)

if (registry.schemaVersion !== 2) errors.push('schemaVersion must equal 2.')
if (!required.length) errors.push('sourceGovernance.requiredRegistryFields must not be empty.')
if (new Set(ids).size !== ids.length) errors.push('Source IDs must be unique.')
for (const id of active) {
  const source = sources.find((candidate) => candidate.id === id)
  if (!source) { errors.push(`Active source ${id} is not registered.`); continue }
  for (const field of required) {
    const value = source[field]
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) errors.push(`${id}.${field} is required before automated activation.`)
  }
  const invalidTransformations = (source.allowedTransformations ?? []).filter((code) => !Object.hasOwn(governance.allowedTransformations ?? {}, code))
  if (invalidTransformations.length) errors.push(`${id}.allowedTransformations contains unknown codes: ${invalidTransformations.join(', ')}.`)
}
for (const id of ids) {
  if (!active.includes(id) && !gated.includes(id)) errors.push(`${id} is neither active nor explicitly manual/permission-gated.`)
}
for (const id of active) {
  if (gated.includes(id)) errors.push(`${id} cannot be both active and gated.`)
}

if (errors.length) {
  process.stderr.write(`${errors.join('\n')}\n`)
  process.exitCode = 1
} else {
  process.stdout.write(`source-registry-valid schema=${registry.schemaVersion} active=${active.length} gated=${gated.length} registered=${sources.length}\n`)
}
