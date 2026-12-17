export const BALL_RADIUS = 0.3
export const BALL_Z = 1.3
export const KEY_WIDTH = 0.64
export const KEY_THICKNESS = 0.1
export const KEY_GAP = 0.22
export const REST_LENGTH = 1.5
export const SLIDE_THICKNESS = 0.1
export const SLIDE_DEPTH = 1.1
export const CAMERA_Z = 6.2
export const CAMERA_FOLLOW = 0.35
export const PORTRAIT_HALF_TAN = 0.5

export function keyLength(midi: number): number {
  return Math.round((2.35 - (midi - 62) * 0.036) * 20) / 20
}
