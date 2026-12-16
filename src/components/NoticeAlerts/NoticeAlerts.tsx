import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronLeft, faPlus } from "@fortawesome/free-solid-svg-icons";
import Breadcrumb from "../Breadcrumb";
import NoticeCreate, {
  isNoticeDateInPast,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
} from "./NoticeCreate";
import NoticeList from "./NoticeList";
import NoticeOverview from "./NoticeOverview";

export type NoticeType = "Banner" | "Text";
export type NoticeLanguage = "English" | "Hindi" | "Marathi";
export type NoticeStatus = "Draft" | "Scheduled" | "Active" | "Expired" | "Inactive";

export interface NoticeRecord {
  id: number;
  type: NoticeType;
  languages: NoticeLanguage[];
  titles: Record<NoticeLanguage, string>;
  descriptions: Record<NoticeLanguage, string>;
  applications: string[];
  expiryDate: string;
  createdDate: string;
  status: NoticeStatus;
  image?: string;
}

export interface NoticeFormData {
  type: NoticeType;
  titles: Record<NoticeLanguage, string>;
  descriptions: Record<NoticeLanguage, string>;
  expiryDate: string;
  applications: string[];
  image: string;
  imageName: string;
  imageSize?: number;
}

const ALL_LANGUAGES: NoticeLanguage[] = ["English", "Hindi", "Marathi"];
const DRAFT_STORAGE_KEY = "notice_alerts_draft_v1";
const NOTICES_STORAGE_KEY = "notice_alerts_records_v1";

const emptyFormData = (): NoticeFormData => ({
  type: "Banner",
  titles: { English: "", Hindi: "", Marathi: "" },
  descriptions: { English: "", Hindi: "", Marathi: "" },
  expiryDate: "",
  applications: [],
  image: "",
  imageName: "",
  imageSize: 0,
});

const initialNotices: NoticeRecord[] = [
  {
    id: 1,
    type: "Banner",
    languages: ["English", "Hindi"],
    titles: { English: "MenuMitra Weekend Specials", Hindi: "मेनूमित्र वीकेंड स्पेशल", Marathi: "" },
    descriptions: { English: "Explore this weekend's featured dishes and offers.", Hindi: "", Marathi: "" },
    applications: ["Mobile App", "POS"],
    expiryDate: "28 Dec 2026",
    createdDate: "16 Dec 2026",
    status: "Active",
  },
  {
    id: 2,
    type: "Text",
    languages: ["English", "Marathi"],
    titles: { English: "Menu Update Reminder", Hindi: "", Marathi: "मेनू अपडेट स्मरणपत्र" },
    descriptions: { English: "Review your menu changes before the evening service.", Hindi: "", Marathi: "" },
    applications: ["All Applications"],
    expiryDate: "20 Dec 2026",
    createdDate: "15 Dec 2026",
    status: "Scheduled",
  },
  {
    id: 3,
    type: "Text",
    languages: ["English"],
    titles: { English: "Kitchen Display Tips", Hindi: "", Marathi: "" },
    descriptions: { English: "Keep kitchen display orders moving by confirming each preparation stage.", Hindi: "", Marathi: "" },
    applications: ["KDS"],
    expiryDate: "10 Dec 2026",
    createdDate: "12 Nov 2026",
    status: "Expired",
  },
];

const readStoredDraft = (): { formData: NoticeFormData; language: NoticeLanguage } | null => {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.formData) return null;
    const base = emptyFormData();
    return {
      formData: {
        ...base,
        ...parsed.formData,
        titles: { ...base.titles, ...(parsed.formData.titles || {}) },
        descriptions: { ...base.descriptions, ...(parsed.formData.descriptions || {}) },
        applications: Array.isArray(parsed.formData.applications)
          ? parsed.formData.applications
          : base.applications,
      },
      language: ALL_LANGUAGES.includes(parsed.language) ? parsed.language : "English",
    };
  } catch {
    return null;
  }
};

const readStoredNotices = (): NoticeRecord[] => {
  try {
    const raw = window.sessionStorage.getItem(NOTICES_STORAGE_KEY);
    if (!raw) return initialNotices;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : initialNotices;
  } catch {
    return initialNotices;
  }
};

