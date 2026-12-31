export type Route =
  | '/'
  | '/sukkah'
  | '/hanukkah'
  | '/pesach'
  | '/shabbat'
  | '/brachot'
  | '/havdalah'
  | '/regalim'

const ROUTES = new Set<Route>([
  '/sukkah',
  '/hanukkah',
  '/pesach',
  '/shabbat',
  '/brachot',
  '/havdalah',
  '/regalim',
])
const listeners = new Set<(route: Route) => void>()

function parseHash(hash: string): Route {
  const path = hash.startsWith('#') ? hash.slice(1) : hash
  return ROUTES.has(path as Route) ? (path as Route) : '/'
}

export function getInitialRoute(): Route {
  try {
    return parseHash(window.location.hash)
  } catch {
    return '/'
  }
}

function emit(route: Route) {
  for (const listener of listeners) {
    listener(route)
  }
}

/**
 * State-first navigation with best-effort URL hash syncing.
 * Clicking a game updates React state immediately (so it works even in
 * sandboxed WebViews or preview panes that block hash navigation), while
 * normal browsers still get shareable `#/...` URLs and Back/Forward history.
 */
export function navigate(route: Route) {
  emit(route)
  try {
    const nextHash = route === '/' ? '#/' : `#${route}`
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash)
    }
  } catch {
    // Ignore history/hash restrictions in sandboxed preview panes.
  }
}

export function subscribeNavigation(listener: (route: Route) => void) {
  listeners.add(listener)
  const onUrlChange = () => {
    try {
      listener(parseHash(window.location.hash))
    } catch {
      // Ignore location access errors.
    }
  }
  try {
    window.addEventListener('hashchange', onUrlChange)
    window.addEventListener('popstate', onUrlChange)
  } catch {
    // Ignore listener errors in restricted environments.
  }
  return () => {
    listeners.delete(listener)
    try {
      window.removeEventListener('hashchange', onUrlChange)
      window.removeEventListener('popstate', onUrlChange)
    } catch {
      // Ignore listener cleanup errors.
    }
  }
}
