/** "1,234.5" or "1234,50" to integer hundredths. Null when it is not a positive amount. */
export function parseAmount(text: string): number | null {
  let s = text.replace(/[^\d.,]/g, '')
  const decimal = s.match(/[.,](\d{1,2})$/)
  if (decimal) s = s.slice(0, -decimal[0].length).replace(/[.,]/g, '') + '.' + decimal[1]
  else s = s.replace(/[.,]/g, '')
  const n = Math.round(Number(s) * 100)
  return s && Number.isFinite(n) && n > 0 && n <= 1e14 && !text.includes('-') ? n : null
}

export const formatMoney = (hundredths: number, currency: string): string =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    ...(hundredths % 100 === 0 ? { maximumFractionDigits: 0 } : {}),
  }).format(hundredths / 100)

export const toInput = (hundredths: number): string => (hundredths % 100 ? (hundredths / 100).toFixed(2) : String(hundredths / 100))
