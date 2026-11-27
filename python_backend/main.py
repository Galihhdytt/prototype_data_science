import io
import os
from datetime import timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import adjusted_rand_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = Path(os.getenv("MODEL_DIR", BASE_DIR / "model"))
if not MODEL_DIR.exists() and (BASE_DIR.parent / "model").exists():
    MODEL_DIR = BASE_DIR.parent / "model"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

JOBLIB_PATH = MODEL_DIR / "rfm_kmeans_model.joblib"
RESULT_CSV_PATH = MODEL_DIR / "hasil_segmentasi.csv"
SAMPLE_RFM_PATH = MODEL_DIR / "contoh_rfm.csv"

NON_PRODUCT_CODES = {
    "POST",
    "DOT",
    "M",
    "BANK CHARGES",
    "C2",
    "CRUK",
    "S",
    "AMAZONFEE",
    "B",
    "D",
    "m",
}

app = FastAPI(
    title="CustomerInsight Python ML API",
    description="Backend FastAPI resmi untuk Segmentasi Pelanggan RFM + K-Means (k=4) sesuai SegmentasiPelanggan_RFM_Clustering.ipynb",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class RFMInputRecord(BaseModel):
    customerId: str
    recency: float
    frequency: float
    monetary: float


class SegmentRequest(BaseModel):
    records: List[RFMInputRecord]
    n_clusters: int = 4
    random_state: int = 42
    n_init: int = 10


def load_joblib_bundle() -> Optional[Dict[str, Any]]:
    if not JOBLIB_PATH.exists():
        return None
    loaded = joblib.load(JOBLIB_PATH)
    if isinstance(loaded, dict):
        return loaded
    return {"pipeline": loaded}


def compute_stability_ari(scaled: np.ndarray, primary_labels: np.ndarray, n_clusters: int, n_init: int) -> float:
    aris = []
    for seed in (0, 7, 21):
        km = KMeans(n_clusters=n_clusters, init="k-means++", n_init=n_init, random_state=seed)
        alt_labels = km.fit_predict(scaled)
        aris.append(float(adjusted_rand_score(primary_labels, alt_labels)))
    return float(np.mean(aris))


def clean_and_compute_rfm(df_raw: pd.DataFrame):
    raw_count = len(df_raw)
    df = df_raw.copy()

    # 1. Hapus CustomerID kosong
    df = df.dropna(subset=["CustomerID"])
    after_customer = len(df)

    # 2. Hapus duplikat
    df = df.drop_duplicates()
    after_dedup = len(df)

    # 3. Hapus InvoiceNo awalan C
    df["InvoiceNo"] = df["InvoiceNo"].astype(str).str.strip()
    df = df[~df["InvoiceNo"].str.upper().str.startswith("C")]
    after_cancel = len(df)

    # 4. Hapus Quantity <= 0
    df["Quantity"] = pd.to_numeric(df["Quantity"], errors="coerce")
    df = df[df["Quantity"] > 0]
    after_qty = len(df)

    # 5. Hapus UnitPrice <= 0
    df["UnitPrice"] = pd.to_numeric(df["UnitPrice"], errors="coerce")
    df = df[df["UnitPrice"] > 0]
    after_price = len(df)

    # 6. Hapus kode non-produk
    df["StockCode"] = df["StockCode"].astype(str).str.strip()
    df = df[~df["StockCode"].isin(NON_PRODUCT_CODES)]
    after_non_product = len(df)

    # Parse tanggal dan hitung Total
    df["InvoiceDate"] = pd.to_datetime(df["InvoiceDate"], errors="coerce")
    df = df.dropna(subset=["InvoiceDate"])
    after_valid_date = len(df)

    df["CustomerID"] = df["CustomerID"].astype(str).str.strip().str.replace(r"\.0$", "", regex=True)
    df["Total"] = df["Quantity"] * df["UnitPrice"]

    max_date = df["InvoiceDate"].max()
    snapshot_date = max_date.normalize() + timedelta(days=1)

    rfm = (
        df.groupby("CustomerID", as_index=False)
        .agg(
            Recency=("InvoiceDate", lambda s: int((snapshot_date - s.max().normalize()).days)),
            Frequency=("InvoiceNo", "nunique"),
            Monetary=("Total", "sum"),
            TransactionCount=("InvoiceNo", "count"),
            LastPurchaseDate=("InvoiceDate", "max"),
            FirstPurchaseDate=("InvoiceDate", "min"),
            Country=("Country", lambda s: s.mode().iloc[0] if not s.mode().empty else "Unknown"),
        )
    )
    rfm["Recency"] = rfm["Recency"].clip(lower=1)
    rfm["Monetary"] = rfm["Monetary"].round(2)

    summary = {
        "rawRowCount": raw_count,
        "afterDropMissingCustomer": after_customer,
        "removedMissingCustomer": raw_count - after_customer,
        "afterDeduplication": after_dedup,
        "removedDuplicates": after_customer - after_dedup,
        "afterRemoveCancellations": after_cancel,
        "removedCancellations": after_dedup - after_cancel,
        "afterPositiveQuantity": after_qty,
        "removedNonPositiveQuantity": after_cancel - after_qty,
        "afterPositivePrice": after_price,
        "removedNonPositivePrice": after_qty - after_price,
        "afterRemoveNonProductCodes": after_non_product,
        "removedNonProductCodes": after_price - after_non_product,
        "afterValidDate": after_valid_date,
        "removedInvalidDates": after_non_product - after_valid_date,
        "finalCleanTransactions": after_valid_date,
        "uniqueCustomers": len(rfm),
        "totalRevenue": float(df["Total"].sum()),
        "snapshotDateIso": snapshot_date.isoformat(),
    }

    return df, rfm, summary


@app.get("/health")
@app.get("/api/health")
def health():
    bundle = load_joblib_bundle()
    return {
        "status": "ok",
        "engine": "python-joblib" if bundle is not None else "python-sklearn",
        "pythonConfigured": True,
        "pythonReachable": True,
        "joblibLoaded": bundle is not None,
        "joblibPath": str(JOBLIB_PATH),
        "hasHasilSegmentasiCsv": RESULT_CSV_PATH.exists(),
        "hasContohRfmCsv": SAMPLE_RFM_PATH.exists(),
        "snapshotDate": str(bundle.get("snapshot_date")) if bundle and "snapshot_date" in bundle else None,
    }


@app.post("/api/model/upload-joblib")
async def upload_joblib(file: UploadFile = File(...)):
    if not file.filename or not file.filename.endswith(".joblib"):
        raise HTTPException(status_code=400, detail="File harus berformat .joblib")
    content = await file.read()
    JOBLIB_PATH.write_bytes(content)
    try:
        bundle = load_joblib_bundle()
    except Exception as exc:
        JOBLIB_PATH.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"File joblib tidak valid: {exc}")
    return {
        "status": "ok",
        "message": "Model rfm_kmeans_model.joblib berhasil diunggah dan dimuat.",
        "keys": list(bundle.keys()) if bundle else [],
    }


