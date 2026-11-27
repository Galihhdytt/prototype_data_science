import type {
  ClusterMappingInfo,
  MLMetadata,
  ModelEvaluationMetrics,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
} from '../types/analytics.ts';
import { computeDistributionStats } from '../utils/formatters.ts';

function meanOf(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

function stdPopulationOf(values: number[], mean: number): number {
  if (values.length === 0) return 1;
  let sq = 0;
  for (let i = 0; i < values.length; i++) {
    const d = values[i] - mean;
    sq += d * d;
  }
  const s = Math.sqrt(sq / values.length);
  return s > 1e-9 ? s : 1;
}

// Deterministic Mulberry32 PRNG for random_state = 42
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sqDist3(a: [number, number, number], b: [number, number, number]): number {
  const d0 = a[0] - b[0];
  const d1 = a[1] - b[1];
  const d2 = a[2] - b[2];
  return d0 * d0 + d1 * d1 + d2 * d2;
}

function initKMeansPlusPlus(
  points: [number, number, number][],
  k: number,
  rng: () => number
): [number, number, number][] {
  const n = points.length;
  const centroids: [number, number, number][] = [];
  const firstIdx = Math.floor(rng() * n);
  centroids.push([points[firstIdx][0], points[firstIdx][1], points[firstIdx][2]]);

  const minSqDists = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    minSqDists[i] = sqDist3(points[i], centroids[0]);
  }

  for (let c = 1; c < k; c++) {
    let totalWeight = 0;
    for (let i = 0; i < n; i++) {
      totalWeight += minSqDists[i];
    }

    let nextIdx = Math.floor(rng() * n);
    if (totalWeight > 0) {
      const target = rng() * totalWeight;
      let cumulative = 0;
      for (let i = 0; i < n; i++) {
        cumulative += minSqDists[i];
        if (cumulative >= target) {
          nextIdx = i;
          break;
        }
      }
    }

    const chosen: [number, number, number] = [
      points[nextIdx][0],
      points[nextIdx][1],
      points[nextIdx][2],
    ];
    centroids.push(chosen);

    for (let i = 0; i < n; i++) {
      const d = sqDist3(points[i], chosen);
      if (d < minSqDists[i]) {
        minSqDists[i] = d;
      }
    }
  }

  return centroids;
}

