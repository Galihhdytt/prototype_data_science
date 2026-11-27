import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { profileFourClusters, runNotebookKMeansSegmentation } from './src/ml/kmeansEngine.ts';
import type { RFMRecord, SegmentedCustomer, SegmentLabel } from './src/types/analytics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PYTHON_ML_API_URL = (process.env.PYTHON_ML_API_URL || '').trim().replace(/\/+$/, '');

async function checkPythonHealth(): Promise<{
  reachable: boolean;
  joblibLoaded: boolean;
  url: string | null;
}> {
  if (!PYTHON_ML_API_URL) {
    return { reachable: false, joblibLoaded: false, url: null };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${PYTHON_ML_API_URL}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { reachable: false, joblibLoaded: false, url: PYTHON_ML_API_URL };
    const data = (await res.json()) as { joblibLoaded?: boolean };
    return {
      reachable: true,
      joblibLoaded: Boolean(data?.joblibLoaded),
      url: PYTHON_ML_API_URL,
    };
  } catch {
    return { reachable: false, joblibLoaded: false, url: PYTHON_ML_API_URL };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', async (_req, res) => {
    const py = await checkPythonHealth();
    res.json({
      status: 'ok',
      pythonConfigured: Boolean(PYTHON_ML_API_URL),
      pythonReachable: py.reachable,
      joblibLoaded: py.joblibLoaded,
      activeEngine: py.joblibLoaded
        ? 'python-joblib'
        : py.reachable
        ? 'python-sklearn'
        : 'typescript-kmeans',
    });
  });

  app.post('/api/ml/segment', async (req, res) => {
    try {
      const body = req.body as {
        records?: RFMRecord[];
        nClusters?: number;
        randomState?: number;
        nInit?: number;
      };

      const records = body?.records;
      if (!Array.isArray(records) || records.length < 4) {
        res.status(400).json({
          error: 'Minimal 4 record RFM pelanggan diperlukan untuk menjalankan K-Means (k=4).',
        });
        return;
      }

      const nClusters = body.nClusters ?? 4;
      const randomState = body.randomState ?? 42;
      const nInit = body.nInit ?? 10;

      if (PYTHON_ML_API_URL) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 20000);
          const pyRes = await fetch(`${PYTHON_ML_API_URL}/segment`, {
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

            res.json({
              segmentedCustomers,
              mlMetadata: {
                engine: pyData.engine || 'python-sklearn',
                engineDescription: pyData.joblibLoaded
                  ? 'Python FastAPI + Model Bundle (rfm_kmeans_model.joblib)'
                  : 'Python Scikit-learn API (log1p + StandardScaler + KMeans k=4, init=k-means++, n_init=10, random_state=42)',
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
          // Fall through transparently to built-in TypeScript pipeline
        }
      }

      const result = runNotebookKMeansSegmentation(records, {
        nClusters,
        randomState,
        nInit,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menjalankan K-Means clustering.';
      res.status(500).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CustomerInsight server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