@app.get("/api/bundle/dashboard")
def get_bundle_dashboard():
    bundle = load_joblib_bundle()
    if bundle is None:
        raise HTTPException(
            status_code=404,
            detail="Model rfm_kmeans_model.joblib belum tersedia di server. Silakan unggah model joblib terlebih dahulu.",
        )

    if not RESULT_CSV_PATH.exists():
        raise HTTPException(
            status_code=404,
            detail="File model/hasil_segmentasi.csv belum tersedia. Silakan unggah hasil_segmentasi.csv atau dataset Online Retail.",
        )

    df_seg = pd.read_csv(RESULT_CSV_PATH)
    required = {"CustomerID", "Recency", "Frequency", "Monetary"}
    if not required.issubset(set(df_seg.columns)):
        raise HTTPException(status_code=400, detail="Kolom RFM pada hasil_segmentasi.csv tidak lengkap.")

    features_log = np.log1p(np.maximum(df_seg[["Recency", "Frequency", "Monetary"]].values, 0))
    scaler = StandardScaler()
    scaled = scaler.fit_transform(features_log)

    pca = PCA(n_components=2, random_state=42)
    pca_coords = pca.fit_transform(scaled)

    cluster_col = "Cluster" if "Cluster" in df_seg.columns else None
    seg_col = next((c for c in ["Segment", "Segment_Label", "Segmen"] if c in df_seg.columns), None)

    if cluster_col is None or seg_col is None:
        km = KMeans(n_clusters=4, init="k-means++", n_init=10, random_state=42)
        labels = km.fit_predict(scaled)
        inertia = float(km.inertia_)
        n_iter = int(km.n_iter_)
    else:
        labels = df_seg[cluster_col].astype(int).values
        inertia = float(bundle.get("inertia", 0.0))
        n_iter = int(bundle.get("n_iter", 0))

    sil = float(silhouette_score(scaled, labels, sample_size=min(1000, len(scaled)), random_state=42))
    dbi = float(davies_bouldin_score(scaled, labels))
    ari = float(bundle.get("stability_ari", compute_stability_ari(scaled, labels, 4, 10)))

    return {
        "source": "python-joblib-bundle",
        "joblibLoaded": True,
        "bundleMetadata": {
            "snapshotDate": str(bundle.get("snapshot_date", "")),
            "clusterToSegment": bundle.get("cluster_to_segment", {}),
            "marketingStrategies": bundle.get("marketing_strategies", {}),
            "evaluationMetrics": bundle.get("evaluation_metrics", {}),
        },
        "records": [
            {
                "customerId": str(row.CustomerID),
                "recency": float(row.Recency),
                "frequency": float(row.Frequency),
                "monetary": float(row.Monetary),
                "cluster": int(labels[i]),
                "segmentLabel": str(getattr(row, seg_col)) if seg_col else None,
                "pca1": float(pca_coords[i, 0]),
                "pca2": float(pca_coords[i, 1]),
                "scaledRecency": float(scaled[i, 0]),
                "scaledFrequency": float(scaled[i, 1]),
                "scaledMonetary": float(scaled[i, 2]),
            }
            for i, row in enumerate(df_seg.itertuples(index=False))
        ],
        "pcaExplainedVarianceRatio": [float(pca.explained_variance_ratio_[0]), float(pca.explained_variance_ratio_[1])],
        "inertia": inertia,
        "iterations": n_iter,
        "silhouetteScore": sil,
        "daviesBouldinIndex": dbi,
        "stabilityAri": ari,
    }


