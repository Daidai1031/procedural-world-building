import type { DrifterPose } from '../render/models/drifter'
import { smoothstep } from './model'

export function wanderMotion(t: number, at: number, seconds: number) {
  const u = Math.max(0, Math.min(1, (t - at) / seconds))
  const weight = smoothstep(u / 0.18) * smoothstep((1 - u) / 0.2), phase = (t - at) * 0.9
  return { weight, x: 0.065 * Math.sin(phase + 0.4) * weight,
    y: 0.04 * Math.sin(phase * 0.7 + 1) * weight, depth: 0.12 * Math.sin(phase * 0.8 - 0.5) * weight,
    yaw: 0.32 * Math.sin(phase * 0.75 - 0.7) * weight,
    roll: 0.095 * Math.sin(phase + 0.5) * weight, pitch: 0.07 * Math.sin(phase * 0.65) * weight }
}

/** Keep the near-camera silhouette open, with soft elbows and little twist between head and torso. */
export function wanderPose(pose: DrifterPose, t: number, weight: number) {
  const phase = t * 0.85
  const target = (joint: keyof DrifterPose['joints'], values: [number, number, number]) => {
    pose.joints[joint] = pose.joints[joint].map((value, i) => value + (values[i] - value) * weight) as [number, number, number]
  }
  target('hips', [0.045 * Math.sin(phase), 0.035 * Math.sin(phase * 0.7), 0.025 * Math.sin(phase + 0.4)])
  target('spine', [-0.025, 0, 0.018 * Math.sin(phase)])
  target('neck', [-0.025, 0.045 * Math.sin(phase * 0.65), 0.018 * Math.sin(phase + 1)])
  for (const [side, sign] of [['L', 1], ['R', -1]] as const) {
    target(`shoulder${side}`, [-0.16 + 0.075 * Math.sin(phase + sign), sign * 0.04, sign * (0.6 + 0.07 * Math.sin(phase * 0.8 + sign))])
    target(`elbow${side}`, [-0.34 + 0.06 * Math.sin(phase + sign), 0, 0])
    target(`wrist${side}`, [0.06, 0, sign * -0.04])
  }
  pose.lift[0] *= 1 - 0.65 * weight
  pose.lift[1] += (0.65 + 0.045 * Math.sin(phase) - pose.lift[1]) * weight
  pose.gaze[0] *= 1 - 0.8 * weight
  return pose
}
