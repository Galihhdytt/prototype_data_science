# CustomerInsight — Backend Python FastAPI & Model Bundle

Backend ini mengimplementasikan pipeline resmi dari notebook `SegmentasiPelanggan_RFM_Clustering.ipynb` menggunakan **FastAPI + Pandas + Scikit-learn + Joblib**.

## File Model yang Dibutuhkan (`python_backend/model/` atau `model/`)

Letakkan file output notebook berikut di folder `python_backend/model/` (atau `model/` di root proyek):
- `rfm_kmeans_model.joblib` (berisi pipeline `log1p + StandardScaler + KMeans(k=4, init='k-means++', n_init=10, random_state=42)`, `cluster_to_segment`, `marketing_strategies`, `snapshot_date`, dan metrik evaluasi)
- `hasil_segmentasi.csv` (hasil segmentasi pelanggan dari notebook)
- `contoh_rfm.csv` (opsional, contoh input RFM)

Anda juga dapat mengunggah `rfm_kmeans_model.joblib` langsung melalui menu **Dataset Management** di frontend jika backend FastAPI sudah terhubung.

## Menjalankan Secara Lokal

```bash
cd python_backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Kemudian jalankan frontend di root proyek:

```bash
# Set URL backend (opsional jika ingin koneksi langsung)
export VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev
```

## Panduan Deployment Terpisah

1. **Backend Python FastAPI** → Deploy folder `python_backend/` ke **Render**, **Railway**, atau **Google Cloud Run**:
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Pastikan folder `model/` ikut ter-deploy atau unggah `rfm_kmeans_model.joblib` via `/api/model/upload-joblib`.
2. **Frontend React + Vite** → Deploy root proyek ke **Vercel**:
   - Tambahkan Environment Variable `VITE_API_BASE_URL` berisi URL publik backend FastAPI (mis. `https://customerinsight-api.onrender.com`).
