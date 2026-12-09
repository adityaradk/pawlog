// Starts the app against a throwaway in-memory MongoDB (used by the Playwright tests)
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(root, 'node_modules', '.cache', 'mongodb-binaries')
process.env.MONGOMS_DISTRO ??= 'ubuntu-22.04'

const { MongoMemoryServer } = await import('mongodb-memory-server')
const { createApp } = await import('./app.js')

const mongo = await MongoMemoryServer.create()
await mongoose.connect(mongo.getUri('pawlog-test'))
await mongoose.connection.syncIndexes()
const port = process.env.PORT || 4321
createApp().listen(port, () => console.log(`Test server on http://localhost:${port}/pawlog/`))
