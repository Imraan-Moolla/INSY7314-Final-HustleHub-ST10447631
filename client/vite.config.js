import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Builds the Content Security Policy for the client.
 *
 * Part 2 sent security headers from the API only; the Vite server sent none,
 * so the page that actually runs in the browser was unprotected. This adds
 * them to the client as real HTTP headers rather than a <meta> tag, because
 * meta tags silently ignore frame-ancestors.
 *
 * @param {string} apiOrigin - the API the app is allowed to call
 * @param {boolean} isDev    - development needs the HMR websocket and the
 *                             inline script Vite injects for React Fast Refresh
 */
function contentSecurityPolicy(apiOrigin, isDev) {
  const connect = ["'self'", apiOrigin]
  if (isDev) {
    // Vite's hot module reload talks over a websocket on the dev port.
    connect.push('ws://localhost:5173', 'wss://localhost:5173')
  }

  return [
    // Nothing loads from anywhere unless a directive below allows it.
    "default-src 'self'",

    // In development Vite injects an inline script for React Fast Refresh.
    // The production build emits module files only, so no inline scripts.
    isDev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",

    // 'unsafe-inline' is required in both modes because React sets element
    // style attributes for the progress and tax bars (style={{ width }}).
    "style-src 'self' 'unsafe-inline'",

    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,

    // No plugins, no embedding, no base tag hijacking, forms post to us only.
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiOrigin = new URL(env.VITE_API_URL ?? 'https://localhost:4000/api').origin
  const isDev = mode !== 'production'

  const securityHeaders = {
    'Content-Security-Policy': contentSecurityPolicy(apiOrigin, isDev),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      headers: securityHeaders,
    },
    preview: {
      headers: {
        ...securityHeaders,
        'Content-Security-Policy': contentSecurityPolicy(apiOrigin, false),
      },
    },
            test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/setupTests.js',
      testTimeout: 15000,
      coverage: {
        provider: 'v8',
        reporter: ['text-summary', 'lcov'],
        include: ['src/**/*.{js,jsx}'],
        exclude: ['src/tests/**', 'src/setupTests.js', 'src/main.jsx'],
      },
    },
  }
})