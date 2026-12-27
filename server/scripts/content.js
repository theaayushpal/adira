import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import connectDB, { closeDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import { readArticles, saveArticles } from '../src/utils/contentFiles.js';

/**
 * Checks the articles in server/content. Nothing is saved without --save.
 * Usage: npm run content -- [--save --author=<email>]
 */
try {
  const { values } = parseArgs({ options: { save: { type: 'boolean' }, author: { type: 'string' } } });
  const articles = await readArticles(fileURLToPath(new URL('../content', import.meta.url)));
  for (const { slug, isPublished } of articles) console.log(`${isPublished ? 'published' : 'draft    '}  ${slug}`);

  if (values.save) {
    if (!values.author) throw new Error('Add --author=<email> of an existing ADIRA account');
    await connectDB();
    const author = await User.findOne({ email: values.author.toLowerCase() }).select('_id');
    if (!author) throw new Error('No ADIRA account uses that author email');
    await saveArticles(articles, author._id);
    console.log(`Saved ${articles.length} articles.`);
  } else {
    console.log('All files are valid. Nothing was saved.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await closeDB();
}
