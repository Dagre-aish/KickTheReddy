import express from 'express';
import { createServer, context, getServerPort, redis, reddit } from '@devvit/web/server';

const app = express();
app.use(express.json());

const LEADERBOARD_KEY = 'ragdoll:leaderboard:v1';

interface LeaderboardEntry {
  username: string;
  score: number;
}

async function getTopLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
  const rows = await redis.zRange(LEADERBOARD_KEY, 0, limit - 1, {
    by: 'rank',
    reverse: true,
  });
  return rows.map((row) => ({
    username: row.member,
    score: row.score,
  }));
}

app.get('/api/init', async (_req, res) => {
  try {
    let username = 'Redditor';
    try {
      const user = await reddit.getCurrentUser();
      if (user?.username) {
        username = user.username;
      }
    } catch {
      // Fallback when user context is unavailable
    }

    const leaderboard = await getTopLeaderboard(10);
    res.json({
      username,
      postId: context.postId ?? 'local',
      leaderboard,
    });
  } catch (err) {
    console.error('Error in /api/init:', err);
    res.status(500).json({ error: 'Failed to initialize game state' });
  }
});

app.post('/api/score', async (req, res) => {
  try {
    const rawScore = Number(req.body?.score);
    if (!Number.isFinite(rawScore) || rawScore < 0) {
      res.status(400).json({ error: 'Invalid score' });
      return;
    }

    const score = Math.floor(rawScore);
    let username = 'Redditor';
    try {
      const user = await reddit.getCurrentUser();
      if (user?.username) {
        username = user.username;
      }
    } catch {
      // Ignore if running outside authenticated context
    }

    const existing = await redis.zScore(LEADERBOARD_KEY, username);
    if (existing === undefined || score > existing) {
      await redis.zAdd(LEADERBOARD_KEY, { member: username, score });
    }

    const leaderboard = await getTopLeaderboard(10);
    res.json({ ok: true, username, bestScore: Math.max(score, existing ?? 0), leaderboard });
  } catch (err) {
    console.error('Error in /api/score:', err);
    res.status(500).json({ error: 'Failed to save score' });
  }
});

app.post('/internal/menu/post-create', async (_req, res) => {
  try {
    const subredditName = context.subredditName;
    if (!subredditName) {
      res.status(400).json({ status: 'error', message: 'Missing subreddit context' });
      return;
    }

    const post = await reddit.submitCustomPost({
      subredditName,
      title: 'Ragdoll Sandbox — Toss, Zap & Custom Character Physics!',
      entry: 'default',
    });

    res.json({
      navigateTo: `https://reddit.com/r/${subredditName}/comments/${post.id}`,
    });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ status: 'error', message: 'Failed to create post' });
  }
});

const server = createServer(app);
server.on('error', (err) => {
  console.error('Devvit server error:', err);
});
server.listen(getServerPort());