function runSingleKMeans(
  points: [number, number, number][],
  k: number,
  rng: () => number,
  maxIter = 300,
  tol = 1e-4
): {
  labels: number[];
  centroids: [number, number, number][];
  inertia: number;
  iterations: number;
} {
  const n = points.length;
  let centroids = initKMeansPlusPlus(points, k, rng);
  const labels = new Array<number>(n).fill(0);
  let iterations = 0;
  let inertia = Infinity;

  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1;
    let currentInertia = 0;
    const sums: [number, number, number][] = Array.from({ length: k }, () => [0, 0, 0]);
    const counts = new Array<number>(k).fill(0);

    for (let i = 0; i < n; i++) {
      const p = points[i];
      let bestC = 0;
      let bestD = sqDist3(p, centroids[0]);
      for (let c = 1; c < k; c++) {
        const d = sqDist3(p, centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      labels[i] = bestC;
      currentInertia += bestD;
      sums[bestC][0] += p[0];
      sums[bestC][1] += p[1];
      sums[bestC][2] += p[2];
      counts[bestC] += 1;
    }

    let maxShiftSq = 0;
    const nextCentroids: [number, number, number][] = [];

    for (let c = 0; c < k; c++) {
      if (counts[c] === 0) {
        let farIdx = 0;
        let farDist = -1;
        for (let i = 0; i < n; i++) {
          const d = sqDist3(points[i], centroids[labels[i]]);
          if (d > farDist) {
            farDist = d;
            farIdx = i;
          }
        }
        nextCentroids.push([points[farIdx][0], points[farIdx][1], points[farIdx][2]]);
      } else {
        const nc: [number, number, number] = [
          sums[c][0] / counts[c],
          sums[c][1] / counts[c],
          sums[c][2] / counts[c],
        ];
        const shift = sqDist3(nc, centroids[c]);
        if (shift > maxShiftSq) maxShiftSq = shift;
        nextCentroids.push(nc);
      }
    }

    centroids = nextCentroids;
    inertia = currentInertia;

    if (maxShiftSq <= tol * tol) {
      break;
    }
  }

  return { labels, centroids, inertia, iterations };
}

function fitKMeansMultiInit(
  points: [number, number, number][],
  k: number,
  randomState: number,
  nInit: number
) {
  const rng = createSeededRng(randomState);
  let bestRun = runSingleKMeans(points, k, rng);
  for (let i = 1; i < nInit; i++) {
    const candidate = runSingleKMeans(points, k, rng);
    if (candidate.inertia < bestRun.inertia) {
      bestRun = candidate;
    }
  }
  return bestRun;
}

// Compute exact 2-component PCA on StandardScaler(log1p(RFM)) using Jacobi eigendecomposition of 3x3 covariance matrix
export function computePca2D(scaledPoints: [number, number, number][]): {
  coords: [number, number][];
  explainedVarianceRatio: [number, number];
} {
  const n = scaledPoints.length;
  if (n === 0) return { coords: [], explainedVarianceRatio: [0, 0] };

  const means: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    means[0] += scaledPoints[i][0];
    means[1] += scaledPoints[i][1];
    means[2] += scaledPoints[i][2];
  }
  means[0] /= n;
  means[1] /= n;
  means[2] /= n;

  const denom = Math.max(1, n - 1);
  const cov: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];

  for (let i = 0; i < n; i++) {
    const x0 = scaledPoints[i][0] - means[0];
    const x1 = scaledPoints[i][1] - means[1];
    const x2 = scaledPoints[i][2] - means[2];
    cov[0][0] += x0 * x0;
    cov[0][1] += x0 * x1;
    cov[0][2] += x0 * x2;
    cov[1][1] += x1 * x1;
    cov[1][2] += x1 * x2;
    cov[2][2] += x2 * x2;
  }

  cov[0][0] /= denom;
  cov[0][1] /= denom;
  cov[0][2] /= denom;
  cov[1][0] = cov[0][1];
  cov[1][1] /= denom;
  cov[1][2] /= denom;
  cov[2][0] = cov[0][2];
  cov[2][1] = cov[1][2];
  cov[2][2] /= denom;

  // Jacobi rotation for 3x3 symmetric matrix
  const A = cov.map((r) => [...r]);
  const V = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];

  for (let sweep = 0; sweep < 25; sweep++) {
    for (let p = 0; p < 2; p++) {
      for (let q = p + 1; q < 3; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) < 1e-12) continue;
        const tau = (A[q][q] - A[p][p]) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        const app = A[p][p];
        const aqq = A[q][q];
        A[p][p] = app - t * apq;
        A[q][q] = aqq + t * apq;
        A[p][q] = 0;
        A[q][p] = 0;

        for (let r = 0; r < 3; r++) {
          if (r !== p && r !== q) {
            const arp = A[r][p];
            const arq = A[r][q];
            A[r][p] = c * arp - s * arq;
            A[p][r] = A[r][p];
            A[r][q] = s * arp + c * arq;
            A[q][r] = A[r][q];
          }
          const vrp = V[r][p];
          const vrq = V[r][q];
          V[r][p] = c * vrp - s * vrq;
          V[r][q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const eigenPairs = [0, 1, 2].map((idx) => ({
    val: Math.max(0, A[idx][idx]),
    vec: [V[0][idx], V[1][idx], V[2][idx]] as [number, number, number],
  }));
  eigenPairs.sort((a, b) => b.val - a.val);

  const totalVar = eigenPairs[0].val + eigenPairs[1].val + eigenPairs[2].val;
  const v1 = eigenPairs[0].vec;
  const v2 = eigenPairs[1].vec;

  const coords: [number, number][] = scaledPoints.map((pt) => {
    const dx0 = pt[0] - means[0];
    const dx1 = pt[1] - means[1];
    const dx2 = pt[2] - means[2];
    return [
      dx0 * v1[0] + dx1 * v1[1] + dx2 * v1[2],
      dx0 * v2[0] + dx1 * v2[1] + dx2 * v2[2],
    ];
  });

  const evr: [number, number] =
    totalVar > 1e-12
      ? [eigenPairs[0].val / totalVar, eigenPairs[1].val / totalVar]
      : [0.5, 0.5];

  return { coords, explainedVarianceRatio: evr };
}

function computeSilhouetteScore(
  points: [number, number, number][],
  labels: number[],
  k: number,
  seed: number
): number {
  const n = points.length;
  if (n <= k) return 0;

  const rng = createSeededRng(seed + 101);
  const maxSample = 1000;
  let indices: number[];
  if (n <= maxSample) {
    indices = Array.from({ length: n }, (_, i) => i);
  } else {
    const step = n / maxSample;
    indices = Array.from({ length: maxSample }, (_, i) =>
      Math.min(n - 1, Math.floor(i * step + rng() * Math.min(1, step)))
    );
  }

  const m = indices.length;
  let totalSil = 0;
  let validCount = 0;

  for (let ii = 0; ii < m; ii++) {
    const idxA = indices[ii];
    const pA = points[idxA];
    const cA = labels[idxA];

    const clusterSum = new Array<number>(k).fill(0);
    const clusterCnt = new Array<number>(k).fill(0);

    for (let jj = 0; jj < m; jj++) {
      if (ii === jj) continue;
      const idxB = indices[jj];
      const d = Math.sqrt(sqDist3(pA, points[idxB]));
      const cB = labels[idxB];
      clusterSum[cB] += d;
      clusterCnt[cB] += 1;
    }

    if (clusterCnt[cA] === 0) continue;
    const a = clusterSum[cA] / clusterCnt[cA];
    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === cA || clusterCnt[c] === 0) continue;
      const avgDist = clusterSum[c] / clusterCnt[c];
      if (avgDist < b) b = avgDist;
    }

    if (!Number.isFinite(b)) continue;
    const denom = Math.max(a, b);
    const sil = denom === 0 ? 0 : (b - a) / denom;
    totalSil += sil;
    validCount += 1;
  }

  return validCount > 0 ? totalSil / validCount : 0;
}

