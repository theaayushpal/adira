import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const BUILT_SITE = fileURLToPath(new URL('../../../client/dist', import.meta.url));

/**
 * Serves the built website from the API's own address, so the sign-in cookie works
 * with a single host. Everything outside /api gets the site; its own router shows the page.
 */
const serveWebsite = (folder = BUILT_SITE) => {
  const page = path.join(folder, 'index.html');
  if (!fs.existsSync(page)) throw new Error('SERVE_CLIENT is on, but the website is not built. Run "npm run build" in client first.');
  const files = express.static(folder);
  return (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || /^\/api(\/|$)/.test(req.path)) return next();
    return files(req, res, (error) => {
      if (error) return next(error);
      if (path.extname(req.path)) return next(); // a missing file is a 404, not the site
      return res.sendFile(page);
    });
  };
};

export default serveWebsite;
