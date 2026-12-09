import crypto from 'node:crypto'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { DoseLog, Medication, Pet, Record, Session, Task, User, Weight } from './models.js'
import { ApiError, isIsoDate, text } from './validate.js'
import { seedAccount } from './seed.js'

const COOKIE = 'pawlog_session'
const SESSION_DAYS = 14
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex')

function cookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 3600 * 1000,
  }
}

async function startSession(res, user) {
  const token = crypto.randomBytes(32).toString('base64url')
  await Session.create({
    tokenHash: hashToken(token),
    user: user._id,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000),
  })
  res.cookie(COOKIE, token, cookieOptions())
}

// Every protected route runs this first: no valid session cookie means 401
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE]
  if (token) {
    const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } })
    if (session) {
      req.user = await User.findById(session.user)
      if (req.user) return next()
    }
  }
  throw new ApiError(401, 'Please sign in to continue.')
}

function clientToday(body) {
  return isIsoDate(body?.today) ? body.today : new Date().toISOString().slice(0, 10)
}

export async function deleteAccountData(owner) {
  await Promise.all([Pet, Record, Weight, Task, Medication, DoseLog].map((M) => M.deleteMany({ owner })))
}

export const authRouter = Router()

authRouter.post('/signup', async (req, res) => {
  const body = req.body ?? {}
  const name = text(body, 'name', 'Name', { max: 60 })
  const email = text(body, 'email', 'Email', { max: 120 }).toLowerCase()
  if (!EMAIL_RE.test(email)) throw new ApiError(400, 'Enter an email address like name@example.com.')
  if (typeof body.password !== 'string' || body.password.length < 8) throw new ApiError(400, 'Use a password with at least 8 characters.')
  if (body.password.length > 200) throw new ApiError(400, 'That password is too long.')
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists. Sign in instead.')
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(body.password, 10) })
  await startSession(res, user)
  res.status(201).json({ user })
})

authRouter.post('/login', async (req, res) => {
  const body = req.body ?? {}
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const user = email && (await User.findOne({ email }))
  const ok = user && typeof body.password === 'string' && (await bcrypt.compare(body.password, user.passwordHash))
  if (!ok) throw new ApiError(401, 'That email and password don’t match an account.')
  await startSession(res, user)
  res.json({ user })
})

// Each demo sign-in gets its own fresh copy of the demo data, so testers never collide
authRouter.post('/demo', async (req, res) => {
  const user = await User.create({
    name: 'Alex',
    email: `demo-${crypto.randomBytes(5).toString('hex')}@demo.pawlog.app`,
    passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
    isDemo: true,
  })
  await seedAccount(user._id, clientToday(req.body))
  await startSession(res, user)
  res.status(201).json({ user })
})

authRouter.post('/logout', async (req, res) => {
  const token = req.cookies?.[COOKIE]
  if (token) await Session.deleteOne({ tokenHash: hashToken(token) })
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: undefined })
  res.status(204).end()
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

authRouter.post('/reset-demo', requireAuth, async (req, res) => {
  if (!req.user.isDemo) throw new ApiError(403, 'Only demo accounts can be reset.')
  await deleteAccountData(req.user._id)
  await seedAccount(req.user._id, clientToday(req.body))
  res.json({ ok: true })
})
