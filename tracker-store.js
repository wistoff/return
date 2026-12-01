'use strict'

const { MongoClient } = require('mongodb')

// Snapshot chronology is explicit; restore order is not guaranteed by MongoDB.
const newestFirst = { lastUpdate: -1, _id: -1 }

module.exports = function openTrackerStore (uri) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 3000 })
  const db = client.db()
  const returns = db.collection('returns')

  return {
    check: () => db.command({ ping: 1 }),
    latest: () => returns.findOne({ devices: { $type: 'object' } }, { sort: newestFirst }),
    latestForDevice: (id) => returns.findOne({ [`devices.${id}`]: { $exists: true } }, { sort: newestFirst }),
    save: (snapshot) => returns.insertOne(snapshot)
  }
}
