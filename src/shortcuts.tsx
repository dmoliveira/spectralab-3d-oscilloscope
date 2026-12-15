import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Search, X } from 'lucide-preact'
import { commands, keyName } from './commands'
import { lab as m } from './lab'

export function Shortcuts() {
  const dialog = useRef<HTMLDialogElement>(null)
  const previous = useRef(document.activeElement)
  const [query, filter] = useState('')
  const [index, highlight] = useState(0)
  const needle = query.trim().toLowerCase().replace('recenter', 'recentre')
  const results = commands.filter(
    ({ group, name, keys }) =>
      !(m.fallback && group === 'Camera views') &&
      [group, name, ...keys.map(keyName)].join(' ').toLowerCase().includes(needle),
  )
  useLayoutEffect(() => {
    dialog.current?.showModal()
  }, [])
  useLayoutEffect(() => {
    dialog.current?.querySelector(`[data-current]`)?.scrollIntoView({ block: 'nearest' })
  }, [index, query])
  const close = () => {
    dialog.current?.close()
    m.showCommands(false)
    if (previous.current instanceof HTMLElement && previous.current.isConnected)
      previous.current.focus({ preventScroll: true })
  }
  const activate = (i: number, keepOpen: boolean) => {
    const cmd = results[i]
    if (!cmd || (cmd.available && !cmd.available(m))) return
    if (!keepOpen) close()
    cmd.run(m)
    if (keepOpen) dialog.current?.querySelector('input')?.select()
  }
  return (
    <dialog
      ref={dialog}
      class="commands"
      aria-label="Keyboard shortcuts"
      onCancel={close}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div class="command-search">
          <Search />
          <input
            type="text"
            role="combobox"
            aria-label="Search commands"
            placeholder="Find a command or shortcut…"
            aria-controls="command-list"
            aria-expanded="true"
            aria-activedescendant={results.length ? `command-${index}` : undefined}
            value={query}
            onInput={(e) => {
              filter(e.currentTarget.value)
              highlight(0)
            }}
            onKeyDown={(e) => {
              if (e.isComposing || !results.length) return
              if (e.key === 'Enter') {
                e.preventDefault()
                e.stopPropagation()
                if (!e.repeat) activate(index, e.shiftKey)
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                highlight((index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
              }
            }}
          />
          <button aria-label="Close shortcuts" onClick={close}>
            <X />
          </button>
        </div>
        <div class="command-body">
          <div id="command-list" role="listbox" aria-label="Commands">
            {results.map((cmd, i) => (
              <div key={cmd.name}>
                {results[i - 1]?.group !== cmd.group && <div class="eyebrow">{cmd.group}</div>}
                <button
                  id={`command-${i}`}
                  role="option"
                  aria-selected={i === index}
                  tabIndex={-1}
                  data-current={i === index ? '' : undefined}
                  disabled={cmd.available && !cmd.available(m)}
                  onClick={(e) => activate(i, e.shiftKey)}
                >
                  {cmd.name}
                  <span>
                    {cmd.keys.map((key) => (
                      <kbd key={key}>{keyName(key)}</kbd>
                    ))}
                  </span>
                </button>
              </div>
            ))}
          </div>
          {!query && (
            <div class="key-help">
              <div class="eyebrow">Dials &amp; fields</div>
              <p>
                Shift-drag a knob for precision. Double-click to reset. On a focused slider, arrows step once,
                Page Up / Down step ten, Home / End go to limits and Enter opens exact entry.
              </p>
              <p>Escape cancels a gesture, dismisses the menu, recentres the camera or closes the panel.</p>
            </div>
          )}
          {!results.length && <p class="key-help">No matching command. Try “view”, “power” or “FFT”.</p>}
        </div>
        <div class="command-help">
          <span>Enter runs · Shift + Enter keeps open</span>
          <span>
            Shortcuts <kbd>?</kbd> <kbd>{keyName('mod+k')}</kbd>
          </span>
        </div>
      </div>
    </dialog>
  )
}
