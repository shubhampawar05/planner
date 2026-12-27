import { registerSW } from 'virtual:pwa-register'
import { toast } from './components/ui'

/** Offers a new version instead of reloading by itself, which would lose a half-filled form. */
export function watchForUpdates(): void {
  let offered = false
  let accepted = false
  let active = false
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      if (offered) return
      offered = true
      // The browser's own signal: the plugin's is not sent to a tab that was open since the first install.
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        active = true
        if (accepted) location.reload()
      })
      toast('A new version is ready', {
        sticky: true,
        // Another tab may have switched to it already; then only this reload is missing.
        action: { label: 'Update', run: () => { accepted = true; if (active) location.reload(); else void update() } },
      })
    },
    onNeedReload() {}, // Without this the plugin reloads every open tab.
  })
}
