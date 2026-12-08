import { rotateXZ } from '../../hub-layout'
import type { BuildingContext } from './context'
export function buildEntrance(ctx: BuildingContext) {
  const { b, shell, add, box, kit } = ctx
  // Вход: стойки, перемычка, козырёк. Фасадные двери — распашные, не шлюз.
  if (shell.door) {
    const front = shell.door,
      ns = front === 'n' || front === 's',
      dir = front === 'n' || front === 'w' ? -1 : 1
    const dx = ns ? b.x : b.x + (dir * b.w) / 2,
      dz = ns ? b.z + (dir * b.d) / 2 : b.z
    const yaw = ns ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2,
      dw = shell.options.doorW ?? 2.6
    const local = (x: number, z: number) => rotateXZ(dx + x, dz + z, dx, dz, yaw)
    for (const side of [-1, 1]) {
      const [x, z] = local(side * (dw / 2 + 0.07), 0.02)
      box(x, 1.42, z, 0.13, 2.84, 0.23, 'metal', { ry: yaw })
    }
    box(dx, 2.83, dz, ns ? dw + 0.3 : 0.23, 0.16, ns ? 0.23 : dw + 0.3, 'metal')
    const [ax, az] = local(0, 0.7)
    box(ax, 2.98, az, dw + 0.9, 0.13, 1.65, 'metal', { ry: yaw, solid: false })
    for (const side of [-1, 1]) {
      const [x, z] = local(side * dw * 0.48, 0.75)
      box(x, 2.65, z, 0.06, 0.6, 0.06, 'dark', { ry: yaw, solid: false })
    }
    const [signX, signZ] = local(0, 0.3)
    kit(
      b.name === 'clinic'
        ? 'sign-clinic'
        : b.name === 'admin'
          ? 'sign-admin'
          : b.name === 'bar'
            ? 'sign-bar'
              : b.name === 'workshop'
              ? 'sign-workshop'
              : b.name === 'residential'
                ? 'sign-residential'
                : 'sign-market',
      signX,
      b.name === 'workshop' ? 3.75 : 3.5,
      signZ,
      yaw,
    )
    if (b.name === 'admin' || b.name === 'clinic' || b.name === 'bar' || b.name === 'residential') {
      for (const side of [-1, 1]) {
        const [x, z] = local((side * dw) / 4, 0)
        add({
          id: `hub:entry:${b.name}:${side}`,
          k: 'door',
          x,
          y: 0,
          z,
          ry: yaw + (side > 0 ? Math.PI : 0),
          w: dw / 2 - 0.015,
          h: 2.72,
          mode: 'hinge',
          swing: side > 0 ? -1 : 1,
          defaultOpen: true,
          name:
            b.name === 'clinic'
              ? 'Дверь медпункта'
              : b.name === 'admin'
                ? 'Дверь регистрации'
                : b.name === 'residential'
                  ? 'Дверь жилблока'
                  : 'Дверь закусочной',
        })
      }
    }
  }
}
