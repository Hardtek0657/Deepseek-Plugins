/**
 * Client half of the off-peak gate: the sidebar-foot toggle, beside Plugin Market.
 *
 * The Host owns the state, so this control reads and writes it over the same
 * same-origin route the page's own requests use, and renders what the Host
 * confirms rather than what it requested. The sidebar foot has no Session, so
 * the Session-addressed command remote is not available here.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-offpeak-gate',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const ENDPOINT = '/api/offpeak-gate'
    const POLL_MS = 60_000

    /** Compact time left, always to the second: `2h 05m 03s`, `13m 45s`, `45s`. */
    function remain(ms) {
      if (ms <= 0) return 'now'
      const total = Math.ceil(ms / 1000)
      const hours = Math.floor(total / 3600)
      const minutes = Math.floor((total % 3600) / 60)
      const seconds = total % 60
      const pad = value => String(value).padStart(2, '0')
      if (hours > 0) return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`
      return minutes > 0 ? `${minutes}m ${pad(seconds)}s` : `${seconds}s`
    }

    function OffPeakToggle(props) {
      const wide = props.wide !== false
      const [status, setStatus] = React.useState(undefined)
      const [clock, setClock] = React.useState(() => Date.now())
      const [failed, setFailed] = React.useState(false)
      const [reason, setReason] = React.useState('')
      const [pending, setPending] = React.useState(false)

      /* The countdown is local: the Host's poll only supplies the instant it runs to. */
      React.useEffect(() => {
        const timer = setInterval(() => setClock(Date.now()), 1000)
        return () => clearInterval(timer)
      }, [])

      /** Read one response, reporting the exact failure the Host answered with. */
      const settle = response => {
        if (!response.ok) {
          setFailed(true)
          setReason(`HTTP ${response.status}`)
          return undefined
        }
        return response.json().catch(() => {
          setFailed(true)
          setReason('not JSON')
          return undefined
        })
      }
      const accept = next => {
        if (next === undefined) return
        setStatus(next)
        setFailed(false)
        setReason('')
      }

      React.useEffect(() => {
        let live = true
        const read = () => {
          fetch(ENDPOINT, { headers: { accept: 'application/json' }, credentials: 'same-origin' })
            .then(settle)
            .then(next => {
              if (live) accept(next)
            })
            .catch(() => {
              // The route is unreachable: the Host has no such route or refused the request.
              if (live) {
                setFailed(true)
                setReason('offline')
              }
            })
        }
        read()
        const timer = setInterval(read, POLL_MS)
        return () => {
          live = false
          clearInterval(timer)
        }
      }, [])

      const write = enabled => {
        setPending(true)
        fetch(ENDPOINT, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ enabled }),
        })
          .then(settle)
          .then(accept)
          .catch(() => {
            setFailed(true)
            setReason('offline')
          })
          .finally(() => {
            setPending(false)
          })
      }

      const state = failed
        ? `unavailable${reason === '' ? '' : ` (${reason})`}`
        : status === undefined
          ? 'reading'
          : status.peak
            ? 'peak'
            : 'off-peak'
      const label = `Off-peak pause · ${state}`
      /* Peak costs more: red inside it, green in the cheap window; a failure outranks both. */
      const tone = failed
        ? 'var(--dsw-alias-state-error-primary)'
        : status === undefined
          ? 'var(--dsw-alias-label-secondary)'
          : status.peak
            ? 'var(--dsw-alias-state-error-primary)'
            : 'var(--dsw-alias-state-success-primary)'
      const nextFlipAt = status?.nextFlipAt
      const countdown =
        failed || !wide || typeof nextFlipAt !== 'number'
          ? ''
          : `${remain(nextFlipAt - clock)} till ${status.peak ? 'off-peak' : 'peak'}`

      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '0.15em', minWidth: 0 } },
        h(
          'label',
          {
            title: 'Hold DeepSeek model calls until off-peak pricing applies.',
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '0.5em',
              minWidth: 0,
              padding: '0.25em 0.5em',
              fontSize: '12px',
              color: tone,
              cursor: 'pointer',
            },
          },
          h('input', {
            type: 'checkbox',
            'aria-label': 'Off-peak pause',
            checked: status?.enabled === true,
            disabled: pending || status === undefined,
            onChange: event => write(event.target.checked),
            style: {
              flex: 'none',
              width: '14px',
              height: '14px',
              margin: 0,
              cursor: 'pointer',
              accentColor: 'var(--dsw-alias-brand-primary)',
            },
          }),
          /* The collapsed rail is 56px wide: the box carries the state there. */
          wide
            ? h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, label)
            : null,
        ),
        countdown === ''
          ? null
          : h(
              'span',
              {
                title: `The rate flips at ${new Date(nextFlipAt).toLocaleString()}.`,
                style: {
                  paddingLeft: 'calc(14px + 0.5em)',
                  fontSize: '11px',
                  color: tone,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                },
              },
              countdown,
            ),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'offpeak-gate',
          order: 9,
          label: 'Off-peak pause',
        }, OffPeakToggle))
      },
    }
  },
})
