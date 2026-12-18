import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faPenToSquare,
  faPlus,
} from "@fortawesome/free-solid-svg-icons";
import Breadcrumb from "../Breadcrumb";
import { API_CONFIG } from "../../config/appConfig";
import { useAdmin } from "../../hooks/useAdmin";
import { useAuth } from "../../hooks/useAuth";
import { useAdmins } from "../../lib/react-query/hooks/useAdmins";
import { getApiErrorMessage } from "../../utils/apiError";
import { toastController } from "../../utils/toastController";
import NoticeCreate, {
  isNoticeDateInPast,
  MAX_DESCRIPTION_LENGTH,
  MAX_OVERVIEW_LENGTH,
  MAX_TITLE_LENGTH,
} from "./NoticeCreate";
import NoticeList from "./NoticeList";
import NoticeOverview from "./NoticeOverview";

export type NoticeType = "Banner" | "Text";
export type NoticeLanguageCode = "en" | "hi" | "mr";
export type NoticeModuleCode =
  | "all"
  | "owner"
  | "pos"
  | "cds"
  | "kds"
  | "customer"
  | "website";
export type NoticeTypeFilter = "all" | "text" | "banner";
export type NoticeLanguageFilter = "all" | NoticeLanguageCode;
export type NoticeStatusFilter = "all" | "active" | "expired";
export type NoticeManageAction = "active" | "inactive" | "delete";

export const NOTICE_LANGUAGES: readonly {
  value: NoticeLanguageCode;
  label: string;
}[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "Hindi" },
  { value: "mr", label: "Marathi" },
];

export const NOTICE_MODULES: readonly {
  value: Exclude<NoticeModuleCode, "all">;
  label: string;
}[] = [
  { value: "owner", label: "Mobile App" },
  { value: "pos", label: "POS" },
  { value: "cds", label: "CDS" },
  { value: "kds", label: "KDS" },
  { value: "customer", label: "Customer App" },
  { value: "website", label: "Website" },
];

export interface NoticeRecord {
  notice_id: number;
  notice_type: "text" | "banner";
  title: string;
  description: string | null;
  overview: string | null;
  language: NoticeLanguageCode;
  modules: string[];
  image: string | null;
  image_width?: number | null;
  image_height?: number | null;
  expires_at: string | null;
  is_active: number;
  broadcast_status: boolean;
  created_by?: string | null;
  created_by_name?: string | null;
  created_on: string;
}

export interface NoticeLanguageContent {
  title: string;
  description: string;
  overview: string;
}

export interface NoticeFormData {
  type: NoticeType;
  language: NoticeLanguageCode;
  title: string;
  description: string;
  overview: string;
  translations: Record<NoticeLanguageCode, NoticeLanguageContent>;
  expiryDate: string;
  modules: NoticeModuleCode[];
  image: string;
  imagePreview?: string;
  imageName: string;
  imageSize?: number;
}

const emptyNoticeLanguageContent = (): NoticeLanguageContent => ({
  title: "",
  description: "",
  overview: "",
});

const emptyNoticeTranslations = (): Record<
  NoticeLanguageCode,
  NoticeLanguageContent
> => ({
  en: emptyNoticeLanguageContent(),
  hi: emptyNoticeLanguageContent(),
  mr: emptyNoticeLanguageContent(),
});

const getContentFieldErrors = (
  message: string
): Partial<Record<keyof NoticeLanguageContent, string>> => {
  const errors: Partial<Record<keyof NoticeLanguageContent, string>> = {};
  const normalizedMessage = message.toLowerCase();

  (["title", "description", "overview"] as const).forEach((field) => {
    if (new RegExp(`\\b${field}\\b`, "i").test(normalizedMessage)) {
      errors[field] = message;
    }
  });

  return errors;
};

const emptyFormData = (): NoticeFormData => ({
  type: "Banner",
  language: "en",
  title: "",
  description: "",
  overview: "",
  translations: emptyNoticeTranslations(),
  expiryDate: "",
  modules: [],
  image: "",
  imagePreview: "",
  imageName: "",
  imageSize: 0,
});

