import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import type {Root} from 'hast';
import rehypeFormat from 'rehype-format';
import rehypeStringify from 'rehype-stringify';
import {unified} from 'unified';
import {analyzeTypes} from './analyze.js';
import {assertGeneratedOutput} from './assertions.js';
import type {DendroType} from './dendro-types.js';
import {rehypeHeadingIdsAndToc} from './rehype-heading-ids-and-toc.js';
import {buildDocument} from './render.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataPath = path.join(rootDir, 'data', 'pitstop.analyzed.json');
const outputPath = path.join(rootDir, 'dist', 'pitstop.generated.html');
const stylesPath = path.join(rootDir, 'src', 'styles.css');

const source = await fs.readFile(dataPath, 'utf8');
const types = JSON.parse(source) as DendroType[];
const stylesheet = await fs.readFile(stylesPath, 'utf8');
const analysis = analyzeTypes(types);

const document = buildDocument(analysis, stylesheet);
const processor = unified()
  .use(rehypeHeadingIdsAndToc)
  .use(rehypeFormat)
  .use(rehypeStringify);

const transformed = await processor.run(document) as Root;
const html = processor.stringify(transformed);

await fs.mkdir(path.dirname(outputPath), {recursive: true});
await fs.writeFile(outputPath, html);

if (process.argv.includes('--check')) {
  assertGeneratedOutput(html);
}

console.log(`Generated ${path.relative(rootDir, outputPath)}`);
console.log(`- ${analysis.types.length} analyzed types`);
console.log(`- ${analysis.commandSummaries.length} command groups`);
console.log(`- ${analysis.eventSummaries.length} event groups`);
console.log(`- ${analysis.aggregates.length} aggregate roots`);
