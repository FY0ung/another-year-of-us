// Used by sync-memories.mjs. Runs in macOS's own JavaScript (osascript -l JavaScript).
// Describes one video as JSON, and can save still frames from it as PNGs. The frames come
// out the way the video is meant to be seen, so their size is also the video's upright size.
//
//   osascript -l JavaScript read-video.js <video> [<frame.png> <position 0-1> …]
ObjC.import('Foundation'); ObjC.import('CoreGraphics'); ObjC.import('ImageIO'); ObjC.import('CoreMedia'); ObjC.import('AVFoundation');
const cls = (name) => $.NSClassFromString(name);
const code = (n) => [24, 16, 8, 0].map((s) => String.fromCharCode((n >> s) & 255)).join('').trim();

function run(argv) {
  const asset = cls('AVURLAsset').URLAssetWithURLOptions($.NSURL.fileURLWithPath(argv[0]), $()), tracks = asset.tracks;
  const out = { video: '', audio: '', other: 0, kbps: 0, seconds: 0, w: 0, h: 0 };
  let first = null;
  for (let i = 0; i < tracks.count; i++) {
    const t = tracks.objectAtIndex(i), kind = ObjC.unwrap(t.mediaType), f = t.formatDescriptions;
    const format = f.count ? code($.CMFormatDescriptionGetMediaSubType(f.objectAtIndex(0))) : '?';
    if (kind === 'vide' && !first) { first = t; out.video = format; out.kbps = Math.round(t.estimatedDataRate / 1000); }
    else if (kind === 'soun' && !out.audio) out.audio = format;
    else out.other++;
  }
  if (!first) throw new Error('there is no video in this file that this Mac can open');
  out.seconds = Math.round($.CMTimeGetSeconds(asset.duration) * 100) / 100;
  const frames = cls('AVAssetImageGenerator').alloc.initWithAsset(asset);
  frames.appliesPreferredTrackTransform = true;
  const still = (at) => { const c = frames.copyCGImageAtTimeActualTimeError($.CMTimeMakeWithSeconds(out.seconds * at, 600), null, null); if (!c || !$.CGImageGetWidth(c)) throw new Error('a frame could not be decoded'); return c; };
  const list = argv.length > 1 ? argv.slice(1) : [null, '0'];
  for (let i = 0; i + 1 < list.length; i += 2) {
    const c = still(Number(list[i + 1]));
    out.w = Number($.CGImageGetWidth(c)); out.h = Number($.CGImageGetHeight(c));
    if (!list[i]) continue;
    const to = $.CGImageDestinationCreateWithURL($.NSURL.fileURLWithPath(list[i]), $('public.png'), 1, $());
    $.CGImageDestinationAddImage(to, c, $()); if (!$.CGImageDestinationFinalize(to)) throw new Error('a frame could not be saved');
  }
  return JSON.stringify(out);
}
