# Sites that block automated reading

Reddit, Indie Hackers and some review sites refuse the research agents' fetches. Reddit's API is closed to new apps without Reddit's approval, so no account or key is asked for. What's left:

1. **The research agents** search as usual and list, under **Not read** in their notes, up to 5 pages that would matter most (best first: a thread full of the problem, not a passing mention).
2. **If the founder's own browser is connected** (Claude in Chrome), the main session asks once per run: "<n> Reddit threads couldn't be read here. Read them in your browser? About 15k tokens, read-only." On a yes it reads at most 5, one at a time, then adds what they say to the notes, marked `(read in your browser)`. Read-only: no signing in, posting, voting or messaging. Use a new tab and close it after.
3. **Otherwise,** search snippets stand in, and the result says which sources were only partly read and lowers the confidence to match.

**Reading a page cheaply** (never the whole page: a Reddit thread as page text is 10–25k tokens):
- **Reddit:** run this in the thread's tab with the browser's JavaScript tool. It returns the post and its 15 top comments, about 2–3k tokens:
  ```js
  const u = location.href.split('?')[0].replace(/\/$/, '') + '.json?limit=40&sort=top';
  const [post, comments] = await (await fetch(u)).json();
  const p = post.data.children[0].data;
  const top = comments.data.children.filter((c) => c.kind === 't1').slice(0, 15)
    .map((c) => `- (${c.data.score}) ${c.data.body.replace(/\s+/g, ' ').slice(0, 400)}`);
  `${p.title} (r/${p.subreddit}, ${new Date(p.created_utc * 1000).toISOString().slice(0, 10)}, ${p.score} points)\n${(p.selftext || '').replace(/\s+/g, ' ').slice(0, 800)}\n${top.join('\n')}`;
  ```
- **Any other site:** the page-text tool with a cap of 6,000 characters.

Keep the quotes short, with the thread's address and date, like any other finding.
