---
name: Merge dependency policy
description: Safe dependency reconciliation when clean installations reveal security-blocked transitive packages.
---

Keep post-merge setup limited to dependency installation, checks and builds;
do not add automatic database schema pushes.

**Why:** Workspace merges are not authorization to change the independently
hosted site's data model or overwrite live records. Schema changes need separate
review and a host-specific deployment plan.

**How to apply:** Fail setup explicitly if a required migration is missing rather
than forcing a schema synchronization.

Security-blocked transitive dependencies can be pinned by a parent package even
when updating the blocked leaf seems successful.

**Why:** Clean installation exposed old XML parser versions held by multiple
AWS SDK branches, including a branch brought in through email type definitions.
Updating the leaf alone left another blocked pinned copy in the graph.

**How to apply:** Trace every parent of the blocked version in the lockfile;
refresh compatible owning branches and verify a clean installation. Do not
bypass the package firewall, rely on a cached vulnerable copy, or assume a
direct framework major upgrade is necessary.

Keep committed dependency download URLs portable to Hostinger.

**Why:** Dependency updates inside Replit can write internal registry addresses
into the lockfile. Installs then succeed in Replit but cannot fetch those
addresses on Hostinger. A generic npm "Exit handler never called" error can
accompany download failures; do not assume an npm version upgrade is the fix.

**How to apply:** After dependency updates, inspect resolved download hosts.
Use canonical public URLs for the same approved versions and preserve integrity
hashes. Leave Replit's configured package-security registry intact for local
installation and never use URL normalization to bypass a blocked package.

Treat remote build and startup hooks as untrusted until their changes are inspected.

**Why:** A remote history rewrite introduced obfuscated executable additions into
ordinary startup and CSS configuration files. Running a routine build before
review could have executed them with the host's environment available.

**How to apply:** Inspect changes to scripts, lifecycle hooks and build config
before running installs or builds after a remote merge. Preserve legitimate host
configuration, obtain approval for suspicious-code removal, and do not claim that
cleaning source proves previously used credentials were unaffected.

Validate dependency-changing merges against a clean lockfile installation, not
only the existing workspace dependencies.

**Why:** A type check passed with cached dependencies but failed after a clean
merge setup exposed stricter form-library types. The source alone had not
changed enough to explain the failure.

**How to apply:** Run the configured post-merge setup after reconciling a changed
lockfile. Correct the affected type contracts rather than suppressing the check
or loosening runtime validation.

Check third-party deployment builds using only Git-tracked files, not the full
workspace.

**Why:** Local production builds succeeded because uploaded branding images were
present on disk, but the attachment directory was globally ignored by Git.
Hostinger's fresh checkout could not resolve those imports.

**How to apply:** Keep required application artwork in committed asset folders.
For asset-related deployment failures, build a staged or committed repository
snapshot without workspace-only attachments; a passing warm-workspace build
alone does not establish that the deployable source is complete.
