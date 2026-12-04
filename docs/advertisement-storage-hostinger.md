# Restore missing ads and keep future uploads

## What was confirmed

The public advertising API still lists these ads, but their image URLs return
404. No ad records need to be deleted or recreated:

| Advertisement | Existing missing file |
| --- | --- |
| OneKonnex | `ad-1796008597289-606085799.png` |
| Maxwell Automotive | `ad-1796008070641-11635542.png` |
| Coghiel & Associates | `ad-1796007585983-362063016.png` |

Neither the workspace nor the alternate published site had the originals.
The user subsequently supplied all three originals. Optimized copies (about
340 KB combined) are bundled under `client/public/advertisements`, with exact
recovery mappings for the three missing URLs above. Deployment restores these
three image URLs without changing the live database, page targeting, links or
schedules. Real uploaded files take priority over the recovery copies.

Do not substitute unrelated images, redirect missing media to HTML, or restore
an old database over the current database.

## Hostinger/Dokploy administrator setup

1. **Back up current files and the live database first.** In the current
   application terminal, locate `client/public/uploads` relative to `pwd`.
   Preserve its contents before changing any mounts. The application changes
   here do not migrate or delete existing uploads.
2. In this application's **Advanced → Mounts** configuration
   (the exact label varies with Dokploy version), configure a persistent named
   volume or durable host-directory bind mount. Use a dedicated container path
   such as `/data/quoteus-ad-media`. If using a host-directory mount, keep its
   source outside the release/build directory. Ensure the container process
   has read/write access. Back up this volume independently.
3. Set the non-secret application environment variable in Dokploy:
   `AD_MEDIA_STORAGE_DIR=/data/quoteus-ad-media`. It must match the mounted
   container path. Setting the variable **without creating persistent storage
   does not make files durable**.
4. Deploy the reviewed source update. It writes new ads to that folder, while
   keeping public URLs under `/uploads/`. Existing files in
   `client/public/uploads` and the supplied MaplTours recovery remain readable.
   Production ad uploads return a clear 503 setup error if the variable is
   absent; public pages and existing ads keep working. Other upload types are
   not changed.

## Alternative recovery and future replacements

The bundled recovery restores the three exact URLs as soon as this source is
deployed. Restoring exact files from a host backup into the mounted folder,
retaining the filenames above, also works without ad-record edits.

To replace artwork in future, sign into Admin → Advertisements,
edit each matching ad, upload its original image, preview it and **Save**.
Preserve its destination, page targeting, status and dates. This creates a new
media URL for that ad; it does not automatically change historical URLs.

The application never copies a private document folder into public ad storage.
Only supported flat `ad-*` image/video filenames are served from the new folder.

## Verify before considering this fixed

- Check each restored image URL returns 200 with an image content type.
  The supplied recovery copies return `image/webp` even though the legacy URLs
  end in `.png`; browsers use the actual image content and Content-Type.
- Confirm artwork on Home, Auto and Business matches the intended ads.
- Make a normal application redeployment and check those same URLs again.
- Run `npx tsx script/audit-public-links.ts https://quoteus.ca /tmp/quoteus-links.json`.
- If restoring via re-upload, confirm the saved ad's new URL rather than
  expecting its old missing filename to start working.

Neither a successful workspace build nor a GitHub push proves the Hostinger
volume exists. Exact live revision and storage persistence need confirmation
on the Hostinger application.

## Upload and display checks

- New uploads are checked for size, recognizable image/video header bytes and
  readability, then flushed to disk before a success response. These basic
  checks are not a full media decoder or malware scan.
- The admin editor independently checks the returned media URL with an uncached
  HEAD request before replacing its current image. It only reports verified
  upload success after that check; the administrator must still Save the ad.
- A failed new upload does not delete the previous artwork or change the saved
  advertisement. Only that failed new temporary file is discarded.
- Visitors do not receive technical ad-loading messages. If individual artwork
  cannot load, the actual advertiser's name and existing link remain available,
  rather than showing an unrelated QuoteUs advertisement or a broken-image icon.
  Updated image URLs reset the tile's previous load-failure state.
- Real upload and storage failures remain visible to administrators. Hiding
  those failures would falsely suggest that the artwork had been saved safely.
