import { test, expect, request } from '@playwright/test'

// Backend checks: auth is required, owners can't reach each other's data, dose logging is idempotent
const BASE = 'http://localhost:4321'

async function newUser(name) {
  const ctx = await request.newContext({ baseURL: BASE })
  const email = `${name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`
  const res = await ctx.post('/api/auth/signup', { data: { name, email, password: 'correct horse' } })
  expect(res.status()).toBe(201)
  return { ctx, email }
}

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'API tests run once'))

test('API requires a session', async () => {
  const ctx = await request.newContext({ baseURL: BASE })
  expect((await ctx.get('/api/pets')).status()).toBe(401)
  expect((await ctx.get('/api/auth/me')).status()).toBe(401)
  const body = await (await ctx.get('/api/tasks')).json()
  expect(body.message).toContain('sign in')
})

test('passwords are checked and sessions end on logout', async () => {
  const { ctx, email } = await newUser('Pat')
  const fresh = await request.newContext({ baseURL: BASE })
  expect((await fresh.post('/api/auth/login', { data: { email, password: 'wrong password' } })).status()).toBe(401)
  expect((await fresh.post('/api/auth/login', { data: { email, password: 'correct horse' } })).status()).toBe(200)
  expect((await ctx.post('/api/auth/signup', { data: { name: 'Pat', email, password: 'correct horse' } })).status()).toBe(409)
  expect((await ctx.post('/api/auth/logout')).status()).toBe(204)
  expect((await ctx.get('/api/pets')).status()).toBe(401)
})

test('one owner cannot read or change another owner’s pet records', async () => {
  const a = await newUser('Ana')
  const b = await newUser('Ben')
  const pet = await (await a.ctx.post('/api/pets', { data: { name: 'Mochi', species: 'cat' } })).json()
  const created = await (await a.ctx.post('/api/records', {
    data: { petId: pet.id, type: 'visit', date: '2026-11-01', title: 'Checkup', followUp: { title: 'Recheck', dueDate: '2027-01-01' } },
  })).json()
  const weight = await (await a.ctx.post('/api/weights', { data: { petId: pet.id, date: '2026-11-01', value: 4.2, unit: 'kg' } })).json()

  expect(await (await b.ctx.get('/api/pets')).json()).toEqual([])
  expect((await b.ctx.get(`/api/records?petId=${pet.id}`)).status()).toBe(404)
  expect((await b.ctx.get(`/api/records/${created.record.id}`)).status()).toBe(404)
  expect((await b.ctx.get(`/api/tasks/${created.task.id}`)).status()).toBe(404)
  expect((await b.ctx.patch(`/api/tasks/${created.task.id}`, { data: { completed: true } })).status()).toBe(404)
  expect((await b.ctx.put(`/api/weights/${weight.id}`, { data: { date: '2026-11-01', value: 9, unit: 'kg' } })).status()).toBe(404)
  expect((await b.ctx.delete(`/api/records/${created.record.id}`)).status()).toBe(404)
  expect((await b.ctx.post('/api/weights', { data: { petId: pet.id, date: '2026-11-02', value: 4, unit: 'kg' } })).status()).toBe(404)
  // Still intact for the owner
  const own = await (await a.ctx.get(`/api/records/${created.record.id}`)).json()
  expect(own.followUp.title).toBe('Recheck')
  expect(own.weight).toBeNull()
})

test('validation and idempotent dose logging', async () => {
  const { ctx } = await newUser('Kim')
  const pet = await (await ctx.post('/api/pets', { data: { name: 'Bean', species: 'cat' } })).json()
  expect((await ctx.post('/api/weights', { data: { petId: pet.id, date: '2026-11-01', value: 46, unit: 'kg' } })).status()).toBe(400)
  expect((await ctx.post('/api/records', { data: { petId: pet.id, type: 'visit', date: '2999-01-01', title: 'x' } })).status()).toBe(400)
  const med = await (await ctx.post('/api/medications', {
    data: { petId: pet.id, name: 'Drops', instructions: '1 drop daily', timesPerDay: 2, startDate: '2026-11-01', endDate: '2026-11-10' },
  })).json()
  const key = encodeURIComponent('2026-11-03#1')
  const first = await (await ctx.put(`/api/medications/${med.id}/doses/${key}`, { data: { status: 'given' } })).json()
  const again = await Promise.all([1, 2, 3].map(() => ctx.put(`/api/medications/${med.id}/doses/${key}`, { data: { status: 'given' } })))
  for (const r of again) expect(r.status()).toBe(200)
  const logs = await (await ctx.get(`/api/dose-logs?medicationId=${med.id}`)).json()
  expect(logs).toHaveLength(1)
  expect(logs[0].at).toBe(first.at)
  // Outside the schedule (3rd dose of a 2x/day medication) is rejected
  expect((await ctx.put(`/api/medications/${med.id}/doses/${encodeURIComponent('2026-11-03#2')}`, { data: { status: 'given' } })).status()).toBe(404)
})