@app.post("/api/analyze-file")
async def analyze_uploaded_dataset(file: UploadFile = File(...)):
    bundle = load_joblib_bundle()
    content = await file.read()
    filename = (file.filename or "").lower()

    if filename.endswith(".csv"):
        df_raw = pd.read_csv(io.BytesIO(content))
    elif filename.endswith(".xlsx") or filename.endswith(".xls"):
        df_raw = pd.read_excel(io.BytesIO(content))
    else:
        raise HTTPException(status_code=400, detail="Format file harus .xlsx, .xls, atau .csv")

    _, rfm, prep_summary = clean_and_compute_rfm(df_raw)
    if len(rfm) < 4:
        raise HTTPException(status_code=400, detail="Minimal 4 pelanggan unik diperlukan setelah preprocessing.")

    features_log = np.log1p(np.maximum(rfm[["Recency", "Frequency", "Monetary"]].values, 0))

    if bundle is not None and "pipeline" in bundle:
        pipeline = bundle["pipeline"]
        labels = pipeline.predict(rfm[["Recency", "Frequency", "Monetary"]].values)
        scaler = StandardScaler()
        scaled = scaler.fit_transform(features_log)
        inertia = float(bundle.get("inertia", 0.0))
        n_iter = int(bundle.get("n_iter", 0))
    else:
        scaler = StandardScaler()
        scaled = scaler.fit_transform(features_log)
        km = KMeans(n_clusters=4, init="k-means++", n_init=10, random_state=42)
        labels = km.fit_predict(scaled)
        inertia = float(km.inertia_)
        n_iter = int(km.n_iter_)

    pca = PCA(n_components=2, random_state=42)
    pca_coords = pca.fit_transform(scaled)

    sil = float(silhouette_score(scaled, labels, sample_size=min(1000, len(scaled)), random_state=42))
    dbi = float(davies_bouldin_score(scaled, labels))
    ari = compute_stability_ari(scaled, labels, 4, 10)

    cluster_to_segment = bundle.get("cluster_to_segment", {}) if bundle else {}

    return {
        "engine": "python-joblib" if bundle is not None else "python-sklearn",
        "joblibLoaded": bundle is not None,
        "preprocessing": prep_summary,
        "clusterToSegment": cluster_to_segment,
        "pcaExplainedVarianceRatio": [float(pca.explained_variance_ratio_[0]), float(pca.explained_variance_ratio_[1])],
        "inertia": inertia,
        "iterations": n_iter,
        "silhouetteScore": sil,
        "daviesBouldinIndex": dbi,
        "stabilityAri": ari,
        "records": [
            {
                "customerId": str(row.CustomerID),
                "country": str(row.Country),
                "recency": int(row.Recency),
                "frequency": int(row.Frequency),
                "monetary": float(row.Monetary),
                "transactionCount": int(row.TransactionCount),
                "lastPurchaseDate": row.LastPurchaseDate.isoformat(),
                "firstPurchaseDate": row.FirstPurchaseDate.isoformat(),
                "cluster": int(labels[i]),
                "segmentLabel": cluster_to_segment.get(int(labels[i])),
                "pca1": float(pca_coords[i, 0]),
                "pca2": float(pca_coords[i, 1]),
                "scaledRecency": float(scaled[i, 0]),
                "scaledFrequency": float(scaled[i, 1]),
                "scaledMonetary": float(scaled[i, 2]),
            }
            for i, row in enumerate(rfm.itertuples(index=False))
        ],
    }