function computeDaviesBouldinIndex(
  points: [number, number, number][],
  labels: number[],
  centroids: [number, number, number][],
  k: number
): number {
  const s = new Array<number>(k).fill(0);
  const counts = new Array<number>(k).fill(0);

  for (let i = 0; i < points.length; i++) {
    const c = labels[i];
    s[c] += Math.sqrt(sqDist3(points[i], centroids[c]));
    counts[c] += 1;
  }

  for (let c = 0; c < k; c++) {
    if (counts[c] > 0) s[c] /= counts[c];
  }

  let dbSum = 0;
  let activeClusters = 0;

  for (let i = 0; i < k; i++) {
    if (counts[i] === 0) continue;
    let maxRatio = 0;
    for (let j = 0; j < k; j++) {
      if (i === j || counts[j] === 0) continue;
      const centroidDist = Math.sqrt(sqDist3(centroids[i], centroids[j]));
      const ratio = centroidDist > 1e-12 ? (s[i] + s[j]) / centroidDist : 0;
      if (ratio > maxRatio) maxRatio = ratio;
    }
    dbSum += maxRatio;
    activeClusters += 1;
  }

  return activeClusters > 0 ? dbSum / activeClusters : 0;
}

function comb2(n: number): number {
  return n < 2 ? 0 : (n * (n - 1)) / 2;
}

