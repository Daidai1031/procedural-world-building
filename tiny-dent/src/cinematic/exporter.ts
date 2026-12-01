import { ArrayBufferTarget, Muxer } from 'mp4-muxer'

export interface FrameSource {
  /** Renders frame `index` of the export into the WebGL canvas. */
  render(index: number): Promise<void>
  gl: HTMLCanvasElement
  /** The 2D sky behind the transparent WebGL canvas, if any. */
  sky: HTMLCanvasElement | null
}

export const canExport = () => typeof VideoEncoder !== 'undefined'

// D-119: frame by frame, independent of how fast the machine draws. Each frame is the sky and the 3D view composited
// at the export size, encoded as H.264 and muxed into an MP4.
export async function exportVideo({ width, height, fps, frames, source, onProgress }: {
  width: number; height: number; fps: number; frames: number; source: FrameSource; onProgress: (frame: number) => void
}): Promise<Blob> {
  const codec = fps > 30 ? 'avc1.64002A' : 'avc1.640028'
  const config: VideoEncoderConfig = { codec, width, height, bitrate: 18e6, framerate: fps }
  if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error(`This browser cannot encode ${width}×${height} H.264; try Chrome`)
  const target = new ArrayBufferTarget()
  const muxer = new Muxer({ target, video: { codec: 'avc', width, height, frameRate: fps }, fastStart: 'in-memory' })
  let failure: unknown = null
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: error => { failure = error } })
  encoder.configure(config)
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d')!
  for (let index = 0; index < frames; index += 1) {
    if (failure) throw failure
    await source.render(index)
    context.fillStyle = '#e9e6df'
    context.fillRect(0, 0, width, height)
    if (source.sky) {
      // Cover the frame with the sky, as CSS object-fit: cover would.
      const { width: w, height: h } = source.sky
      const scale = Math.max(width / w, height / h)
      context.drawImage(source.sky, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale)
    }
    context.drawImage(source.gl, 0, 0, width, height)
    const frame = new VideoFrame(canvas, { timestamp: Math.round(index * 1e6 / fps), duration: Math.round(1e6 / fps) })
    encoder.encode(frame, { keyFrame: index % (fps * 2) === 0 })
    frame.close()
    while (encoder.encodeQueueSize > 6) await new Promise(resolve => setTimeout(resolve, 4))
    onProgress(index + 1)
  }
  await encoder.flush()
  if (failure) throw failure
  muxer.finalize()
  return new Blob([target.buffer], { type: 'video/mp4' })
}
