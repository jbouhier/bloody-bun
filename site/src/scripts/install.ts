const section = document.querySelector<HTMLElement>('#install')!
const choices = [...section.querySelectorAll<HTMLButtonElement>('[data-target]')]
const message = section.querySelector<HTMLElement>('#install-status')!
const panels = section.querySelector<HTMLElement>('#install-options')!
const key = import.meta.env.BASE_URL + 'install-target'
const checksums = section.querySelector<HTMLAnchorElement>('#checksums')!
let manual = false

function choose(button: HTMLButtonElement, status: string) {
  const { target, archive, command, script } = button.dataset
  for (const other of choices) other.setAttribute('aria-pressed', String(other === button))
  const download = section.querySelector<HTMLAnchorElement>('#binary')!
  download.href = new URL(archive!, checksums.href).href
  download.textContent = '↓ ' + archive
  section.querySelector<HTMLAnchorElement>('#install-source')!.href =
    import.meta.env.BASE_URL + script
  section.querySelector('#installer')!.textContent = command!
  section.querySelector('#shell')!.textContent = target === 'windows' ? 'PowerShell' : 'Bash'
  section.querySelector('#prompt')!.textContent =
    `Install ${download.href} after verifying SHA-256` +
    ' against SHA256SUMS.txt in the same folder. ' +
    'Run bbun --version.'
  message.textContent = status
  panels.hidden = false
}

for (const button of choices) {
  button.onclick = () => {
    manual = true
    choose(button, 'Selected manually.')
    try {
      localStorage.setItem(key, button.dataset.target!)
    } catch {
      // Keep the selection for this page when storage is blocked.
    }
  }
}

type Hints = {
  platform: string
  getHighEntropyValues: (keys: string[]) => Promise<{ architecture?: string; bitness?: string }>
}

async function detect() {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(key)
  } catch {
    // Detect the target when storage is blocked.
  }
  const prior = choices.find((b) => b.dataset.target === saved)
  if (prior) return choose(prior, 'Your saved selection.')

  const hints = (navigator as Navigator & { userAgentData?: Hints }).userAgentData
  const ua = navigator.userAgent
  const os = hints?.platform || ua || navigator.platform
  if (
    /Android|iPhone|iPad|iPod|CrOS/i.test(os + ' ' + ua) ||
    (/Mac/i.test(os) && navigator.maxTouchPoints > 1)
  )
    return
  const target = /Windows|Win32|Win64/i.test(os)
    ? 'windows'
    : /Linux/i.test(os)
      ? 'linux'
      : /Mac/i.test(os)
        ? 'macos'
        : ''
  const button = choices.find((b) => b.dataset.target === target)
  if (!button) return

  let architecture = '',
    bits = ''
  try {
    const info = await hints?.getHighEntropyValues(['architecture', 'bitness'])
    architecture = info?.architecture?.toLowerCase() || ''
    bits = info?.bitness || ''
  } catch {
    // Continue with the available platform information.
  }
  if (manual) return
  // Apple Silicon browsers can report an Intel Mac in the legacy user agent.
  if (!architecture && !hints) {
    if (/arm64|aarch64/i.test(ua)) architecture = 'arm64'
    else if (target !== 'macos' && /x86_64|Win64|x64|amd64/i.test(ua)) architecture = 'x64'
  }
  const arm = /^(arm|arm64|aarch64)$/.test(architecture)
  const x86 = /^(x86|x64|x86_64|amd64)$/.test(architecture)
  if ((bits && bits !== '64') || (architecture && !(target === 'macos' ? arm : x86))) {
    message.textContent =
      'No prebuilt binary for this CPU. Choose another target or build from source.'
    return
  }
  const known = architecture && (bits === '64' || architecture.includes('64'))
  choose(button, known ? 'Detected on this device.' : 'Confirm your CPU before installing.')
}
detect()