@app.post("/segment")
@app.post("/api/ml/segment")
def segment_customers(payload: SegmentRequest):
    if len(payload.records) < payload.n_clusters:
        raise HTTPException(
            status_code=400,
            detail=f"Minimal {payload.n_clusters} pelanggan dibutuhkan untuk clustering.",
        )

    bundle = load_joblib_bundle()
    df = pd.DataFrame([r.model_dump() for r in payload.records])
    df["log_recency"] = np.log1p(np.maximum(df["recency"], 0))
    df["log_frequency"] = np.log1p(np.maximum(df["frequency"], 0))
    df["log_monetary"] = np.log1p(np.maximum(df["monetary"], 0))

    features_log = df[["log_recency", "log_frequency", "log_monetary"]].values

    scaler = StandardScaler()
    scaled = scaler.fit_transform(features_log)

    if bundle is not None and "pipeline" in bundle and payload.n_clusters == 4:
        pipeline = bundle["pipeline"]
        labels = pipeline.predict(df[["recency", "frequency", "monetary"]].values)
        inertia = float(bundle.get("inertia", 0.0))
        n_iter = int(bundle.get("n_iter", 0))
        engine_name = "python-joblib"
    else:
        kmeans = KMeans(
            n_clusters=payload.n_clusters,
            init="k-means++",
            n_init=payload.n_init,
            random_state=payload.random_state,
        )
        labels = kmeans.fit_predict(scaled)
        inertia = float(kmeans.inertia_)
        n_iter = int(kmeans.n_iter_)
        engine_name = "python-sklearn"

    pca = PCA(n_components=2, random_state=payload.random_state)
    pca_coords = pca.fit_transform(scaled)

    sil = float(
        silhouette_score(
            scaled,
            labels,
            sample_size=min(1000, len(scaled)),
            random_state=payload.random_state,
        )
    )
    dbi = float(davies_bouldin_score(scaled, labels))
    ari = compute_stability_ari(scaled, labels, payload.n_clusters, payload.n_init)

    cluster_to_segment = bundle.get("cluster_to_segment", {}) if bundle else {}

    return {
        "engine": engine_name,
        "pythonIntegrated": True,
        "joblibLoaded": bundle is not None,
        "clusterToSegment": cluster_to_segment,
        "labels": [int(x) for x in labels],
        "logRecency": df["log_recency"].tolist(),
        "logFrequency": df["log_frequency"].tolist(),
        "logMonetary": df["log_monetary"].tolist(),
        "scaledFeatures": scaled.tolist(),
        "pcaCoords": pca_coords.tolist(),
        "pcaExplainedVarianceRatio": [
            float(pca.explained_variance_ratio_[0]),
            float(pca.explained_variance_ratio_[1]),
        ],
        "inertia": inertia,
        "silhouetteScore": sil,
        "daviesBouldinIndex": dbi,
        "stabilityAri": ari,
        "iterations": n_iter,
        "scalerParams": {
            "logRecencyMean": float(scaler.mean_[0]),
            "logRecencyStd": float(scaler.scale_[0]),
            "logFreqMean": float(scaler.mean_[1]),
            "logFreqStd": float(scaler.scale_[1]),
            "logMonetaryMean": float(scaler.mean_[2]),
            "logMonetaryStd": float(scaler.scale_[2]),
        },
    }
