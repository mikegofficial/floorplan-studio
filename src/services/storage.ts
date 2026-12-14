import type { ProjectState } from '../types'

const DB_NAME = 'floorplan_studio_db'
const STORE_NAME = 'projects'
const ACTIVE_KEY = 'active_project_v1'

export function createDefaultProject(): ProjectState {
  return {
    schemaVersion: 1,
    id: `proj_${Date.now()}`,
    name: 'Untitled House Project',
    updatedAt: new Date().toISOString(),
    floorplan: null,
    styleBoard: {
      aesthetic: 'Warm Contemporary Organic',
      flooring: 'Wide-plank natural white oak hardwood, matte finish',
      wallColor: 'Warm alabaster off-white, eggshell finish',
      trimAndDoors: 'Clean-lined flat baseboards and solid-core warm white doors',
      cabinetry: 'Rift-sawn white oak with brushed brass hardware',
      lightingMood: 'Soft natural daylight with warm 2700K architectural recessed lighting',
      notes: '',
      swatches: [],
    },
    rooms: [],
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'))
  })
}

export async function loadProjectFromDb(): Promise<ProjectState | null> {
  try {
    const db = await openDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY)
      req.onsuccess = () => resolve((req.result as ProjectState | undefined) ?? null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

export async function saveProjectToDb(project: ProjectState): Promise<boolean> {
  try {
    const db = await openDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(project, ACTIVE_KEY)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    return false
  }
}

export function exportProjectJson(project: ProjectState): void {
  const safeName = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'floorplan-project'
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${safeName}.floorplan-studio.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function importProjectJson(file: File): Promise<ProjectState> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<ProjectState>
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rooms) || !parsed.styleBoard) {
    throw new Error('Invalid project file. Expected a .floorplan-studio.json export.')
  }
  return {
    ...createDefaultProject(),
    ...parsed,
    updatedAt: new Date().toISOString(),
  }
}
