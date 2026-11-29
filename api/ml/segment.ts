import type { IncomingMessage, ServerResponse } from 'node:http';
import { runNotebookKMeansSegmentation } from '../../src/ml/kmeansEngine.ts';
import type { RFMRecord } from '../../src/types/analytics.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  let bodyStr = '';
  for await (const chunk of req) {
    bodyStr += chunk;
  }

  try {
    const body = JSON.parse(bodyStr) as {
      records?: RFMRecord[];
      nClusters?: number;
      randomState?: number;
      nInit?: number;
    };
    const records = body?.records;
    if (!Array.isArray(records) || records.length < 4) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Minimal 4 record RFM pelanggan diperlukan.' }));
      return;
    }

    const result = runNotebookKMeansSegmentation(records, {
      nClusters: body.nClusters ?? 4,
      randomState: body.randomState ?? 42,
      nInit: body.nInit ?? 10,
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Gagal menjalankan K-Means clustering.',
      })
    );
  }
}
