let context: AudioContext | null = null
let safety: DynamicsCompressorNode | null = null

export function audioContext() {
  if (!context || context.state === 'closed') {
    context = new AudioContext()
    safety = context.createDynamicsCompressor()
    // Overlapping material transients and whistles can exceed unity at maximum SFX volume.
    // No makeup gain: this ceiling protection is inactive during ordinary quiet playback.
    safety.threshold.value = -3
    safety.knee.value = 0
    safety.ratio.value = 20
    safety.attack.value = 0.003
    safety.release.value = 0.15
    safety.connect(context.destination)
  }
  return context
}

export function audioOutput() { audioContext(); return safety! }
