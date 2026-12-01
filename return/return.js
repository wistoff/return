let state = {}
let metadata = {}
let maps = {}

let activeDevices
let colors

const devicesDiv = document.querySelector('#devices')

async function getState () {
  const response = await fetch('/api')
  if (!response.ok) throw new Error('Tracker data is unavailable.')
  const snapshot = await response.json()
  if (!snapshot.devices || typeof snapshot.devices !== 'object' || Array.isArray(snapshot.devices)) {
    throw new Error('Tracker data is unavailable.')
  }
  state = snapshot
  // Hide the test tracker from the map.
  delete state.devices['158656']
}

async function getDiscoveries () {
  const response = await fetch('./discoveries.json')
  if (!response.ok) throw new Error('Discoveries are unavailable.')
  const json = await response.json()
  metadata = json
  return json
}

function zoomTo (lat, lng) {
  maps.full.map.setView([lat, lng], 17)
}

function scrollToDiscov (divname) {
  var discovDiv = document.getElementById("'" + divname + "'")
  console.log(discovDiv)
  var topPos = discovDiv.offsetTop
  document.getElementById('main').scrollTop = topPos
}

function toggleDevice (id) {
  if (activeDevices.has(id)) {
    if (activeDevices.size < 2) return
    activeDevices.delete(id)
  } else {
    activeDevices.add(id)
  }

  const button = document.getElementById(`device-${id}`)
  button.classList.toggle('disabled', !activeDevices.has(id))
  button.setAttribute('aria-pressed', String(activeDevices.has(id)))
  placeMap(Array.from(activeDevices))
}

function placeUi (ids) {
  const c = [
    'cyan',
    'yellow',
    'magenta',
    '#49fb35',
    '#ED0A3F',
    '#8000ff',
    '#0203e2',
    '#299617',
    '#FF7A00',
    '#AAF0D1',
    // '#BEBD7F',
    '#6f0940',
  ]
  colors = ids.reduce((o, key, index) => ({ ...o, [key]: c[index] }), {})
  activeDevices = new Set(ids)
  devicesDiv.textContent = ids.length ? '' : 'No trackers to display.'

  ids.forEach(id => {
    const button = document.createElement('button')
    button.type = 'button'
    button.id = `device-${id}`
    button.className = 'device'
    button.setAttribute('aria-pressed', 'true')
    button.addEventListener('click', () => toggleDevice(id))

    const circle = document.createElement('span')
    circle.className = 'circle'
    circle.style.backgroundColor = colors[id] || ''
    button.append(circle, id)
    devicesDiv.appendChild(button)
  })
}

function placeDiscoveries () {
  Object.keys(metadata.discoveries).forEach(index => {
    //console.log(index, metadata.discoveries[index])
    const newDiv = document.createElement('div')
    newDiv.setAttribute('id', metadata.discoveries[index]['name'])
    const container = document.getElementById('discoveries-content')
    const { lat, lng } = metadata.discoveries[index]
    newDiv.addEventListener('click', () => zoomTo(lat, lng))
    newDiv.setAttribute('style', 'cursor:pointer')
    container.appendChild(newDiv)
    createLocation(index)
  })
}

function createLocation (index) {
  //console.log(metadata.discoveries[index])
  const container = document.getElementById(metadata.discoveries[index]['name'])

  // Create title div
  const newTitle = document.createElement('h3')
  const titleContent = document.createTextNode(
    metadata.discoveries[index]['name']
  )
  newTitle.appendChild(titleContent)

  // Create image div
  const newImage = document.createElement('div')
  newImage.setAttribute('id', 'imageDiv')

  const img = document.createElement('img')
  img.src = metadata.discoveries[index]['image']
  img.setAttribute('referrerpolicy', 'no-referrer')
  newImage.appendChild(img)

  // Create content div
  const newContent = document.createElement('div')
  newContent.setAttribute('id', 'content')

  const meta = document.createElement('div')
  meta.setAttribute('id', 'meta')

  // Create left container for location data
  const containerLeft = document.createElement('div')
  containerLeft.setAttribute('id', 'discov-container-left')

  // fill with region data
  const region = document.createElement('div')
  const regionContent = document.createTextNode(
    metadata.discoveries[index]['region']
  )
  region.appendChild(regionContent)

  // fill with country data
  const country = document.createElement('div')
  const countryContent = document.createTextNode(
    metadata.discoveries[index]['country']
  )
  country.appendChild(countryContent)

  containerLeft.appendChild(region)
  containerLeft.appendChild(country)
  meta.appendChild(containerLeft)

  // Create right container for lat/lng
  const containerRight = document.createElement('div')
  containerRight.setAttribute('id', 'discov-container-right')
  const lat = metadata.discoveries[index]['lat']
  const lng = metadata.discoveries[index]['lng']
  const coordinates = lat.toFixed(5) + ', ' + lng.toFixed(5)

  const LatLng = document.createElement('div')
  const LatLngContent = document.createTextNode(coordinates)
  LatLng.appendChild(LatLngContent)

  containerRight.appendChild(LatLng)
  meta.appendChild(containerRight)

  newContent.appendChild(meta)

  // Create left container for location data
  const newDescription = document.createElement('div')
  newDescription.setAttribute('id', 'discription')

  const Description = document.createElement('p')
  const DescriptionContent = document.createTextNode(
    metadata.discoveries[index]['description']
  )
  Description.appendChild(DescriptionContent)

  newDescription.append(Description)

  // fill the discoveries container with content
  container.appendChild(newTitle)
  container.appendChild(newImage)
  container.appendChild(newContent)
  container.appendChild(newDescription)
}

