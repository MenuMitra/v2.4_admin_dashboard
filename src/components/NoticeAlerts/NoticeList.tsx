import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBullhorn,
  faEye,
  faImage,
  faMagnifyingGlass,
  faPenToSquare,
  faRotate,
  faToggleOff,
  faToggleOn,
  faTrash,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import DeleteConfirmModal from "../common/DeleteConfirmModal/DeleteConfirmModal";
import {
  formatNoticeModulesSummary,
  getNoticeLanguageLabel,
  NOTICE_LANGUAGES,
  type NoticeManageAction,
  type NoticeLanguageFilter,
  type NoticeRecord,
  type NoticeStatusFilter,
  type NoticeTypeFilter,
} from "./NoticeAlerts";

interface NoticeListProps {
  notices: NoticeRecord[];
  loading: boolean;
  error: string;
  managingId: number | null;
  adminNamesById: Record<string, string>;
  adminsLoading: boolean;
  resolvingAdminId: string | null;
  onResolveCreatorName: (adminId: string) => void;
  typeFilter: NoticeTypeFilter;
  languageFilter: NoticeLanguageFilter;
  statusFilter: NoticeStatusFilter;
  onTypeFilterChange: (value: NoticeTypeFilter) => void;
  onLanguageFilterChange: (value: NoticeLanguageFilter) => void;
  onStatusFilterChange: (value: NoticeStatusFilter) => void;
  onResetFilters: () => void;
  onReload: () => void;
  onManage: (
    noticeId: number,
    action: NoticeManageAction
  ) => Promise<boolean>;
  onEdit: (notice: NoticeRecord) => void;
  onCreate: () => void;
  onBack: () => void;
}

