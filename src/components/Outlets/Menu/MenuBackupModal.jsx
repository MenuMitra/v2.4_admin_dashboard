import React, { useState } from "react";
import PropTypes from "prop-types";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faDownload,
  faUpload,
  faRotateLeft,
  faHistory,
  faInfoCircle,
  faSpinner,
  faCheck,
  faEye,
  faFileCode,
} from "@fortawesome/free-solid-svg-icons";
import Modal from "../../common/Modal";
import { API_CONFIG } from "../../../config/appConfig";
import { queryKeys } from "../../../lib/react-query/queryKeys";
import { toastController } from "../../../utils/toastController";

function extractErrorMessage(error, fallback) {
  return (
    error?.response?.data?.detail ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function downloadJsonFile(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatBackupTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}

const TABS = [
  { id: "backups", label: "Export & Backups", icon: faDownload },
  { id: "upload", label: "Restore from File", icon: faUpload },
  { id: "logs", label: "Deletion Logs", icon: faHistory },
];

const MenuBackupModal = ({
  isOpen,
  onClose,
  outletId,
  outletName,
  userId,
  getToken,
}) => {
  const { BASE_URL } = API_CONFIG;
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("backups");
  const [selectedFile, setSelectedFile] = useState(null);
  const [confirmRestoreFilename, setConfirmRestoreFilename] = useState(null);
  const [logsPage, setLogsPage] = useState(1);
  const [selectedLogDetail, setSelectedLogDetail] = useState(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [loadingLogId, setLoadingLogId] = useState(null);

  const backupsQueryKey = ["outletMenuBackups", outletId];
  const logsQueryKey = ["outletMenuDeletionLogs", outletId, logsPage];

  const handleClose = () => {
    setSelectedFile(null);
    setConfirmRestoreFilename(null);
    setSelectedLogDetail(null);
    setShowRawJson(false);
    setActiveTab("backups");
    onClose();
  };

  const authHeaders = () => ({
    Authorization: getToken(),
    "Content-Type": "application/json",
  });

  const invalidateRelated = () => {
    queryClient.invalidateQueries({ queryKey: backupsQueryKey });
    queryClient.invalidateQueries({ queryKey: queryKeys.outlets.detail(outletId) });
    queryClient.invalidateQueries({ queryKey: ["outletMenuDeletionLogs", outletId] });
  };

  // List stored server backups for this outlet
  const {
    data: backupsData,
    isLoading: isLoadingBackups,
    isError: isBackupsError,
    error: backupsError,
  } = useQuery({
    queryKey: backupsQueryKey,
    queryFn: async () => {
      const response = await axios.post(
        `${BASE_URL}/admin/list_backups`,
        {
          outlet_id: Number(outletId),
          user_id: Number(userId),
        },
        { headers: authHeaders() }
      );
      return response.data?.data || { backups: [], total_backups: 0 };
    },
    enabled: isOpen && activeTab === "backups" && Boolean(outletId) && Boolean(userId),
  });

  // List deletion audit logs for this outlet
  const {
    data: logsData,
    isLoading: isLoadingLogs,
    isError: isLogsError,
    error: logsError,
  } = useQuery({
    queryKey: logsQueryKey,
    queryFn: async () => {
      const response = await axios.post(
        `${BASE_URL}/admin/menu_deletion_logs`,
        {
          outlet_id: Number(outletId),
          user_id: Number(userId),
          page: logsPage,
          page_size: 10,
        },
        { headers: authHeaders() }
      );
      return response.data?.data || { logs: [], total: 0, page: 1, page_size: 10 };
    },
    enabled: isOpen && activeTab === "logs" && Boolean(outletId) && Boolean(userId),
  });

  // Export menus & download JSON snapshot
  const exportMutation = useMutation({
    mutationFn: async () => {
      const response = await axios.post(
        `${BASE_URL}/admin/export_menus`,
        {
          outlet_id: Number(outletId),
          user_id: Number(userId),
          app_source: "admin_app",
        },
        { headers: authHeaders() }
      );
      return response.data;
    },
    onSuccess: (res) => {
      const data = res?.data;
      if (data?.snapshot) {
        const filename = `menu_backup_outlet_${outletId}_${formatBackupTimestamp()}.json`;
        downloadJsonFile(data.snapshot, filename);
      }
      queryClient.invalidateQueries({ queryKey: backupsQueryKey });
      const menuCount = data?.menu_count ?? 0;
      const categoryCount = data?.category_count ?? 0;
      toastController.success(
        `Exported ${menuCount} menus and ${categoryCount} categories`
      );
    },
    onError: (error) => {
      toastController.error(
        extractErrorMessage(error, "Failed to export menu backup")
      );
    },
  });

  // Restore from a stored server backup file
  const restoreStoredMutation = useMutation({
    mutationFn: async (filename) => {
      const response = await axios.post(
        `${BASE_URL}/admin/restore_menu_backup`,
        {
          outlet_id: Number(outletId),
          user_id: Number(userId),
          app_source: "admin_app",
          filename,
        },
        { headers: authHeaders() }
      );
      return response.data;
    },
    onSuccess: (res) => {
      setConfirmRestoreFilename(null);
      invalidateRelated();
      const restoredMenus = res?.data?.restored_menus;
      const restoredCats = res?.data?.restored_categories;
      const summary =
        restoredMenus !== undefined
          ? `Restored ${restoredMenus} menus and ${restoredCats ?? 0} categories`
          : res?.detail || "Menu backup restored successfully";
      toastController.success(summary);
    },
    onError: (error) => {
      toastController.error(
        extractErrorMessage(error, "Failed to restore menu backup")
      );
    },
  });

  // Restore from uploaded JSON file
  const restoreUploadMutation = useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("outlet_id", outletId);
      formData.append("user_id", userId);
      formData.append("app_source", "admin_app");
      formData.append("file", file);

      const response = await axios.post(
        `${BASE_URL}/admin/restore_menus`,
        formData,
        {
          headers: {
            Authorization: getToken(),
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response.data;
    },
    onSuccess: (res) => {
      setSelectedFile(null);
      invalidateRelated();
      const restoredMenus = res?.data?.restored_menus;
      const restoredCats = res?.data?.restored_categories;
      const summary =
        restoredMenus !== undefined
          ? `Restored ${restoredMenus} menus and ${restoredCats ?? 0} categories`
          : res?.detail || "Menus restored successfully";
      toastController.success(summary);
    },
    onError: (error) => {
      toastController.error(
        extractErrorMessage(error, "Failed to restore uploaded backup file")
      );
    },
  });

  const handleFetchLogDetail = async (logId, downloadOnly = false) => {
    setLoadingLogId(logId);
    try {
      const response = await axios.post(
        `${BASE_URL}/admin/menu_deletion_log_detail`,
        {
          log_id: logId,
          user_id: Number(userId),
        },
        { headers: authHeaders() }
      );
      const detail = response.data?.data;
      if (downloadOnly) {
        if (detail?.snapshot) {
          downloadJsonFile(
            detail.snapshot,
            `menu_deletion_log_${logId}_outlet_${outletId}.json`
          );
          toastController.success("Snapshot downloaded");
        } else {
          toastController.error("No snapshot available for this log");
        }
      } else {
        setShowRawJson(false);
        setSelectedLogDetail(detail);
      }
    } catch (error) {
      toastController.error(
        extractErrorMessage(error, "Failed to fetch deletion log details")
      );
    } finally {
      setLoadingLogId(null);
    }
  };

  const backups = backupsData?.backups || [];
  const logs = logsData?.logs || [];
  const totalLogs = logsData?.total || 0;
  const totalPages = Math.max(1, Math.ceil(totalLogs / 10));
  const isBusy =
    exportMutation.isPending ||
    restoreStoredMutation.isPending ||
    restoreUploadMutation.isPending;

  const snapshotMenus = Array.isArray(selectedLogDetail?.snapshot?.menus)
    ? selectedLogDetail.snapshot.menus
    : [];
  const snapshotCategories = Array.isArray(selectedLogDetail?.snapshot?.categories)
    ? selectedLogDetail.snapshot.categories
    : [];

  const modalActionButtons =
    activeTab === "upload" ? (
      <div className="flex items-center justify-between w-full">
        <button
          onClick={handleClose}
          disabled={isBusy}
          className="inline-flex items-center gap-2 rounded-full border border-gray-300 text-black px-6 py-3 text-sm font-semibold transition hover:bg-gray-100"
        >
          Cancel
        </button>
        <button
          onClick={() => selectedFile && restoreUploadMutation.mutate(selectedFile)}
          disabled={!selectedFile || restoreUploadMutation.isPending}
          className={`inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition ${
            selectedFile && !restoreUploadMutation.isPending
              ? "bg-success-500 hover:bg-success-600"
              : "bg-success-500 opacity-50 cursor-not-allowed"
          }`}
        >
          <FontAwesomeIcon
            icon={restoreUploadMutation.isPending ? faSpinner : faRotateLeft}
            className={`w-4 h-4 ${restoreUploadMutation.isPending ? "animate-spin" : ""}`}
          />
          {restoreUploadMutation.isPending ? "Restoring..." : "Restore File"}
        </button>
      </div>
    ) : (
      <div className="flex items-center justify-end w-full">
        <button
          onClick={handleClose}
          disabled={isBusy}
          className="inline-flex items-center gap-2 rounded-full border border-gray-300 text-black px-6 py-2.5 text-sm font-semibold transition hover:bg-gray-100"
        >
          Close
        </button>
      </div>
    );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Menu Backup & Restore${outletName ? ` - ${outletName}` : ""}`}
      type="default"
      size="large"
      actionButtons={modalActionButtons}
    >
      <div
        className="text-left w-full pr-1"
        style={{
          width: "min(720px, calc(100vw - 5rem))",
          maxHeight: "65vh",
          overflowY: "auto",
        }}
      >
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3 mb-4">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setConfirmRestoreFilename(null);
                  setSelectedLogDetail(null);
                  setShowRawJson(false);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-500 text-white shadow-theme-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                <FontAwesomeIcon icon={tab.icon} className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Export & Stored Backups */}
        {activeTab === "backups" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div>
                <h5 className="text-sm font-semibold text-gray-800">
                  Export Current Menu Snapshot
                </h5>
                <p className="text-xs text-gray-500 mt-0.5">
                  Saves a server backup and downloads a JSON file with all menus, categories, portions, and images.
                </p>
              </div>
              <button
                type="button"
                onClick={() => exportMutation.mutate()}
                disabled={exportMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-500 hover:bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 shrink-0"
              >
                <FontAwesomeIcon
                  icon={exportMutation.isPending ? faSpinner : faDownload}
                  className={`w-4 h-4 ${exportMutation.isPending ? "animate-spin" : ""}`}
                />
                {exportMutation.isPending ? "Exporting..." : "Export & Download"}
              </button>
            </div>

            <div>
              <h5 className="text-sm font-semibold text-gray-800 mb-2">
                Stored Backups ({backups.length})
              </h5>

              {isLoadingBackups ? (
                <div className="flex items-center justify-center py-8 text-sm text-gray-500 gap-2">
                  <FontAwesomeIcon icon={faSpinner} className="w-4 h-4 animate-spin" />
                  Loading backups...
                </div>
              ) : isBackupsError ? (
                <div className="rounded-lg border border-error-300 bg-error-50 p-3 text-sm text-error-700">
                  {extractErrorMessage(backupsError, "Failed to load backups")}
                </div>
              ) : backups.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                  No server backups found for this outlet yet. Click{" "}
                  <span className="font-medium text-gray-700">Export & Download</span> to create one.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-medium">File</th>
                        <th className="px-3 py-2.5 text-left font-medium">Modified</th>
                        <th className="px-3 py-2.5 text-left font-medium">Items</th>
                        <th className="px-3 py-2.5 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {backups.map((backup) => {
                        const isConfirming = confirmRestoreFilename === backup.filename;
                        const isRestoringThis =
                          restoreStoredMutation.isPending &&
                          restoreStoredMutation.variables === backup.filename;

                        return (
                          <tr key={backup.filename} className="hover:bg-gray-50">
                            <td className="px-3 py-2.5 font-medium text-gray-800" style={{ wordBreak: "break-word" }}>
                              <div>{backup.filename}</div>
                              <div className="text-xs text-gray-400">
                                {formatFileSize(backup.size_bytes)}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-gray-600 whitespace-nowrap">
                              {backup.modified_at}
                            </td>
                            <td className="px-3 py-2.5 text-gray-600 whitespace-nowrap">
                              {backup.menu_count} menus / {backup.category_count} cats
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              {isConfirming ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={restoreStoredMutation.isPending}
                                    onClick={() => restoreStoredMutation.mutate(backup.filename)}
                                    className="inline-flex items-center gap-1 rounded-full bg-success-500 hover:bg-success-600 px-3 py-1 text-xs font-semibold text-white transition disabled:opacity-50"
                                  >
                                    <FontAwesomeIcon
                                      icon={isRestoringThis ? faSpinner : faCheck}
                                      className={`w-3 h-3 ${isRestoringThis ? "animate-spin" : ""}`}
                                    />
                                    {isRestoringThis ? "Restoring..." : "Confirm"}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={restoreStoredMutation.isPending}
                                    onClick={() => setConfirmRestoreFilename(null)}
                                    className="rounded-full border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmRestoreFilename(backup.filename)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-500 px-3 py-1 text-xs font-medium text-brand-500 hover:bg-brand-50 transition"
                                >
                                  <FontAwesomeIcon icon={faRotateLeft} className="w-3 h-3" />
                                  Restore
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Restore from Uploaded JSON File */}
        {activeTab === "upload" && (
          <div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400 text-left">
                Upload backup file (.json)
              </label>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="focus:border-ring-brand-300 shadow-theme-xs focus:file:ring-brand-300 h-11 w-full overflow-hidden rounded-lg border border-gray-300 bg-transparent text-sm text-gray-500 transition-colors file:mr-5 file:border-collapse file:cursor-pointer file:rounded-l-lg file:border-0 file:border-r file:border-solid file:border-gray-200 file:bg-gray-50 file:py-3 file:pr-3 file:pl-3.5 file:text-sm file:text-gray-700 placeholder:text-gray-400 hover:file:bg-gray-100 focus:outline-hidden"
              />
            </div>

            <div className="mt-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-warning-200 bg-warning-50 p-4 text-sm text-warning-800">
                <FontAwesomeIcon icon={faInfoCircle} className="h-5 w-5 mt-0.5 shrink-0" />
                <p>
                  Restoring takes an automatic pre-restore backup first and only restores missing or soft-deleted categories and menus without duplicating existing ones.
                </p>
              </div>
            </div>

            <div className="mt-3 text-right text-sm text-gray-500">
              {selectedFile
                ? `Selected: ${selectedFile.name}`
                : "No file selected"}
            </div>
          </div>
        )}

        {/* Tab 3: Deletion Audit Logs */}
        {activeTab === "logs" && (
          <div className="space-y-4">
            {selectedLogDetail && (
              <div className="rounded-xl border border-brand-100 bg-brand-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-gray-800">
                    Log #{selectedLogDetail.log_id} Snapshot ({selectedLogDetail.menu_count} menus, {selectedLogDetail.category_count} categories)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRawJson((prev) => !prev)}
                      className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                    >
                      {showRawJson ? "Show Table" : "Raw JSON"}
                    </button>
                    {selectedLogDetail.snapshot && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadJsonFile(
                            selectedLogDetail.snapshot,
                            `menu_deletion_log_${selectedLogDetail.log_id}_outlet_${outletId}.json`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-brand-500 px-3 py-1 text-xs font-medium text-white hover:bg-brand-600"
                      >
                        <FontAwesomeIcon icon={faDownload} className="w-3 h-3" />
                        Download JSON
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLogDetail(null);
                        setShowRawJson(false);
                      }}
                      className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                    >
                      Close Preview
                    </button>
                  </div>
                </div>

                {showRawJson ? (
                  <pre
                    className="rounded-lg p-3 text-xs font-mono"
                    style={{
                      maxHeight: "220px",
                      overflow: "auto",
                      backgroundColor: "#111827",
                      color: "#f9fafb",
                      margin: 0,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                    }}
                  >
                    {JSON.stringify(selectedLogDetail.snapshot, null, 2)}
                  </pre>
                ) : (
                  <div className="space-y-3">
                    {snapshotCategories.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-gray-600 mb-1">
                          Categories ({snapshotCategories.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {snapshotCategories.map((cat, idx) => (
                            <span
                              key={cat.menu_cat_id ?? idx}
                              className="inline-flex items-center rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-xs text-gray-700"
                            >
                              {cat.category_name || cat.name || `Category #${cat.menu_cat_id}`}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {snapshotMenus.length > 0 ? (
                      <div
                        className="rounded-lg border border-gray-200 bg-white"
                        style={{ maxHeight: "220px", overflowY: "auto", overflowX: "auto" }}
                      >
                        <table className="min-w-full divide-y divide-gray-200 text-xs">
                          <thead className="bg-gray-50 text-gray-600">
                            <tr>
                              <th className="px-3 py-2 text-left font-medium">Code</th>
                              <th className="px-3 py-2 text-left font-medium">Name</th>
                              <th className="px-3 py-2 text-left font-medium">Food Type</th>
                              <th className="px-3 py-2 text-right font-medium">Default Price</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 bg-white">
                            {snapshotMenus.map((menu, idx) => (
                              <tr key={menu.menu_id ?? idx}>
                                <td className="px-3 py-1.5 text-gray-500 whitespace-nowrap">
                                  {menu.menu_code || "-"}
                                </td>
                                <td className="px-3 py-1.5 font-medium text-gray-800">
                                  {menu.name || "-"}
                                </td>
                                <td className="px-3 py-1.5 text-gray-600 whitespace-nowrap">
                                  {menu.food_type || "-"}
                                </td>
                                <td className="px-3 py-1.5 text-right text-gray-700 whitespace-nowrap">
                                  {menu.default_price ?? menu.price ?? "-"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-xs text-gray-500">
                        No menus included in this snapshot.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {isLoadingLogs ? (
              <div className="flex items-center justify-center py-8 text-sm text-gray-500 gap-2">
                <FontAwesomeIcon icon={faSpinner} className="w-4 h-4 animate-spin" />
                Loading deletion logs...
              </div>
            ) : isLogsError ? (
              <div className="rounded-lg border border-error-300 bg-error-50 p-3 text-sm text-error-700">
                {extractErrorMessage(logsError, "Failed to load deletion logs")}
              </div>
            ) : logs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
                No menu deletion logs recorded for this outlet.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-medium">When</th>
                        <th className="px-3 py-2.5 text-left font-medium">Type & User</th>
                        <th className="px-3 py-2.5 text-left font-medium">Deleted Items</th>
                        <th className="px-3 py-2.5 text-right font-medium">Snapshot</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white">
                      {logs.map((log) => {
                        const isFetching = loadingLogId === log.log_id;
                        return (
                          <tr key={log.log_id} className="hover:bg-gray-50">
                            <td className="px-3 py-2.5 text-gray-600 whitespace-nowrap">
                              {log.deleted_at || "-"}
                            </td>
                            <td className="px-3 py-2.5 text-gray-800">
                              <div className="font-medium">{log.delete_type}</div>
                              <div className="text-xs text-gray-500">
                                {log.user_name || `User #${log.user_id}`}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-gray-600">
                              <div>
                                {log.menu_count} menus / {log.category_count} cats
                              </div>
                              {log.reason && (
                                <div className="text-xs text-gray-400">{log.reason}</div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isFetching}
                                  onClick={() => handleFetchLogDetail(log.log_id, false)}
                                  className="inline-flex items-center gap-1 rounded-full border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                  title="View snapshot"
                                >
                                  <FontAwesomeIcon
                                    icon={isFetching ? faSpinner : faEye}
                                    className={`w-3 h-3 ${isFetching ? "animate-spin" : ""}`}
                                  />
                                  View
                                </button>
                                <button
                                  type="button"
                                  disabled={isFetching}
                                  onClick={() => handleFetchLogDetail(log.log_id, true)}
                                  className="inline-flex items-center gap-1 rounded-full border border-brand-500 px-2.5 py-1 text-xs font-medium text-brand-500 hover:bg-brand-50 disabled:opacity-50"
                                  title="Download snapshot JSON"
                                >
                                  <FontAwesomeIcon icon={faFileCode} className="w-3 h-3" />
                                  JSON
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between text-xs text-gray-600 pt-1">
                    <span>
                      Page {logsPage} of {totalPages} ({totalLogs} total)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={logsPage <= 1}
                        onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                        className="rounded-full border border-gray-300 px-3 py-1 hover:bg-gray-100 disabled:opacity-50"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={logsPage >= totalPages}
                        onClick={() => setLogsPage((p) => Math.min(totalPages, p + 1))}
                        className="rounded-full border border-gray-300 px-3 py-1 hover:bg-gray-100 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};

MenuBackupModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  outletId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  outletName: PropTypes.string,
  userId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  getToken: PropTypes.func.isRequired,
};

export default MenuBackupModal;
