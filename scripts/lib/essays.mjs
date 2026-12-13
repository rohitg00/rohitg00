const feed = 'https://rohitghumare.com/feed.xml';
const essayUrl = /^https:\/\/rohitghumare\.com\/blog\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
const entities = { amp: '&', apos: "'", quot: '"', lt: '<', gt: '>' };

function decodeTitle(title) {
  return title.replace(/&(amp|apos|quot|lt|gt|#\d+|#x[\da-fA-F]+);/g, (_, key) => {
    if (key in entities) return entities[key];
    const code = key.startsWith('#x') ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

function newestEssays(items) {
  if (!Array.isArray(items)) return [];
  const valid = items.filter(Boolean).filter(({ title, url, date }) =>
    typeof title === 'string' && title.trim() && !/[<>\p{C}\p{Zl}\p{Zp}]/u.test(title)
    && typeof url === 'string' && essayUrl.test(url)
    && typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().startsWith(date));
  valid.sort((a, b) => b.date.localeCompare(a.date));
  const essays = [];
  for (const { title, url, date } of valid) {
    if (!essays.some(essay => essay.url === url)) essays.push({ title: title.trim(), url, date });
    if (essays.length === 3) break;
  }
  return essays;
}

export async function refreshEssays(previous = [], fetcher = fetch) {
  try {
    const response = await fetcher(feed, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
    if (!response.ok) throw new Error('Feed unavailable');
    const channel = (await response.text()).match(/<channel>([\s\S]*?)<\/channel>/)?.[1];
    if (!channel) throw new Error('Missing RSS channel');
    const essays = newestEssays(Array.from(channel.matchAll(/<item>([\s\S]*?)<\/item>/g), ([, item]) => ({
      title: decodeTitle(item.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
      url: item.match(/<link>([^<]*)<\/link>/)?.[1],
      date: item.match(/<pubDate>([^<]*)<\/pubDate>/)?.[1],
    })));
    if (essays.length) return essays;
  } catch {
    // A blog outage should not block the GitHub refresh.
  }
  console.warn('No valid essays from the blog feed. Keeping the previous links.');
  return newestEssays(previous);
}
