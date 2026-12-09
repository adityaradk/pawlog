import mongoose from 'mongoose'
import { makeSeed } from '../src/data/seed.js'
import { DoseLog, Medication, Pet, Record, Task, Weight } from './models.js'

// Inserts the demo pets and records (built relative to the owner's today) for one account
export async function seedAccount(owner, today) {
  const seed = makeSeed(today)
  const ids = new Map()
  const idFor = (seedId) => {
    if (!seedId) return null
    if (!ids.has(seedId)) ids.set(seedId, new mongoose.Types.ObjectId())
    return ids.get(seedId)
  }

  await Pet.insertMany(seed.pets.map((p) => ({ _id: idFor(p.id), owner, name: p.name, species: p.species, birthDate: p.birthDate, createdAt: p.createdAt })))
  await Record.insertMany(seed.records.map((r) => ({
    _id: idFor(r.id), owner, pet: idFor(r.petId), type: r.type, date: r.date, title: r.title, clinic: r.clinic, notes: r.notes, createdAt: r.createdAt,
  })))
  await Weight.insertMany(seed.weights.map((w) => ({
    _id: idFor(w.id), owner, pet: idFor(w.petId), date: w.date, value: w.value, unit: w.unit, sourceRecord: idFor(w.sourceRecordId), createdAt: w.createdAt,
  })))
  await Task.insertMany(seed.tasks.map((t) => ({
    _id: idFor(t.id), owner, pet: idFor(t.petId), title: t.title, kind: t.kind, dueDate: t.dueDate, sourceRecord: idFor(t.sourceRecordId), completedAt: null, createdAt: t.createdAt,
  })))
  await Medication.insertMany(seed.meds.map((m) => ({
    _id: idFor(m.id), owner, pet: idFor(m.petId), name: m.name, instructions: m.instructions, timesPerDay: m.timesPerDay, startDate: m.startDate, endDate: m.endDate, createdAt: m.createdAt,
  })))
  await DoseLog.insertMany(seed.doseLogs.map((l) => ({ owner, medication: idFor(l.medicationId), key: l.key, status: l.status, at: l.at })))
}
