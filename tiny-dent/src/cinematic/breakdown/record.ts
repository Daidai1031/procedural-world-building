import { audioContext, audioOutput } from '../../audio/audioBus'

/**
 * The bare frame's download: it records the page itself, as it plays, to a 1920 x 1080, 30 fps file. The browser is asked to
 * share this tab; each frame of that is drawn, cropped to the 16:9 picture, onto a 1920 x 1080 canvas, whose stream is
 * recorded together with the sound the page makes (taken from the page's own audio graph, not from the speakers).
 * Chrome and Edge record H.264 in an MP4; a browser that cannot gets a WebM instead, which the caller is told of.
 */
export const size = { width: 1920, height: 1080, fps: 30 }

const mp4Types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4']
const webmTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']

export const recordingSupported = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia

export interface Recording { stop: () => void; extension: 'mp4' | 'webm' }

/** Starts recording `frame` (the 16:9 element). Resolves once recording has begun; `onDone` gets the file when `stop` is called. */
export async function startRecording(frame: HTMLElement, onDone: (file: Blob, extension: 'mp4' | 'webm') => void): Promise<Recording> {
  const display = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: size.fps, width: { ideal: 3840 }, height: { ideal: 2160 } },
    audio: false,
    preferCurrentTab: true,
    selfBrowserSurface: 'include',
  } as DisplayMediaStreamOptions)
  const track = display.getVideoTracks()[0]
  // Only this tab can be cut to the picture: a window or a screen would carry the browser's own bars.
  if ((track.getSettings() as { displaySurface?: string }).displaySurface !== 'browser') {
    display.getTracks().forEach(t => t.stop())
    throw new Error('Choose "This tab" when the browser asks what to share.')
  }
  // Region Capture cuts the shared picture to the frame exactly (Chrome and Edge); without it, the frame's place in the page is used.
  const Target = (window as unknown as { CropTarget?: { fromElement: (e: Element) => Promise<unknown> } }).CropTarget
  let cropped = false
  if (Target && 'cropTo' in track) {
    try { await (track as unknown as { cropTo: (t: unknown) => Promise<void> }).cropTo(await Target.fromElement(frame)); cropped = true } catch { /* use the fallback */ }
  }
  const video = document.createElement('video')
  video.muted = true
  video.srcObject = display
  await video.play()

  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d', { alpha: false })!
  context.imageSmoothingQuality = 'high'
  let draw = 0
  const paint = () => {
    draw = requestAnimationFrame(paint)
    if (!video.videoWidth) return
    if (cropped) { context.drawImage(video, 0, 0, size.width, size.height); return }
    // The shared picture is the tab's viewport; the frame sits somewhere in it.
    const scale = video.videoWidth / window.innerWidth
    const r = frame.getBoundingClientRect()
    context.drawImage(video, r.left * scale, r.top * scale, r.width * scale, r.height * scale, 0, 0, size.width, size.height)
  }
  paint()

  const stream = canvas.captureStream(size.fps)
  const context2 = audioContext()
  const sound = context2.createMediaStreamDestination()
  audioOutput().connect(sound)
  sound.stream.getAudioTracks().forEach(track => stream.addTrack(track))

  const mime = [...mp4Types, ...webmTypes].find(type => MediaRecorder.isTypeSupported(type))
  const extension = mime?.startsWith('video/mp4') ? 'mp4' : 'webm'
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16_000_000, audioBitsPerSecond: 192_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
  recorder.onstop = () => {
    cancelAnimationFrame(draw)
    try { audioOutput().disconnect(sound) } catch { /* already gone */ }
    display.getTracks().forEach(track => track.stop())
    onDone(new Blob(chunks, { type: mime ?? 'video/webm' }), extension)
  }
  // If the person stops sharing from the browser's own bar, finish with what there is.
  track.addEventListener('ended', () => { if (recorder.state !== 'inactive') recorder.stop() })
  recorder.start(1000)
  return { stop: () => { if (recorder.state !== 'inactive') recorder.stop() }, extension }
}
