import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  discoverYouTubeResources,
  getYouTubeLanguageCode,
} from './youtubeResourceDiscovery';

test('YouTube language names map to API language codes', () => {
  assert.equal(getYouTubeLanguageCode('Hindi'), 'hi');
  assert.equal(getYouTubeLanguageCode('English'), 'en');
  assert.equal(getYouTubeLanguageCode('Unknown'), undefined);
});

test('search uses the parent, subtopic and language, batches unique IDs and caches metadata', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const input = {
    subjectOrSkill: '.NET',
    topicTitle: 'C# Variables',
    subtopicTitle: 'Scope',
    preferredLanguage: 'Hindi',
    coveredConcepts: ['Scope', 'variable lifetime'],
    learningObjectives: ['Explain lexical scope in nested functions'],
  };
  const calls: URL[] = [];
  const video = (
    id: string,
    title: string,
    defaultAudioLanguage = 'hi-IN',
    duration = 'PT12M',
    channelTitle = 'Neso Academy',
    description = '',
  ) => ({
    id,
    snippet: { title, defaultAudioLanguage, defaultLanguage: 'en', channelTitle, description },
    contentDetails: { duration },
    statistics: { viewCount: '1000', likeCount: '100' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  });
  const good = video('AbCd1234567', 'C# variable scope');
  const items = [good, good,
    { ...video('longcourse1', 'C# Scope full course'), contentDetails: { duration: 'PT3H20M' } },
    { ...video('longcourse2', 'C# variable scope'), contentDetails: { duration: 'PT2H' } }, video('other111111', 'C# variable scope', 'en'),
    video('other222222', 'Python variable scope'),
    video('other333333', 'C# loops'),
    { ...video('other444444', 'C# scope'), status: { privacyStatus: 'private' } },
    video('short000001', 'C# variable scope #Shorts', 'hi-IN', 'PT1M'),
    video('pay00000001', 'C# scope salary tutorial'),
    video('career00001', 'Career advice for C# developers'),
    video('unrel000001', 'SQL scope tutorial', 'hi-IN', 'PT12M', 'Neso Academy', 'Database tutorial.')];
  let responseItems = items;
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    calls.push(url);
    return Response.json({ items: url.pathname.endsWith('/search')
      ? responseItems.map(({ id }) => ({ id: { videoId: id } })) : responseItems });
  });
  const [first, second] = await Promise.all([discoverYouTubeResources(input), discoverYouTubeResources(input)]);
  assert.deepEqual(first, second);
  assert.deepEqual(first.map((v) => v.url), [
    'https://www.youtube.com/watch?v=AbCd1234567',
    'https://www.youtube.com/watch?v=longcourse2',
    'https://www.youtube.com/watch?v=longcourse1',
  ]);
  assert.equal(calls[0].searchParams.get('relevanceLanguage'), 'hi');
  const searchQuery = calls[0].searchParams.get('q')!;
  assert.ok(searchQuery.indexOf('".NET"') < searchQuery.indexOf('"C# Variables"'));
  assert.ok(searchQuery.indexOf('"C# Variables"') < searchQuery.indexOf('"Scope"'));
  assert.equal(searchQuery.includes('"variable lifetime"'), false);
  assert.equal(searchQuery.includes('"Explain lexical scope in nested functions"'), false);
  assert.match(searchQuery, /-shorts.*-salary.*-career/);
  assert.equal(calls[0].searchParams.get('maxResults'), '30');
  assert.equal(calls[0].searchParams.get('order'), 'relevance');
  assert.equal(calls[0].searchParams.has('key'), false);
  assert.equal(calls[1].searchParams.get('id')!.split(',').length, 11);
  const again = await discoverYouTubeResources(input);
  assert.deepEqual(again[0].coveredConcepts, ['Scope']);
  assert.equal(calls.length, 2);
  const english = await discoverYouTubeResources({ ...input, preferredLanguage: 'English' });
  assert.deepEqual(english.map((v) => v.url), ['https://www.youtube.com/watch?v=other111111']);
  assert.equal(calls.length, 4);
  responseItems = [video('fresh000001', 'C# variable scope tutorial')];
  const refreshed = await discoverYouTubeResources({ ...input, forceRefresh: true });
  assert.deepEqual(refreshed.map((v) => v.url), ['https://www.youtube.com/watch?v=fresh000001']);
  assert.equal(calls.length, 6);
  await discoverYouTubeResources(input);
  assert.equal(calls.length, 6);
});