function validCoordinates (point) {
  return Number.isFinite(point?.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lng) && Math.abs(point.lng) <= 180
}

function routePopup (point) {
  const { lat, lng, speed, dateunix } = point
  const popup = document.createElement('div')
  const date = new Date(Number.isFinite(dateunix) ? dateunix * 1000 : NaN)
  const timestamp = Number.isFinite(date.getTime()) ? date.toLocaleString('de-DE', {
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
  }) : '—'
  const link = document.createElement('a')
  link.href = `https://maps.google.com/?q=${lat},${lng}`
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = 'maps.google.com'

  for (const [label, value] of [
    ['Lat', lat.toFixed(6)], ['Lng', lng.toFixed(6)], ['Speed', Number.isFinite(speed) ? speed : '—'],
    ['Timestamp', timestamp], ['Maps', link]
  ]) {
    const row = document.createElement('p')
    const detail = document.createElement('strong')
    detail.append(value)
    row.append(`${label}: `, detail)
    popup.appendChild(row)
  }
  return popup
}

function placeMap (ids) {
  const discovery = metadata.discoveries[0]
  const center = maps.full?.map.getCenter() || [discovery.lat, discovery.lng]
  maps.full?.map.remove()
  document.getElementById('map-full')?.remove()

  const div = document.createElement('div')
  div.id = 'map-full'
  div.className = 'map map-full'
  document.querySelector('#map').appendChild(div)

  maps.full = {}
  maps.full.map = L.map(`map-full`).setView(center, 17)
  if (screen.width < 640) maps.full.map.scrollWheelZoom.disable()
  L.tileLayer('https://mt0.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}', {
    attribution: ''
  }).addTo(maps.full.map)

  ids.forEach(id => {
    const routes = state.devices[id]?.routes
    if (!Array.isArray(routes)) return
    const points = routes.filter(validCoordinates)
    L.polyline(points.map(point => [point.lat, point.lng]), {
      color: colors[id],
      weight: 2,
      fill: false
    }).addTo(maps.full.map)

    points.forEach((point, i) => {
      L.circle([point.lat, point.lng], {
        color: colors[id],
        fillColor: colors[id],
        fillOpacity: 1,
        radius: i === 0 ? 10 : 1
      })
        .addTo(maps.full.map)
        .bindPopup(() => routePopup(point))
    })
  })

  maps.full.map.invalidateSize()
}

var coll = document.getElementsByClassName('collapsible')
var i

for (i = 0; i < coll.length; i++) {
  coll[i].addEventListener('click', function (event) {
    var headline = event.target
    this.classList.toggle('active')
    var content = this.nextElementSibling
    if (content.style.maxHeight) {
      content.style.maxHeight = null
      content.style.margin = '0 0 0 0'

      headline.textContent = '⇣' + headline.id
    } else {
      content.style.maxHeight = 'none'
      content.style.margin = '0.5em 0 0 0'
      headline.textContent = '⇡' + headline.id
    }
  })
}

async function init () {
  await getDiscoveries()
  const hasTrackerData = await getState().then(() => true, () => false)
  const ids = hasTrackerData ? Object.keys(state.devices) : []
  if (hasTrackerData) placeUi(ids)
  else devicesDiv.textContent = 'Tracker data is unavailable.'
  placeMap(ids)
  placeDiscoveries()
}

init().catch(() => {
  devicesDiv.textContent = 'Unable to load the map.'
})
