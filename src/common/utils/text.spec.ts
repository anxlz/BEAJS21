import { escapeRegex, idText, slugify, uniqueSlug } from './text.js';

describe('slugify', () => {
  it('lowercases and joins words with dashes', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('removes accents', () => {
    expect(slugify('Café Déjà Vu')).toBe('cafe-deja-vu');
  });

  it('keeps arabic letters', () => {
    expect(slugify('هاتف ذكي')).toBe('هاتف-ذكي');
  });

  it('trims symbols from both ends', () => {
    expect(slugify('  --Hi!! There--  ')).toBe('hi-there');
  });

  it('returns empty text when nothing is left', () => {
    expect(slugify('***')).toBe('');
  });
});

describe('uniqueSlug', () => {
  it('keeps the base when it is free', async () => {
    expect(await uniqueSlug('nike', () => Promise.resolve(false))).toBe('nike');
  });

  it('adds the next free number', async () => {
    const taken = new Set(['nike', 'nike-2']);
    expect(await uniqueSlug('nike', (s) => Promise.resolve(taken.has(s)))).toBe(
      'nike-3',
    );
  });
});

describe('escapeRegex', () => {
  it('escapes special characters', () => {
    expect(escapeRegex('a.b*c(1)')).toBe('a\\.b\\*c\\(1\\)');
  });

  it('matches the text literally', () => {
    const regex = new RegExp(`^${escapeRegex('a.b')}$`);
    expect(regex.test('a.b')).toBe(true);
    expect(regex.test('axb')).toBe(false);
  });
});

describe('idText', () => {
  it('turns ids into text', () => {
    expect(idText('abc')).toBe('abc');
    expect(idText({ toString: () => 'obj-id' })).toBe('obj-id');
  });
});