export default function NoticeAlerts() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const view: "list" | "create" =
    searchParams.get("view") === "create" ? "create" : "list";

  const [notices, setNotices] = useState<NoticeRecord[]>(readStoredNotices);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [language, setLanguage] = useState<NoticeLanguage>(
    () => readStoredDraft()?.language ?? "English"
  );
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<NoticeFormData>(
    () => readStoredDraft()?.formData ?? emptyFormData()
  );

  useEffect(() => {
    try {
      window.sessionStorage.setItem(NOTICES_STORAGE_KEY, JSON.stringify(notices));
    } catch {
      // Ignore storage quota errors
    }
  }, [notices]);

  useEffect(() => {
    if (view !== "create") return;
    try {
      window.sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ formData, language })
      );
    } catch {
      // Ignore storage quota errors (e.g., large base64 images)
    }
  }, [view, formData, language]);

  const clearDraftStorage = () => {
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setLanguage("English");
    setSubmitting(false);
    setFormData(emptyFormData());
    clearDraftStorage();
  };

  const openCreate = () => {
    resetForm();
    setSearchParams({ view: "create" });
  };

  const closeCreate = () => {
    resetForm();
    setSearchParams({});
  };

  const isBanner = formData.type === "Banner";
  const hasAnyTitle = ALL_LANGUAGES.some((item) => Boolean(formData.titles[item]?.trim()));
  const hasAnyContent = ALL_LANGUAGES.some(
    (item) => Boolean(formData.titles[item]?.trim() || formData.descriptions[item]?.trim())
  );
  const hasExceededTextLimit =
    !isBanner &&
    ALL_LANGUAGES.some(
      (item) =>
        (formData.titles[item] || "").length > MAX_TITLE_LENGTH ||
        (formData.descriptions[item] || "").length > MAX_DESCRIPTION_LENGTH
    );
  const canPublish = (isBanner ? Boolean(formData.image) : hasAnyTitle) && !hasExceededTextLimit;
  const canSaveDraft =
    (isBanner
      ? Boolean(formData.image || formData.expiryDate || formData.applications.length)
      : hasAnyContent) && !hasExceededTextLimit;
  const hasInvalidExpiry = Boolean(formData.expiryDate && isNoticeDateInPast(formData.expiryDate));
  const createButtonDisabled = submitting || !canPublish || hasInvalidExpiry;

  const saveNotice = (status: NoticeStatus) => {
    const emptyText = { English: "", Hindi: "", Marathi: "" };
    const activeLanguages = isBanner
      ? []
      : ALL_LANGUAGES.filter(
        (item) => formData.titles[item].trim() || formData.descriptions[item].trim()
      );
    const record: NoticeRecord = {
      id: editingId ?? Date.now(),
      type: formData.type,
      languages: isBanner
        ? []
        : activeLanguages.length
          ? activeLanguages
          : ["English"],
      titles: isBanner ? emptyText : formData.titles,
      descriptions: isBanner ? emptyText : formData.descriptions,
      applications: formData.applications,
      expiryDate: formData.expiryDate
        ? new Date(`${formData.expiryDate}T00:00:00`).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
        : "—",
      createdDate: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      status,
      image: isBanner ? formData.image : "",
    };

    setNotices((current) =>
      editingId
        ? current.map((notice) => (notice.id === editingId ? record : notice))
        : [record, ...current]
    );
    resetForm();
    setSearchParams({});
  };

  const triggerSubmit = (action: "draft" | "publish") => {
    if (submitting) return;
    if (action === "publish" && (!canPublish || hasInvalidExpiry)) return;
    if (action === "draft" && (!canSaveDraft || hasInvalidExpiry)) return;

    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      saveNotice(action === "draft" ? "Draft" : "Active");
    }, 350);
  };

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Home", path: "/home" },
          { label: "Notice Alerts", path: "/notice-alerts" },
          ...(view === "create"
            ? [{ label: editingId !== null ? "Edit Notice" : "Create Notice" }]
            : []),
        ]}
      />

      {view === "list" ? (
        <NoticeList
          notices={notices}
          onCreate={openCreate}
          onBack={() => navigate(-1)}
          onStatusChange={(id, status) =>
            setNotices((current) =>
              current.map((notice) => (notice.id === id ? { ...notice, status } : notice))
            )
          }
        />
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={closeCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 transition rounded-full border border-gray-300 bg-white hover:bg-gray-50 shadow-sm dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="w-4 h-4" />
                <span>Back</span>
              </button>

              <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">
                {editingId !== null ? "Edit Notice" : "Create Notice"}
              </h1>

              <button
                type="button"
                disabled={createButtonDisabled}
                onClick={() => triggerSubmit("publish")}
                style={{
                  cursor: createButtonDisabled ? "not-allowed" : "pointer",
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-full transition shadow-sm ${createButtonDisabled
                  ? "bg-gray-400"
                  : "bg-success-500 hover:bg-success-600"
                  }`}
              >
                <FontAwesomeIcon icon={faPlus} className="w-4 h-4" />
                <span>
                  {submitting
                    ? "Creating..."
                    : editingId !== null
                      ? "Update"
                      : "Create"}
                </span>
              </button>
            </div>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="col-span-12 xl:col-span-7 space-y-6">
                <NoticeCreate
                  formData={formData}
                  setFormData={setFormData}
                  language={language}
                  setLanguage={setLanguage}
                  onCancel={closeCreate}
                  onSaveDraft={() => triggerSubmit("draft")}
                  onPublish={() => triggerSubmit("publish")}
                  submitting={submitting}
                  canPublish={canPublish}
                  canSaveDraft={canSaveDraft}
                  editing={editingId !== null}
                />
              </div>

              <div className="col-span-12 xl:col-span-5 space-y-5 sticky top-4">
                <NoticeOverview formData={formData} activeLanguage={language} />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
