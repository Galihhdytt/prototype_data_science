import type {
  ClusterMappingInfo,
  MLMetadata,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
} from '../types/analytics.ts';
import { computeDistributionStats } from '../utils/formatters.ts';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sqDist3(a: [number, number, number], b: [number, number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return dx * dx + dy * dy + dz * dz;
}

function runSingleKMeans(
  points: [number, number, number][],
  k: number,
  rng: () => number,
  tol = 1e-4,
  maxIter = 300
): { labels: number[]; centroids: [number, number, number][]; inertia: number; iterations: number } {
  const n = points.length;
  const centroids: [number, number, number][] = [];

  // Greedy k-means++ initialization (matching scikit-learn's _kmeans_plusplus)
  const nLocalTrials = 2 + Math.floor(Math.log(Math.max(2, k)));
  const firstIdx = Math.floor(rng() * n);
  centroids.push([...points[firstIdx]]);

  const closestDistSq = new Float64Array(n);
  let currentPot = 0;
  for (let i = 0; i < n; i++) {
    const d = sqDist3(points[i], centroids[0]);
    closestDistSq[i] = d;
    currentPot += d;
  }

  const trialDistSq = new Float64Array(n);
  for (let c = 1; c < k; c++) {
    if (currentPot <= 1e-12) {
      const fallbackIdx = Math.floor(rng() * n);
      centroids.push([...points[fallbackIdx]]);
      continue;
    }

    let bestCandidateIdx = 0;
    let bestCandidatePot = Infinity;
    let bestCandidateDistSq = new Float64Array(n);

    for (let trial = 0; trial < nLocalTrials; trial++) {
      let r = rng() * currentPot;
      let candIdx = n - 1;
      for (let i = 0; i < n; i++) {
        r -= closestDistSq[i];
        if (r <= 0) {
          candIdx = i;
          break;
        }
      }

      const cand = points[candIdx];
      let pot = 0;
      for (let i = 0; i < n; i++) {
        const d = sqDist3(points[i], cand);
        const m = d < closestDistSq[i] ? d : closestDistSq[i];
        trialDistSq[i] = m;
        pot += m;
      }

      if (pot < bestCandidatePot) {
        bestCandidatePot = pot;
        bestCandidateIdx = candIdx;
        bestCandidateDistSq.set(trialDistSq);
      }
    }

    centroids.push([...points[bestCandidateIdx]]);
    closestDistSq.set(bestCandidateDistSq);
    currentPot = bestCandidatePot;
  }

  const labels = new Array<number>(n).fill(0);
  let iterations = 0;

  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1;

    for (let i = 0; i < n; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = sqDist3(points[i], centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      labels[i] = bestC;
    }

    const sums: [number, number, number][] = Array.from({ length: k }, () => [0, 0, 0]);
    const counts = new Array<number>(k).fill(0);
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      sums[c][0] += points[i][0];
      sums[c][1] += points[i][1];
      sums[c][2] += points[i][2];
      counts[c]++;
    }

    let centerShiftSq = 0;
    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        const nx = sums[c][0] / counts[c];
        const ny = sums[c][1] / counts[c];
        const nz = sums[c][2] / counts[c];
        const dx = nx - centroids[c][0];
        const dy = ny - centroids[c][1];
        const dz = nz - centroids[c][2];
        centerShiftSq += dx * dx + dy * dy + dz * dz;
        centroids[c] = [nx, ny, nz];
      }
    }

    if (centerShiftSq <= tol) break;
  }

  // Final label & inertia pass against converged centroids (matches sklearn)
  let inertia = 0;
  for (let i = 0; i < n; i++) {
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < k; c++) {
      const d = sqDist3(points[i], centroids[c]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    labels[i] = bestC;
    inertia += bestD;
  }

  return { labels, centroids, inertia, iterations };
}

