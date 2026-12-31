#!/usr/bin/env node
import { spawn } from 'node:child_process'
import { serve } from '../start.mjs'

const args = process.argv.slice(2)
if (args.includes('-h') || args.includes('--help')) {
  console.log(`Usage: down-the-wall [options]  (or: play [options])

Options:
  -p, --port <port>   Port to listen on (default: 5220, or next free port)
  -m, --map <name>    Start on a specific map (classic, switchback)
  --daily             Start in today's Daily Challenge
  --no-open           Do not open the browser automatically
  -h, --help          Show this help`)
  process.exit(0)
}

const getArg = (short, long) => {
  const i = args.findIndex(a => a === short || a === long)
  return i >= 0 && args[i + 1] ? args[i + 1] : null
}

const reqPort = Number(getArg('-p', '--port')) || 5220
const map = getArg('-m', '--map')
const daily = args.includes('--daily')
const noOpen = args.includes('--no-open')

let server
try {
  server = await serve(reqPort)
} catch (e) {
  if (e.code === 'EADDRINUSE' && !getArg('-p', '--port')) {
    server = await serve(0)
  } else {
    console.error(e.message)
    process.exit(1)
  }
}

const port = server.address().port
const params = new URLSearchParams()
if (map && map !== 'classic') params.set('map', map)
if (daily) params.set('daily', '1')
const qs = params.toString()
const url = `http://localhost:${port}/${qs ? '?' + qs : ''}`

console.log(`Down the Wall is running at ${url}`)
console.log('Press Ctrl+C to stop.')

if (!noOpen) {
  const openCmd =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]]
  try {
    const child = spawn(openCmd[0], openCmd[1], { stdio: 'ignore', detached: true })
    child.unref()
  } catch (e) {
    console.warn('Could not open browser automatically:', e.message)
  }
}

const stop = () => {
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 500).unref()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
