# The site's files on Cloudflare

Vercel bills for every request. About 60% of them were for files that never
change: code, styles, fonts and the pictures in `public/`. Production releases
put those on Cloudflare at `https://static.passionseed.org`, where
[they are free](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).
Pages, APIs and uploaded photos (`cdn.passionseed.org`) are not part of this.

## How a release works

`ops/csii-web/vercel-release.sh <sha>` does all of it:

1. Vercel builds the release without making it live. `STATIC_HOST` points the
   build at Cloudflare, and the build packs its own browser files into one download.
2. `publish.sh` puts those files, the previous release's files and the pictures
   from `public/` on Cloudflare. `check.sh` opens every file of the new release.
3. Only if they all open does the new release go live.

A file that isn't there (say, from an older release a tab still has open) is
fetched from the site by `worker.js`. Only those requests count toward
Cloudflare's free 100,000 a day.

Staging and PR previews leave `STATIC_HOST` empty and serve everything
themselves, so a problem with Cloudflare can't show up there.

## If Cloudflare has a problem

- `vercel rollback <the last good deployment>` is fastest if that deployment
  was made without Cloudflare.
- Otherwise `ops/csii-web/vercel-release.sh --without-cloudflare <sha>` builds
  and releases a version that serves every file from Vercel.

## Using it in code

Next.js handles code, styles, fonts and pictures named in CSS. For a picture in
a component, write `staticFile("/shift/banners/shift-3.webp")`
(`lib/media/static-file.ts`). Don't use it for share images, or for a picture
drawn to a canvas and read back.

To replace a picture sooner than a day, give the new file a new name.
