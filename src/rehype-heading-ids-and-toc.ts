import type {Element, Root} from 'hast';
import {h} from 'hastscript';
import type {Heading} from './dendro-types.js';
import {slug} from './text.js';

/**
 * Rehype plugin that assigns stable heading IDs and fills the sidebar table of contents.
 * This demonstrates where AST transformations fit after the initial HAST tree is built.
 */
export function rehypeHeadingIdsAndToc() {
  return (tree: Root): void => {
    const headings: Heading[] = [];
    const used = new Map<string, number>();

    visit(tree, (node) => {
      if (!isElement(node)) return;
      if (!/^h[2-3]$/.test(node.tagName)) return;

      const text = textContent(node);
      const base = slug(text);
      const count = used.get(base) ?? 0;
      used.set(base, count + 1);
      const id = count === 0 ? base : `${base}-${count + 1}`;

      node.properties ??= {};
      node.properties.id = id;
      headings.push({id, text, rank: Number(node.tagName.slice(1))});
    });

    visit(tree, (node) => {
      if (!isElement(node)) return;
      if (!node.properties?.dataToc) return;

      node.children = [
        h('div.toc-title', 'Contents'),
        h('ol.toc-list', headings.map((heading) => h('li', {className: [`rank-${heading.rank}`]}, [
          h('a', {href: `#${heading.id}`}, heading.text)
        ])))
      ];
    });
  };
}

function visit(node: Root | Element, callback: (node: Root | Element) => void): void {
  callback(node);

  for (const child of node.children ?? []) {
    if (child.type === 'element') {
      visit(child, callback);
    }
  }
}

function isElement(node: Root | Element): node is Element {
  return node.type === 'element';
}

function textContent(node: Root | Element): string {
  return (node.children ?? []).map((child) => {
    if (child.type === 'text') {
      return child.value;
    }

    if (child.type === 'element') {
      return textContent(child);
    }

    return '';
  }).join('');
}