export default function NoticeList({
  notices,
  loading,
  error,
  managingId,
  adminNamesById,
  adminsLoading,
  resolvingAdminId,
  onResolveCreatorName,
  typeFilter,
  languageFilter,
  statusFilter,
  onTypeFilterChange,
  onLanguageFilterChange,
  onStatusFilterChange,
  onResetFilters,
  onReload,
  onManage,
  onEdit,
  onCreate,
  onBack,
}: NoticeListProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [viewNotice, setViewNotice] = useState<NoticeRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoticeRecord | null>(null);

  useEffect(() => {
    if (!viewNotice) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleteTarget) setViewNotice(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewNotice, deleteTarget]);

  useEffect(() => {
    const creatorId = viewNotice?.created_by?.trim();
    if (!viewNotice || viewNotice.created_by_name || !creatorId) return;
    if (/^\d+$/.test(creatorId) && !adminNamesById[creatorId] && !adminsLoading) {
      onResolveCreatorName(creatorId);
    }
  }, [viewNotice, adminNamesById, adminsLoading, onResolveCreatorName]);

  const getCreatorDisplayName = (notice: NoticeRecord): string => {
    if (notice.created_by_name) return notice.created_by_name;
    const rawCreatedBy = notice.created_by?.trim() ?? "";
    if (!rawCreatedBy) return "—";
    if (adminNamesById[rawCreatedBy]) return adminNamesById[rawCreatedBy];
    if (!/^\d+$/.test(rawCreatedBy)) return rawCreatedBy;
    if (adminsLoading || resolvingAdminId === rawCreatedBy) return "Loading...";
    return "—";
  };

  const filtered = useMemo(
    () =>
      notices.filter((notice) => {
        const statusLabel = notice.is_active === 1 ? "Active" : "Inactive";
        const searchableText = [
          notice.notice_id,
          notice.notice_type,
          notice.title,
          notice.description ?? "",
          notice.overview ?? "",
          getNoticeLanguageLabel(notice.language),
          formatNoticeModulesSummary(notice.modules),
          notice.created_on,
          notice.expires_at ?? "",
          statusLabel,
        ]
          .join(" ")
          .toLowerCase();
        return !search || searchableText.includes(search.trim().toLowerCase());
      }),
    [notices, search]
  );

  const activeCount = useMemo(
    () => filtered.filter((notice) => notice.is_active === 1).length,
    [filtered]
  );
  const inactiveCount = filtered.length - activeCount;

  const hasActiveFilters =
    typeFilter !== "all" ||
    languageFilter !== "all" ||
    statusFilter !== "all" ||
    Boolean(search.trim());

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  const firstVisible = visible.length ? (currentPage - 1) * pageSize + 1 : 0;
  const lastVisible = Math.min(currentPage * pageSize, filtered.length);
  const firstPageNumber = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => firstPageNumber + index
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget || managingId !== null) return;
    const targetId = deleteTarget.notice_id;
    const ok = await onManage(targetId, "delete");
    if (ok) {
      setDeleteTarget(null);
      if (viewNotice?.notice_id === targetId) {
        setViewNotice(null);
      }
    }
  };

  const handleToggleNotice = async (notice: NoticeRecord) => {
    if (managingId !== null) return;
    const action: NoticeManageAction =
      notice.is_active === 1 ? "inactive" : "active";
    const ok = await onManage(notice.notice_id, action);
    if (ok) {
      setViewNotice((current) =>
        current?.notice_id === notice.notice_id
          ? { ...current, is_active: action === "active" ? 1 : 0 }
          : current
      );
    }
  };

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-theme-xs">
        <div className="border-b border-gray-100 px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-theme-xs transition hover:bg-gray-50 sm:px-4"
            >
              <i className="ri-arrow-left-s-line text-base" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <h1 className="text-center text-lg font-semibold text-gray-800 sm:text-xl">
              Notice Alerts
            </h1>
            <button
              type="button"
              onClick={onCreate}
              className="inline-flex items-center gap-2 rounded-full bg-success-500 px-3 py-2 text-sm font-medium text-white shadow-theme-xs transition hover:bg-success-600 sm:px-4"
            >
              <i className="ri-add-line text-base" />
              <span className="hidden sm:inline">Create</span>
            </button>
          </div>
        </div>

        <div className="border-b border-gray-100 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <p className="font-medium text-gray-800">
                Total: {filtered.length}
              </p>
              <span className="text-success-600 font-medium">
                Active: {activeCount}
              </span>
              <span className="text-gray-500 font-medium">
                Inactive: {inactiveCount}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <select
                value={typeFilter}
                onChange={(event) => {
                  onTypeFilterChange(event.target.value as NoticeTypeFilter);
                  setPage(1);
                }}
                aria-label="Filter by notice type"
                style={{
                  paddingLeft: "12px",
                  paddingRight: "28px",
                }}
                className="h-10 rounded-3xl border border-gray-300 bg-white text-xs font-medium text-gray-700 outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-500 cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="banner">Image Banner</option>
                <option value="text">Text Banner</option>
              </select>

              <select
                value={languageFilter}
                onChange={(event) => {
                  onLanguageFilterChange(
                    event.target.value as NoticeLanguageFilter
                  );
                  setPage(1);
                }}
                aria-label="Filter by language"
                style={{
                  paddingLeft: "12px",
                  paddingRight: "28px",
                }}
                className="h-10 rounded-3xl border border-gray-300 bg-white text-xs font-medium text-gray-700 outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-500 cursor-pointer"
              >
                <option value="all">All Languages</option>
                {NOTICE_LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => {
                  onStatusFilterChange(
                    event.target.value as NoticeStatusFilter
                  );
                  setPage(1);
                }}
                aria-label="Filter by status"
                style={{
                  paddingLeft: "12px",
                  paddingRight: "28px",
                }}
                className="h-10 rounded-3xl border border-gray-300 bg-white text-xs font-medium text-gray-700 outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-500 cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
              </select>

              <button
                type="button"
                title="Reload notices"
                aria-label="Reload notices"
                disabled={loading}
                onClick={() => {
                  setViewNotice(null);
                  onReload();
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-3xl border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-800 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FontAwesomeIcon
                  icon={faRotate}
                  className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                />
              </button>

              <div className="relative w-44 max-w-full shrink-0 sm:w-[220px]">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                  <FontAwesomeIcon
                    icon={faMagnifyingGlass}
                    className="h-4 w-4 shrink-0"
                  />
                </span>
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search"
                  className="h-10 w-full rounded-3xl border border-gray-300 bg-transparent pl-12 pr-4 text-sm text-gray-700 placeholder:text-gray-400 outline-none focus:border-brand-300 focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left">
            <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500">
              <tr>
                {[
                  "Sr. No.",
                  "Notice Type",
                  "Title",
                  "Language",
                  "Applications",
                  "Created Date",
                  "Expiry Date",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th key={heading} className="border-b border-gray-100 px-4 py-3">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && !notices.length ? (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center">
                    <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                    <p className="text-sm font-medium text-gray-600">
                      Loading notice alerts...
                    </p>
                  </td>
                </tr>
              ) : error && !notices.length ? (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center">
                    <p className="font-semibold text-error-600">
                      Failed to load notice alerts
                    </p>
                    <p className="mt-1 text-sm text-gray-500">{error}</p>
                    <button
                      type="button"
                      onClick={onReload}
                      className="mt-4 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : (
                <>
                  {visible.map((notice, index) => {
                    const isBanner = notice.notice_type === "banner";
                    const isActive = notice.is_active === 1;
                    const isBusy = managingId !== null;
                    return (
                      <tr
                        key={notice.notice_id}
                        className="text-sm text-gray-700 hover:bg-gray-50/70"
                      >
                        <td className="px-4 py-3">
                          {(currentPage - 1) * pageSize + index + 1}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              isBanner
                                ? "bg-brand-50 text-brand-500"
                                : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            <i
                              className={
                                isBanner
                                  ? "ri-image-2-line"
                                  : "ri-file-text-line"
                              }
                            />
                            {isBanner ? "Image Banner" : "Text Banner"}
                          </span>
                        </td>
                        <td className="max-w-[220px] px-4 py-3 font-semibold text-gray-900">
                          {notice.title || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md border border-gray-200 px-2 py-0.5 text-xs">
                            {getNoticeLanguageLabel(notice.language)}
                          </span>
                        </td>
                        <td className="max-w-[190px] px-4 py-3">
                          {notice.modules.length
                            ? formatNoticeModulesSummary(notice.modules)
                            : "—"}
                        </td>
                        <td className="px-4 py-3">{notice.created_on || "—"}</td>
                        <td className="px-4 py-3">{notice.expires_at || "—"}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              isActive
                                ? "bg-success-50 text-success-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="min-w-[180px] whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              title="Edit notice"
                              disabled={isBusy}
                              onClick={() => onEdit(notice)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-3xl bg-warning-500 text-white shadow-theme-xs transition hover:bg-warning-600 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label="Edit notice"
                            >
                              <FontAwesomeIcon icon={faPenToSquare} className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title="View notice"
                              disabled={isBusy}
                              onClick={() => setViewNotice(notice)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-3xl bg-brand-500 text-white shadow-theme-xs transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label="View notice"
                            >
                              <FontAwesomeIcon icon={faEye} className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              title={
                                isActive ? "Deactivate notice" : "Activate notice"
                              }
                              disabled={isBusy}
                              onClick={() => handleToggleNotice(notice)}
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-3xl text-white shadow-theme-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                isActive
                                  ? "bg-success-500 hover:bg-success-600"
                                  : "bg-gray-400 hover:bg-gray-500"
                              }`}
                              aria-label={
                                isActive ? "Deactivate notice" : "Activate notice"
                              }
                            >
                              <FontAwesomeIcon
                                icon={isActive ? faToggleOn : faToggleOff}
                                className="h-4 w-4"
                              />
                            </button>
                            <button
                              type="button"
                              title="Delete notice"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(notice)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-3xl bg-error-500 text-white shadow-theme-xs transition hover:bg-error-600 disabled:cursor-not-allowed disabled:opacity-50"
                              aria-label="Delete notice"
                            >
                              <FontAwesomeIcon icon={faTrash} className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!visible.length && (
                    <tr>
                      <td colSpan={9} className="px-4 py-16 text-center">
                        <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                          <i className="ri-file-search-line text-xl" />
                        </span>
                        <p className="font-semibold text-gray-800">
                          {hasActiveFilters
                            ? "No matching notices found"
                            : "No notices created yet"}
                        </p>
                        <p className="mt-1 text-sm text-gray-500">
                          {hasActiveFilters
                            ? "Adjust your filters or search query, or create a new notice."
                            : "Create a new notice alert to broadcast to your applications."}
                        </p>
                        <div className="mt-4 flex items-center justify-center gap-2">
                          {hasActiveFilters && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearch("");
                                setPage(1);
                                onResetFilters();
                              }}
                              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                            >
                              Reset Filters
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onCreate}
                            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                          >
                            Create Notice
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 text-xs text-gray-500 sm:flex-row sm:items-center sm:gap-4">
            <label className="flex items-center gap-2">
              <span>Show</span>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                style={{
                  paddingLeft: "12px",
                  paddingRight: "34px",
                  paddingTop: "4px",
                  paddingBottom: "4px",
                  minWidth: "74px",
                }}
                className="h-9 rounded-lg border border-gray-300 bg-white text-xs font-medium text-gray-700 shadow-theme-xs focus:border-brand-300 focus:outline-hidden cursor-pointer"
                aria-label="Records per page"
              >
                {[25, 50, 100, 200].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <span>Entries</span>
            </label>
            <p>
              Showing {firstVisible} to {lastVisible} of {filtered.length} Entries
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40"
            >
              <i className="ri-arrow-left-s-line" />
            </button>
            {pageNumbers.map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => setPage(number)}
                aria-current={currentPage === number ? "page" : undefined}
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold ${
                  currentPage === number
                    ? "bg-brand-500 text-white"
                    : "border border-gray-200 text-gray-600"
                }`}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40"
            >
              <i className="ri-arrow-right-s-line" />
            </button>
          </div>
        </div>
      </section>

      {viewNotice && (
        <div
          className="fixed inset-0 z-99999 flex items-center justify-center bg-gray-900/50 p-4"
          role="dialog"
          aria-modal="true"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewNotice(null);
          }}
        >
          <div
            className="w-full rounded-2xl border border-gray-200 bg-white shadow-theme-lg overflow-hidden dark:border-gray-800 dark:bg-gray-900"
            style={{
              maxWidth: "520px",
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-6 py-4 dark:border-gray-800">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex items-center justify-center rounded-lg shrink-0"
                  style={{
                    width: "32px",
                    height: "32px",
                    backgroundColor: "#e0f2fe",
                    color: "#0ba5ec",
                  }}
                >
                  <FontAwesomeIcon icon={faBullhorn} className="w-4 h-4" />
                </span>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                  Notice Details
                </h3>
              </div>
              <button
                type="button"
                title="Close"
                aria-label="Close notice details"
                onClick={() => setViewNotice(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 transition hover:bg-gray-200 hover:text-gray-800"
              >
                <FontAwesomeIcon icon={faXmark} className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: "#ecf3ff",
                    color: "#252dae",
                  }}
                >
                  <FontAwesomeIcon icon={faBullhorn} className="w-3 h-3" />
                  <span>
                    {viewNotice.notice_type === "banner"
                      ? "Image Banner"
                      : "Text Banner"}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      viewNotice.broadcast_status
                        ? "bg-brand-50 text-brand-500"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {viewNotice.broadcast_status ? "Broadcasted" : "Pending"}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      viewNotice.is_active === 1
                        ? "bg-success-50 text-success-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {viewNotice.is_active === 1 ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>

              {viewNotice.notice_type === "banner" && (
                viewNotice.image ? (
                  <div className="mx-auto w-fit max-w-full rounded-xl border border-gray-200 bg-white overflow-hidden">
                    <img
                      src={viewNotice.image}
                      alt={viewNotice.title || "Notice banner"}
                      style={{
                        display: "block",
                        width: "auto",
                        height: "auto",
                        maxWidth: "100%",
                        maxHeight: "200px",
                      }}
                    />
                  </div>
                ) : (
                  <div
                    className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center"
                    style={{ height: "160px" }}
                  >
                    <div className="flex flex-col items-center justify-center text-gray-400">
                      <FontAwesomeIcon icon={faImage} className="w-8 h-8 mb-2" />
                      <span className="text-xs">No banner image</span>
                    </div>
                  </div>
                )
              )}

              {(viewNotice.notice_type === "text" ||
                Boolean(viewNotice.description || viewNotice.overview) ||
                (Boolean(viewNotice.title) &&
                  viewNotice.title !== "Banner Image")) && (
                <div
                  className="rounded-xl p-4 space-y-3"
                  style={{
                    backgroundColor: "#f0f9ff",
                    border: "1px solid #bae6fd",
                    borderLeftWidth: "4px",
                    borderLeftColor: "#0ba5ec",
                  }}
                >
                  <div
                    className="text-base font-semibold text-gray-900"
                    style={{ wordBreak: "break-word" }}
                  >
                    {viewNotice.title || "—"}
                  </div>
                  {viewNotice.description && (
                    <p
                      className="text-sm"
                      style={{
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                        color: "#4b5563",
                        lineHeight: "1.55",
                      }}
                    >
                      {viewNotice.description}
                    </p>
                  )}
                  {viewNotice.overview && (
                    <div
                      className="rounded-lg p-3 space-y-1"
                      style={{
                        backgroundColor: "#ffffff",
                        border: "1px solid #bae6fd",
                      }}
                    >
                      <div
                        className="text-[11px] font-semibold uppercase tracking-wide"
                        style={{ color: "#0369a1" }}
                      >
                        Changelog / Overview
                      </div>
                      <p
                        className="text-xs"
                        style={{
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                          color: "#4b5563",
                          lineHeight: "1.5",
                        }}
                      >
                        {viewNotice.overview}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                <div className="text-xs font-semibold text-gray-700 uppercase">
                  Notice Summary
                </div>
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Language</span>
                    <span className="font-medium text-gray-800 text-right">
                      {getNoticeLanguageLabel(viewNotice.language)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Applications</span>
                    <span className="font-medium text-gray-800 text-right">
                      {viewNotice.modules.length
                        ? formatNoticeModulesSummary(viewNotice.modules)
                        : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Created On</span>
                    <span className="font-medium text-gray-800">
                      {viewNotice.created_on || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Expires At</span>
                    <span className="font-medium text-gray-800">
                      {viewNotice.expires_at || "No expiry"}
                    </span>
                  </div>
                  {Boolean(
                    viewNotice.created_by || viewNotice.created_by_name
                  ) && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-gray-500 shrink-0">Created By</span>
                      <span className="font-medium text-gray-800 text-right">
                        {getCreatorDisplayName(viewNotice)}
                      </span>
                    </div>
                  )}
                  {viewNotice.notice_type === "banner" && (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-gray-500 shrink-0">Image</span>
                        <span className="font-medium text-gray-800">
                          {viewNotice.image ? "Attached" : "None"}
                        </span>
                      </div>
                      {Boolean(
                        viewNotice.image_width && viewNotice.image_height
                      ) && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-gray-500 shrink-0">
                            Dimensions
                          </span>
                          <span className="font-medium text-gray-800">
                            {viewNotice.image_width} × {viewNotice.image_height}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-6 py-4 dark:border-gray-800">
              <button
                type="button"
                disabled={managingId !== null}
                onClick={() => handleToggleNotice(viewNotice)}
                className={`px-5 py-2 text-sm font-medium text-white transition rounded-full shadow-theme-xs disabled:opacity-50 ${
                  viewNotice.is_active === 1
                    ? "bg-success-500 hover:bg-success-600"
                    : "bg-gray-400 hover:bg-gray-500"
                }`}
              >
                {managingId === viewNotice.notice_id
                  ? "Updating..."
                  : viewNotice.is_active === 1
                    ? "Deactivate"
                    : "Activate"}
              </button>
              <button
                type="button"
                onClick={() => setViewNotice(null)}
                className="px-5 py-2 text-sm font-medium text-gray-700 transition rounded-full border border-gray-300 bg-white hover:bg-gray-50 shadow-theme-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (managingId === null) setDeleteTarget(null);
        }}
        onDelete={handleConfirmDelete}
        title="Delete Notice Alert"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete "${deleteTarget.title}"?`
            : ""
        }
        confirmLabel={managingId !== null ? "Deleting..." : "Delete"}
      />
    </>
  );
}
