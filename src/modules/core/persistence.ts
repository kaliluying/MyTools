export interface VersionedStorageEnvelope<T> {
  schemaVersion: number
  data: T
}

interface LoadVersionedStorageOptions<T> {
  key: string
  currentVersion: number
  defaultValue: T
  migrations?: Record<number, (value: unknown) => unknown>
  validate?: (value: unknown) => value is T
}

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

const isVersionedEnvelope = (value: unknown): value is VersionedStorageEnvelope<unknown> => {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Record<string, unknown>
  return typeof candidate.schemaVersion === 'number' && Object.prototype.hasOwnProperty.call(candidate, 'data')
}

export const saveVersionedStorage = <T>(key: string, schemaVersion: number, data: T): void => {
  const payload: VersionedStorageEnvelope<T> = {
    schemaVersion,
    data,
  }
  localStorage.setItem(key, JSON.stringify(payload))
}

export const loadVersionedStorage = <T>(options: LoadVersionedStorageOptions<T>): T => {
  const { key, currentVersion, defaultValue, migrations = {}, validate } = options
  const raw = localStorage.getItem(key)

  if (!raw) {
    return defaultValue
  }

  const parsed = parseJson(raw)
  if (!parsed) {
    return defaultValue
  }

  let version = 0
  let data: unknown = parsed

  if (isVersionedEnvelope(parsed)) {
    version = parsed.schemaVersion
    data = parsed.data
  }

  for (let nextVersion = version + 1; nextVersion <= currentVersion; nextVersion += 1) {
    const migrate = migrations[nextVersion]
    if (migrate) {
      data = migrate(data)
    }
  }

  if (validate && !validate(data)) {
    return defaultValue
  }

  return (data as T) ?? defaultValue
}
