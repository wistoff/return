'use strict'

const path = require('node:path')
const express = require('express')
const openTrackerStore = require('./tracker-store')

function createApp (trackers) {
  const app = express()
  app.disable('x-powered-by')

  app.get('/healthz', async (req, res) => {
    try {
      await trackers.check()
      res.status(204).end()
    } catch {
      res.status(503).end()
    }
  })

  app.get('/api', async (req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      const snapshot = await trackers.latest()
      if (!snapshot) {
        return res.status(503).json({ error: 'No tracker snapshots in MongoDB' })
      }
      res.json(snapshot)
    } catch {
      res.status(503).json({ error: 'Tracker database unavailable' })
    }
  })

  const leaflet = path.dirname(require.resolve('leaflet/dist/leaflet.css'))
  app.use('/vendor/leaflet', express.static(leaflet))
  app.use('/opencall', express.static(path.join(__dirname, 'opencall')))
  app.use('/', express.static(path.join(__dirname, 'return')))
  return app
}

if (require.main === module) {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/return'
  const host = process.env.LISTEN_HOST || '127.0.0.1'
  createApp(openTrackerStore(uri)).listen(2224, host, () => {
    console.log(`Return listening on ${host}:2224`)
  })
}

module.exports = createApp