function computeFeatureTolerance(points: [number, number, number][]): number {
  const n = points.length;
  if (n === 0) return 1e-4;
  let m0 = 0;
  let m1 = 0;
  let m2 = 0;
  for (let i = 0; i < n; i++) {
    m0 += points[i][0];
    m1 += points[i][1];
    m2 += points[i][2];
  }
  m0 /= n;
  m1 /= n;
  m2 /= n;
  let v0 = 0;
  let v1 = 0;
  let v2 = 0;
  for (let i = 0; i < n; i++) {
    v0 += (points[i][0] - m0) ** 2;
    v1 += (points[i][1] - m1) ** 2;
    v2 += (points[i][2] - m2) ** 2;
  }
  const meanVar = (v0 + v1 + v2) / (3 * n);
  return Math.max(1e-12, meanVar * 1e-4);
}

function runBestKMeans(
  points: [number, number, number][],
  k: number,
  nInit: number,
  randomState: number
) {
  const rng = mulberry32(randomState);
  const tol = computeFeatureTolerance(points);
  let best = runSingleKMeans(points, k, rng, tol);
  for (let init = 1; init < nInit; init++) {
    const candidate = runSingleKMeans(points, k, rng, tol);
    if (candidate.inertia < best.inertia) {
      best = candidate;
    }
  }
  return best;
}

function jacobiTop2Eigen(cov: number[][]): { vectors: [number[], number[]]; values: [number, number] } {
  // 3x3 symmetric covariance matrix eigen decomposition via Jacobi rotation
  const a = cov.map((row) => [...row]);
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];

  for (let sweep = 0; sweep < 30; sweep++) {
    for (let p = 0; p < 2; p++) {
      for (let q = p + 1; q < 3; q++) {
        const apq = a[p][q];
        if (Math.abs(apq) < 1e-12) continue;
        const tau = (a[q][q] - a[p][p]) / (2 * apq);
        const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        const app = a[p][p];
        const aqq = a[q][q];
        a[p][p] = app - t * apq;
        a[q][q] = aqq + t * apq;
        a[p][q] = 0;
        a[q][p] = 0;

        for (let r = 0; r < 3; r++) {
          if (r !== p && r !== q) {
            const arp = a[r][p];
            const arq = a[r][q];
            a[r][p] = c * arp - s * arq;
            a[p][r] = a[r][p];
            a[r][q] = s * arp + c * arq;
            a[q][r] = a[r][q];
          }
        }

        for (let r = 0; r < 3; r++) {
          const vrp = v[r][p];
          const vrq = v[r][q];
          v[r][p] = c * vrp - s * vrq;
          v[r][q] = s * vrp + c * vrq;
        }
      }
    }
  }

  const pairs = [0, 1, 2]
    .map((idx) => {
      const vec = [v[0][idx], v[1][idx], v[2][idx]];
      // svd_flip deterministic sign convention (largest absolute element is positive)
      let maxAbsIdx = 0;
      for (let j = 1; j < 3; j++) {
        if (Math.abs(vec[j]) > Math.abs(vec[maxAbsIdx])) maxAbsIdx = j;
      }
      if (vec[maxAbsIdx] < 0) {
        vec[0] = -vec[0];
        vec[1] = -vec[1];
        vec[2] = -vec[2];
      }
      return {
        val: Math.max(0, a[idx][idx]),
        vec,
      };
    })
    .sort((x, y) => y.val - x.val);

  return {
    vectors: [pairs[0].vec, pairs[1].vec],
    values: [pairs[0].val, pairs[1].val],
  };
}

