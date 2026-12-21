import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Runs the /api functions inside the Vite dev server, so `npm run dev` works without the Vercel CLI.
function localApi() {
  return {
    name: 'local-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), ''))
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost')
        const m = url.pathname.match(/^\/api\/([\w-]+)\/?$/)
        if (!m) return next()
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.js`)
          let raw = ''
          for await (const chunk of req) raw += chunk
          req.query = Object.fromEntries(url.searchParams)
          req.body = raw ? JSON.parse(raw) : undefined
          res.status = code => { res.statusCode = code; return res }
          res.json = data => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)) }
          await mod.default(req, res)
        } catch (e) {
          console.error(e)
          res.statusCode = 500; res.end(JSON.stringify({ error: e.message }))
        }
      })
    },
  }
}

export default defineConfig({ plugins: [react(), localApi()] })
