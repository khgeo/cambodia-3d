// Camera pedalling for the Indoor ride: the laptop camera watches the rider (MediaPipe Pose, runs in the browser,
// no video leaves the computer). Knees going up and down give the cadence; turning the head looks left or right,
// and holding the turn for a moment takes that way at the next junction. If the knees are hidden, movement in the
// lower half of the picture gives a rough pedalling effort instead.
import { t } from './i18n.js?v=128';

const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export class RideCam {
  constructor(ride) { this.ride = ride; this.cad = 0; this.yaw = 0; this.on = false; this.cross = []; this.sgn = 0; this.mode = ''; }
  async start() {
    const box = this.box = document.createElement('div'); box.className = 'rdCam'; box.innerHTML = `<video playsinline muted autoplay></video><canvas></canvas><div class="rdCamTxt">⏳ ${t('Starting the camera…')}</div><button title="${t('Stop camera pedalling')}">✕</button>`;
    document.body.appendChild(box); box.querySelector('button').onclick = () => this.stop(); this.v = box.querySelector('video'); this.c = box.querySelector('canvas'); this.txt = box.querySelector('.rdCamTxt');
    try { this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); this.v.srcObject = this.stream; await this.v.play();
      this.txt.textContent = '⏳ ' + t('Loading body tracking…');
      const vision = await import(/* webpackIgnore: true */ V + '/vision_bundle.mjs'), fs = await vision.FilesetResolver.forVisionTasks(V + '/wasm');
      this.pose = await vision.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1 });
      this.on = true; this.txt.textContent = t('Put the camera where it sees your head and knees, then pedal.');
    } catch (e) { this.txt.textContent = t('Camera pedalling could not start: ') + (e.message || e); this.on = false; }
    return this.on; }
  stop() { this.on = false; if (this.stream) this.stream.getTracks().forEach(k => k.stop()); this.stream = null; if (this.pose) { try { this.pose.close(); } catch (e) { } this.pose = null; } if (this.box) this.box.remove(); this.box = null; this.cad = 0; this.yaw = 0; this.ride.camLook = 0; if (this.onStop) this.onStop(); }
  // called every frame by the ride; returns { cad, yaw } or null when not running
  step(now) {
    if (!this.on || !this.v.videoWidth) return null; if (now - (this.tl || 0) < 60) return this.out; this.tl = now;
    let r; try { r = this.pose.detectForVideo(this.v, now); } catch (e) { return this.out; }
    const L = r.landmarks && r.landmarks[0], W = this.c.width = this.c.clientWidth || 200, H = this.c.height = this.c.clientHeight || 150, g = this.c.getContext('2d'), P = p => [(1 - p.x) * W, p.y * H]; // mirrored like a mirror
    g.clearRect(0, 0, W, H); let how = '';
    if (L) { const vis = i => (L[i].visibility ?? 1) > 0.45, dot = (i, col) => { if (!vis(i)) return; const [x, y] = P(L[i]); g.fillStyle = col; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); };
      [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [24, 26], [25, 27], [26, 28]].forEach(([a, b]) => { if (!vis(a) || !vis(b)) return; const [x1, y1] = P(L[a]), [x2, y2] = P(L[b]); g.strokeStyle = 'rgba(0,229,255,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); });
      for (const i of [0, 7, 8]) dot(i, '#ffe14d'); for (const i of [25, 26]) dot(i, '#ff6b9d');
      // cadence from the knees: one goes up while the other goes down, so their height difference swings through zero twice per pedal turn
      const torso = Math.max(0.05, Math.hypot(L[11].x - L[23].x, L[11].y - L[23].y));
      if (vis(25) && vis(26)) { const s = (L[25].y - L[26].y) / torso, th = 0.05; this.sig = s;
        if (this.sgn >= 0 && s < -th) { this.sgn = -1; this.cross.push(now); } else if (this.sgn <= 0 && s > th) { this.sgn = 1; this.cross.push(now); }
        this.cross = this.cross.filter(x => now - x < 4000); this.mode = 'knees'; this.lastPose = now; how = t('knees'); }
      // head: nose left or right of the middle of the ears (or shoulders); turning to your left moves the nose to the right of the picture
      const mid = vis(7) && vis(8) ? [(L[7].x + L[8].x) / 2, Math.abs(L[7].x - L[8].x)] : vis(11) && vis(12) ? [(L[11].x + L[12].x) / 2, Math.abs(L[11].x - L[12].x) * 0.6] : null;
      if (mid && vis(0) && mid[1] > 0.01) { const y = (L[0].x - mid[0]) / mid[1]; this.yaw += (Math.max(-1, Math.min(1, y)) - this.yaw) * 0.35; } }
    else this.yaw *= 0.8;
    // knees hidden: use how much the lower half of the picture moves
    if (this.mode !== 'knees' || now - (this.lastPose || 0) > 1500) { this.mode = 'motion'; how = t('movement (rough)'); const m = this.motion(); this.motE = (this.motE || 0) * 0.85 + m * 0.15; this.motMax = Math.max((this.motMax || 0.02) * 0.999, this.motE); }
    let cad; if (this.mode === 'knees') { const c = this.cross; cad = c.length >= 3 ? 60000 / ((c[c.length - 1] - c[0]) / (c.length - 1) * 2) : 0; if (c.length && now - c[c.length - 1] > 1800) cad = 0; }
    else cad = this.motE > 0.006 ? Math.min(110, 30 + 80 * this.motE / this.motMax) : 0;
    this.cad += (Math.max(0, Math.min(140, cad)) - this.cad) * 0.25;
    this.txt.textContent = `🦵 ${Math.round(this.cad)} rpm · ${how}${Math.abs(this.yaw) > 0.3 ? ' · ' + (this.yaw > 0 ? '⬅ ' + t('looking left') : '➡ ' + t('looking right')) : ''}`;
    return this.out = { cad: this.cad, yaw: this.yaw }; }
  motion() { const W = 64, H = 48, c = this.mc || (this.mc = Object.assign(document.createElement('canvas'), { width: W, height: H })), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(this.v, 0, 0, W, H); const d = g.getImageData(0, H / 2, W, H / 2).data, p = this.prev; let s = 0; const cur = new Uint8Array(d.length / 4);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) { cur[j] = (d[i] + d[i + 1] + d[i + 2]) / 3; if (p) s += Math.abs(cur[j] - p[j]); } this.prev = cur; return p ? s / cur.length / 255 : 0; }
}