const MODULE_ALIASES: Record<string, NoticeModuleCode> = {
  all: "all",
  "all applications": "all",
  pos: "pos",
  owner: "owner",
  mobile: "owner",
  mobile_app: "owner",
  "mobile app": "owner",
  customer: "customer",
  customer_app: "customer",
  "customer app": "customer",
  user: "customer",
  cds: "cds",
  kds: "kds",
  website: "website",
  web: "website",
  partner: "website",
};

const LANGUAGE_ALIASES: Record<string, NoticeLanguageCode> = {
  en: "en",
  english: "en",
  hi: "hi",
  hindi: "hi",
  mr: "mr",
  marathi: "mr",
};

export function normalizeLanguageCode(value?: string | null): NoticeLanguageCode {
  const key = String(value ?? "")
    .trim()
    .toLowerCase();
  return LANGUAGE_ALIASES[key] ?? "en";
}

export function getNoticeLanguageLabel(value?: string | null): string {
  const code = normalizeLanguageCode(value);
  return NOTICE_LANGUAGES.find((item) => item.value === code)?.label ?? "English";
}

export function normalizeModuleCode(value: string): string {
  const key = String(value ?? "")
    .trim()
    .toLowerCase();
  return MODULE_ALIASES[key] ?? key;
}

export function getNoticeModuleLabel(value: string): string {
  const normalized = normalizeModuleCode(value);
  if (normalized === "all") return "All Applications";
  return (
    NOTICE_MODULES.find((item) => item.value === normalized)?.label ?? value
  );
}

export function formatNoticeModulesSummary(modules: string[]): string {
  if (!modules.length) return "None selected";
  const normalized = modules.map(normalizeModuleCode);
  const allSelected =
    normalized.includes("all") ||
    NOTICE_MODULES.every((item) => normalized.includes(item.value));
  if (allSelected) return "All Applications";
  return normalized.map(getNoticeModuleLabel).join(", ");
}

const buildCreateNoticePayload = (data: NoticeFormData) => {
  const isBanner = data.type === "Banner";
  const allModulesSelected =
    data.modules.includes("all") ||
    NOTICE_MODULES.every((item) => data.modules.includes(item.value));

  const payload: {
    notice_type: "text" | "banner";
    title: string;
    language: NoticeLanguageCode;
    modules: string[];
    description?: string;
    overview?: string;
    image?: string;
    expires_at?: string;
  } = {
    notice_type: isBanner ? "banner" : "text",
    title: isBanner ? "Banner Image" : data.title.trim(),
    language: isBanner ? "en" : data.language,
    modules: allModulesSelected
      ? ["all"]
      : data.modules.filter((item) => item !== "all"),
  };

  if (!isBanner) {
    const trimmedDescription = data.description.trim();
    if (trimmedDescription) {
      payload.description = trimmedDescription;
    }

    const trimmedOverview = data.overview.trim();
    if (trimmedOverview) {
      payload.overview = trimmedOverview;
    }
  } else if (data.image) {
    payload.image = data.image;
  }

  if (data.expiryDate) {
    payload.expires_at = data.expiryDate;
  }

  return payload;
};

const buildUpdateNoticePayload = (
  data: NoticeFormData,
  noticeId: number
) => ({
  ...buildCreateNoticePayload(data),
  notice_id: noticeId,
  ...(data.type === "Text"
    ? {
        description: data.description.trim(),
        overview: data.overview.trim(),
        image: null,
      }
    : { image: data.image }),
});