test('ranks relevant teaching videos above weaker channels and excludes career and Shorts results', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const items = [
    {
      id: 'a1b2c3d4e5f',
      snippet: {
        title: "Newton's Laws of Motion - Step by Step Tutorial",
        description: 'Physics tutorial on classical mechanics with worked examples.',
        channelTitle: 'MIT OpenCourseWare',
        defaultAudioLanguage: 'en',
      },
      contentDetails: { duration: 'PT35M' },
      statistics: { viewCount: '10000', likeCount: '900' },
      status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
    },
    {
      id: 'a2b2c3d4e5f',
      snippet: {
        title: "Newton's Laws Explained",
        description: 'Physics and classical mechanics.',
        channelTitle: 'Unknown Channel',
        defaultAudioLanguage: 'en',
      },
      contentDetails: { duration: 'PT8M' },
      status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
    },
    {
      id: 'a3b2c3d4e5f',
      snippet: {
        title: "Newton's Laws Salary and Career Advice",
        description: 'Physics and classical mechanics.',
        defaultAudioLanguage: 'en',
      },
      contentDetails: { duration: 'PT9M' },
      status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
    },
    {
      id: 'a4b2c3d4e5f',
      snippet: {
        title: "Newton's Laws #Shorts",
        description: 'Physics and classical mechanics.',
        defaultAudioLanguage: 'en',
      },
      contentDetails: { duration: 'PT5M' },
      status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
    },
  ];
  t.mock.method(globalThis, 'fetch', async (url: URL) =>
    Response.json({ items: url.pathname.endsWith('/search')
      ? items.map(({ id }) => ({ id: { videoId: id } })) : items }));

  const results = await discoverYouTubeResources({
    subjectOrSkill: 'Physics',
    topicTitle: 'Classical Mechanics',
    subtopicTitle: "Newton's Laws",
    preferredLanguage: 'English',
  });

  assert.equal(results.length, 2);
  assert.equal(results[0].title, "Newton's Laws of Motion - Step by Step Tutorial");
});

test('accepts partial objective coverage but rejects candidates below the relevance threshold', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const items = [
    {
      id: 'b1b2c3d4e5f',
      snippet: {
        title: 'Tree Traversal Explained',
        description: 'Computer science lesson on binary tree traversal, data structures and inorder traversal.',
        channelTitle: 'Unknown Channel',
        defaultAudioLanguage: 'en',
      },
      contentDetails: { duration: 'PT14M' },
      status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
    },
    {
      id: 'b2b2c3d4e5f',
      snippet: {
        title: 'Binary Tree Traversal in Geography',
        description: 'Topography and land forms.',
        channelTitle: 'Unknown Channel',
        defaultAudioLanguage: 'en',
      },
      contentDetails: { duration: 'PT12M' },
      status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
    },
  ];
  t.mock.method(globalThis, 'fetch', async (url: URL) =>
    Response.json({ items: url.pathname.endsWith('/search')
      ? items.map(({ id }) => ({ id: { videoId: id } })) : items }));

  const results = await discoverYouTubeResources({
    subjectOrSkill: 'Computer Science',
    topicTitle: 'Data Structures',
    subtopicTitle: 'Binary Tree Traversal',
    coveredConcepts: ['inorder traversal', 'tree recursion', 'preorder traversal'],
    learningObjectives: ['understand binary trees', 'compare traversal orders'],
    preferredLanguage: 'English',
  });

  assert.equal(results.length, 1);
  assert.deepEqual(results[0].coveredConcepts, ['inorder traversal']);
  assert.ok(results[0].missingConcepts?.includes('tree recursion'));
  assert.ok(results[0].missingConcepts?.includes('preorder traversal'));
  assert.ok(results[0].missingConcepts?.includes('understand binary trees'));
  assert.ok(results[0].missingConcepts?.includes('compare traversal orders'));
  assert.equal(results[0].viewCount, undefined);
  assert.equal(results[0].likeCount, undefined);
  assert.equal(results[0].commentCount, undefined);
});

