import { Router } from 'express'
import { DoseLog, Medication, Pet, Record, Task, Weight } from './models.js'
import { ApiError, date, isId, text, weightValue } from './validate.js'
import { requireAuth } from './auth.js'

export const api = Router()
api.use(requireAuth)

/* ---------- Ownership helpers: another owner's id looks exactly like a missing one (404) ---------- */

async function ownedOr404(Model, id, owner, label) {
  if (!isId(id)) throw new ApiError(404, `${label} not found.`)
  const doc = await Model.findOne({ _id: id, owner })
  if (!doc) throw new ApiError(404, `${label} not found.`)
  return doc
}
const ownPet = (id, owner) => ownedOr404(Pet, id, owner, 'Pet')

// Optional ?petId= filter, checked against the owner's pets
async function petFilter(req) {
  const filter = { owner: req.user._id }
  if (req.query.petId && req.query.petId !== 'all') {
    await ownPet(req.query.petId, req.user._id)
    filter.pet = req.query.petId
  }
  return filter
}

async function petNames(owner) {
  const pets = await Pet.find({ owner }, 'name')
  return new Map(pets.map((p) => [String(p._id), p.name]))
}
const withPetName = (names) => (doc) => ({ ...doc.toJSON(), petName: names.get(String(doc.pet)) ?? 'Unknown pet' })

const byDateDesc = { date: -1, createdAt: -1 }

/* ---------- Pets ---------- */

api.get('/pets', async (req, res) => {
  res.json(await Pet.find({ owner: req.user._id }).sort({ createdAt: 1 }))
})

api.post('/pets', async (req, res) => {
  const b = req.body ?? {}
  const name = text(b, 'name', 'Name', { max: 40 })
  if (!['cat', 'dog'].includes(b.species)) throw new ApiError(400, 'Species must be cat or dog.')
  const birthDate = date(b, 'birthDate', 'Birth date', { required: false, notFuture: true })
  res.status(201).json(await Pet.create({ owner: req.user._id, name, species: b.species, birthDate }))
})

/* ---------- Health records (with optional weight and follow-up) ---------- */

function recordFields(b) {
  if (!['visit', 'vaccination'].includes(b.type)) throw new ApiError(400, 'Type must be visit or vaccination.')
  return {
    type: b.type,
    date: date(b, 'date', 'Date', { notFuture: true }),
    title: text(b, 'title', b.type === 'vaccination' ? 'Vaccine name' : 'Reason for visit', { max: 120 }),
    clinic: text(b, 'clinic', 'Clinic', { required: false, max: 120 }),
    notes: text(b, 'notes', 'Notes', { required: false, max: 4000 }),
  }
}

function followUpFields(b, recordDate) {
  if (!b.followUp) return null
  const title = text(b.followUp, 'title', 'Follow-up title', { max: 120 })
  const dueDate = date(b.followUp, 'dueDate', 'Follow-up due date')
  if (dueDate <= recordDate) throw new ApiError(400, 'The follow-up should be after the record date.')
  return { title, dueDate }
}

async function recordDetail(record, owner) {
  const [weight, followUp, names] = await Promise.all([
    Weight.findOne({ owner, sourceRecord: record._id }),
    Task.findOne({ owner, sourceRecord: record._id }),
    petNames(owner),
  ])
  return { ...record.toJSON(), petName: names.get(String(record.pet)), weight, followUp }
}

api.get('/records', async (req, res) => {
  res.json(await Record.find(await petFilter(req)).sort(byDateDesc))
})

api.get('/records/:id', async (req, res) => {
  const record = await ownedOr404(Record, req.params.id, req.user._id, 'Record')
  res.json(await recordDetail(record, req.user._id))
})