export function computePca2D(points: [number, number, number][]): {
  coords: [number, number][];
  explainedVarianceRatio: [number, number];
} {
  const n = points.length;
  if (n === 0) return { coords: [], explainedVarianceRatio: [0.5, 0.5] };

  const mean = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    mean[0] += points[i][0];
    mean[1] += points[i][1];
    mean[2] += points[i][2];
  }
  mean[0] /= n;
  mean[1] /= n;
  mean[2] /= n;

  const cov = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const denom = Math.max(1, n - 1);
  for (let i = 0; i < n; i++) {
    const dx = points[i][0] - mean[0];
    const dy = points[i][1] - mean[1];
    const dz = points[i][2] - mean[2];
    cov[0][0] += dx * dx;
    cov[0][1] += dx * dy;
    cov[0][2] += dx * dz;
    cov[1][1] += dy * dy;
    cov[1][2] += dy * dz;
    cov[2][2] += dz * dz;
  }
  cov[1][0] = cov[0][1];
  cov[2][0] = cov[0][2];
  cov[2][1] = cov[1][2];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) cov[r][c] /= denom;
  }

  const totalVar = Math.max(1e-12, cov[0][0] + cov[1][1] + cov[2][2]);
  const { vectors, values } = jacobiTop2Eigen(cov);
  const v1 = vectors[0];
  const v2 = vectors[1];

  const coords: [number, number][] = points.map((p) => {
    const dx = p[0] - mean[0];
    const dy = p[1] - mean[1];
    const dz = p[2] - mean[2];
    return [
      dx * v1[0] + dy * v1[1] + dz * v1[2],
      dx * v2[0] + dy * v2[1] + dz * v2[2],
    ];
  });

  return {
    coords,
    explainedVarianceRatio: [values[0] / totalVar, values[1] / totalVar],
  };
}

function computeSilhouetteScore(points: [number, number, number][], labels: number[]): number {
  const nTotal = points.length;
  if (nTotal < 4) return 0;

  // Compute exact Silhouette Score on all points up to 15,000 (Online Retail has 4,334)
  const maxExact = 15000;
  let sampleIdx: number[];
  if (nTotal > maxExact) {
    const step = Math.floor(nTotal / maxExact);
    sampleIdx = [];
    for (let i = 0; i < nTotal && sampleIdx.length < maxExact; i += step) {
      sampleIdx.push(i);
    }
  } else {
    sampleIdx = Array.from({ length: nTotal }, (_, i) => i);
  }

  const n = sampleIdx.length;
  const uniqueLabels = Array.from(new Set(sampleIdx.map((idx) => labels[idx])));
  const k = uniqueLabels.length;
  if (k < 2) return 0;

  const labelToCompact = new Map<number, number>();
  uniqueLabels.forEach((lbl, idx) => labelToCompact.set(lbl, idx));

  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  const compactLabels = new Int32Array(n);
  const counts = new Int32Array(k);

  for (let i = 0; i < n; i++) {
    const p = points[sampleIdx[i]];
    x[i] = p[0];
    y[i] = p[1];
    z[i] = p[2];
    const c = labelToCompact.get(labels[sampleIdx[i]]) ?? 0;
    compactLabels[i] = c;
    counts[c]++;
  }

  const rowSums = new Float64Array(n * k);
  for (let i = 0; i < n; i++) {
    const xi = x[i];
    const yi = y[i];
    const zi = z[i];
    const ci = compactLabels[i];
    const baseI = i * k;
    for (let j = i + 1; j < n; j++) {
      const dx = xi - x[j];
      const dy = yi - y[j];
      const dz = zi - z[j];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      rowSums[baseI + compactLabels[j]] += d;
      rowSums[j * k + ci] += d;
    }
  }

  let totalSil = 0;
  for (let i = 0; i < n; i++) {
    const ci = compactLabels[i];
    const sameCount = counts[ci] - 1;
    if (sameCount <= 0) {
      continue;
    }
    const baseI = i * k;
    const a = rowSums[baseI + ci] / sameCount;

    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === ci || counts[c] === 0) continue;
      const avg = rowSums[baseI + c] / counts[c];
      if (avg < b) b = avg;
    }

    if (Number.isFinite(b)) {
      const denom = Math.max(a, b);
      totalSil += denom > 0 ? (b - a) / denom : 0;
    }
  }

  return totalSil / n;
}

