# Private clue images use authorized API delivery

Campaign Clue images live exclusively in private Cloudflare R2 buckets in development and production and are served through the API only after the clue's visibility is authorized. Each environment has a separate bucket and an API token limited to `Object Read & Write` for that bucket. The S3-compatible AWS SDK remains encapsulated inside the R2 adapter; application code and configuration use R2 terminology.

Uploads are decoded, validated, reoriented, stripped of metadata, and safely re-encoded before only the normalized image is stored. The asset record and its persistence state exist before upload, the Campaign Clue reference changes in a database transaction, and replaced objects are released only after commit. Failed or orphaned cleanup remains traceable and is retried at startup and periodically.

Public and presigned object URLs are rejected so access can be revoked immediately. Clients use the authenticated clue image route with private HTTP revalidation and stable ETags, allowing authorized repeat requests to receive `304 Not Modified` without caching image bytes in Redis. This accepts API bandwidth in exchange for strict authorization, while leaving metadata caching as a future optimization only if measurements justify it.
