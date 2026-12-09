const { injecterOpenGraph } = require('../../src/web/openGraph');

const HTML = `<head>
<!--og:debut-->
<title>Neutre</title>
<meta property="og:title" content="Neutre" />
<!--og:fin-->
</head>`;

test("échappe ' \" < > & dans toutes les valeurs", () => {
  const html = injecterOpenGraph(HTML, {
    titre: `a'b"c<d>e&f`, description: `<x>`, image: 'https://x.test/a.png?a=1&b=2', url: 'https://x.test/b/"y"',
  });
  expect(html).toContain('a&#39;b&quot;c&lt;d&gt;e&amp;f');
  expect(html).toContain('<title>a&#39;b&quot;c&lt;d&gt;e&amp;f</title>');
  expect(html).toContain('content="&lt;x&gt;"');
  expect(html).toContain('a=1&amp;b=2');
  expect(html).toContain('https://x.test/b/&quot;y&quot;');
  expect(html).not.toContain('Neutre');
});

test('ignore une image non http(s)', () => {
  const html = injecterOpenGraph(HTML, { titre: 'T', description: 'D', image: 'javascript:alert(1)', url: 'https://x.test/' });
  expect(html).not.toContain('javascript');
  expect(html).not.toContain('og:image');
});

test('garde les images http(s)', () => {
  const html = injecterOpenGraph(HTML, { titre: 'T', description: 'D', image: 'http://x.test/i.png', url: 'https://x.test/' });
  expect(html).toContain('property="og:image" content="http://x.test/i.png"');
});

test('html sans délimiteurs : inchangé', () => {
  expect(injecterOpenGraph('<head></head>', { titre: 'T', description: 'D', url: 'u' })).toBe('<head></head>');
});