function computeDaviesBouldinIndex(
  points: [number, number, number][],
  labels: number[],
  k: number
): number {
  const clusters = Array.from(new Set(labels));
  if (clusters.length < 2) return 0;

  const centroids: Record<number, [number, number, number]> = {};
  const counts: Record<number, number> = {};
  for (const c of clusters) {
    centroids[c] = [0, 0, 0];
    counts[c] = 0;
  }
  for (let i = 0; i < points.length; i++) {
    const c = labels[i];
    centroids[c][0] += points[i][0];
    centroids[c][1] += points[i][1];
    centroids[c][2] += points[i][2];
    counts[c]++;
  }
  for (const c of clusters) {
    if (counts[c] > 0) {
      centroids[c][0] /= counts[c];
      centroids[c][1] /= counts[c];
      centroids[c][2] /= counts[c];
    }
  }

  const scatters: Record<number, number> = {};
  for (const c of clusters) scatters[c] = 0;
  for (let i = 0; i < points.length; i++) {
    const c = labels[i];
    scatters[c] += Math.sqrt(sqDist3(points[i], centroids[c]));
  }
  for (const c of clusters) {
    scatters[c] = counts[c] > 0 ? scatters[c] / counts[c] : 0;
  }

  let sumMaxRatio = 0;
  for (const i of clusters) {
    let maxR = 0;
    for (const j of clusters) {
      if (i === j) continue;
      const dist = Math.sqrt(sqDist3(centroids[i], centroids[j]));
      const r = dist > 1e-12 ? (scatters[i] + scatters[j]) / dist : 0;
      if (r > maxR) maxR = r;
    }
    sumMaxRatio += maxR;
  }

  return k > 0 ? sumMaxRatio / clusters.length : 0;
}

function computeAdjustedRandIndex(labelsA: number[], labelsB: number[]): number {
  const n = labelsA.length;
  if (n < 2) return 1;

  const contingency = new Map<string, number>();
  const rowSums = new Map<number, number>();
  const colSums = new Map<number, number>();

  for (let i = 0; i < n; i++) {
    const a = labelsA[i];
    const b = labelsB[i];
    const key = `${a}_${b}`;
    contingency.set(key, (contingency.get(key) || 0) + 1);
    rowSums.set(a, (rowSums.get(a) || 0) + 1);
    colSums.set(b, (colSums.get(b) || 0) + 1);
  }

  const comb2 = (x: number) => (x * (x - 1)) / 2;
  let sumCombC = 0;
  for (const val of contingency.values()) sumCombC += comb2(val);

  let sumCombA = 0;
  for (const val of rowSums.values()) sumCombA += comb2(val);

  let sumCombB = 0;
  for (const val of colSums.values()) sumCombB += comb2(val);

  const totalComb = comb2(n);
  const expectedIndex = totalComb > 0 ? (sumCombA * sumCombB) / totalComb : 0;
  const maxIndex = 0.5 * (sumCombA + sumCombB);
  const denom = maxIndex - expectedIndex;
  if (Math.abs(denom) < 1e-12) return 1;
  return (sumCombC - expectedIndex) / denom;
}

