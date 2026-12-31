// Used by sync-memories.mjs. Runs in macOS's own JavaScript (osascript -l JavaScript),
// so it needs nothing installed. Reads one image with ImageIO, stands it upright,
// redraws it in sRGB and writes plain JPEGs. Redrawing means only pixels are carried
// over: no location, camera details or embedded previews.
//
//   osascript -l JavaScript convert-photo.js <source> <out.jpg> <longest edge> <quality> [<out> <edge> <quality> …]
ObjC.import('Foundation'); ObjC.import('CoreGraphics'); ObjC.import('ImageIO');

function run(argv) {
  const source = $.CGImageSourceCreateWithURL($.NSURL.fileURLWithPath(argv[0]), $());
  if (!source || $.CGImageSourceGetCount(source) < 1) throw new Error('not an image this Mac can open');
  if ($.CGImageSourceGetStatusAtIndex(source, 0) !== 0) throw new Error('the file is incomplete; it may still be copying');
  const space = $.CGColorSpaceCreateWithName($.kCGColorSpaceSRGB), made = [];
  for (let i = 1; i + 2 < argv.length; i += 3) {
    const picture = $.CGImageSourceCreateThumbnailAtIndex(source, 0, $({
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,            // applies the orientation tag
      kCGImageSourceThumbnailMaxPixelSize: Number(argv[i + 1]),    // never enlarges
    }));
    if (!picture) throw new Error('the picture could not be decoded');
    const w = $.CGImageGetWidth(picture), h = $.CGImageGetHeight(picture), all = $.CGRectMake(0, 0, w, h);
    const page = $.CGBitmapContextCreate($(), w, h, 8, 0, space, 5);
    $.CGContextSetRGBFillColor(page, 1, 1, 1, 1); $.CGContextFillRect(page, all);          // see-through areas become white
    $.CGContextSetInterpolationQuality(page, 3); $.CGContextDrawImage(page, all, picture);
    const out = $.CGImageDestinationCreateWithURL($.NSURL.fileURLWithPath(argv[i]), $('public.jpeg'), 1, $());
    $.CGImageDestinationAddImage(out, $.CGBitmapContextCreateImage(page), $({ kCGImageDestinationLossyCompressionQuality: Number(argv[i + 2]) }));
    if (!$.CGImageDestinationFinalize(out)) throw new Error('the copy could not be written');
    made.push(`${w}x${h}`);
  }
  return made.join(' ');
}