function computeAdjustedRandIndex(labelsA: number[], labelsB: number[]): number {
  const n = labelsA.length;
  if (n < 2) return 1;

  const mapA = new Map<number, number>();
  const mapB = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    if (!mapA.has(labelsA[i])) mapA.set(labelsA[i], mapA.size);
    if (!mapB.has(labelsB[i])) mapB.set(labelsB[i], mapB.size);
  }

  const rCount = mapA.size;
  const cCount = mapB.size;
  const contingency: number[][] = Array.from({ length: rCount }, () =>
    new Array<number>(cCount).fill(0)
  );
  const rowSums = new Array<number>(rCount).fill(0);
  const colSums = new Array<number>(cCount).fill(0);

  for (let i = 0; i < n; i++) {
    const r = mapA.get(labelsA[i])!;
    const c = mapB.get(labelsB[i])!;
    contingency[r][c] += 1;
    rowSums[r] += 1;
    colSums[c] += 1;
  }

  let sumCombNij = 0;
  for (let r = 0; r < rCount; r++) {
    for (let c = 0; c < cCount; c++) {
      sumCombNij += comb2(contingency[r][c]);
    }
  }

  let sumCombA = 0;
  for (let r = 0; r < rCount; r++) sumCombA += comb2(rowSums[r]);

  let sumCombB = 0;
  for (let c = 0; c < cCount; c++) sumCombB += comb2(colSums[c]);

  const totalPairs = comb2(n);
  if (totalPairs === 0) return 1;

  const expectedIndex = (sumCombA * sumCombB) / totalPairs;
  const maxIndex = 0.5 * (sumCombA + sumCombB);
  const denom = maxIndex - expectedIndex;

  return Math.abs(denom) < 1e-12 ? 1 : (sumCombNij - expectedIndex) / denom;
}

