import mongoose from 'mongoose'

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const isId = (v) => typeof v === 'string' && mongoose.isObjectIdOrHexString(v) && /^[0-9a-f]{24}$/i.test(v)

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
export function isIsoDate(v) {
  if (typeof v !== 'string' || !ISO_DATE.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

// The server's "today" may be a day off from the owner's; allow one day of slack
export function latestAllowedDate() {
  return new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10)
}

export function text(body, field, label, { required = true, max = 200 } = {}) {
  const v = body[field]
  if (v === undefined || v === null || v === '') {
    if (required) throw new ApiError(400, `${label} is required.`)
    return ''
  }
  if (typeof v !== 'string') throw new ApiError(400, `${label} must be text.`)
  const t = v.trim()
  if (required && !t) throw new ApiError(400, `${label} is required.`)
  if (t.length > max) throw new ApiError(400, `${label} must be ${max} characters or fewer.`)
  return t
}

export function date(body, field, label, { required = true, notFuture = false } = {}) {
  const v = body[field]
  if (v === undefined || v === null || v === '') {
    if (required) throw new ApiError(400, `${label} is required.`)
    return null
  }
  if (!isIsoDate(v)) throw new ApiError(400, `${label} must be a date in YYYY-MM-DD format.`)
  if (notFuture && v > latestAllowedDate()) throw new ApiError(400, `${label} can’t be in the future.`)
  return v
}

const MAX_KG = { cat: 15, dog: 100 }
export function weightValue(value, unit, species) {
  const v = Number(value)
  if (!['kg', 'lb'].includes(unit)) throw new ApiError(400, 'Unit must be kg or lb.')
  if (!Number.isFinite(v) || v <= 0) throw new ApiError(400, 'Weight must be a number above 0.')
  const kg = unit === 'kg' ? v : v / 2.20462
  if (kg > (MAX_KG[species] ?? 100)) throw new ApiError(400, `That weight is unusually high for a ${species}. Check the number and the unit.`)
  return Math.round(v * 100) / 100
}
