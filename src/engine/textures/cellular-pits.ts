import { cellular2Periodic } from '../noise/cellular'

/** Adds deterministic clustered corrosion pits to a generated Canvas texture. */
export function paintCellularPits(c: CanvasRenderingContext2D, size: number, seed: number) {
  const resolution = 128
  const cells = 8
  const pixel = size / resolution
  const bands = [
    { min: 0, max: 0.105, color: 'rgba(35, 17, 11, 0.54)' },
    { min: 0.105, max: 0.17, color: 'rgba(47, 25, 16, 0.34)' },
    { min: 0.17, max: 0.225, color: 'rgba(197, 111, 57, 0.24)' },
  ]
  const field = new Float32Array(resolution * resolution)
  for (let y = 0; y < resolution; y++) {
    for (let x = 0; x < resolution; x++) {
      field[y * resolution + x] = cellular2Periodic(
        ((x + 0.5) / resolution) * cells,
        ((y + 0.5) / resolution) * cells,
        cells,
        cells,
        seed,
      )
    }
  }

  c.save()
  for (const band of bands) {
    c.fillStyle = band.color
    for (let y = 0; y < resolution; y++) {
      for (let x = 0; x < resolution; x++) {
        const distance = field[y * resolution + x]
        if (distance >= band.min && distance < band.max) c.fillRect(x * pixel, y * pixel, pixel, pixel)
      }
    }
  }
  c.restore()
}
