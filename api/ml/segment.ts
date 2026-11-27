import type { IncomingMessage, ServerResponse } from 'node:http';
import { profileFourClusters, runNotebookKMeansSegmentation } from '../../src/ml/kmeansEngine.ts';
import type { RFMRecord, SegmentedCustomer, SegmentLabel } from '../../src/types/analytics.ts';

interface VercelRequestLike extends IncomingMessage {
  body?: unknown;
}

async function readJsonBody(req: VercelRequestLike): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: VercelRequestLike, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const records = body.records as RFMRecord[] | undefined;

    if (!Array.isArray(records) || records.length < 4) {
      sendJson(res, 400, {
        error: 'Minimal 4 record RFM pelanggan diperlukan untuk menjalankan K-Means (k=4).',
      });
      return;
    }

    const nClusters = typeof body.nClusters === 'number' ? body.nClusters : 4;
    const randomState = typeof body.randomState === 'number' ? body.randomState : 42;
    const nInit = typeof body.nInit === 'number' ? body.nInit : 10;

    const pythonUrl = (process.env.PYTHON_ML_API_URL || '').trim().replace(/\/+$/, '');
    if (pythonUrl) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        const pyRes = await fetch(`${pythonUrl}/segment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: records.map((r) => ({
              customerId: r.customerId,
              recency: r.recency,
              frequency: r.frequency,
              monetary: r.monetary,
            })),
            n_clusters: nClusters,
            random_state: randomState,
            n_init: nInit,
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (pyRes.ok) {
          const pyData = (await pyRes.json()) as {
            engine?: 'python-joblib' | 'python-sklearn';
            joblibLoaded?: boolean;
            clusterToSegment?: Record<string, SegmentLabel>;
            labels: number[];
            logRecency: number[];
            logFrequency: number[];
            logMonetary: number[];
            scaledFeatures: number[][];
            pcaCoords: [number, number][];
            pcaExplainedVarianceRatio: [number, number];
            inertia: number;
            silhouetteScore: number;
            daviesBouldinIndex: number;
            stabilityAri: number;
            iterations: number;
            scalerParams: {
              logRecencyMean: number;
              logRecencyStd: number;
              logFreqMean: number;
              logFreqStd: number;
              logMonetaryMean: number;
              logMonetaryStd: number;
            };
          };

          const explicitMapping: Record<number, SegmentLabel> | undefined =
            pyData.clusterToSegment && Object.keys(pyData.clusterToSegment).length === 4
              ? Object.fromEntries(
                  Object.entries(pyData.clusterToSegment).map(([k, v]) => [Number(k), v])
                )
              : undefined;

          const { clusterToLabel, profiles } = profileFourClusters(
            records,
            pyData.labels,
            explicitMapping
          );
          const smallestClusterPct = Math.min(...profiles.map((p) => p.percentage));

          const segmentedCustomers: SegmentedCustomer[] = records.map((rec, idx) => {
            const cluster = pyData.labels[idx];
            const scaled = pyData.scaledFeatures[idx] || [0, 0, 0];
            const pca = pyData.pcaCoords[idx] || [0, 0];
            return {
              ...rec,
              cluster,
              segmentLabel: clusterToLabel[cluster],
              logRecency: pyData.logRecency[idx],
              logFrequency: pyData.logFrequency[idx],
              logMonetary: pyData.logMonetary[idx],
              scaledRecency: scaled[0],
              scaledFrequency: scaled[1],
              scaledMonetary: scaled[2],
              pca1: pca[0],
              pca2: pca[1],
            };
          });

          sendJson(res, 200, {
            segmentedCustomers,
            mlMetadata: {
              engine: pyData.engine || 'python-sklearn',
              engineDescription: pyData.joblibLoaded
                ? 'Python FastAPI + Model Bundle (rfm_kmeans_model.joblib)'
                : 'Python Scikit-learn API (log1p + StandardScaler + KMeans k=4)',
              pythonIntegrated: true,
              joblibLoaded: Boolean(pyData.joblibLoaded),
              nClusters,
              initMethod: 'k-means++',
              randomState,
              nInit,
              inertia: pyData.inertia,
              iterations: pyData.iterations,
              pcaExplainedVarianceRatio: pyData.pcaExplainedVarianceRatio || [0.5, 0.5],
              evaluation: {
                silhouetteScore: pyData.silhouetteScore,
                daviesBouldinIndex: pyData.daviesBouldinIndex,
                stabilityAri: pyData.stabilityAri,
                smallestClusterPct,
                targets: {
                  silhouetteMin: 0.3,
                  daviesBouldinMax: 1.2,
                  ariMin: 0.9,
                  smallestClusterMinPct: 5,
                },
              },
              scalerParams: pyData.scalerParams,
              clusterProfiles: profiles,
              executedAtIso: new Date().toISOString(),
            },
          });
          return;
        }
      } catch {
        // Fall through to built-in TypeScript notebook pipeline
      }
    }

    const result = runNotebookKMeansSegmentation(records, {
      nClusters,
      randomState,
      nInit,
    });
    sendJson(res, 200, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan K-Means clustering.';
    sendJson(res, 500, { error: message });
  }
}
