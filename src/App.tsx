import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { EmptyDatasetPrompt } from './components/common/EmptyDatasetPrompt.tsx';
import { Header } from './components/layout/Header.tsx';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { parseAndInspectExcelFile } from './dataProcessing/excelParser.ts';
import {
  parseNotebookSegmentationCsv,
  runPreprocessingAndRFM,
} from './dataProcessing/preprocessor.ts';
import { CustomerDetailPage } from './pages/CustomerDetailPage.tsx';
import { DatasetManagementPage } from './pages/DatasetManagementPage.tsx';
import { MarketingRecommendationPage } from './pages/MarketingRecommendationPage.tsx';
import { ModelEvaluationPage } from './pages/ModelEvaluationPage.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';
import { RfmAnalysisPage } from './pages/RfmAnalysisPage.tsx';
import { SegmentAnalysisPage } from './pages/SegmentAnalysisPage.tsx';
import { SegmentationPage } from './pages/SegmentationPage.tsx';
import {
  buildWorkspaceFromNotebookCsv,
  computeTopProductsBySegment,
  fetchBackendHealth,
  fetchBundleDashboardFromBackend,
  runSegmentationViaApi,
  uploadJoblibToBackend,
  type BackendHealthStatus,
} from './services/mlApiService.ts';
import type {
  AnalyticsWorkspace,
  DatasetInspection,
  PageId,
  RawTransactionRow,
  SegmentLabel,
} from './types/analytics.ts';
import { exportSegmentedCustomersToCsv, exportSummaryReport } from './utils/formatters.ts';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rawRows, setRawRows] = useState<RawTransactionRow[]>([]);
  const [inspection, setInspection] = useState<DatasetInspection | null>(null);
  const [workspace, setWorkspace] = useState<AnalyticsWorkspace | null>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [segmentFilter, setSegmentFilter] = useState<SegmentLabel | 'ALL'>('ALL');

  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshHealthAndAutoLoad = useCallback(async () => {
    const health = await fetchBackendHealth();
    setBackendHealth(health);
    if (health.pythonReachable && health.joblibLoaded) {
      try {
        setIsLoading(true);
        setLoadingMessage('Memuat model bundle rfm_kmeans_model.joblib dari FastAPI...');
        const bundleWs = await fetchBundleDashboardFromBackend();
        setWorkspace(bundleWs);
        setInspection(bundleWs.inspection);
        setSelectedCustomerId(bundleWs.segmentedCustomers[0]?.customerId ?? null);
      } catch {
        // Ignore auto-load if hasil_segmentasi.csv isn't present yet
      } finally {
        setIsLoading(false);
        setLoadingMessage('');
      }
    }
  }, []);

  useEffect(() => {
    refreshHealthAndAutoLoad();
  }, [refreshHealthAndAutoLoad]);

  const executePipelineFromRaw = async (
    rows: RawTransactionRow[],
    insp: DatasetInspection
  ) => {
    setLoadingMessage('Menjalankan pembersihan 6 aturan & perhitungan RFM...');
    await new Promise((r) => setTimeout(r, 20));

    const prepResult = runPreprocessingAndRFM(rows);
    if (prepResult.rfmRecords.length < 4) {
      throw new Error(
        `Setelah cleaning hanya tersisa ${prepResult.rfmRecords.length} pelanggan valid. Minimal 4 pelanggan diperlukan untuk K-Means Clustering (k=4).`
      );
    }

    setLoadingMessage(
      'Menjalankan np.log1p → StandardScaler → K-Means (k=4, init=k-means++, n_init=10, seed=42) + PCA...'
    );
    await new Promise((r) => setTimeout(r, 20));

    const { segmentedCustomers, mlMetadata } = await runSegmentationViaApi(prepResult.rfmRecords);
    const segmentTopProducts = computeTopProductsBySegment(
      segmentedCustomers,
      prepResult.customerTransactionsIndex
    );

    setWorkspace({
      inspection: insp,
      previewRows: rows.slice(0, 200),
      preprocessing: prepResult.preprocessing,
      cleanTransactions: prepResult.cleanTransactions,
      rfmRecords: prepResult.rfmRecords,
      rfmStats: prepResult.rfmStats,
      segmentedCustomers,
      mlMetadata,
      customerTransactionsIndex: prepResult.customerTransactionsIndex,
      segmentTopProducts,
    });

    setSelectedCustomerId(segmentedCustomers[0]?.customerId ?? null);
    setSegmentFilter('ALL');
  };

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage(`Memuat ${file.name}...`);

    try {
      const { rawRows: parsedRows, inspection: insp } = await parseAndInspectExcelFile(
        file,
        (msg) => setLoadingMessage(msg)
      );
      setRawRows(parsedRows);
      setInspection(insp);

      await executePipelineFromRaw(parsedRows, insp);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses file dataset.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleCsvResultSelected = async (file: File) => {
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage(`Memuat hasil segmentasi notebook (${file.name})...`);
    try {
      const { rows } = await parseNotebookSegmentationCsv(file);
      const ws = buildWorkspaceFromNotebookCsv(file.name, file.size, rows);
      setRawRows([]);
      setInspection(ws.inspection);
      setWorkspace(ws);
      setSelectedCustomerId(ws.segmentedCustomers[0]?.customerId ?? null);
      setSegmentFilter('ALL');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal membaca file hasil_segmentasi.csv.'
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleUploadJoblib = async (file: File) => {
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage(`Mengunggah ${file.name} ke backend FastAPI...`);
    try {
      await uploadJoblibToBackend(file);
      await refreshHealthAndAutoLoad();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal mengunggah model joblib.');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleLoadFromBackendBundle = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage('Memuat data dari model bundle FastAPI...');
    try {
      const bundleWs = await fetchBundleDashboardFromBackend();
      setRawRows([]);
      setInspection(bundleWs.inspection);
      setWorkspace(bundleWs);
      setSelectedCustomerId(bundleWs.segmentedCustomers[0]?.customerId ?? null);
      setSegmentFilter('ALL');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal memuat hasil dari model bundle FastAPI.'
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleRerunPreprocessing = async () => {
    if (!inspection || rawRows.length === 0) return;
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await executePipelineFromRaw(rawRows, inspection);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menjalankan analisis ulang.'
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleResetDataset = () => {
    setRawRows([]);
    setInspection(null);
    setWorkspace(null);
    setSelectedCustomerId(null);
    setSegmentFilter('ALL');
    setErrorMessage(null);
    setActivePage('overview');
  };

  const handleNavigate = (page: PageId, nextSegmentFilter?: SegmentLabel | 'ALL') => {
    if (nextSegmentFilter) {
      setSegmentFilter(nextSegmentFilter);
    }
    setActivePage(page);
  };

  const handleSelectCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    setActivePage('customer-detail');
  };

  const backendStatusLabel = backendHealth?.pythonReachable
    ? backendHealth.joblibLoaded
      ? 'FastAPI + joblib'
      : 'FastAPI Aktif'
    : 'TypeScript Pipeline';

  const renderMainContent = () => {
    if (activePage === 'dataset') {
      return (
        <DatasetManagementPage
          workspace={workspace}
          rawRows={rawRows}
          inspection={inspection}
          backendHealth={backendHealth}
          isLoading={isLoading}
          loadingMessage={loadingMessage}
          onFileSelected={handleFileSelected}
          onCsvResultSelected={handleCsvResultSelected}
          onUploadJoblib={handleUploadJoblib}
          onLoadFromBackendBundle={handleLoadFromBackendBundle}
          onRefreshBackendHealth={refreshHealthAndAutoLoad}
          onRerunPreprocessing={handleRerunPreprocessing}
          onResetDataset={handleResetDataset}
        />
      );
    }

    if (!workspace) {
      const pageTitles: Record<PageId, string> = {
        overview: 'Dashboard Overview',
        dataset: 'Dataset Management',
        rfm: 'RFM Analysis',
        segmentation: 'Customer Segmentation',
        'customer-detail': 'Customer Detail',
        segments: 'Segment Analysis',
        recommendations: 'Marketing Recommendation',
        evaluation: 'Model Evaluation',
      };
      return (
        <EmptyDatasetPrompt
          pageName={pageTitles[activePage]}
          backendHealth={backendHealth}
          onFileSelected={handleFileSelected}
          onCsvResultSelected={handleCsvResultSelected}
          onLoadFromBackendBundle={handleLoadFromBackendBundle}
          onGoToDatasetPage={() => setActivePage('dataset')}
          isLoading={isLoading}
        />
      );
    }

    switch (activePage) {
      case 'overview':
        return <OverviewPage workspace={workspace} onNavigate={handleNavigate} />;
      case 'rfm':
        return (
          <RfmAnalysisPage
            workspace={workspace}
            onSelectCustomer={handleSelectCustomer}
          />
        );
      case 'segmentation':
        return (
          <SegmentationPage
            workspace={workspace}
            segmentFilter={segmentFilter}
            onChangeSegmentFilter={setSegmentFilter}
            onSelectCustomer={handleSelectCustomer}
          />
        );
      case 'customer-detail':
        return (
          <CustomerDetailPage
            workspace={workspace}
            selectedCustomerId={selectedCustomerId}
            onSelectCustomer={setSelectedCustomerId}
            onBackToSegmentation={() => setActivePage('segmentation')}
          />
        );
      case 'segments':
        return (
          <SegmentAnalysisPage
            workspace={workspace}
            onViewSegmentCustomers={(label) => {
              setSegmentFilter(label);
              setActivePage('segmentation');
            }}
          />
        );
      case 'recommendations':
        return (
          <MarketingRecommendationPage
            workspace={workspace}
            onViewSegmentCustomers={(label) => {
              setSegmentFilter(label);
              setActivePage('segmentation');
            }}
          />
        );
      case 'evaluation':
        return <ModelEvaluationPage workspace={workspace} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F3F4F6] text-[#111827]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
        className="sr-only"
      />

      <Sidebar
        activePage={activePage}
        onNavigate={(page) => handleNavigate(page)}
        hasData={Boolean(workspace)}
        fileName={inspection?.fileName ?? null}
        snapshotDateIso={workspace?.preprocessing.snapshotDateIso ?? null}
        processingTimeMs={workspace?.preprocessing.processingTimeMs ?? null}
        backendStatusLabel={backendStatusLabel}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          activePage={activePage}
          hasData={Boolean(workspace)}
          customerCount={workspace?.preprocessing.uniqueCustomers ?? 0}
          transactionCount={workspace?.preprocessing.finalCleanTransactions ?? 0}
          snapshotDateIso={workspace?.preprocessing.snapshotDateIso ?? null}
          selectedCustomerId={selectedCustomerId}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onTriggerUpload={() => fileInputRef.current?.click()}
          onExportCsv={() =>
            workspace &&
            exportSegmentedCustomersToCsv(workspace.segmentedCustomers, 'hasil_segmentasi.csv')
          }
          onExportReport={() => workspace && exportSummaryReport(workspace)}
          onResetDataset={handleResetDataset}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto space-y-5">
          {isLoading && (
            <div className="bg-white border border-blue-200 rounded-xl px-4 py-3.5 flex items-center gap-3 text-sm text-[#111827]">
              <Loader2 className="h-4 w-4 text-[#2563EB] animate-spin shrink-0" />
              <span className="font-medium">{loadingMessage || 'Memproses data...'}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-3.5 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-xs font-medium text-red-700 hover:underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}
