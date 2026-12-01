// SPI colour scale and classes (same bins and colours as the Drought Data Dashboard legend).
// Put this file in the same folder as DroughtMap.tsx.

export type SpiClass = {
  min: number // inclusive lower bound
  max: number // exclusive upper bound
  label: string
  color: string
}

export const SPI_CLASSES: SpiClass[] = [
  { min: -Infinity, max: -2.0, label: '< -2.0', color: '#69110a' },
  { min: -2.0, max: -1.6, label: '-2.0 – -1.6', color: '#d32d1f' },
  { min: -1.6, max: -1.3, label: '-1.6 – -1.3', color: '#f3ae3d' },
  { min: -1.3, max: -0.8, label: '-1.3 – -0.8', color: '#f6d58b' },
  { min: -0.8, max: -0.5, label: '-0.8 – -0.5', color: '#ffff55' },
  { min: -0.5, max: 0.5, label: '-0.5 – 0.5', color: '#ffffff' },
  { min: 0.5, max: 0.8, label: '0.5 – 0.8', color: '#a1f9f8' },
  { min: 0.8, max: 1.3, label: '0.8 – 1.3', color: '#70def7' },
  { min: 1.3, max: 1.6, label: '1.3 – 1.6', color: '#3c5bf5' },
  { min: 1.6, max: 2.0, label: '1.6 – 2.0', color: '#3e31da' },
  { min: 2.0, max: Infinity, label: '≥ 2.0', color: '#323b7f' },
]

export const NO_DATA_COLOR = '#d1d5db'

export function spiClass(spi: number | null | undefined): SpiClass | null {
  if (spi === null || spi === undefined || Number.isNaN(spi)) return null
  return SPI_CLASSES.find((c) => spi >= c.min && spi < c.max) ?? null
}

export function spiColor(spi: number | null | undefined): string {
  return spiClass(spi)?.color ?? NO_DATA_COLOR
}