api.post('/records', async (req, res) => {
  const b = req.body ?? {}
  const owner = req.user._id
  const pet = await ownPet(b.petId, owner)
  // Validate everything before writing anything
  const fields = recordFields(b)
  const fu = followUpFields(b, fields.date)
  const w = b.weight ? { value: weightValue(b.weight.value, b.weight.unit, pet.species), unit: b.weight.unit } : null

  const record = await Record.create({ owner, pet: pet._id, ...fields })
  const weight = w ? await Weight.create({ owner, pet: pet._id, date: fields.date, ...w, sourceRecord: record._id }) : null
  const task = fu ? await Task.create({ owner, pet: pet._id, kind: 'follow-up', ...fu, sourceRecord: record._id }) : null
  res.status(201).json({ record, weight, task })
})

api.put('/records/:id', async (req, res) => {
  const b = req.body ?? {}
  const owner = req.user._id
  const record = await ownedOr404(Record, req.params.id, owner, 'Record')
  const pet = await Pet.findById(record.pet)
  const fields = recordFields(b)
  const existingTask = await Task.findOne({ owner, sourceRecord: record._id })
  // An unchanged existing follow-up date is fine even if it has passed
  const fu = b.followUp && existingTask && b.followUp.dueDate === existingTask.dueDate
    ? { title: text(b.followUp, 'title', 'Follow-up title', { max: 120 }), dueDate: existingTask.dueDate }
    : followUpFields(b, fields.date)
  const w = b.weight ? { value: weightValue(b.weight.value, b.weight.unit, pet.species), unit: b.weight.unit } : null

  Object.assign(record, fields)
  await record.save()
  if (w) await Weight.findOneAndUpdate({ owner, sourceRecord: record._id }, { owner, pet: record.pet, date: fields.date, ...w, sourceRecord: record._id }, { upsert: true })
  else await Weight.deleteOne({ owner, sourceRecord: record._id })
  let task = existingTask
  if (fu && task) {
    Object.assign(task, fu)
    await task.save()
  } else if (fu) {
    task = await Task.create({ owner, pet: record.pet, kind: 'follow-up', ...fu, sourceRecord: record._id })
  }
  res.json({ record, task })
})

// Deletes the record and its follow-up; a weight logged with it stays in the weight history
api.delete('/records/:id', async (req, res) => {
  const owner = req.user._id
  const record = await ownedOr404(Record, req.params.id, owner, 'Record')
  await Task.deleteMany({ owner, sourceRecord: record._id })
  await Weight.updateMany({ owner, sourceRecord: record._id }, { sourceRecord: null })
  await record.deleteOne()
  res.status(204).end()
})

/* ---------- Tasks ---------- */

api.get('/tasks', async (req, res) => {
  const [tasks, names] = await Promise.all([Task.find(await petFilter(req)).sort({ dueDate: 1 }), petNames(req.user._id)])
  res.json(tasks.map(withPetName(names)))
})

api.get('/tasks/:id', async (req, res) => {
  const task = await ownedOr404(Task, req.params.id, req.user._id, 'Task')
  const [source, names] = await Promise.all([
    task.sourceRecord ? Record.findOne({ _id: task.sourceRecord, owner: req.user._id }) : null,
    petNames(req.user._id),
  ])
  res.json({ ...withPetName(names)(task), source })
})

// Idempotent: completing a completed task keeps its original completion time
api.patch('/tasks/:id', async (req, res) => {
  const task = await ownedOr404(Task, req.params.id, req.user._id, 'Task')
  if (typeof req.body?.completed !== 'boolean') throw new ApiError(400, 'completed must be true or false.')
  if (req.body.completed && !task.completedAt) task.completedAt = new Date()
  if (!req.body.completed) task.completedAt = null
  await task.save()
  res.json(task)
})

/* ---------- Medications and dose logs ---------- */

api.get('/medications', async (req, res) => {
  const [meds, names] = await Promise.all([Medication.find(await petFilter(req)).sort({ createdAt: 1 }), petNames(req.user._id)])
  res.json(meds.map(withPetName(names)))
})

api.get('/medications/:id', async (req, res) => {
  const med = await ownedOr404(Medication, req.params.id, req.user._id, 'Medication')
  res.json(withPetName(await petNames(req.user._id))(med))
})

