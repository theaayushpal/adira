/**
 * Render tells the app its own address. When the server also shows the website, that is
 * the only address there is, so it need not be typed in again. Values set by hand win.
 */
const address = process.env.SERVE_CLIENT === 'true' && process.env.RENDER_EXTERNAL_URL;
if (address) {
  process.env.CLIENT_ORIGIN ||= address;
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    process.env.GOOGLE_CALLBACK_URL ||= `${address}/api/v1/auth/google/callback`;
  }
}
