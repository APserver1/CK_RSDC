import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const shortMonths = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

const pad = number => String(number).padStart(2, '0')
const toIso = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`
const daysIn = (year, month) => new Date(year, month + 1, 0).getDate()
function parseIso(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '')
  return match ? { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) } : null
}
function todayIso() { const now = new Date(); return toIso(now.getFullYear(), now.getMonth(), now.getDate()) }
function addDays(value, amount) {
  const { year, month, day } = parseIso(value)
  const date = new Date(year, month, day + amount)
  return toIso(date.getFullYear(), date.getMonth(), date.getDate())
}
function addMonths(value, amount) {
  const { year, month, day } = parseIso(value)
  const first = new Date(year, month + amount, 1)
  return toIso(first.getFullYear(), first.getMonth(), Math.min(day, daysIn(first.getFullYear(), first.getMonth())))
}

export function sheetDate(value) {
  const parts = parseIso(value)
  return parts ? `${parts.day}-${shortMonths[parts.month]}-${String(parts.year).slice(-2)}` : ''
}

// Convierte los dígitos escritos (ddmmaaaa) en fecha; el año falta o va en 2 dígitos se completa con baseYear.
function typedToIso(digits, baseYear, { complete = false } = {}) {
  if (digits.length < 2) return null
  const day = Number(digits.slice(0, 2))
  const parts = parseIso(baseYear) || { year: new Date().getFullYear(), month: new Date().getMonth() }
  let month = digits.length >= 4 ? Number(digits.slice(2, 4)) - 1 : parts.month
  let year = parts.year
  const yearDigits = digits.slice(4)
  if (yearDigits.length === 4) year = Number(yearDigits)
  else if (yearDigits.length === 2 && complete) year = 2000 + Number(yearDigits)
  if (month < 0 || month > 11 || day < 1 || day > daysIn(year, month)) return null
  return toIso(year, month, day)
}

function formatTyped(digits) {
  const mask = 'ddmmaaaa'.split('')
  digits.split('').forEach((digit, index) => { mask[index] = digit })
  return `${mask.slice(0, 2).join('')}/${mask.slice(2, 4).join('')}/${mask.slice(4).join('')}`
}

/**
 * Campo de fecha con calendario propio.
 * - Cambiar de mes solo mueve la vista; la fecha se guarda al elegir un día (clic o Enter).
 * - Con el calendario abierto se puede escribir la fecha con números: día, mes y año (ddmmaaaa).
 * - Flechas: ±1 día / ±1 semana; RePág/AvPág: ±1 mes; Esc: cerrar sin cambios; Supr: borrar.
 * onCommit se llama después de elegir una fecha, para pasar a la siguiente celda.
 */
export default function DatePickerField({ value, onChange, onCommit, fallback, ariaLabel, inputProps = {}, defaultDate }) {
  const anchorRef = useRef(null)
  const inputRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState('')
  const [typed, setTyped] = useState('')
  const [position, setPosition] = useState(null)

  const startDate = () => (parseIso(value) && value) || (parseIso(defaultDate) && defaultDate) || todayIso()
  const show = () => { if (open) return; setHighlight(startDate()); setTyped(''); setOpen(true) }
  const close = () => { setOpen(false); setTyped('') }
  const choose = (date, { advance = true } = {}) => {
    if (date !== value) onChange(date)
    close()
    if (advance && date) onCommit?.()
  }

  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const rect = anchorRef.current?.getBoundingClientRect()
      if (!rect) return
      const height = 300, width = 236
      const below = rect.bottom + 4
      const top = below + height > window.innerHeight && rect.top - height - 4 > 0 ? rect.top - height - 4 : below
      setPosition({ top, left: Math.max(4, Math.min(rect.left, window.innerWidth - width - 4)) })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open])

  // Si el valor cambia desde fuera mientras está abierto, la vista lo sigue.
  useEffect(() => { if (open && parseIso(value)) setHighlight(value) }, [value])
  // La fecha sugerida (p. ej. la salida al abrir REGRESA) puede llegar justo después de abrir el calendario.
  useEffect(() => { if (open && !parseIso(value) && !typed && parseIso(defaultDate)) setHighlight(defaultDate) }, [defaultDate])

  const handleKey = event => {
    if (event.key === 'Tab') {
      // Tab guarda lo escrito y deja que la tabla pase a la siguiente celda.
      const date = typed ? typedToIso(typed, highlight, { complete: true }) : null
      if (date && date !== value) onChange(date)
      close()
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      if (event.altKey && event.key === 'ArrowDown') { event.preventDefault(); show() }
      return
    }
    if (!open) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || /^\d$/.test(event.key)) {
        event.preventDefault()
        show()
        if (/^\d$/.test(event.key)) typeDigit(event.key, startDate())
      } else if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); if (value) onChange('') }
      return
    }
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [-7, 0], ArrowDown: [7, 0], PageUp: [0, -1], PageDown: [0, 1] }[event.key]
    if (move) {
      event.preventDefault()
      setTyped('')
      setHighlight(current => move[0] ? addDays(current, move[0]) : addMonths(current, move[1]))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      choose(typed ? typedToIso(typed, highlight, { complete: true }) || highlight : highlight)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      setTyped(current => current.slice(0, -1))
    } else if (event.key === 'Delete') {
      event.preventDefault()
      choose('', { advance: false })
    } else if (/^\d$/.test(event.key)) {
      event.preventDefault()
      typeDigit(event.key, highlight)
    } else if (['/', '-', '.'].includes(event.key)) {
      event.preventDefault()
      // Un separador completa con cero el día o el mes de un solo dígito: 5/3 → 05/03.
      setTyped(current => (current.length === 1 || current.length === 3) ? current.slice(0, -1) + '0' + current.slice(-1) : current)
    }
  }

  const typeDigit = (digit, base) => {
    setTyped(current => {
      let next = current.length >= 8 ? digit : current + digit
      // Día que empieza con 4-9 o mes que empieza con 2-9: se completa con cero.
      if (next.length === 1 && Number(digit) > 3) next = '0' + digit
      else if (next.length === 3 && Number(digit) > 1) next = next.slice(0, 2) + '0' + digit
      const date = typedToIso(next, base)
      if (date) setHighlight(date)
      return next
    })
  }

  const { year, month } = parseIso(highlight) || parseIso(todayIso())
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysIn(year, month) }, (_, index) => index + 1)]
  // Mantiene el foco en el campo al usar el calendario. El calendario está en un portal, pero React propaga
  // sus eventos al campo: se detienen aquí para que un clic dentro no cuente como clic en la celda.
  const keep = event => { event.preventDefault(); event.stopPropagation() }

  const popover = open && position && createPortal(<div className="date-popover" style={{ top: position.top, left: position.left }} onMouseDown={keep} role="dialog" aria-label="Calendario">
    <div className={`date-popover-typed${typed ? ' active' : ''}`} title="Escriba día, mes y año con números">{formatTyped(typed)}</div>
    <div className="date-popover-header">
      <button type="button" aria-label="Mes anterior" onClick={() => { setTyped(''); setHighlight(current => addMonths(current, -1)) }}>‹</button>
      <strong>{monthNames[month]} {year}</strong>
      <button type="button" aria-label="Mes siguiente" onClick={() => { setTyped(''); setHighlight(current => addMonths(current, 1)) }}>›</button>
    </div>
    <div className="date-popover-grid">
      {weekdays.map((day, index) => <span key={`w${index}`} className="date-popover-weekday">{day}</span>)}
      {cells.map((day, index) => {
        if (!day) return <span key={`e${index}`} />
        const iso = toIso(year, month, day)
        const classes = ['date-popover-day', iso === highlight && 'highlight', iso === value && 'selected', iso === todayIso() && 'today'].filter(Boolean).join(' ')
        return <button type="button" key={iso} className={classes} onClick={() => choose(iso)}>{day}</button>
      })}
    </div>
    <div className="date-popover-footer">
      <button type="button" onClick={() => choose('', { advance: false })}>Borrar</button>
      <button type="button" onClick={() => choose(todayIso())}>Hoy</button>
    </div>
  </div>, document.body)

  return <span ref={anchorRef} className="date-picker-field" onMouseDown={event => { if (anchorRef.current?.contains(event.target) && document.activeElement === inputRef.current) open ? close() : show() }}>
    <span>{sheetDate(value) || fallback}</span>
    <input ref={inputRef} {...inputProps} aria-label={ariaLabel} type="text" inputMode="numeric" readOnly value={sheetDate(value)} onFocus={show} onBlur={close} onKeyDown={handleKey} />
    {popover}
  </span>
}