api.post('/medications', async (req, res) => {
  const b = req.body ?? {}
  const pet = await ownPet(b.petId, req.user._id)
  const timesPerDay = Number(b.timesPerDay)
  if (!Number.isInteger(timesPerDay) || timesPerDay < 1 || timesPerDay > 4) throw new ApiError(400, 'Times per day must be 1, 2, 3 or 4.')
  const startDate = date(b, 'startDate', 'First day')
  const endDate = date(b, 'endDate', 'Last day')
  if (endDate < startDate) throw new ApiError(400, 'The last day can’t be before the first day.')
  const med = await Medication.create({
    owner: req.user._id, pet: pet._id, timesPerDay, startDate, endDate,
    name: text(b, 'name', 'Medication name', { max: 80 }),
    instructions: text(b, 'instructions', 'Instructions', { max: 1000 }),
  })
  res.status(201).json(med)
})

api.get('/dose-logs', async (req, res) => {
  const owner = req.user._id
  let medIds
  if (req.query.medicationId) {
    medIds = [(await ownedOr404(Medication, req.query.medicationId, owner, 'Medication'))._id]
  } else {
    medIds = (await Medication.find(await petFilter(req), '_id')).map((m) => m._id)
  }
  res.json(await DoseLog.find({ owner, medication: { $in: medIds } }))
})

async function doseTarget(req) {
  const med = await ownedOr404(Medication, req.params.id, req.user._id, 'Medication')
  const m = /^(\d{4}-\d{2}-\d{2})#([0-3])$/.exec(req.params.key)
  if (!m || Number(m[2]) >= med.timesPerDay || m[1] < med.startDate || m[1] > med.endDate) {
    throw new ApiError(404, 'That dose isn’t part of this medication’s schedule.')
  }
  return med
}

// PUT is idempotent: one log per dose; repeating the same status changes nothing
api.put('/medications/:id/doses/:key', async (req, res) => {
  const med = await doseTarget(req)
  const status = req.body?.status
  if (!['given', 'dismissed'].includes(status)) throw new ApiError(400, 'Status must be given or dismissed.')
  const filter = { owner: req.user._id, medication: med._id, key: req.params.key }
  const existing = await DoseLog.findOne(filter)
  if (existing && existing.status === status) return res.json(existing)
  try {
    const log = await DoseLog.findOneAndUpdate(filter, { status, at: new Date() }, { upsert: true, returnDocument: 'after' })
    res.json(log)
  } catch (err) {
    // Two clicks racing each other: the unique index rejects the second insert
    if (err.code === 11000) return res.json(await DoseLog.findOne(filter))
    throw err
  }
})

api.delete('/medications/:id/doses/:key', async (req, res) => {
  const med = await doseTarget(req)
  await DoseLog.deleteOne({ owner: req.user._id, medication: med._id, key: req.params.key })
  res.status(204).end()
})

/* ---------- Weights ---------- */

api.get('/weights', async (req, res) => {
  res.json(await Weight.find(await petFilter(req)).sort({ date: 1, createdAt: 1 }))
})

api.post('/weights', async (req, res) => {
  const b = req.body ?? {}
  const pet = await ownPet(b.petId, req.user._id)
  const d = date(b, 'date', 'Date', { notFuture: true })
  const value = weightValue(b.value, b.unit, pet.species)
  res.status(201).json(await Weight.create({ owner: req.user._id, pet: pet._id, date: d, value, unit: b.unit }))
})

api.put('/weights/:id', async (req, res) => {
  const b = req.body ?? {}
  const w = await ownedOr404(Weight, req.params.id, req.user._id, 'Weight entry')
  const pet = await Pet.findById(w.pet)
  w.date = date(b, 'date', 'Date', { notFuture: true })
  w.value = weightValue(b.value, b.unit, pet.species)
  w.unit = b.unit
  await w.save()
  res.json(w)
})

api.delete('/weights/:id', async (req, res) => {
  const w = await ownedOr404(Weight, req.params.id, req.user._id, 'Weight entry')
  await w.deleteOne()
  res.status(204).end()
})