test('accepts a focused lesson when its title uses common wording for the subtopic', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const video = {
    id: 'c1b2c3d4e5f',
    snippet: {
      title: 'Data Structures Intro',
      description: 'A detailed lesson about data structures.',
      channelTitle: 'Neso Academy',
      defaultAudioLanguage: 'en',
    },
    contentDetails: { duration: 'PT18M' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  };
  t.mock.method(globalThis, 'fetch', async (url: URL) =>
    Response.json({ items: url.pathname.endsWith('/search')
      ? [{ id: { videoId: video.id } }] : [video] }));

  const results = await discoverYouTubeResources({
    subjectOrSkill: 'Computer Science',
    topicTitle: 'Data Structures',
    subtopicTitle: 'Introduction to Data Structures',
    preferredLanguage: 'English',
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].title, 'Data Structures Intro');
});

test('retries with focused subtopic terms when a precise query has no qualifying videos', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const unrelated = {
    id: 'd1b2c3d4e5f',
    snippet: {
      title: 'Python career advice',
      description: 'Tips for getting your first job.',
      channelTitle: 'Career Channel',
      defaultAudioLanguage: 'en',
    },
    contentDetails: { duration: 'PT12M' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  };
  const relevant = {
    id: 'd2b2c3d4e5f',
    snippet: {
      title: 'C# Arithmetic and Logical Operators Tutorial',
      description: 'C# syntax and variables with detailed examples.',
      channelTitle: 'Neso Academy',
      defaultAudioLanguage: 'en',
    },
    contentDetails: { duration: 'PT18M' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  };
  const queries: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    if (url.pathname.endsWith('/search')) {
      const query = url.searchParams.get('q') || '';
      queries.push(query);
      const item = query.includes('"modulus operator"') ? unrelated : relevant;
      return Response.json({ items: [{ id: { videoId: item.id } }] });
    }
    const id = url.searchParams.get('id');
    return Response.json({ items: [unrelated, relevant].filter((item) => item.id === id) });
  });

  const results = await discoverYouTubeResources({
    subjectOrSkill: '.NET',
    topicTitle: 'C# Syntax and Variables',
    subtopicTitle: 'Arithmetic and logical operators',
    coveredConcepts: ['modulus operator', 'arithmetic operators', 'logical operators'],
    preferredLanguage: 'English',
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].title, relevant.snippet.title);
  assert.equal(queries.length, 2);
  assert.ok(queries[0].includes('"modulus operator"'));
  assert.match(queries[1], /arithmetic logical operators tutorial/);
  assert.equal(queries[1].includes('modulus operator'), false);
});

test('focused search finds relevant lessons despite broad parent titles', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const video = {
    id: 'e1b2c3d4e5f',
    snippet: {
      title: 'Event Driven Programming Explained',
      description: 'A detailed lesson about event-driven programming and the event loop.',
      channelTitle: 'Neso Academy',
      defaultAudioLanguage: 'en',
    },
    contentDetails: { duration: 'PT25M' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  };
  const queries: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    if (url.pathname.endsWith('/search')) {
      const query = url.searchParams.get('q') || '';
      queries.push(query);
      return Response.json({
        items: query.includes('"Wireless & Mobile Computing"')
          ? []
          : [{ id: { videoId: video.id } }],
      });
    }
    return Response.json({ items: [video] });
  });

  const results = await discoverYouTubeResources({
    subjectOrSkill: 'Wireless & Mobile Computing',
    topicTitle: 'Basic Programming and Software Development Principles',
    subtopicTitle: 'Introduction to event-driven programming',
    coveredConcepts: ['Event Queue', 'Callback', 'Main Loop'],
    preferredLanguage: 'English',
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].title, video.snippet.title);
  assert.equal(queries.length, 2);
  assert.match(queries[0], /"Wireless & Mobile Computing".*"Event Queue"/);
  assert.equal(queries[1], 'event driven programming tutorial -shorts -salary -career');
});