function computePandasRanks(values: number[]): number[] {
  const n = values.length;
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(n);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && indexed[j + 1].v === indexed[i].v) {
      j++;
    }
    const avgRank = (i + 1 + (j + 1)) / 2;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function profileFourClusters(
  records: RFMRecord[],
  labels: number[],
  explicitMapping?: Record<number, SegmentLabel>
): {
  clusterToLabel: Record<number, SegmentLabel>;
  profiles: ClusterMappingInfo[];
} {
  const clusterIds = Array.from(new Set(labels)).sort((a, b) => a - b);
  const totalCustomers = records.length;
  const totalRevenueAll = records.reduce((s, r) => s + r.monetary, 0);

  const buckets = new Map<number, RFMRecord[]>();
  for (const cid of clusterIds) buckets.set(cid, []);
  for (let i = 0; i < records.length; i++) {
    const cid = labels[i];
    const arr = buckets.get(cid);
    if (arr) arr.push(records[i]);
    else buckets.set(cid, [records[i]]);
  }

  const rawStats = clusterIds.map((cid) => {
    const members = buckets.get(cid) || [];
    const recStats = computeDistributionStats(members.map((m) => m.recency));
    const freqStats = computeDistributionStats(members.map((m) => m.frequency));
    const monStats = computeDistributionStats(members.map((m) => m.monetary));
    const totalRev = members.reduce((s, m) => s + m.monetary, 0);

    return {
      cid,
      members,
      recStats,
      freqStats,
      monStats,
      totalRev,
      engScore: 0,
    };
  });

  // Penamaan segmen otomatis sesuai Notebook Bab 5.3:
  // z = prof[['Recency','Frequency','Monetary_rata2']].rank()
  // skor = -z.Recency + z.Frequency + z.Monetary_rata2
  const rRanks = computePandasRanks(rawStats.map((s) => s.recStats.mean));
  const fRanks = computePandasRanks(rawStats.map((s) => s.freqStats.mean));
  const mRanks = computePandasRanks(rawStats.map((s) => s.monStats.mean));
  rawStats.forEach((s, idx) => {
    s.engScore = -rRanks[idx] + fRanks[idx] + mRanks[idx];
  });

  const sortedByScore = [...rawStats].sort((a, b) => b.engScore - a.engScore);
  const orderedLabels: SegmentLabel[] = [
    'Pelanggan Terbaik',
    'Pelanggan Setia',
    'Pelanggan Baru / Potensial',
    'Pelanggan Tidak Aktif',
  ];

  const clusterToLabel: Record<number, SegmentLabel> = {};
  if (explicitMapping && Object.keys(explicitMapping).length >= clusterIds.length) {
    for (const cid of clusterIds) {
      clusterToLabel[cid] = explicitMapping[cid] || 'Pelanggan Tidak Aktif';
    }
  } else if (sortedByScore.length >= 4) {
    clusterToLabel[sortedByScore[0].cid] = 'Pelanggan Terbaik';
    clusterToLabel[sortedByScore[1].cid] = 'Pelanggan Setia';
    const sisa = sortedByScore.slice(2);
    let newestItem = sisa[0];
    for (const item of sisa) {
      if (item.recStats.mean < newestItem.recStats.mean) {
        newestItem = item;
      }
    }
    clusterToLabel[newestItem.cid] = 'Pelanggan Baru / Potensial';
    for (const item of sisa) {
      if (item.cid !== newestItem.cid) {
        clusterToLabel[item.cid] = 'Pelanggan Tidak Aktif';
      }
    }
  } else {
    sortedByScore.forEach((item, idx) => {
      clusterToLabel[item.cid] = orderedLabels[Math.min(idx, orderedLabels.length - 1)];
    });
  }

  const rationaleMap: Record<SegmentLabel, string> = {
    'Pelanggan Terbaik':
      'Berbelanja paling baru (Recency rendah) dengan frekuensi dan nilai belanja tertinggi.',
    'Pelanggan Setia':
      'Konsisten melakukan transaksi berulang dengan kontribusi pendapatan stabil.',
    'Pelanggan Baru / Potensial':
      'Baru bertransaksi atau memiliki frekuensi menengah dengan peluang peningkatan nilai belanja.',
    'Pelanggan Tidak Aktif':
      'Sudah lama tidak melakukan transaksi (Recency tinggi) dengan frekuensi dan belanja rendah.',
  };

  const profiles: ClusterMappingInfo[] = rawStats
    .map((s) => {
      const label = clusterToLabel[s.cid];
      const count = s.members.length;
      return {
        clusterId: s.cid,
        segmentLabel: label,
        customerCount: count,
        percentage: totalCustomers > 0 ? (count / totalCustomers) * 100 : 0,
        engagementScore: s.engScore,
        meanRecency: s.recStats.mean,
        meanFrequency: s.freqStats.mean,
        meanMonetary: s.monStats.mean,
        medianRecency: s.recStats.median,
        medianFrequency: s.freqStats.median,
        medianMonetary: s.monStats.median,
        totalRevenue: s.totalRev,
        revenueShare: totalRevenueAll > 0 ? (s.totalRev / totalRevenueAll) * 100 : 0,
        recencyStats: s.recStats,
        frequencyStats: s.freqStats,
        monetaryStats: s.monStats,
        rationale: rationaleMap[label],
      };
    })
    .sort((a, b) => orderedLabels.indexOf(a.segmentLabel) - orderedLabels.indexOf(b.segmentLabel));

  return { clusterToLabel, profiles };
}

