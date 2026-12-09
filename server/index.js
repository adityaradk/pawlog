import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'

const port = process.env.PORT || 3001

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.')
  process.exit(1)
}

await mongoose.connect(process.env.MONGODB_URI)
await mongoose.connection.syncIndexes()
createApp().listen(port, () => console.log(`PawLog running at http://localhost:${port}/pawlog/`))