test('falls back to relevant English videos when Hindi results do not qualify and reuses cached responses', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  process.env.YOUTUBE_DATA_API_KEY = 'mock-key';
  const video = (id: string, title: string) => ({
    id,
    snippet: {
      title,
      description: 'C# variables and scope tutorial.',
      channelTitle: 'Neso Academy',
      defaultAudioLanguage: 'en',
      defaultLanguage: 'en',
    },
    contentDetails: { duration: 'PT12M' },
    status: { privacyStatus: 'public', embeddable: true, uploadStatus: 'processed' },
  });
  const hindiSearchResult = video('envid000001', 'C# variable scope tutorial');
  const relevantEnglish = video('envid000002', 'C# variable scope explained');
  const unrelatedEnglish = video('other000001', 'Python loops tutorial');
  const calls: URL[] = [];
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    calls.push(url);
    if (url.pathname.endsWith('/search')) {
      const items = url.searchParams.get('relevanceLanguage') === 'hi'
        ? [hindiSearchResult]
        : [relevantEnglish, unrelatedEnglish];
      return Response.json({ items: items.map(({ id }) => ({ id: { videoId: id } })) });
    }
    const ids = new Set(url.searchParams.get('id')?.split(',') || []);
    return Response.json({
      items: [hindiSearchResult, relevantEnglish, unrelatedEnglish].filter((item) => ids.has(item.id)),
    });
  });

  const input = {
    subjectOrSkill: 'Computer Science',
    topicTitle: 'C# Variables',
    subtopicTitle: 'Scope',
    preferredLanguage: 'Hindi',
  };
  const results = await discoverYouTubeResources(input);
  assert.deepEqual(results.map((item) => item.url), [
    'https://www.youtube.com/watch?v=envid000002',
  ]);
  assert.equal(calls.length, 6);
  assert.equal(calls[0].searchParams.get('relevanceLanguage'), 'hi');
  assert.equal(calls[4].searchParams.get('relevanceLanguage'), 'en');
  assert.ok(!calls[4].searchParams.get('q')?.includes('"Hindi"'));

  await discoverYouTubeResources(input);
  assert.equal(calls.length, 6);
});

test('missing credentials, network failures and quota exhaustion do not cause retries', async (t) => {
  const original = process.env.YOUTUBE_DATA_API_KEY;
  t.after(() => {
    if (original === undefined) delete process.env.YOUTUBE_DATA_API_KEY;
    else process.env.YOUTUBE_DATA_API_KEY = original;
  });
  const input = { subjectOrSkill: 'DBMS', topicTitle: 'SQL' };
  const logs: string[] = [];
  t.mock.method(console, 'warn', (line: string) => logs.push(line));
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (++calls === 1) throw new Error('secret');
    return Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 });
  });
  delete process.env.YOUTUBE_DATA_API_KEY;
  await assert.rejects(discoverYouTubeResources(input), /temporarily unavailable/);
  assert.equal(calls, 0);
  process.env.YOUTUBE_DATA_API_KEY = 'secret';
  await assert.rejects(discoverYouTubeResources(input), /temporarily unavailable/);
  await assert.rejects(discoverYouTubeResources(input), /temporarily unavailable/);
  assert.equal(calls, 1);
  await assert.rejects(
    discoverYouTubeResources({ ...input, topicTitle: 'Joins' }),
    /temporarily unavailable/,
  );
  await assert.rejects(
    discoverYouTubeResources({ ...input, topicTitle: 'Transactions' }),
    /temporarily unavailable/,
  );
  assert.equal(calls, 2);
  assert.doesNotMatch(logs.join(''), /secret/);
});
