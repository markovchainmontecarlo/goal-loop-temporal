// The goal's independent check: `node --test test/*.test.js`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slugify } from '../src/slugify.js';

test('lowercases words and joins them with hyphens', () => assert.equal(slugify('Hello World'), 'hello-world'));
test('drops punctuation', () => assert.equal(slugify('Goals, Loops & Temporal!'), 'goals-loops-temporal'));
test('collapses and trims separators', () => assert.equal(slugify('  many   spaces -- here '), 'many-spaces-here'));
test('strips accents', () => assert.equal(slugify('Crème Brûlée'), 'creme-brulee'));