const getNoticeExpiryDate = (expiresAt: string | null): string => {
  if (!expiresAt) return "";
  const datePrefix = expiresAt.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (datePrefix) return datePrefix;
  const parsedDate = new Date(expiresAt);
  if (Number.isNaN(parsedDate.getTime())) return "";
  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const normalizeNoticeResponse = (
  raw: Record<string, unknown>,
  fallback?: Partial<NoticeRecord>
): NoticeRecord => {
  const rawType = String(raw.notice_type ?? fallback?.notice_type ?? "text")
    .trim()
    .toLowerCase();
  const noticeType: "text" | "banner" =
    rawType === "banner" || rawType === "image" || rawType === "img"
      ? "banner"
      : "text";

  const rawModules = Array.isArray(raw.modules)
    ? raw.modules.map((item) => normalizeModuleCode(String(item)))
    : (fallback?.modules ?? []);

  const noticeId = Number(raw.notice_id ?? raw.id);
  return {
    notice_id: noticeId,
    notice_type: noticeType,
    title: String(raw.title ?? fallback?.title ?? ""),
    description:
      raw.description != null && raw.description !== ""
        ? String(raw.description)
        : null,
    overview:
      raw.overview != null && raw.overview !== "" ? String(raw.overview) : null,
    language: normalizeLanguageCode(
      typeof raw.language === "string"
        ? raw.language
        : (fallback?.language ?? "en")
    ),
    modules: rawModules,
    image: raw.image ? String(raw.image) : null,
    image_width:
      typeof raw.image_width === "number" ? raw.image_width : null,
    image_height:
      typeof raw.image_height === "number" ? raw.image_height : null,
    expires_at: raw.expires_at ? String(raw.expires_at) : null,
    is_active: raw.is_active != null ? Number(raw.is_active) : 0,
    broadcast_status:
      raw.broadcast_status != null
        ? Boolean(raw.broadcast_status)
        : Boolean(fallback?.broadcast_status),
    created_by: raw.created_by != null ? String(raw.created_by) : null,
    created_by_name:
      typeof raw.created_by_name === "string" && raw.created_by_name.trim()
        ? raw.created_by_name.trim()
        : typeof raw.created_by_full_name === "string" &&
            raw.created_by_full_name.trim()
          ? raw.created_by_full_name.trim()
          : typeof raw.created_by_user_name === "string" &&
              raw.created_by_user_name.trim()
            ? raw.created_by_user_name.trim()
            : null,
    created_on: raw.created_on ? String(raw.created_on) : "",
  };
};

export default function NoticeAlerts() {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const { adminData } = useAdmin() as {
    adminData?: { user_id?: number | string; name?: string } | null;
  };
  const authToken = getToken();
  const { admins, isLoading: adminsLoading } = useAdmins(authToken) as {
    admins?: unknown[];
    isLoading?: boolean;
  };
  const { BASE_URL } = API_CONFIG;
  const [searchParams, setSearchParams] = useSearchParams();
  const view: "list" | "create" =
    searchParams.get("view") === "create" ? "create" : "list";

  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState("");
  const [managingId, setManagingId] = useState<number | null>(null);
  const [resolvedAdminNames, setResolvedAdminNames] = useState<
    Record<string, string>
  >({});
  const [resolvingAdminId, setResolvingAdminId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<NoticeTypeFilter>("all");
  const [languageFilter, setLanguageFilter] =
    useState<NoticeLanguageFilter>("all");
  const [statusFilter, setStatusFilter] = useState<NoticeStatusFilter>("all");
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<NoticeFormData>(emptyFormData);
  const [editingNotice, setEditingNotice] = useState<NoticeRecord | null>(null);
  const [submitError, setSubmitError] = useState("");

  const fetchRequestIdRef = useRef(0);
  const resolvingAdminIdsRef = useRef<Set<string>>(new Set());
  const failedAdminIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const previewUrl = formData.imagePreview;
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [formData.imagePreview]);

  const adminNamesById = useMemo(() => {
    const map: Record<string, string> = { ...resolvedAdminNames };

    if (Array.isArray(admins)) {
      admins.forEach((entry: unknown) => {
        if (!entry || typeof entry !== "object") return;
        const record = entry as Record<string, unknown>;
        const rawName =
          record.name ?? record.full_name ?? record.user_name ?? record.username;
        const name = typeof rawName === "string" ? rawName.trim() : "";
        if (!name) return;
        if (record.user_id != null) {
          map[String(record.user_id)] = name;
        }
        if (record.admin_id != null) {
          map[String(record.admin_id)] = name;
        }
      });
    }

    if (adminData?.user_id != null && typeof adminData.name === "string") {
      const currentName = adminData.name.trim();
      if (currentName) {
        map[String(adminData.user_id)] = currentName;
      }
    }

    return map;
  }, [admins, adminData, resolvedAdminNames]);

  const resolveAdminName = useCallback(
    async (adminId: string) => {
      const id = String(adminId ?? "").trim();
      if (
        !id ||
        !/^\d+$/.test(id) ||
        adminsLoading ||
        adminNamesById[id] ||
        resolvingAdminIdsRef.current.has(id) ||
        failedAdminIdsRef.current.has(id)
      ) {
        return;
      }

      const token = getToken();
      if (!token) return;

      resolvingAdminIdsRef.current.add(id);
      setResolvingAdminId(id);

      try {
        const response = await axios.post<unknown>(
          `${BASE_URL}/admin/view_admin`,
          { admin_id: Number(id), app_source: "admin" },
          {
            headers: {
              Authorization: token,
              "Content-Type": "application/json",
            },
          }
        );

        const body = response.data;
        const record =
          body && typeof body === "object"
            ? (body as Record<string, unknown>)
            : null;
        const nested =
          record?.data && typeof record.data === "object"
            ? (record.data as Record<string, unknown>)
            : record?.admin && typeof record.admin === "object"
              ? (record.admin as Record<string, unknown>)
              : record;

        const rawName =
          nested?.name ??
          nested?.full_name ??
          nested?.user_name ??
          nested?.username;
        const resolvedName = typeof rawName === "string" ? rawName.trim() : "";

        if (resolvedName) {
          setResolvedAdminNames((current) => ({
            ...current,
            [id]: resolvedName,
          }));
        } else {
          failedAdminIdsRef.current.add(id);
        }
      } catch {
        failedAdminIdsRef.current.add(id);
      } finally {
        resolvingAdminIdsRef.current.delete(id);
        setResolvingAdminId((current) => (current === id ? null : current));
      }
    },
    [BASE_URL, adminNamesById, adminsLoading, getToken]
  );

  const fetchNotices = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setNotices([]);
      setListError("Authentication token not found. Please log in again.");
      return;
    }

    const requestId = ++fetchRequestIdRef.current;
    setLoadingList(true);
    setListError("");

    try {
      const params: Record<string, string> = {
        status_filter: statusFilter,
      };
      if (typeFilter !== "all") {
        params.notice_type = typeFilter;
      }
      if (languageFilter !== "all") {
        params.language = languageFilter;
      }

      const response = await axios.get<unknown>(
        `${BASE_URL}/admin/list_notice_alerts`,
        {
          params,
          headers: {
            Authorization: token,
          },
        }
      );

      if (requestId !== fetchRequestIdRef.current) return;

      const responseBody: unknown = response.data;
      const responseRecord =
        responseBody &&
        typeof responseBody === "object" &&
        !Array.isArray(responseBody)
          ? (responseBody as Record<string, unknown>)
          : null;

      if (
        responseRecord &&
        (responseRecord.success === false ||
          responseRecord.status === false ||
          Boolean(responseRecord.error))
      ) {
        throw new Error(
          getApiErrorMessage({ response }, "Failed to load notice alerts")
        );
      }

      const rawList: unknown[] | null = Array.isArray(responseBody)
        ? (responseBody as unknown[])
        : Array.isArray(responseRecord?.data)
          ? (responseRecord.data as unknown[])
          : Array.isArray(responseRecord?.notice_alerts)
            ? (responseRecord.notice_alerts as unknown[])
            : Array.isArray(responseRecord?.notices)
              ? (responseRecord.notices as unknown[])
              : null;

      if (!rawList) {
        throw new Error("Invalid notice alerts response received from server.");
      }

      const normalized = rawList
        .filter(
          (item: unknown): item is Record<string, unknown> =>
            Boolean(item) && typeof item === "object" && !Array.isArray(item)
        )
        .map((item: Record<string, unknown>) => normalizeNoticeResponse(item))
        .filter((item: NoticeRecord) => Number.isFinite(item.notice_id));

      setNotices(normalized);
    } catch (error) {
      if (requestId !== fetchRequestIdRef.current) return;
      const message = getApiErrorMessage(error, "Failed to load notice alerts");
      setListError(message);
      toastController.error(message);
    } finally {
      if (requestId === fetchRequestIdRef.current) {
        setLoadingList(false);
      }
    }
  }, [BASE_URL, getToken, languageFilter, statusFilter, typeFilter]);

  useEffect(() => {
    if (view === "list") {
      fetchNotices();
    }
  }, [view, fetchNotices]);

  const resetForm = () => {
    setSubmitting(false);
    setFormData(emptyFormData());
    setEditingNotice(null);
    setSubmitError("");
  };

  const openCreate = () => {
    resetForm();
    setSearchParams({ view: "create" });
  };

  const openEdit = (notice: NoticeRecord) => {
    setSubmitError("");
    const title = notice.title === "Banner Image" ? "" : notice.title;
    const description = notice.description ?? "";
    const overview = notice.overview ?? "";
    const translations = emptyNoticeTranslations();
    translations[notice.language] = { title, description, overview };

    setEditingNotice(notice);
    setFormData({
      type: notice.notice_type === "banner" ? "Banner" : "Text",
      language: notice.language,
      title,
      description,
      overview,
      translations,
      expiryDate: getNoticeExpiryDate(notice.expires_at),
      modules: notice.modules
        .map((module) => normalizeModuleCode(module))
        .filter(
          (module): module is NoticeModuleCode =>
            module === "all" ||
            NOTICE_MODULES.some((item) => item.value === module)
        ),
      image: notice.image ?? "",
      imagePreview: "",
      imageName: notice.image ? "Existing banner image" : "",
      imageSize: 0,
    });
    setSearchParams({ view: "create" });
  };

  const closeCreate = () => {
    if (submitting) return;
    resetForm();
    setSearchParams({});
  };

  const resetFilters = () => {
    setTypeFilter("all");
    setLanguageFilter("all");
    setStatusFilter("all");
  };

  const isBanner = formData.type === "Banner";
  const trimmedTitle = formData.title.trim();
  const hasValidTitle =
    trimmedTitle.length > 0 && formData.title.length <= MAX_TITLE_LENGTH;
  const hasValidDescription =
    formData.description.length <= MAX_DESCRIPTION_LENGTH;
  const hasValidOverview = formData.overview.length <= MAX_OVERVIEW_LENGTH;
  const hasSelectedModules = formData.modules.length > 0;
  const hasRequiredImage = Boolean(formData.image);
  const hasRequiredExpiry = Boolean(formData.expiryDate);
  const hasInvalidExpiry = Boolean(
    formData.expiryDate && isNoticeDateInPast(formData.expiryDate)
  );
  const canPublish =
    hasSelectedModules &&
    hasRequiredExpiry &&
    (isBanner
      ? hasRequiredImage
      : hasValidTitle && hasValidDescription && hasValidOverview);
  const createButtonDisabled = submitting || !canPublish || hasInvalidExpiry;

  const handleSaveNotice = async () => {
    if (submitting || !canPublish || hasInvalidExpiry) return;

    setSubmitError("");
    const token = getToken();
    if (!token) {
      setSubmitError("Authentication token not found. Please log in again.");
      return;
    }

    const payload = editingNotice
      ? buildUpdateNoticePayload(formData, editingNotice.notice_id)
      : buildCreateNoticePayload(formData);
    setSubmitting(true);

    try {
      const response = await axios.post(
        `${BASE_URL}/admin/${
          editingNotice ? "update_notice_alert" : "create_notice_alert"
        }`,
        payload,
        {
          headers: {
            Authorization: token,
            "Content-Type": "application/json",
          },
        }
      );

      const responseBody = response.data;
      if (
        responseBody?.success === false ||
        responseBody?.status === false ||
        responseBody?.error
      ) {
        throw new Error(
          getApiErrorMessage(
            { response },
            `Failed to ${editingNotice ? "update" : "create"} notice alert`
          )
        );
      }

      if (editingNotice) {
        const isBanner = formData.type === "Banner";
        const updatedNotice: NoticeRecord = {
          ...editingNotice,
          notice_type: isBanner ? "banner" : "text",
          title: isBanner ? "Banner Image" : formData.title.trim(),
          description: isBanner ? null : formData.description.trim() || null,
          overview: isBanner ? null : formData.overview.trim() || null,
          language: isBanner ? "en" : formData.language,
          modules: formData.modules.includes("all")
            ? ["all"]
            : formData.modules.filter((module) => module !== "all"),
          image: isBanner ? formData.image || null : null,
          expires_at: formData.expiryDate,
        };
        setNotices((current) =>
          current.map((notice) =>
            notice.notice_id === updatedNotice.notice_id
              ? updatedNotice
              : notice
          )
        );
        toastController.success("Notice alert updated successfully!");
        resetForm();
        resetFilters();
        setSearchParams({});
        await fetchNotices();
        return;
      }

      const rawNotice =
        responseBody?.data &&
        typeof responseBody.data === "object" &&
        !Array.isArray(responseBody.data)
          ? responseBody.data
          : responseBody;

      if (!rawNotice || typeof rawNotice !== "object") {
        throw new Error(
          getApiErrorMessage({ response }, "Failed to create notice alert")
        );
      }

      const rawRecord = rawNotice as Record<string, unknown>;
      const parsedId = Number(rawRecord.notice_id ?? rawRecord.id);
      if (
        (rawRecord.notice_id == null && rawRecord.id == null) ||
        !Number.isFinite(parsedId)
      ) {
        throw new Error(
          getApiErrorMessage({ response }, "Failed to create notice alert")
        );
      }

      const createdNotice = normalizeNoticeResponse(rawRecord, payload);

      setNotices((current) => [createdNotice, ...current]);
      toastController.success(
        createdNotice.broadcast_status
          ? "Notice alert created and broadcast successfully!"
          : "Notice alert created successfully!"
      );
      resetForm();
      resetFilters();
      setSearchParams({});
    } catch (error) {
      setSubmitError(
        getApiErrorMessage(
          error,
          `Failed to ${editingNotice ? "update" : "create"} notice alert`
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const updateFormData = (data: NoticeFormData) => {
    setFormData(data);
    setSubmitError("");
  };
  const contentFieldErrors = getContentFieldErrors(submitError);
  const hasVisibleContentFieldErrors =
    formData.type === "Text" && Object.keys(contentFieldErrors).length > 0;

  const handleManageNotice = async (
    noticeId: number,
    action: NoticeManageAction
  ): Promise<boolean> => {
    if (managingId !== null) return false;
    const actionVerb =
      action === "delete"
        ? "delete"
        : action === "active"
          ? "activate"
          : "deactivate";

    const token = getToken();
    if (!token) {
      toastController.error(
        "Authentication token not found. Please log in again."
      );
      return false;
    }

    setManagingId(noticeId);
    try {
      const response = await axios.post(
        `${BASE_URL}/admin/manage_notice_alert`,
        { notice_id: noticeId, action },
        {
          headers: {
            Authorization: token,
            "Content-Type": "application/json",
          },
        }
      );

      const responseBody = response.data;
      if (
        responseBody?.success === false ||
        responseBody?.status === false ||
        responseBody?.error
      ) {
        throw new Error(
          getApiErrorMessage(
            { response },
            `Failed to ${actionVerb} notice alert`
          )
        );
      }

      if (action === "delete") {
        setNotices((current) =>
          current.filter((notice) => notice.notice_id !== noticeId)
        );
        toastController.success("Notice alert deleted successfully!");
      } else {
        const nextIsActive = action === "active" ? 1 : 0;
        setNotices((current) =>
          current.map((notice) =>
            notice.notice_id === noticeId
              ? { ...notice, is_active: nextIsActive }
              : notice
          )
        );
        toastController.success(
          `Notice alert ${action === "active" ? "activated" : "deactivated"} successfully!`
        );
      }

      await fetchNotices();
      return true;
    } catch (error) {
      toastController.error(
        getApiErrorMessage(
          error,
          `Failed to ${actionVerb} notice alert`
        )
      );
      return false;
    } finally {
      setManagingId(null);
    }
  };

  return (
    <>
      <Breadcrumb
        items={[
          { label: "Home", path: "/home" },
          { label: "Notice Alerts", path: "/notice-alerts" },
          ...(view === "create" ? [{ label: "Create Notice" }] : []),
        ]}
      />

      {view === "list" ? (
        <NoticeList
          notices={notices}
          loading={loadingList}
          error={listError}
          managingId={managingId}
          adminNamesById={adminNamesById}
          adminsLoading={Boolean(adminsLoading)}
          resolvingAdminId={resolvingAdminId}
          onResolveCreatorName={resolveAdminName}
          typeFilter={typeFilter}
          languageFilter={languageFilter}
          statusFilter={statusFilter}
          onTypeFilterChange={setTypeFilter}
          onLanguageFilterChange={setLanguageFilter}
          onStatusFilterChange={setStatusFilter}
          onResetFilters={resetFilters}
          onReload={fetchNotices}
          onManage={handleManageNotice}
          onEdit={openEdit}
          onCreate={openCreate}
          onBack={() => navigate(-1)}
        />
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={closeCreate}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 transition rounded-full border border-gray-300 bg-white hover:bg-gray-50 shadow-sm disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                <FontAwesomeIcon icon={faChevronLeft} className="w-4 h-4" />
                <span>Back</span>
              </button>

              <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">
                {editingNotice ? "Edit Notice" : "Create Notice"}
              </h1>

              <button
                type="button"
                disabled={createButtonDisabled}
                onClick={handleSaveNotice}
                style={{
                  cursor: createButtonDisabled ? "not-allowed" : "pointer",
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-full transition shadow-sm ${
                  createButtonDisabled
                    ? "bg-gray-400"
                    : "bg-success-500 hover:bg-success-600"
                }`}
              >
                <FontAwesomeIcon
                  icon={editingNotice ? faPenToSquare : faPlus}
                  className="w-4 h-4"
                />
                <span>
                  {submitting
                    ? editingNotice
                      ? "Updating..."
                      : "Creating..."
                    : editingNotice
                      ? "Update"
                      : "Create"}
                </span>
              </button>
            </div>
          </div>

          <div className="p-6">
            {submitError && !hasVisibleContentFieldErrors && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-5 rounded-lg border border-error-300 bg-error-50 px-4 py-3 text-sm text-error-700"
              >
                <p className="font-semibold">
                  Failed to {editingNotice ? "update" : "create"} notice alert
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words">
                  {submitError}
                </p>
              </div>
            )}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="col-span-12 xl:col-span-7 space-y-6">
                <NoticeCreate
                  formData={formData}
                  setFormData={updateFormData}
                  contentErrors={contentFieldErrors}
                  onCancel={closeCreate}
                  onPublish={handleSaveNotice}
                  submitting={submitting}
                  canPublish={canPublish}
                  isEditing={Boolean(editingNotice)}
                />
              </div>

              <div className="col-span-12 xl:col-span-5 space-y-5 sticky top-4">
                <NoticeOverview formData={formData} />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
