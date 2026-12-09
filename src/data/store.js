/*
 * PawLog data access layer.
 *
 * Every screen reads and writes data ONLY through the async functions in this file.
 * They call the Express + MongoDB REST API under /api (see server/). The session is an
 * httpOnly cookie set by the server, so the browser sends it automatically.
 */
import { todayISO, addDays } from './dates'

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Can’t reach PawLog. Check your connection and try again.')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // Session expired or signed out in another tab: send the app back to sign-in
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('pawlog:signedout'))
    throw new ApiError(res.status, data?.message || 'Something went wrong. Please try again.')
  }
  return data
}

// For detail screens: a missing (or someone else's) item resolves to null
async function orNull(promise) {
  try {
    return await promise
  } catch (err) {
    if (err.status === 404) return null
    throw err
  }
}

const q = (petId) => (petId && petId !== 'all' ? `?petId=${encodeURIComponent(petId)}` : '')

/* ---------- Auth ---------- */

export async function getMe() {
  try {
    return (await api('/auth/me')).user
  } catch (err) {
    if (err.status === 401) return null
    throw err
  }
}

export async function signIn({ email, password }) {
  return (await api('/auth/login', { method: 'POST', body: { email, password } })).user
}

export async function signInDemo() {
  return (await api('/auth/demo', { method: 'POST', body: { today: todayISO() } })).user
}

export async function signUp({ name, email, password }) {
  return (await api('/auth/signup', { method: 'POST', body: { name, email, password } })).user
}

export async function signOut() {
  await api('/auth/logout', { method: 'POST' })
}

export async function resetDemoData() {
  await api('/auth/reset-demo', { method: 'POST', body: { today: todayISO() } })
}

/* ---------- Pets ---------- */

export const getPets = () => api('/pets')

export const createPet = ({ name, species, birthDate }) =>
  api('/pets', { method: 'POST', body: { name, species, birthDate: birthDate || null } })

/* ---------- Health records (vet visits, vaccinations) ---------- */

export const getRecord = (id) => orNull(api(`/records/${id}`))

// Timeline: records plus weight entries, newest first
export async function getTimeline(petId) {
  const [records, weights, tasks] = await Promise.all([api(`/records${q(petId)}`), api(`/weights${q(petId)}`), api(`/tasks${q(petId)}`)])
  const items = [
    ...records.map((r) => ({
      ...r,
      kind: r.type,
      followUp: tasks.find((t) => t.sourceRecordId === r.id) ?? null,
      weight: weights.find((w) => w.sourceRecordId === r.id) ?? null,
    })),
    ...weights.map((w) => ({ ...w, kind: 'weight' })),
  ]
  items.sort((x, y) => (x.date === y.date ? (y.createdAt || '').localeCompare(x.createdAt || '') : y.date.localeCompare(x.date)))
  return items
}

// followUp: { title, dueDate } or null. weight: { value, unit } or null.
export const createHealthEvent = (data, followUp) =>
  api('/records', { method: 'POST', body: { ...data, followUp } })

export const updateHealthEvent = (id, data, followUp) =>
  api(`/records/${id}`, { method: 'PUT', body: { ...data, followUp } })

// Deletes the record and its linked follow-up. A weight logged with it is kept.
export const deleteHealthEvent = (id) => api(`/records/${id}`, { method: 'DELETE' })

/* ---------- Tasks (follow-ups and reminders) ---------- */

export const getTasks = (petId) => api(`/tasks${q(petId)}`)
export const getTask = (id) => orNull(api(`/tasks/${id}`))
// Idempotent on the server: completing an already-completed task changes nothing
export const completeTask = (id) => api(`/tasks/${id}`, { method: 'PATCH', body: { completed: true } })
export const reopenTask = (id) => api(`/tasks/${id}`, { method: 'PATCH', body: { completed: false } })

/* ---------- Medications and doses ---------- */

// Fixed dose times for each schedule
export const SLOT_HOURS = { 1: [9], 2: [8, 20], 3: [8, 14, 20], 4: [8, 12, 16, 20] }
export const SLOT_NAMES = { 1: ['Daily'], 2: ['Morning', 'Evening'], 3: ['Morning', 'Afternoon', 'Evening'], 4: ['Morning', 'Midday', 'Afternoon', 'Evening'] }

function occurrences(med, from, to) {
  const start = med.startDate > from ? med.startDate : from
  const end = med.endDate && med.endDate < to ? med.endDate : to
  const list = []
  for (let day = start; day <= end; day = addDays(day, 1)) {
    SLOT_HOURS[med.timesPerDay].forEach((hour, slot) => {
      list.push({ key: `${day}#${slot}`, date: day, slot, hour, slotName: SLOT_NAMES[med.timesPerDay][slot] })
    })
  }
  return list
}

// Dose status uses the owner's own "today": given / dismissed come from logs,
// otherwise earlier days are missed and today is due
function withStatus(med, occ, logs) {
  const today = todayISO()
  const log = logs.find((l) => l.medicationId === med.id && l.key === occ.key)
  const status = log ? log.status : occ.date < today ? 'missed' : occ.date === today ? 'due' : 'upcoming'
  return { ...occ, medicationId: med.id, medName: med.name, instructions: med.instructions, petId: med.petId, petName: med.petName, status, loggedAt: log?.at ?? null }
}

export const getMedications = (petId) => api(`/medications${q(petId)}`)
export const getMedication = (id) => orNull(api(`/medications/${id}`))

export const createMedication = ({ petId, name, instructions, timesPerDay, startDate, endDate }) =>
  api('/medications', { method: 'POST', body: { petId, name, instructions, timesPerDay: Number(timesPerDay), startDate, endDate } })

// All dose occurrences for a pet (or 'all') on one date
export async function getDosesForDate(petId, date = todayISO()) {
  const [meds, logs] = await Promise.all([api(`/medications${q(petId)}`), api(`/dose-logs${q(petId)}`)])
  return meds.flatMap((m) => occurrences(m, date, date).map((o) => withStatus(m, o, logs))).sort((x, y) => x.hour - y.hour)
}

// Every dose from the start date through today, newest first
export async function getDoseHistory(medicationId) {
  const [med, logs] = await Promise.all([api(`/medications/${medicationId}`), api(`/dose-logs?medicationId=${medicationId}`)])
  return occurrences(med, med.startDate, todayISO()).map((o) => withStatus(med, o, logs)).reverse()
}

// Idempotent per dose occurrence: repeated calls never create a second log
export const logDose = (medicationId, key, status) =>
  api(`/medications/${medicationId}/doses/${encodeURIComponent(key)}`, { method: 'PUT', body: { status } })

// Undo: removes the log so the dose goes back to due / missed
export const clearDose = (medicationId, key) =>
  api(`/medications/${medicationId}/doses/${encodeURIComponent(key)}`, { method: 'DELETE' })

/* ---------- Weights ---------- */

export const getWeights = (petId) => api(`/weights${q(petId)}`)
export const createWeight = ({ petId, date, value, unit }) => api('/weights', { method: 'POST', body: { petId, date, value: Number(value), unit } })
export const updateWeight = (id, { date, value, unit }) => api(`/weights/${id}`, { method: 'PUT', body: { date, value: Number(value), unit } })
export const deleteWeight = (id) => api(`/weights/${id}`, { method: 'DELETE' })
