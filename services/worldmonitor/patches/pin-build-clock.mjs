// Preload for upstream's snapshot-gated build steps (node --import): the SEO
// corpus/sitemap and the pro page prerender (GitHub-stars snapshot, max 45 days).
//
// Upstream's build-crawlable-corpus.mjs refuses to run when the newest
// committed docs/snapshots/crawlable-live-pulse-<date>.json is more than 10
// days old. The snapshot is frozen at release time, so a pinned release stops
// building 10 days after its snapshot date. This preload pins Date.now() to
// the snapshot day (noon UTC) so the build produces exactly the pages upstream
// would have built when the release was cut. new Date(...) with arguments and
// all other time APIs are untouched; only the "current time" reads change.
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

// npm scripts may run from a subdirectory (build:pro runs in pro-test/), so
// walk up from the working directory to the repo's docs/snapshots.
function findSnapshotDir(start) {
  for (let dir = start; ; dir = dirname(dir)) {
    const candidate = join(dir, 'docs', 'snapshots');
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) throw new Error(`pin-build-clock: no docs/snapshots above ${start}`);
  }
}
const SNAPSHOT_DIR = findSnapshotDir(process.cwd());
const SNAPSHOT_RE = /^crawlable-live-pulse-(\d{4}-\d{2}-\d{2})\.json$/;

const dates = readdirSync(SNAPSHOT_DIR)
  .map((name) => name.match(SNAPSHOT_RE))
  .filter(Boolean)
  .map((m) => m[1])
  .sort();
if (dates.length === 0) {
  throw new Error(`pin-build-clock: no crawlable-live-pulse snapshot in ${SNAPSHOT_DIR}`);
}
const pinnedMs = Date.parse(`${dates[dates.length - 1]}T12:00:00Z`);
if (!Number.isFinite(pinnedMs)) throw new Error('pin-build-clock: bad snapshot date');

const RealDate = Date;
class PinnedDate extends RealDate {
  constructor(...args) {
    super(...(args.length === 0 ? [pinnedMs] : args));
  }
  static now() {
    return pinnedMs;
  }
}
globalThis.Date = PinnedDate;
process.stderr.write(`pin-build-clock: build clock pinned to ${new RealDate(pinnedMs).toISOString()}\n`);
