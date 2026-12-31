// Used by sync-memories.mjs. Runs in macOS's own JavaScript (osascript -l JavaScript).
// Copies a video, keeping only its first picture track and first sound track, without
// re-encoding. Phones add hidden data tracks beside them, and those must not reach the website.
//
//   osascript -l JavaScript strip-video.js <video> <clean.mp4>
ObjC.import('Foundation'); ObjC.import('CoreMedia'); ObjC.import('AVFoundation');
const cls = (name) => $.NSClassFromString(name);

function run([from, to]) {
  const asset = cls('AVURLAsset').URLAssetWithURLOptions($.NSURL.fileURLWithPath(from), $()), clean = cls('AVMutableComposition').composition;
  for (const kind of ['vide', 'soun']) {
    const tracks = asset.tracksWithMediaType(kind);
    if (!tracks.count) continue;
    const track = tracks.objectAtIndex(0), copy = clean.addMutableTrackWithMediaTypePreferredTrackID(kind, 0), range = track.timeRange;
    if (!copy.insertTimeRangeOfTrackAtTimeError(range, track, range.start, null)) throw new Error('a track could not be copied');
    if (kind === 'vide') copy.preferredTransform = track.preferredTransform;
  }
  const job = cls('AVAssetExportSession').alloc.initWithAssetPresetName(clean, 'AVAssetExportPresetPassthrough');
  job.outputURL = $.NSURL.fileURLWithPath(to); job.outputFileType = 'public.mpeg-4'; job.shouldOptimizeForNetworkUse = true;
  job.exportAsynchronouslyWithCompletionHandler(() => {});
  const until = Date.now() + 60000;
  while (Number(job.status) < 3 && Date.now() < until) $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.05));   // 3 is done, 4 and 5 are failed and cancelled
  if (Number(job.status) !== 3) throw new Error(`the hidden tracks could not be removed (${ObjC.unwrap(job.error.localizedDescription) || 'it took too long'})`);
}
