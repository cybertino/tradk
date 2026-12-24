# Assets

The shop's files: images of products, videos, manuals. `@tradk/assets` checks and
stores them, and the core has a row for each in `assets`, which products and others
refer to.

```ts
// src/server/assets.ts
export const assets = createAssets({
  storage: useLocalDirectory({ path: './uploads' }),
});

// src/server/tradk.ts: the worker deletes the files that aren't used anymore
createTradk({
  ...,
  jobs: { ...assets.jobs },
  on: { assetDeleted: assets.onDeleted },
});
```

## What can be uploaded

By default `commonTypes`, up to 100 MB each:

- `imageTypes`: JPEG, PNG, WebP, AVIF, GIF
- `videoTypes`: MP4, WebM, MOV
- `documentTypes`: PDF, Word, Excel and PowerPoint (`docx`, `xlsx`, `pptx`),
  OpenDocument (`odt`, `ods`, `odp`), TXT, CSV

The app can set its own:

```ts
createAssets({
  storage,
  maxSize: 20 * MB,
  types: [
    ...imageTypes,
    { ...assetTypes.mp4, maxSize: 500 * MB },
    { contentType: 'model/gltf-binary', extensions: ['glb'] },
  ],
});
```

A file's type is told by its extension, and its content has to start as that type
does: what the browser says about it isn't used. So a page can't be uploaded as
`photo.png`. It isn't a virus scan, and a document isn't opened to see what's in it.

Types without `inline` are only downloaded. Keep it so for those that can have
scripts, e.g. SVG and HTML: shown on the shop's address, they could act for whoever
opens them. They aren't among the common types, and neither are Office's old formats
and those with macros.

## Uploading and serving

The app has the endpoints, as for everything else:

```ts
// POST /api/admin/uploads, only for the staff
const { id, url } = await assets.upload({
  content: request.body,
  filename,
  save: (file) => tradk.run(() => tradk.actions.createAsset(file)),
});

// GET /uploads/<key>
export const GET = (request: Request) => assets.respond(request);
```

`upload()` never has the whole file in memory. It fails with an `ActionError`:
`ASSET_TYPE_NOT_ALLOWED`, `ASSET_CONTENT_INVALID` or `ASSET_TOO_LARGE`. `respond()`
gives parts of a file too, which players need to rewind a video. Anyone who has the
address can get the file, so don't upload what's private.

The database has a file's storage and key, not its URL, which `assets.url(asset)`
gives. `createAsset({ url })` adds a file that's somewhere else: only its row is
ever deleted.

## Smaller images

```ts
createAssets({
  storage,
  images: {
    resizer: useSharp(), // @tradk/assets-sharp
    sizes: {
      thumbnail: { width: 320, height: 320, crop: true },
      large: { width: 1600 },
    },
  },
});

assets.url(asset); // the file as it was uploaded
assets.url(asset, 'thumbnail'); // a WebP
```

A version is made when a browser first asks for it, and stored next to the original.
Only the sizes that the app has can be asked for. If a size changes, its URLs do too, and
the new versions are made in the same way. All of them are deleted with the original.

Images are never made larger, and photos are turned the way they were taken. Versions
don't have what cameras add, e.g. where a photo was taken, but the original does.

`url()` gives the original's URL for files without versions: GIFs, which are mostly
animated, those that aren't images, and those that are somewhere else. If an image turns
out to be broken, the browser is sent to the original.

URLs of versions always lead to the app, as only it can make them. If the storage has a
public address, the browser is sent there, and remembers it.

## When they're deleted

Several products can have the same file. It's deleted when nothing refers to it:

- a day after it was uploaded, e.g. if the product wasn't saved
- when the last product that has it is deleted, or the image is removed

The database's foreign keys tell if something refers to it, so tables of plugins and
the app count too, if they refer to `Assets`. They call `releaseAssets(ids)` after they
remove such a row. It needs the worker. Unused files are looked for when a file is
added or released, as there's no schedule.

If the process dies between storing a file and saving its row, the file stays.

## In Amazon S3

```ts
// @tradk/assets-s3
createAssets({
  storage: useS3({ bucket: 'my-shop', region: 'ap-southeast-2' }),
});
```

The rest are the options of the AWS client, which finds the credentials itself: in the
environment, `~/.aws`, or the server's role. It has to be allowed `s3:PutObject`,
`s3:GetObject`, `s3:DeleteObject` and `s3:AbortMultipartUpload` for the bucket's files,
and `s3:ListBucket` for the bucket: without that, S3 says "forbidden" for a file that
isn't there. For a service that works as S3 does (Cloudflare R2, MinIO), set `endpoint`,
and `forcePathStyle: true` if it has no domain for each bucket.

- **Serving**: the bucket can be private, and the app's server gives the files, as from
  the directory. With `publicUrl`, e.g. of CloudFront in front of the bucket, browsers
  get them from there.
- **Uploading** goes through the app's server, in parts of 5 MB, which aren't kept in
  memory. If one fails, S3 deletes the parts there are. After a crash they stay, unseen
  but paid for: add a lifecycle rule to the bucket that aborts incomplete uploads.
- A second bucket needs another `name`, as each file's row has it.

## Other storages

A storage is an `AssetStorage`: `write`, `size`, `read` (also a part), `list`,
`delete`, and a `url` if browsers can get files from it directly. The local directory is for one
server, or several that share it.

Each file's row has the name of its storage, so one can change without moving the
files. The older ones are still found:

```ts
createAssets({
  storage: useS3({ ... }),
  olderStorages: [useLocalDirectory({ path: './uploads' })],
});
```
