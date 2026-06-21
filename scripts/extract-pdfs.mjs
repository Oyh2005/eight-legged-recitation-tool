import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const pdfDir = path.join(root, 'pdfs');
const dataDir = path.join(root, 'data');
const chaptersDir = path.join(dataDir, 'chapters');

globalThis.DOMMatrix ??= class DOMMatrix {};
globalThis.ImageData ??= class ImageData {};
globalThis.Path2D ??= class Path2D {};

const knownChapterIds = new Map([
  ['操作系统', 'os'],
  ['计算机网络', 'network'],
  ['C++', 'cpp'],
  ['Linux', 'linux'],
  ['MySQL', 'mysql'],
]);

function cleanChapterTitle(fileName) {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/\s*\(\d+\)\s*$/g, '')
    .replace(/\s*[_-]\s*面试刷题\s*mianshiya\.com$/i, '')
    .replace(/面试题速记通关版.*$/i, '')
    .trim();
}

function slugify(title) {
  if (knownChapterIds.has(title)) return knownChapterIds.get(title);

  const ascii = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (ascii) return ascii;

  let hash = 0;
  for (const char of title) {
    hash = ((hash << 5) - hash + char.codePointAt(0)) >>> 0;
  }
  return `chapter-${hash.toString(36)}`;
}

function cleanText(text) {
  const noisyLine = /(面试题速记通关版|本资源来|推荐更多免费|1\s*对\s*1\s*模拟|随时随地提升|^--\s*\d+\s*of\s*\d+\s*--$)/i;
  return text
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/面试刷题\s*mianshiya\.com/gi, '')
    .replace(/面试鸭/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !noisyLine.test(line))
    .join('\n')
    .trim();
}

function looksLikeQuestion(line) {
  const text = line.trim();
  if (text.length < 4 || text.length > 90) return false;
  if (/^--\s*\d+\s*of\s*\d+\s*--$/.test(text)) return false;
  if (/^\d{1,3}[)）]\s*/.test(text)) return false;
  if (/[？?]$/.test(text)) return true;
  if (/^(什么是|什么叫|什么叫做|说下|说说|请说|介绍|解释|简述|谈谈|如何|怎么|怎样|为什么|有哪些|列举|了解|描述)/.test(text)) {
    return true;
  }
  return [
    /^第\s*\d+\s*[题问]/,
    /^\d{1,3}\s*[.、]\s*\S+/,
    /^Q\d{0,3}\s*[：:.、]/i,
    /^(问|题目)\s*[：:]/,
    /(是什么|什么是|有哪些|区别|原理|如何|怎么|为什么|说说|介绍|了解|解释|场景|作用|流程|机制|分类|优缺点|注意事项|实现|过程|问题|方法|命令|关键字|索引|事务|锁|协议|进程|线程|内存|网络)\s*[？?]?$/
  ].some((pattern) => pattern.test(text));
}

function normalizeCardText(lines) {
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function splitByQuestions(text) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const cards = [];
  let current = [];

  for (const line of lines) {
    if (looksLikeQuestion(line) && current.length) {
      cards.push(normalizeCardText(current));
      current = [line];
    } else {
      current.push(line);
    }
  }

  if (current.length) cards.push(normalizeCardText(current));
  return cards.filter((card) => card.length >= 40);
}

function splitByParagraphs(text) {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((part) => part.replace(/\n/g, ' ').trim())
    .filter((part) => part.length >= 50);

  const cards = [];
  let bucket = '';

  for (const paragraph of paragraphs) {
    const next = bucket ? `${bucket}\n\n${paragraph}` : paragraph;
    if (next.length > 900 && bucket) {
      cards.push(bucket);
      bucket = paragraph;
    } else {
      bucket = next;
    }
  }

  if (bucket) cards.push(bucket);
  return cards;
}

