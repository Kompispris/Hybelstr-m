declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    RELEASE_UPLOAD_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
