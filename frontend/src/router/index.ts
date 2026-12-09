import { defineAsyncComponent, defineComponent, h, reactive } from 'vue'
import type { App, Component } from 'vue'

// 只有两个路由（概览 + 模块工作台），用极简内置路由代替完整的 vue-router，
// 直接打开核查页时少传约 7 kB 脚本，核查动作可操作前的传输才能压进预算。

type RouteRecord = {
  path: string
  name: string
  component: () => Promise<Component>
  props?: boolean
}

const routes: RouteRecord[] = [
  { path: '/', name: 'overview', component: () => import('@/views/Overview.vue') },
  { path: '/:moduleKey', name: 'module', component: () => import('@/views/WorkbenchView.vue'), props: true },
]

const current = reactive({ path: window.location.pathname })

function matchRoute(path: string): { route: RouteRecord; params: Record<string, string> } | null {
  for (const route of routes) {
    if (route.path === path) return { route, params: {} }
    if (route.path.startsWith('/:')) {
      const key = route.path.slice(2)
      const matched = path.match(/^\/([^/]+)$/)
      if (matched) return { route, params: { [key]: decodeURIComponent(matched[1]) } }
    }
  }
  return null
}

function navigate(path: string): void {
  if (path === current.path) return
  window.history.pushState({}, '', path)
  current.path = path
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    current.path = window.location.pathname
  })
}

const lazyCache = new Map<() => Promise<Component>, Component>()
function lazy(loader: () => Promise<Component>): Component {
  let cached = lazyCache.get(loader)
  if (!cached) {
    cached = defineAsyncComponent(loader)
    lazyCache.set(loader, cached)
  }
  return cached
}

const RouterView = defineComponent({
  name: 'RouterView',
  setup() {
    return () => {
      const matched = matchRoute(current.path)
      if (!matched) return null
      const { route, params } = matched
      return h(lazy(route.component), route.props ? params : {})
    }
  },
})

const RouterLink = defineComponent({
  name: 'RouterLink',
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    return () =>
      h(
        'a',
        {
          href: props.to,
          class: current.path === props.to ? 'router-link-active' : undefined,
          onClick: (event: MouseEvent) => {
            event.preventDefault()
            navigate(props.to)
          },
        },
        slots.default?.(),
      )
  },
})

export const router = {
  install(app: App) {
    app.component('RouterView', RouterView)
    app.component('RouterLink', RouterLink)
    app.config.globalProperties.$route = current
  },
  push: navigate,
}

export default router