function toCard(raw, index, chapterId, title) {
  const [firstLine, ...rest] = raw.split('\n').map((line) => line.trim()).filter(Boolean);
  const question = looksLikeQuestion(firstLine)
    ? firstLine.replace(/^第\s*\d+\s*[题问]\s*[：:、.]?\s*/, '').replace(/^\d{1,3}\s*[.、]\s*/, '')
    : `${title}背诵卡 ${index + 1}`;

  return {
    id: `${chapterId}-${index + 1}`,
    title: question || `${title}背诵卡 ${index + 1}`,
    body: looksLikeQuestion(firstLine) ? rest.join('\n').trim() || firstLine : raw.trim(),
  };
}

async function extractPdf(fileName) {
  const { PDFParse } = await import('pdf-parse');
  PDFParse.setWorker(pathToFileURL(path.join(root, 'node_modules', 'pdf-parse', 'dist', 'pdf-parse', 'esm', 'pdf.worker.mjs')).href);

  const sourcePath = path.join(pdfDir, fileName);
  const title = cleanChapterTitle(fileName);
  const id = slugify(title);
  const parser = new PDFParse({ data: await readFile(sourcePath) });

  try {
    const result = await parser.getText();
    const text = cleanText(result.text);
    const questionCards = splitByQuestions(text);
    const rawCards = questionCards.length >= 8 ? questionCards : splitByParagraphs(text);
    const cards = rawCards.map((raw, index) => toCard(raw, index, id, title));

    return {
      id,
      title,
      source: fileName,
      count: cards.length,
      cards,
    };
  } finally {
    await parser.destroy();
  }
}

function buildChapterReport(chapter) {
  const lengths = chapter.cards.map((card) => (card.body || '').length);
  const titleLengths = chapter.cards.map((card) => (card.title || '').length);
  const longestCards = [...chapter.cards]
    .sort((a, b) => (b.body || '').length - (a.body || '').length)
    .slice(0, 5)
    .map((card) => ({
      id: card.id,
      title: card.title,
      bodyLength: (card.body || '').length,
    }));
  const emptyAnswers = chapter.cards
    .filter((card) => !(card.body || '').trim())
    .map((card) => ({ id: card.id, title: card.title }));
  const veryLongAnswers = chapter.cards
    .filter((card) => (card.body || '').length >= 2500)
    .map((card) => ({ id: card.id, title: card.title, bodyLength: (card.body || '').length }));
  const suspiciousTitles = chapter.cards
    .filter((card) => (card.title || '').length < 4 || (card.title || '').length > 90)
    .map((card) => ({ id: card.id, title: card.title, titleLength: (card.title || '').length }));

  return {
    id: chapter.id,
    title: chapter.title,
    source: chapter.source,
    count: chapter.count,
    bodyLength: {
      min: lengths.length ? Math.min(...lengths) : 0,
      max: lengths.length ? Math.max(...lengths) : 0,
      average: lengths.length ? Math.round(lengths.reduce((sum, length) => sum + length, 0) / lengths.length) : 0,
    },
    titleLength: {
      min: titleLengths.length ? Math.min(...titleLengths) : 0,
      max: titleLengths.length ? Math.max(...titleLengths) : 0,
    },
    issues: {
      emptyAnswers,
      veryLongAnswers,
      suspiciousTitles,
    },
    longestCards,
  };
}

