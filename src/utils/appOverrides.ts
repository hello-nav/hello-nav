const DATABASE_NAME = 'hello-nav'
const STORE_NAME = 'app-overrides'

export type EditableAppFields = Partial<
  Pick<AppItem, 'name' | 'homepage' | 'repository' | 'keywords' | 'customIcon'>
> & {
  repositoryProvider?: RepositoryProvider | null
}

interface AppOverrideRecord {
  appId: string
  fields: EditableAppFields
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'appId' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function runTransaction<Result>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<Result>,
): Promise<Result> {
  const database = await openDatabase()
  try {
    return await new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode)
      const request = operation(transaction.objectStore(STORE_NAME))

      // A successful request can still be rolled back if the transaction fails to commit.
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? request.error)
    })
  } finally {
    database.close()
  }
}

export async function readAppOverrides(): Promise<Map<string, EditableAppFields>> {
  const records = await runTransaction<AppOverrideRecord[]>('readonly', store => store.getAll())
  return new Map(records.map(({ appId, fields }) => [appId, fields]))
}

export async function readAppOverride(appId: string): Promise<EditableAppFields | undefined> {
  const record = await runTransaction<AppOverrideRecord | undefined>('readonly', store => store.get(appId))
  return record?.fields
}

export async function writeAppOverride(appId: string, fields?: EditableAppFields): Promise<void> {
  if (fields) {
    await runTransaction('readwrite', store => store.put({ appId, fields } satisfies AppOverrideRecord))
  } else {
    await runTransaction('readwrite', store => store.delete(appId))
  }
}
