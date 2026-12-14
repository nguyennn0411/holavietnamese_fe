/**
 * Khu nhập/xuất bài văn hóa bằng file Excel: tải mẫu, kiểm tra file, nhập.
 */
import { useRef, useState } from 'react';
// Culture article Excel import: same flow and UI as AiScenarioWorkbookPanel, backed by /culture/articles/workbook.
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Files,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { BilingualText, useBilingualLabel } from '@/shared/components/common/BilingualText';
import { backOfficeCultureAiService } from '@/features/ai/api/backOfficeCultureAiService';
import '@/features/learning/management/styles/course-studio.css';

// Tải file Excel xuống máy.
function downloadWorkbook(blob, filename) {
  const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob]));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Hiển thị dung lượng file (KB/MB).
function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Panel nhập/xuất.
export function CultureArticleWorkbookPanel({ basePath = '/content/culture', busy, onBusyChange }) {
  const label = useBilingualLabel();
  const fileInputRef = useRef(null);
  const [fileItems, setFileItems] = useState([]);
  const [importedArticles, setImportedArticles] = useState([]);
  const [working, setWorking] = useState(false);
  const [batchProgress, setBatchProgress] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expandedErrors, setExpandedErrors] = useState({});
  const [error, setError] = useState('');

  const locked = busy || working;

  const appendFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const nonExcel = incoming.filter((f) => !f.name.toLowerCase().endsWith('.xlsx'));
    const excelFiles = incoming.filter((f) => f.name.toLowerCase().endsWith('.xlsx'));
    if (nonExcel.length > 0) {
      setError(
        label(
          `Đã bỏ qua ${nonExcel.length} file không đúng định dạng .xlsx: ${nonExcel.map((f) => f.name).join(', ')}`,
          `Skipped ${nonExcel.length} non-.xlsx file(s): ${nonExcel.map((f) => f.name).join(', ')}`,
        ),
      );
    } else {
      setError('');
    }
    if (excelFiles.length === 0) return;

    setFileItems((prev) => {
      const next = [...prev];
      for (const f of excelFiles) {
        if (!next.some((item) => item.name === f.name && item.size === f.size)) {
          next.push({
            id: `${f.name}-${f.size}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            file: f,
            name: f.name,
            size: f.size,
            formattedSize: formatFileSize(f.size),
            status: 'pending',
            preview: null,
            errors: [],
            errorMessage: null,
            importedCount: 0,
          });
        }
      }
      return next;
    });
  };

  const removeFile = (id) => setFileItems((prev) => prev.filter((item) => item.id !== id));
  const clearAllFiles = () => {
    setFileItems([]);
    setExpandedErrors({});
    setError('');
  };

  const validateItem = async (item) => {
    setFileItems((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, status: 'validating', errors: [], errorMessage: null } : f)),
    );
    try {
      const result = await backOfficeCultureAiService.articleWorkbookValidate(item.file);
      const isValid = Boolean(result?.valid);
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      setFileItems((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: isValid ? 'valid' : 'invalid',
                preview: result,
                errors,
                errorMessage: isValid ? null : errors[0] || label('File chưa đúng cấu trúc yêu cầu.'),
              }
            : f,
        ),
      );
      if (!isValid && errors.length > 0) {
        setExpandedErrors((prev) => ({ ...prev, [item.id]: true }));
      }
      return { success: true, valid: isValid };
    } catch (err) {
      const msg = err?.message || label('Không thể kiểm tra file.');
      setFileItems((prev) =>
        prev.map((f) =>
          f.id === item.id ? { ...f, status: 'invalid', preview: null, errors: [msg], errorMessage: msg } : f,
        ),
      );
      setExpandedErrors((prev) => ({ ...prev, [item.id]: true }));
      return { success: false, valid: false };
    }
  };

  const validateAllFiles = async () => {
    const targets = fileItems.filter((f) => ['pending', 'invalid', 'error'].includes(f.status));
    if (targets.length === 0) return;
    setWorking(true);
    onBusyChange?.(true);
    setError('');
    try {
      for (const target of targets) {
        await validateItem(target);
      }
    } finally {
      setWorking(false);
      onBusyChange?.(false);
    }
  };

  const importItem = async (item) => {
    setFileItems((prev) =>
      prev.map((f) => (f.id === item.id ? { ...f, status: 'importing', errorMessage: null } : f)),
    );
    try {
      const result = await backOfficeCultureAiService.articleWorkbookImport(item.file);
      const createdList = Array.isArray(result?.articles) ? result.articles : [];
      const count = result?.importedCount ?? createdList.length;
      setFileItems((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, status: 'imported', importedCount: count } : f)),
      );
      if (createdList.length > 0) {
        setImportedArticles((prev) => {
          const merged = [...prev];
          for (const sc of createdList) {
            if (!merged.some((existing) => existing.id === sc.id)) {
              merged.push({ ...sc, filename: item.name });
            }
          }
          return merged;
        });
      }
      return { success: true, count };
    } catch (err) {
      const msg = err?.message || label('Không thể import bài viết từ file này.');
      setFileItems((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, status: 'error', errorMessage: msg } : f)),
      );
      return { success: false, error: msg };
    }
  };

  const importAllValidFiles = async () => {
    const validFiles = fileItems.filter((f) => f.status === 'valid');
    if (validFiles.length === 0) return;
    setWorking(true);
    onBusyChange?.(true);
    setError('');
    try {
      for (let i = 0; i < validFiles.length; i++) {
        const item = validFiles[i];
        setBatchProgress({ current: i + 1, total: validFiles.length, name: item.name });
        await importItem(item);
      }
    } finally {
      setBatchProgress(null);
      setWorking(false);
      onBusyChange?.(false);
    }
  };

  const validCount = fileItems.filter((f) => f.status === 'valid').length;
  const invalidCount = fileItems.filter((f) => f.status === 'invalid').length;
  const pendingCount = fileItems.filter((f) => f.status === 'pending').length;

  return (
    <section className="studio-panel studio-workbook" aria-label={label('Nhập bài viết văn hóa từ Excel')}>
      <div className="studio-section-heading">
        <div>
          <span className="wb-badge-feature">
            <Files size={13} />
            <BilingualText vi="HỖ TRỢ IMPORT NHIỀU FILE CÙNG LÚC" en="BATCH MULTI-FILE IMPORT SUPPORTED" />
          </span>
          <h2>
            <FileSpreadsheet size={26} className="text-emerald-600" />
            <BilingualText vi="Thêm bài viết văn hóa từ file Excel" en="Import Culture Articles from Excel" />
          </h2>
          <p>
            <BilingualText
              vi="Tải file mẫu chuẩn, điền thông tin bài viết (nhiều dòng trong sheet ARTICLES) rồi tải lên một hoặc nhiều file Excel (.xlsx). Hệ thống sẽ tự động tạo các bài viết nháp (DRAFT)."
              en="Download the standard template, fill in articles (one or more rows in ARTICLES), and upload .xlsx files to create DRAFT articles automatically."
            />
          </p>
        </div>
      </div>

      <div className="wb-steps-grid" aria-label={label('Quy trình import bài viết văn hóa')}>
        <div className="wb-step-card">
          <span className="wb-step-num">1</span>
          <div className="wb-step-content">
            <strong><BilingualText vi="Tải file mẫu" en="Download Template" /></strong>
            <span><BilingualText vi="Lấy file .xlsx mẫu gồm hướng dẫn và 2 bài viết văn hóa ví dụ." en="Get the .xlsx template with instructions and 2 sample culture articles." /></span>
          </div>
        </div>
        <div className="wb-step-card">
          <span className="wb-step-num">2</span>
          <div className="wb-step-content">
            <strong><BilingualText vi="Điền dữ liệu bài viết" en="Fill Article Data" /></strong>
            <span><BilingualText vi="Mỗi dòng trong sheet ARTICLES là một bài viết (tiêu đề, nội dung, danh mục, trình độ, cụm từ hữu ích)." en="Each row in ARTICLES defines one article (title, content, category, level, useful phrases)." /></span>
          </div>
        </div>
        <div className="wb-step-card">
          <span className="wb-step-num">3</span>
          <div className="wb-step-content">
            <strong><BilingualText vi="Kiểm tra & Import" en="Verify & Import" /></strong>
            <span><BilingualText vi="Chọn một hoặc nhiều file, hệ thống kiểm tra và tạo bài viết nháp tự động." en="Select one or multiple files; system validates and imports into DRAFT." /></span>
          </div>
        </div>
      </div>

      <div className="wb-template-card">
        <div className="wb-template-info">
          <div className="wb-template-icon">
            <FileSpreadsheet size={22} />
          </div>
          <div>
            <strong><BilingualText vi="File Excel mẫu chuẩn hóa (.xlsx)" en="Standard Culture Article Workbook Template (.xlsx)" /></strong>
            <p>
              <BilingualText
                vi="Bao gồm sheet HUONG_DAN và sheet ARTICLES với đầy đủ cột (titleVi, contentVi, category, region, recommendedLevel, topic, usefulPhrases...)"
                en="Includes HUONG_DAN and ARTICLES sheets with all article columns."
              />
            </p>
          </div>
        </div>
        <button
          className="wb-btn wb-btn-emerald"
          type="button"
          disabled={locked}
          onClick={async () => {
            try {
              const blob = await backOfficeCultureAiService.articleWorkbookTemplate();
              downloadWorkbook(blob, 'culture-article-template.xlsx');
            } catch (err) {
              setError(err?.message || label('Không thể tải file mẫu.'));
            }
          }}
        >
          <Download size={15} />
          <BilingualText vi="Tải file Excel mẫu" en="Download Excel Template" />
        </button>
      </div>

      {importedArticles.length > 0 && (
        <div className="wb-success-summary" role="status">
          <div className="wb-success-header">
            <div className="wb-success-icon">
              <CheckCircle2 size={24} />
            </div>
            <div className="wb-success-title">
              <strong>
                <BilingualText
                  vi={`Đã tạo thành công ${importedArticles.length} bài viết nháp!`}
                  en={`Successfully created ${importedArticles.length} draft article(s)!`}
                />
              </strong>
              <span>
                <BilingualText
                  vi="Các bài viết đã sẵn sàng trên hệ thống. Bạn có thể mở để kiểm tra, xem trước và gửi Admin duyệt."
                  en="Draft articles are now available. Open each one to check, preview and submit for Admin review."
                />
              </span>
            </div>
          </div>
          <div className="wb-success-grid">
            {importedArticles.map((sc) => (
              <div key={sc.id} className="wb-success-course-card">
                <div className="wb-success-course-meta">
                  <strong>{sc.title}</strong>
                  <small>ID: #{sc.id}</small>
                </div>
                <Link className="wb-btn wb-btn-sm wb-btn-primary" to={`${basePath}/${sc.id}`}>
                  <BilingualText vi="Biên soạn" en="Edit" />
                  <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
          <div className="wb-success-footer">
            <Link className="wb-btn wb-btn-secondary" to={basePath}>
              <BilingualText vi="Về danh sách bài viết văn hóa" en="Back to culture articles list" />
            </Link>
          </div>
        </div>
      )}

      <div
        className={`wb-dropzone ${isDragging ? 'wb-dropzone--dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          appendFiles(e.dataTransfer?.files);
        }}
        onClick={() => !locked && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          multiple
          disabled={locked}
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files?.length > 0) {
              appendFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <div className="wb-dropzone-icon">
          <UploadCloud size={28} />
        </div>
        <div>
          <h3>
            <BilingualText vi="Kéo thả các file Excel vào đây hoặc click để duyệt file" en="Drag & drop Excel files here, or click to browse" />
          </h3>
          <p>
            <BilingualText
              vi="Hỗ trợ chọn nhiều file .xlsx cùng lúc · Dung lượng tối đa 20 MB mỗi file"
              en="Supports selecting multiple .xlsx files at once · Max 20 MB per file"
            />
          </p>
        </div>
        <span className="wb-dropzone-tags">
          <Files size={12} />
          <BilingualText vi="Chọn nhiều file Excel cùng lúc" en="Select multiple files at once" />
        </span>
      </div>

      {error && (
        <div className="studio-banner-error" role="alert" style={{ marginTop: '14px' }}>
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {fileItems.length > 0 && (
        <div className="wb-queue">
          <div className="wb-queue-header">
            <div className="wb-queue-title">
              <h3><BilingualText vi="Danh sách file đã chọn" en="Selected files queue" /></h3>
              <span className="wb-queue-badge">
                {fileItems.length} file ({formatFileSize(fileItems.reduce((acc, curr) => acc + curr.size, 0))})
              </span>
            </div>

            <div className="wb-queue-actions">
              <button
                type="button"
                className="wb-btn wb-btn-sm wb-btn-secondary"
                disabled={locked}
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus size={14} />
                <BilingualText vi="Thêm file" en="Add more" />
              </button>
              {(pendingCount > 0 || invalidCount > 0) && (
                <button
                  type="button"
                  className="wb-btn wb-btn-sm wb-btn-secondary"
                  disabled={locked}
                  onClick={validateAllFiles}
                >
                  <Eye size={14} />
                  <BilingualText vi={`Kiểm tra tất cả (${pendingCount + invalidCount})`} en={`Verify all (${pendingCount + invalidCount})`} />
                </button>
              )}
              {validCount > 0 && (
                <button
                  type="button"
                  className="wb-btn wb-btn-sm wb-btn-primary"
                  disabled={locked}
                  onClick={importAllValidFiles}
                >
                  <Upload size={14} />
                  <BilingualText vi={`Nhập tất cả hợp lệ (${validCount})`} en={`Import all valid (${validCount})`} />
                </button>
              )}
              <button
                type="button"
                className="wb-btn wb-btn-sm wb-btn-danger-soft"
                disabled={locked}
                onClick={clearAllFiles}
                title={label('Xóa toàn bộ file trong danh sách')}
              >
                <Trash2 size={13} />
                <BilingualText vi="Xóa tất cả" en="Clear all" />
              </button>
            </div>
          </div>

          {batchProgress && (
            <div className="wb-progress-card">
              <div className="wb-progress-text">
                <span>
                  <BilingualText
                    vi={`Đang nhập file ${batchProgress.current} / ${batchProgress.total}: ${batchProgress.name}`}
                    en={`Importing file ${batchProgress.current} of ${batchProgress.total}: ${batchProgress.name}`}
                  />
                </span>
                <span>{Math.round((batchProgress.current / batchProgress.total) * 100)}%</span>
              </div>
              <div className="wb-progress-track">
                <div
                  className="wb-progress-fill"
                  style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="wb-file-list">
            {fileItems.map((item) => {
              const hasErrors = item.errors && item.errors.length > 0;
              const isErrorsExpanded = Boolean(expandedErrors[item.id]);

              return (
                <div key={item.id} className={`wb-file-item wb-file-item--${item.status}`}>
                  <div className="wb-file-row">
                    <div className="wb-file-meta">
                      <div className="wb-file-badge">XLSX</div>
                      <div className="wb-file-details">
                        <div className="wb-file-name" title={item.name}>{item.name}</div>
                        <div className="wb-file-size">{item.formattedSize}</div>
                      </div>
                    </div>

                    <div className="wb-file-status-wrap">
                      {item.status === 'pending' && (
                        <span className="wb-status-pill wb-status-pill--pending">
                          <Clock size={12} />
                          <BilingualText vi="Chờ kiểm tra" en="Pending check" />
                        </span>
                      )}
                      {item.status === 'validating' && (
                        <span className="wb-status-pill wb-status-pill--validating">
                          <RefreshCw size={12} className="animate-spin" />
                          <BilingualText vi="Đang kiểm tra..." en="Validating..." />
                        </span>
                      )}
                      {item.status === 'valid' && (
                        <>
                          <span className="wb-status-pill wb-status-pill--valid">
                            <Check size={12} strokeWidth={2.5} />
                            <BilingualText vi="Hợp lệ" en="Valid" />
                          </span>
                          {item.preview?.summary && (
                            <span className="wb-counts-pill">
                              {item.preview.summary.articles || 0} {label('bài viết', 'article(s)')}
                            </span>
                          )}
                        </>
                      )}
                      {item.status === 'invalid' && (
                        <span className="wb-status-pill wb-status-pill--invalid">
                          <AlertCircle size={12} />
                          <BilingualText vi="Cần sửa file" en="Fix required" />
                        </span>
                      )}
                      {item.status === 'importing' && (
                        <span className="wb-status-pill wb-status-pill--importing">
                          <RefreshCw size={12} className="animate-spin" />
                          <BilingualText vi="Đang import..." en="Importing..." />
                        </span>
                      )}
                      {item.status === 'imported' && (
                        <span className="wb-status-pill wb-status-pill--imported">
                          <CheckCircle2 size={12} />
                          <BilingualText vi={`Đã tạo ${item.importedCount} bản nháp`} en={`Created ${item.importedCount} draft(s)`} />
                        </span>
                      )}
                      {item.status === 'error' && (
                        <span className="wb-status-pill wb-status-pill--error">
                          <AlertCircle size={12} />
                          <BilingualText vi="Lỗi khi nhập" en="Import failed" />
                        </span>
                      )}
                    </div>

                    <div className="wb-file-actions">
                      {(item.status === 'pending' || item.status === 'invalid') && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-sm wb-btn-secondary"
                          disabled={locked}
                          onClick={() => validateItem(item)}
                        >
                          <Eye size={13} />
                          <BilingualText vi="Kiểm tra" en="Inspect" />
                        </button>
                      )}
                      {item.status === 'valid' && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-sm wb-btn-primary"
                          disabled={locked}
                          onClick={() => importItem(item)}
                        >
                          <Upload size={13} />
                          <BilingualText vi="Nhập bài viết" en="Import" />
                        </button>
                      )}
                      {item.status === 'imported' && (
                        <Link to={basePath} className="wb-btn wb-btn-sm wb-btn-emerald">
                          <ExternalLink size={13} />
                          <BilingualText vi="Xem danh sách" en="Open list" />
                        </Link>
                      )}
                      {hasErrors && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-sm wb-btn-danger-soft"
                          onClick={() =>
                            setExpandedErrors((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                        >
                          <BilingualText
                            vi={isErrorsExpanded ? 'Ẩn lỗi' : `Xem lỗi (${item.errors.length})`}
                            en={isErrorsExpanded ? 'Hide errors' : `Errors (${item.errors.length})`}
                          />
                        </button>
                      )}
                      {item.status !== 'importing' && (
                        <button
                          type="button"
                          className="wb-btn wb-btn-icon wb-btn-danger-soft"
                          disabled={locked}
                          onClick={() => removeFile(item.id)}
                          title={label('Xóa file khỏi danh sách', 'Remove file from list')}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {((hasErrors && isErrorsExpanded) || item.errorMessage) && (
                    <div className="wb-file-errors">
                      {hasErrors && isErrorsExpanded ? (
                        <ul>
                          {item.errors.map((err, idx) => (
                            <li key={idx}>{err}</li>
                          ))}
                        </ul>
                      ) : (
                        <span>{item.errorMessage}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <p className="studio-workbook-hint" style={{ marginTop: '20px' }}>
        <BilingualText
          vi="Sau khi import, các bài viết được lưu ở trạng thái nháp (DRAFT). Bạn có thể mở từng bài để kiểm tra, xem trước và gửi Admin phê duyệt."
          en="After import, articles are saved as DRAFTs. Open each article to check, preview and submit for Admin review."
        />
      </p>
    </section>
  );
}
