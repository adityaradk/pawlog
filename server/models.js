import mongoose from 'mongoose'

const { Schema, model } = mongoose
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name })
const owner = { ...ref('User'), required: true, index: true }
const pet = { ...ref('Pet'), required: true, index: true }

// API responses use `id`, `petId`, `sourceRecordId`, `medicationId` and never expose the owner
const RENAME = { pet: 'petId', sourceRecord: 'sourceRecordId', medication: 'medicationId' }
function toApi(schema) {
  if (schema.options.toJSON) return // schema has its own format (User)
  schema.set('toJSON', {
    versionKey: false,
    transform(_doc, out) {
      out.id = String(out._id)
      delete out._id
      delete out.owner
      for (const [from, to] of Object.entries(RENAME)) {
        if (from in out) {
          out[to] = out[from] ? String(out[from]) : null
          delete out[from]
        }
      }
      return out
    },
  })
}
mongoose.plugin(toApi)

const UserSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
})
UserSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, out) {
    return { id: String(out._id), name: out.name, email: out.email, isDemo: out.isDemo }
  },
})

// Server-side sessions: the cookie holds a random token, the database holds only its hash
const SessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true },
  user: { ...ref('User'), required: true, index: true },
  expiresAt: { type: Date, required: true },
})
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const PetSchema = new Schema({
  owner,
  name: { type: String, required: true, trim: true },
  species: { type: String, enum: ['cat', 'dog'], required: true },
  birthDate: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
})

const RecordSchema = new Schema({
  owner,
  pet,
  type: { type: String, enum: ['visit', 'vaccination'], required: true },
  date: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  clinic: { type: String, default: '' },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
})

const WeightSchema = new Schema({
  owner,
  pet,
  date: { type: String, required: true },
  value: { type: Number, required: true },
  unit: { type: String, enum: ['kg', 'lb'], required: true },
  sourceRecord: { ...ref('Record'), default: null },
  createdAt: { type: Date, default: Date.now },
})

const TaskSchema = new Schema({
  owner,
  pet,
  title: { type: String, required: true, trim: true },
  kind: { type: String, enum: ['follow-up', 'vaccine', 'care'], default: 'follow-up' },
  dueDate: { type: String, required: true },
  sourceRecord: { ...ref('Record'), default: null, index: true },
  completedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now },
})

const MedicationSchema = new Schema({
  owner,
  pet,
  name: { type: String, required: true, trim: true },
  instructions: { type: String, required: true, trim: true },
  timesPerDay: { type: Number, min: 1, max: 4, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
})

// One log per dose occurrence ("2026-12-08#0" = first dose that day): the unique index makes logging idempotent
const DoseLogSchema = new Schema({
  owner,
  medication: { ...ref('Medication'), required: true },
  key: { type: String, required: true },
  status: { type: String, enum: ['given', 'dismissed'], required: true },
  at: { type: Date, default: Date.now },
})
DoseLogSchema.index({ medication: 1, key: 1 }, { unique: true })

export const User = model('User', UserSchema)
export const Session = model('Session', SessionSchema)
export const Pet = model('Pet', PetSchema)
export const Record = model('Record', RecordSchema)
export const Weight = model('Weight', WeightSchema)
export const Task = model('Task', TaskSchema)
export const Medication = model('Medication', MedicationSchema)
export const DoseLog = model('DoseLog', DoseLogSchema)
