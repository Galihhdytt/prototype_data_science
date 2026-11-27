import type { IncomingMessage, ServerResponse } from 'node:http';

export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  const pythonUrl = (process.env.PYTHON_ML_API_URL || '').trim().replace(/\/+$/, '');
  let pythonReachable = false;
  let joblibLoaded = false;

  if (pythonUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const r = await fetch(`${pythonUrl}/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) {
        pythonReachable = true;
        const data = (await r.json()) as { joblibLoaded?: boolean };
        joblibLoaded = Boolean(data?.joblibLoaded);
      }
    } catch {
      pythonReachable = false;
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      status: 'ok',
      pythonConfigured: Boolean(pythonUrl),
      pythonReachable,
      joblibLoaded,
      activeEngine: joblibLoaded
        ? 'python-joblib'
        : pythonReachable
        ? 'python-sklearn'
        : 'typescript-kmeans',
    })
  );
}
