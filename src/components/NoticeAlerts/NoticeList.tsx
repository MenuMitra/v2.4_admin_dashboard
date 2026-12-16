import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBullhorn,
  faImage,
  faMagnifyingGlass,
  faRotate,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { NoticeLanguage, NoticeRecord, NoticeStatus } from "./NoticeAlerts";

interface NoticeListProps {
  notices: NoticeRecord[];
  onCreate: () => void;
  onBack: () => void;
  onStatusChange: (id: number, status: NoticeStatus) => void;
}

export default function NoticeList({ notices, onCreate, onBack, onStatusChange }: NoticeListProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [viewNotice, setViewNotice] = useState<NoticeRecord | null>(null);
  const [detailLanguage, setDetailLanguage] = useState<NoticeLanguage>("English");

  useEffect(() => {
    if (!viewNotice) return;
    setDetailLanguage(viewNotice.languages[0] || "English");
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewNotice(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewNotice]);

  const filtered = useMemo(() => notices.filter((notice) => {
    const searchableText = [
      notice.type,
      ...Object.values(notice.titles),
      ...Object.values(notice.descriptions),
      ...notice.languages,
      ...notice.applications,
      notice.createdDate,
      notice.expiryDate,
      notice.status,
    ].join(" ").toLowerCase();
    return !search || searchableText.includes(search.trim().toLowerCase());
  }), [notices, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const firstVisible = visible.length ? (page - 1) * pageSize + 1 : 0;
  const lastVisible = Math.min(page * pageSize, filtered.length);
  const firstPageNumber = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => firstPageNumber + index
  );

  const statusTone: Record<NoticeStatus, string> = {
    Draft: "bg-gray-100 text-gray-700",
    Scheduled: "bg-warning-50 text-warning-700",
    Active: "bg-success-50 text-success-700",
    Expired: "bg-error-50 text-error-700",
    Inactive: "bg-gray-100 text-gray-600",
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
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-gray-800">Total: {filtered.length}</p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                title="Reload notices"
                aria-label="Reload notices"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                  setViewNotice(null);
                }}
                className="mr-2 inline-flex h-10 w-10 items-center justify-center rounded-3xl border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-800 focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FontAwesomeIcon icon={faRotate} className="h-4 w-4" />
              </button>
              <div className="relative w-44 max-w-full shrink-0 sm:w-[250px]">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-gray-400">
                  <FontAwesomeIcon icon={faMagnifyingGlass} className="h-4 w-4 shrink-0" />
                </span>
                <input
                  value={search}
                  onChange={(event) => { setSearch(event.target.value); setPage(1); }}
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
                {["Sr. No.", "Notice Type", "Title", "Languages", "Applications", "Created Date", "Expiry Date", "Status", "Actions"].map((heading) => (
                  <th key={heading} className="border-b border-gray-100 px-4 py-3">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visible.map((notice, index) => {
                const textTitle =
                  notice.titles.English || notice.titles.Hindi || notice.titles.Marathi;
                const title =
                  notice.type === "Banner"
                    ? textTitle || (notice.image ? "Banner Image" : "—")
                    : textTitle || "—";
                return (
                  <tr key={notice.id} className="text-sm text-gray-700 hover:bg-gray-50/70">
                    <td className="px-4 py-3">{(page - 1) * pageSize + index + 1}</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${notice.type === "Banner" ? "bg-brand-50 text-brand-500" : "bg-gray-100 text-gray-700"}`}><i className={notice.type === "Banner" ? "ri-image-2-line" : "ri-file-text-line"} />{notice.type === "Banner" ? "Image Banner" : "Text Banner"}</span></td>
                    <td className="max-w-[220px] px-4 py-3 font-semibold text-gray-900">{title}</td>
                    <td className="px-4 py-3">
                      {notice.languages.length ? (
                        <div className="flex flex-wrap gap-1">{notice.languages.map((language) => <span key={language} className="rounded-md border border-gray-200 px-2 py-0.5 text-xs">{language}</span>)}</div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="max-w-[190px] px-4 py-3">{notice.applications.length ? notice.applications.join(", ") : "—"}</td>
                    <td className="px-4 py-3">{notice.createdDate}</td>
                    <td className="px-4 py-3">{notice.expiryDate}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone[notice.status]}`}>{notice.status}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button type="button" title="Send notice" onClick={() => onStatusChange(notice.id, "Active")} className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white shadow-theme-xs hover:bg-brand-600" aria-label="Send notice"><i className="ri-share-forward-box-line" /></button>
                        <button type="button" title="View notice" onClick={() => setViewNotice(notice)} className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white shadow-theme-xs hover:bg-brand-600" aria-label="View notice"><i className="ri-eye-line" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visible.length && (
                <tr><td colSpan={9} className="px-4 py-16 text-center"><span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400"><i className="ri-file-search-line text-xl" /></span><p className="font-semibold text-gray-800">No notices found</p><p className="mt-1 text-sm text-gray-500">Search for another notice or create a new one.</p><button type="button" onClick={onCreate} className="mt-4 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white">Create Notice</button></td></tr>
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
                {[25, 50, 100, 200].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
              <span>Entries</span>
            </label>
            <p>Showing {firstVisible} to {lastVisible} of {filtered.length} Entries</p>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" disabled={page === 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40"><i className="ri-arrow-left-s-line" /></button>
            {pageNumbers.map((number) => <button key={number} type="button" onClick={() => setPage(number)} aria-current={page === number ? "page" : undefined} className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold ${page === number ? "bg-brand-500 text-white" : "border border-gray-200 text-gray-600"}`}>{number}</button>)}
            <button type="button" disabled={page === totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-600 disabled:opacity-40"><i className="ri-arrow-right-s-line" /></button>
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
                  <span>{viewNotice.type === "Banner" ? "Image Banner" : "Text Banner"}</span>
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone[viewNotice.status]}`}>
                  {viewNotice.status}
                </span>
              </div>

              {viewNotice.type === "Banner" ? (
                <div
                  className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center"
                  style={{ height: "200px" }}
                >
                  {viewNotice.image ? (
                    <img
                      src={viewNotice.image}
                      alt="Notice banner"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        backgroundColor: "#ffffff",
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-gray-400">
                      <FontAwesomeIcon icon={faImage} className="w-8 h-8 mb-2" />
                      <span className="text-xs">No banner image</span>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="rounded-xl p-4 space-y-3"
                  style={{
                    backgroundColor: "#f0f9ff",
                    border: "1px solid #bae6fd",
                    borderLeftWidth: "4px",
                    borderLeftColor: "#0ba5ec",
                  }}
                >
                  {viewNotice.languages.length > 1 && (
                    <div className="flex items-center justify-end">
                      <div
                        className="inline-flex rounded-lg p-0.5"
                        style={{
                          backgroundColor: "#ffffff",
                          border: "1px solid #bae6fd",
                        }}
                      >
                        {viewNotice.languages.map((lang) => {
                          const active = detailLanguage === lang;
                          return (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => setDetailLanguage(lang)}
                              className="rounded-md px-2.5 py-1 text-xs font-semibold transition"
                              style={{
                                backgroundColor: active ? "#e0f2fe" : "transparent",
                                color: active ? "#0369a1" : "#6b7280",
                              }}
                            >
                              {lang}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div
                    className="text-base font-semibold text-gray-900"
                    style={{ wordBreak: "break-word" }}
                  >
                    {viewNotice.titles[detailLanguage] ||
                      viewNotice.titles.English ||
                      viewNotice.titles.Hindi ||
                      viewNotice.titles.Marathi ||
                      "—"}
                  </div>
                  {(viewNotice.descriptions[detailLanguage] ||
                    viewNotice.descriptions.English ||
                    viewNotice.descriptions.Hindi ||
                    viewNotice.descriptions.Marathi) && (
                      <p
                        className="text-sm"
                        style={{
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                          color: "#4b5563",
                          lineHeight: "1.55",
                        }}
                      >
                        {viewNotice.descriptions[detailLanguage] ||
                          viewNotice.descriptions.English ||
                          viewNotice.descriptions.Hindi ||
                          viewNotice.descriptions.Marathi}
                      </p>
                    )}
                </div>
              )}

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                <div className="text-xs font-semibold text-gray-700 uppercase">
                  Notice Summary
                </div>
                <div className="flex flex-col gap-2 text-xs">
                  {viewNotice.type === "Text" && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-gray-500 shrink-0">Languages</span>
                      <span className="font-medium text-gray-800 text-right">
                        {viewNotice.languages.length ? viewNotice.languages.join(", ") : "—"}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Applications</span>
                    <span className="font-medium text-gray-800 text-right">
                      {viewNotice.applications.length ? viewNotice.applications.join(", ") : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Created Date</span>
                    <span className="font-medium text-gray-800">
                      {viewNotice.createdDate || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500 shrink-0">Expiry Date</span>
                    <span className="font-medium text-gray-800">
                      {viewNotice.expiryDate || "—"}
                    </span>
                  </div>
                  {viewNotice.type === "Banner" && (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-gray-500 shrink-0">Image</span>
                      <span className="font-medium text-gray-800">
                        {viewNotice.image ? "Attached" : "None"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-gray-200 px-6 py-4 dark:border-gray-800">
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
    </>
  );
}