export function runNotebookKMeansSegmentation(
  records: RFMRecord[],
  options?: { nClusters?: number; randomState?: number; nInit?: number }
): {
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
} {
  const nClusters = options?.nClusters ?? 4;
  const randomState = options?.randomState ?? 42;
  const nInit = options?.nInit ?? 10;

  const logR = records.map((r) => Math.log1p(Math.max(0, r.recency)));
  const logF = records.map((r) => Math.log1p(Math.max(0, r.frequency)));
  const logM = records.map((r) => Math.log1p(Math.max(0, r.monetary)));

  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
  const std = (arr: number[], m: number) => {
    const v = Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, arr.length));
    return v > 1e-9 ? v : 1;
  };

  const mR = mean(logR);
  const sR = std(logR, mR);
  const mF = mean(logF);
  const sF = std(logF, mF);
  const mM = mean(logM);
  const sM = std(logM, mM);

  const scaled: [number, number, number][] = records.map((_, i) => [
    (logR[i] - mR) / sR,
    (logF[i] - mF) / sF,
    (logM[i] - mM) / sM,
  ]);

  const primary = runBestKMeans(scaled, nClusters, nInit, randomState);
  const pca = computePca2D(scaled);
  const silhouetteScore = computeSilhouetteScore(scaled, primary.labels);
  const daviesBouldinIndex = computeDaviesBouldinIndex(scaled, primary.labels, nClusters);

  // Fungsi stabilitas sesuai notebook: latih ulang pada 80% sampel acak (10x), bandingkan ARI
  const subsampleRng = mulberry32(0);
  const nTotal = scaled.length;
  const subSize = Math.max(nClusters, Math.floor(0.8 * nTotal));
  const aris: number[] = [];
  for (let run = 0; run < 10; run++) {
    const indices = Array.from({ length: nTotal }, (_, idx) => idx);
    for (let i = 0; i < subSize; i++) {
      const j = i + Math.floor(subsampleRng() * (nTotal - i));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    const chosen = indices.slice(0, subSize);
    const subPoints = chosen.map((idx) => scaled[idx]);
    const refLabels = chosen.map((idx) => primary.labels[idx]);
    const alt = runBestKMeans(subPoints, nClusters, nInit, randomState);
    aris.push(computeAdjustedRandIndex(refLabels, alt.labels));
  }
  const stabilityAri = aris.reduce((a, b) => a + b, 0) / aris.length;

  const { clusterToLabel, profiles } = profileFourClusters(records, primary.labels);
  const smallestClusterPct = profiles.length > 0 ? Math.min(...profiles.map((p) => p.percentage)) : 0;

  const segmentedCustomers: SegmentedCustomer[] = records.map((rec, i) => ({
    ...rec,
    cluster: primary.labels[i],
    segmentLabel: clusterToLabel[primary.labels[i]],
    logRecency: logR[i],
    logFrequency: logF[i],
    logMonetary: logM[i],
    scaledRecency: scaled[i][0],
    scaledFrequency: scaled[i][1],
    scaledMonetary: scaled[i][2],
    pca1: pca.coords[i][0],
    pca2: pca.coords[i][1],
  }));

  const mlMetadata: MLMetadata = {
    engine: 'typescript-kmeans',
    engineDescription:
      'TypeScript Pipeline (np.log1p → StandardScaler → K-Means k=4, init=k-means++, n_init=10, random_state=42)',
    pythonIntegrated: false,
    joblibLoaded: false,
    nClusters,
    initMethod: 'k-means++',
    randomState,
    nInit,
    inertia: primary.inertia,
    iterations: primary.iterations,
    pcaExplainedVarianceRatio: pca.explainedVarianceRatio,
    evaluation: {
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
    },
    scalerParams: {
      logRecencyMean: mR,
      logRecencyStd: sR,
      logFreqMean: mF,
      logFreqStd: sF,
      logMonetaryMean: mM,
      logMonetaryStd: sM,
    },
    clusterProfiles: profiles,
    executedAtIso: new Date().toISOString(),
  };

  return { segmentedCustomers, mlMetadata };
}