async function replaceGeneratedFiles({
  manifest,
  report,
  tempChaptersDir,
  backupChaptersDir,
  tempManifestFile,
  tempReportFile,
}) {
  const manifestFile = path.join(dataDir, 'manifest.json');
  const reportFile = path.join(dataDir, 'extract-report.json');
  let hasBackup = false;
  let promotedNewChapters = false;

  await writeFile(tempManifestFile, JSON.stringify(manifest, null, 2), 'utf8');
  await writeFile(tempReportFile, JSON.stringify(report, null, 2), 'utf8');
  await rm(backupChaptersDir, { recursive: true, force: true });

  try {
    try {
      await rename(chaptersDir, backupChaptersDir);
      hasBackup = true;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    await rename(tempChaptersDir, chaptersDir);
    promotedNewChapters = true;
    await rename(tempManifestFile, manifestFile);
    await rename(tempReportFile, reportFile);

    if (hasBackup) {
      await rm(backupChaptersDir, { recursive: true, force: true });
    }
  } catch (error) {
    if (promotedNewChapters) {
      await rm(chaptersDir, { recursive: true, force: true }).catch(() => {});
    }
    if (hasBackup) {
      await rename(backupChaptersDir, chaptersDir).catch(() => {});
    }
    throw error;
  } finally {
    await rm(tempChaptersDir, { recursive: true, force: true }).catch(() => {});
    await rm(tempManifestFile, { force: true }).catch(() => {});
    await rm(tempReportFile, { force: true }).catch(() => {});
    await rm(backupChaptersDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function main() {
  const pdfFiles = (await readdir(pdfDir))
    .filter((fileName) => fileName.toLowerCase().endsWith('.pdf'))
    .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));

  if (!pdfFiles.length) throw new Error('pdfs 目录没有找到 PDF 文件。');

  await mkdir(dataDir, { recursive: true });
  const runId = `${process.pid}-${Date.now()}`;
  const tempChaptersDir = path.join(dataDir, `.chapters-tmp-${runId}`);
  const backupChaptersDir = path.join(dataDir, `.chapters-backup-${runId}`);
  const tempManifestFile = path.join(dataDir, `.manifest-${runId}.json`);
  const tempReportFile = path.join(dataDir, `.extract-report-${runId}.json`);
  await rm(tempChaptersDir, { recursive: true, force: true });
  await mkdir(tempChaptersDir, { recursive: true });

  const manifest = {
    generatedAt: new Date().toISOString(),
    totalCards: 0,
    chapters: [],
  };
  const report = {
    generatedAt: manifest.generatedAt,
    sourceDir: 'pdfs',
    totalCards: 0,
    chapters: [],
    summary: {
      emptyAnswers: 0,
      veryLongAnswers: 0,
      suspiciousTitles: 0,
    },
  };

  try {
    for (const fileName of pdfFiles) {
      console.log(`Extracting ${fileName}`);
      const chapter = await extractPdf(fileName);
      const file = `chapters/${chapter.id}.json`;
      const chapterReport = buildChapterReport(chapter);

      await writeFile(path.join(tempChaptersDir, `${chapter.id}.json`), JSON.stringify(chapter, null, 2), 'utf8');
      manifest.chapters.push({
        id: chapter.id,
        title: chapter.title,
        source: chapter.source,
        file,
        count: chapter.count,
      });
      manifest.totalCards += chapter.count;
      report.totalCards += chapter.count;
      report.summary.emptyAnswers += chapterReport.issues.emptyAnswers.length;
      report.summary.veryLongAnswers += chapterReport.issues.veryLongAnswers.length;
      report.summary.suspiciousTitles += chapterReport.issues.suspiciousTitles.length;
      report.chapters.push(chapterReport);
    }

    await replaceGeneratedFiles({
      manifest,
      report,
      tempChaptersDir,
      backupChaptersDir,
      tempManifestFile,
      tempReportFile,
    });
  } catch (error) {
    await rm(tempChaptersDir, { recursive: true, force: true }).catch(() => {});
    await rm(tempManifestFile, { force: true }).catch(() => {});
    await rm(tempReportFile, { force: true }).catch(() => {});
    throw error;
  }

  console.log(`Wrote ${manifest.totalCards} cards in ${manifest.chapters.length} chapters.`);
  console.log(`Wrote data/extract-report.json`);
  for (const chapter of manifest.chapters) {
    console.log(`${chapter.title}: ${chapter.count} cards`);
  }
  if (report.summary.emptyAnswers || report.summary.veryLongAnswers || report.summary.suspiciousTitles) {
    console.log(
      `Report warnings: empty=${report.summary.emptyAnswers}, long=${report.summary.veryLongAnswers}, title=${report.summary.suspiciousTitles}`
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
