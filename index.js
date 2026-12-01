'use strict'

const fs = require('node:fs')
const path = require('node:path')
const express = require('express')
const openTrackerStore = require('./tracker-store')

function mapSnapshot ({ lastUpdate, devices }) {
  const visibleDevices = Object.entries(devices)
    .filter(([id]) => id !== '158656') // Internal test tracker.
    .map(([id, device]) => {
      const routes = Array.isArray(device?.routes) ? device.routes : []
      return [id, {
        routes: routes.filter(point => Number.isFinite(point?.lat) && Math.abs(point.lat) <= 90 &&
          Number.isFinite(point.lng) && Math.abs(point.lng) <= 180).map(({ lat, lng, speed, dateunix }) => ({
          lat, lng,
          speed: Number.isFinite(speed) ? speed : null,
          dateunix: Number.isFinite(dateunix) ? dateunix : null
        }))
      }]
    })
  return {
    lastUpdate: Number.isFinite(lastUpdate) ? lastUpdate : null,
    devices: Object.fromEntries(visibleDevices)
  }
}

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
      res.json(mapSnapshot(snapshot))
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
  const uri = process.env.MONGODB_URI_FILE
    ? fs.readFileSync(process.env.MONGODB_URI_FILE, 'utf8').trim()
    : process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/return'
  const host = process.env.LISTEN_HOST || '127.0.0.1'
  createApp(openTrackerStore(uri)).listen(2224, host, () => {
    console.log(`Return listening on ${host}:2224`)
  })
}

module.exports = createApp
