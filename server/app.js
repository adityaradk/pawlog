import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cookieParser from 'cookie-parser'
import { authRouter } from './auth.js'
import { api } from './routes.js'
import { ApiError } from './validate.js'

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')

export function createApp() {
  const app = express()
  app.set('trust proxy', 1) // Render terminates HTTPS in front of the app
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  app.use('/api/auth', authRouter)
  app.use('/api', api)
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found.' }))

  // The React app (built by Vite with base /pawlog/) is served by the same server
  app.use('/pawlog', express.static(DIST, { index: 'index.html', maxAge: '1h' }))
  app.get('/', (_req, res) => res.redirect('/pawlog/'))

  // Errors become { message } with a sensible status; database details never reach the client
  app.use((err, _req, res, _next) => {
    if (err instanceof ApiError) return res.status(err.status).json({ message: err.message })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'The request body isn’t valid JSON.' })
    if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ message: 'Some of the information isn’t valid.' })
    if (err.code === 11000) return res.status(409).json({ message: 'That already exists.' })
    console.error(err)
    res.status(500).json({ message: 'Something went wrong on our side. Please try again.' })
  })
  return app
}
