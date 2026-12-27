import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import EducationalContent from '../models/EducationalContent.js';

/**
 * contentFiles.js
 * Reads the ADIRA Learn articles in server/content and saves them to the database.
 * The file format is described in server/content/README.md.
 */

const parseArticle = (slug, text) => {
  const [, head, body] = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  if (!head) throw new Error('the details between the --- lines are missing');

  const details = Object.fromEntries(head.split('\n').map((line) => {
    const at = line.indexOf(':');
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  }));
  const { title, type, category, summary, tags = '', published, reviewedBy, reviewedOn } = details;

  if (!['true', 'false'].includes(published)) throw new Error('published must be true or false');
  const isPublished = published === 'true';
  if (isPublished && !(reviewedBy && /^\d{4}-\d{2}-\d{2}$/.test(reviewedOn))) {
    throw new Error('add reviewedBy and reviewedOn (YYYY-MM-DD) before publishing');
  }

  return {
    slug, title, type, category, summary, isPublished,
    tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    body: body.trim() + (isPublished ? `\n\n*Reviewed by ${reviewedBy} on ${reviewedOn}.*` : ''),
  };
};

/** Reads and checks every article. Throws one error that lists all problems. */
export const readArticles = async (folder) => {
  const files = (await fs.readdir(folder)).filter((name) => name.endsWith('.md') && name !== 'README.md').sort();
  const articles = [];
  const problems = [];

  for (const file of files) {
    try {
      const article = parseArticle(path.basename(file, '.md'), await fs.readFile(path.join(folder, file), 'utf8'));
      await new EducationalContent({ ...article, authorId: new mongoose.Types.ObjectId() }).validate();
      articles.push(article);
    } catch (error) {
      problems.push(`${file}: ${error.message}`);
    }
  }

  if (problems.length > 0) throw new Error(`Fix these files first:\n${problems.join('\n')}`);
  return articles;
};

/** Creates or updates each article by its slug. Views, votes and the first publish date are kept. */
export const saveArticles = async (articles, authorId) => {
  for (const article of articles) {
    const document = await EducationalContent.findOne({ slug: article.slug }) ?? new EducationalContent({ authorId });
    await document.set(article).save();
  }
};
