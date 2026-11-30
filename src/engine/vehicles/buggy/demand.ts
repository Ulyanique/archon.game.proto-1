import type { DrivingInput } from './physics'

/** Service braking when changing direction must drive both tyre brakes and lamps.
 * Coasting drag / parking brake is not a brake-pedal or reverse-gear signal. */
export function driveDemand(input: DrivingInput, speed: number) {
  const changingDirection = (input.throttle < 0 && speed > 1) || (input.throttle > 0 && speed < -1)
  return {
    changingDirection,
    serviceBrake: input.brake || changingDirection,
    reverse: input.throttle < 0 && !changingDirection && !input.brake && !input.parking,
  }
}