export function profileFourClusters(
  rfmRecords: RFMRecord[],
  labels: number[],
  explicitMapping?: Record<number, SegmentLabel>
): {
  clusterToLabel: Record<number, SegmentLabel>;
  profiles: ClusterMappingInfo[];
} {
  const k = 4;
  const totalCustomers = rfmRecords.length;
  const totalRevenue = rfmRecords.reduce((acc, r) => acc + r.monetary, 0);

  const buckets: RFMRecord[][] = Array.from({ length: k }, () => []);
  for (let i = 0; i < rfmRecords.length; i++) {
    const c = labels[i];
    if (buckets[c]) buckets[c].push(rfmRecords[i]);
  }

  const rawStats = buckets.map((rows, clusterId) => {
    const recencies = rows.map((r) => r.recency);
    const frequencies = rows.map((r) => r.frequency);
    const monetaries = rows.map((r) => r.monetary);
    const recencyStats = computeDistributionStats(recencies);
    const frequencyStats = computeDistributionStats(frequencies);
    const monetaryStats = computeDistributionStats(monetaries);
    const clusterRev = monetaries.reduce((a, b) => a + b, 0);

    return {
      clusterId,
      customerCount: rows.length,
      percentage: totalCustomers > 0 ? (rows.length / totalCustomers) * 100 : 0,
      meanRecency: recencyStats.mean,
      meanFrequency: frequencyStats.mean,
      meanMonetary: monetaryStats.mean,
      medianRecency: recencyStats.median,
      medianFrequency: frequencyStats.median,
      medianMonetary: monetaryStats.median,
      totalRevenue: clusterRev,
      revenueShare: totalRevenue > 0 ? (clusterRev / totalRevenue) * 100 : 0,
      recencyStats,
      frequencyStats,
      monetaryStats,
    };
  });

  const recVals = rawStats.map((s) => Math.log1p(Math.max(0, s.meanRecency)));
  const freqVals = rawStats.map((s) => Math.log1p(Math.max(0, s.meanFrequency)));
  const monVals = rawStats.map((s) => Math.log1p(Math.max(0, s.meanMonetary)));

  const normalize = (vals: number[], idx: number): number => {
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    if (maxV - minV < 1e-9) return 0.5;
    return (vals[idx] - minV) / (maxV - minV);
  };

  const scored = rawStats.map((s, idx) => {
    const recScore = 1 - normalize(recVals, idx);
    const freqScore = normalize(freqVals, idx);
    const monScore = normalize(monVals, idx);
    const engagementScore = Number(((recScore + freqScore + monScore) / 3).toFixed(4));
    const valueScore = Number(((freqScore + monScore) / 2).toFixed(4));
    return { ...s, engagementScore, valueScore };
  });

  const clusterToLabel: Record<number, SegmentLabel> = {};
  if (explicitMapping) {
    for (const [cid, lbl] of Object.entries(explicitMapping)) {
      clusterToLabel[Number(cid)] = lbl;
    }
  } else {
    // Dynamic 4-archetype profiling from actual RFM cluster characteristics
    const remaining = [...scored];

    // 1. Pelanggan Terbaik: highest engagementScore (lowest R, highest F & M)
    remaining.sort((a, b) => b.engagementScore - a.engagementScore);
    const best = remaining.shift()!;
    clusterToLabel[best.clusterId] = 'Pelanggan Terbaik';

    // 2. Pelanggan Tidak Aktif: highest meanRecency among remaining (longest time since purchase)
    remaining.sort((a, b) => b.meanRecency - a.meanRecency);
    const inactive = remaining.shift()!;
    clusterToLabel[inactive.clusterId] = 'Pelanggan Tidak Aktif';

    // 3 & 4. Among remaining two: higher valueScore (F & M) -> Pelanggan Setia, lower -> Pelanggan Baru / Potensial
    remaining.sort((a, b) => b.valueScore - a.valueScore);
    if (remaining[0]) clusterToLabel[remaining[0].clusterId] = 'Pelanggan Setia';
    if (remaining[1]) clusterToLabel[remaining[1].clusterId] = 'Pelanggan Baru / Potensial';
  }

  const orderRank: Record<SegmentLabel, number> = {
    'Pelanggan Terbaik': 0,
    'Pelanggan Setia': 1,
    'Pelanggan Baru / Potensial': 2,
    'Pelanggan Tidak Aktif': 3,
  };

  const profiles: ClusterMappingInfo[] = scored.map((item) => {
    const label = clusterToLabel[item.clusterId] || 'Pelanggan Baru / Potensial';
    let rationale = '';
    if (label === 'Pelanggan Terbaik') {
      rationale = `Cluster ${item.clusterId} memiliki performa tertinggi: pembelian paling baru (rata-rata Recency ${item.meanRecency.toFixed(1)} hari), Frequency tertinggi (${item.meanFrequency.toFixed(2)} invoice), dan Monetary tertinggi (£${item.meanMonetary.toFixed(2)}).`;
    } else if (label === 'Pelanggan Setia') {
      rationale = `Cluster ${item.clusterId} menunjukkan pembelian berulang yang kuat (rata-rata Frequency ${item.meanFrequency.toFixed(2)} invoice, Monetary £${item.meanMonetary.toFixed(2)}) dengan Recency terjaga (${item.meanRecency.toFixed(1)} hari).`;
    } else if (label === 'Pelanggan Baru / Potensial') {
      rationale = `Cluster ${item.clusterId} bertransaksi relatif baru (rata-rata Recency ${item.meanRecency.toFixed(1)} hari) namun Frequency (${item.meanFrequency.toFixed(2)}) dan Monetary (£${item.meanMonetary.toFixed(2)}) masih pada tahap awal.`;
    } else {
      rationale = `Cluster ${item.clusterId} memiliki jarak waktu transaksi terlama (rata-rata Recency ${item.meanRecency.toFixed(1)} hari) disertai Frequency rendah (${item.meanFrequency.toFixed(2)}) dan Monetary £${item.meanMonetary.toFixed(2)}.`;
    }

    return {
      ...item,
      segmentLabel: label,
      rationale,
    };
  });

  profiles.sort((a, b) => orderRank[a.segmentLabel] - orderRank[b.segmentLabel]);

  return { clusterToLabel, profiles };
}

export function runNotebookKMeansSegmentation(
  rfmRecords: RFMRecord[],
  options?: { nClusters?: number; randomState?: number; nInit?: number }
): {
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
} {
  const nClusters = options?.nClusters ?? 4;
  const randomState = options?.randomState ?? 42;
  const nInit = options?.nInit ?? 10;

  if (rfmRecords.length < nClusters) {
    throw new Error(
      `Minimal ${nClusters} pelanggan unik diperlukan untuk menjalankan K-Means Clustering (k=${nClusters}).`
    );
  }

  // Urutan preprocessing wajib: Data RFM -> Log Transformation (np.log1p) -> StandardScaler -> K-Means
  const logRec = rfmRecords.map((r) => Math.log1p(Math.max(0, r.recency)));
  const logFreq = rfmRecords.map((r) => Math.log1p(Math.max(0, r.frequency)));
  const logMon = rfmRecords.map((r) => Math.log1p(Math.max(0, r.monetary)));

  const recMean = meanOf(logRec);
  const recStd = stdPopulationOf(logRec, recMean);
  const freqMean = meanOf(logFreq);
  const freqStd = stdPopulationOf(logFreq, freqMean);
  const monMean = meanOf(logMon);
  const monStd = stdPopulationOf(logMon, monMean);

  const scaledPoints: [number, number, number][] = rfmRecords.map((_, i) => [
    (logRec[i] - recMean) / recStd,
    (logFreq[i] - freqMean) / freqStd,
    (logMon[i] - monMean) / monStd,
  ]);

  // Final K-Means: n_clusters=4, n_init=10, init=k-means++, random_state=42
  const primaryRun = fitKMeansMultiInit(scaledPoints, nClusters, randomState, nInit);

  // PCA 2D pada data hasil Log Transformation + StandardScaler
  const pcaResult = computePca2D(scaledPoints);

  // Evaluasi Model: Silhouette, Davies-Bouldin Index, Stability ARI, Smallest Cluster %
  const silhouetteScore = computeSilhouetteScore(
    scaledPoints,
    primaryRun.labels,
    nClusters,
    randomState
  );
  const daviesBouldinIndex = computeDaviesBouldinIndex(
    scaledPoints,
    primaryRun.labels,
    primaryRun.centroids,
    nClusters
  );

  const altSeeds = [0, 7, 21];
  let ariSum = 0;
  for (const seed of altSeeds) {
    const altRun = fitKMeansMultiInit(scaledPoints, nClusters, seed, nInit);
    ariSum += computeAdjustedRandIndex(primaryRun.labels, altRun.labels);
  }
  const stabilityAri = ariSum / altSeeds.length;

  const { clusterToLabel, profiles } = profileFourClusters(rfmRecords, primaryRun.labels);
  const smallestClusterPct = Math.min(...profiles.map((p) => p.percentage));

  const segmentedCustomers: SegmentedCustomer[] = rfmRecords.map((rec, idx) => {
    const cluster = primaryRun.labels[idx];
    return {
      ...rec,
      cluster,
      segmentLabel: clusterToLabel[cluster],
      logRecency: logRec[idx],
      logFrequency: logFreq[idx],
      logMonetary: logMon[idx],
      scaledRecency: scaledPoints[idx][0],
      scaledFrequency: scaledPoints[idx][1],
      scaledMonetary: scaledPoints[idx][2],
      pca1: pcaResult.coords[idx][0],
      pca2: pcaResult.coords[idx][1],
    };
  });

  const evaluation: ModelEvaluationMetrics = {
    silhouetteScore,
    daviesBouldinIndex,
    stabilityAri,
    smallestClusterPct,
    targets: {
      silhouetteMin: 0.3,
      daviesBouldinMax: 1.2,
      ariMin: 0.9,
      smallestClusterMinPct: 5,
    },
  };

  const mlMetadata: MLMetadata = {
    engine: 'typescript-kmeans',
    engineDescription:
      'TypeScript Pipeline Acuan Notebook (log1p(R,F,M) + StandardScaler + KMeans k=4, init=k-means++, n_init=10, random_state=42)',
    pythonIntegrated: false,
    joblibLoaded: false,
    nClusters,
    initMethod: 'k-means++',
    randomState,
    nInit,
    inertia: primaryRun.inertia,
    iterations: primaryRun.iterations,
    pcaExplainedVarianceRatio: pcaResult.explainedVarianceRatio,
    evaluation,
    scalerParams: {
      logRecencyMean: recMean,
      logRecencyStd: recStd,
      logFreqMean: freqMean,
      logFreqStd: freqStd,
      logMonetaryMean: monMean,
      logMonetaryStd: monStd,
    },
    clusterProfiles: profiles,
    executedAtIso: new Date().toISOString(),
  };

  return { segmentedCustomers, mlMetadata };
}
