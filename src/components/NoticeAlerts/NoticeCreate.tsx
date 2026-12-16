import { useRef, useState, type DragEvent } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarDays,
  faCheck,
  faClock,
  faCloudArrowUp,
  faFileLines,
  faImage,
  faPlus,
  faRotateLeft,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import type { NoticeFormData, NoticeLanguage, NoticeType } from "./NoticeAlerts";

interface NoticeCreateProps {
  formData: NoticeFormData;
  setFormData: (data: NoticeFormData) => void;
  language: NoticeLanguage;
  setLanguage: (language: NoticeLanguage) => void;
  onCancel: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  submitting: boolean;
  canPublish: boolean;
  canSaveDraft: boolean;
  editing: boolean;
}

const APPLICATIONS = ["Mobile App", "POS", "CDS", "KDS", "Customer App"];
const LANGUAGES: NoticeLanguage[] = ["English", "Hindi", "Marathi"];
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;
const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
export const MAX_TITLE_LENGTH = 30;
export const MAX_DESCRIPTION_LENGTH = 50;

export function getLocalDateYmd(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDefaultExpiryDate(daysAhead = 3): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return getLocalDateYmd(date);
}

export function isNoticeDateInPast(dateStr: string): boolean {
  if (!dateStr) return false;
  return dateStr < getLocalDateYmd();
}

export function formatNoticeDisplayDate(dateStr: string): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function NoticeCreate({
  formData,
  setFormData,
  language,
  setLanguage,
  onCancel,
  onSaveDraft,
  onPublish,
  submitting,
  canPublish,
  canSaveDraft,
  editing,
}: NoticeCreateProps) {
  const [imageError, setImageError] = useState("");
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const todayYmd = getLocalDateYmd();
  const expiryError =
    formData.expiryDate && isNoticeDateInPast(formData.expiryDate)
      ? "Expiry date must be today or in the future."
      : "";

  const currentTitle = formData.titles[language] || "";
  const currentDescription = formData.descriptions[language] || "";
  const titleOverLimit = currentTitle.length > MAX_TITLE_LENGTH;
  const descriptionOverLimit = currentDescription.length > MAX_DESCRIPTION_LENGTH;
  const descriptionAtLimit = currentDescription.length === MAX_DESCRIPTION_LENGTH;

  const updateLanguageField = (field: "titles" | "descriptions", value: string) => {
    setFormData({
      ...formData,
      [field]: { ...formData[field], [language]: value },
    });
  };

  const setNoticeType = (type: NoticeType) => {
    setImageError("");
    setFormData({
      ...formData,
      type,
      image: type === "Text" ? "" : formData.image,
      imageName: type === "Text" ? "" : formData.imageName,
      imageSize: type === "Text" ? 0 : formData.imageSize,
    });
  };

  const toggleApplication = (application: string) => {
    if (application === "All Applications") {
      const allSelected =
        formData.applications.includes(application) ||
        APPLICATIONS.every((item) => formData.applications.includes(item));
      setFormData({
        ...formData,
        applications: allSelected ? [] : [application],
      });
      return;
    }

    const currentApplications = formData.applications.includes("All Applications")
      ? [...APPLICATIONS]
      : formData.applications;

    const nextApplications = currentApplications.includes(application)
      ? currentApplications.filter((item) => item !== application)
      : [...currentApplications, application];

    setFormData({
      ...formData,
      applications: nextApplications,
    });
  };

  const processImageFile = (file?: File) => {
    if (!file) return;

    const isAllowedType =
      ALLOWED_IMAGE_TYPES.includes(file.type) ||
      (!file.type && ALLOWED_IMAGE_EXT_RE.test(file.name));

    if (!isAllowedType) {
      setImageError("Upload a PNG, JPG, or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setImageError("Image size must be 2 MB or less.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFormData({
          ...formData,
          image: reader.result,
          imageName: file.name,
          imageSize: file.size,
        });
        setImageError("");
      }
    };
    reader.onerror = () => {
      setImageError("Failed to read the selected image.");
    };
    reader.readAsDataURL(file);
  };

  const handleImageDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDraggingImage(false);
    if (formData.type !== "Banner") return;
    processImageFile(event.dataTransfer.files?.[0]);
  };

  const allSelected =
    formData.applications.includes("All Applications") ||
    APPLICATIONS.every((item) => formData.applications.includes(item));

  const publishDisabled = submitting || !canPublish || Boolean(expiryError);
  const draftDisabled = submitting || !canSaveDraft || Boolean(expiryError);

  return (
    <div className="space-y-6">
      {/* Card 1: Notice Type & Target Applications */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
        <div>
          <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Notice Type
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(["Banner", "Text"] as NoticeType[]).map((type) => {
              const selected = formData.type === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setNoticeType(type)}
                  style={{
                    borderColor: selected ? "#465fff" : undefined,
                    backgroundColor: selected ? "#f5f8ff" : undefined,
                  }}
                  className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3.5 text-left transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
                >
                  <span
                    className="flex items-center justify-center rounded-lg shrink-0"
                    style={{
                      width: "36px",
                      height: "36px",
                      backgroundColor: selected ? "#dde9ff" : "#f3f4f6",
                      color: selected ? "#3641f5" : "#6b7280",
                    }}
                  >
                    <FontAwesomeIcon
                      icon={type === "Banner" ? faImage : faFileLines}
                      className="w-4 h-4"
                    />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-gray-800">
                      {type === "Banner" ? "Image Banner" : "Text Banner"}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {type === "Banner" ? "Banner image only" : "Title & description"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Applications
          </label>
          <div className="flex flex-wrap gap-2">
            {["All Applications", ...APPLICATIONS].map((application) => {
              const selected =
                application === "All Applications"
                  ? allSelected
                  : allSelected || formData.applications.includes(application);

              return (
                <button
                  key={application}
                  type="button"
                  role="checkbox"
                  aria-checked={selected}
                  onClick={() => toggleApplication(application)}
                  style={{
                    borderColor: selected ? "#465fff" : undefined,
                    backgroundColor: selected ? "#ecf3ff" : undefined,
                    color: selected ? "#252dae" : undefined,
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-full border border-gray-300 bg-white text-gray-700 shadow-theme-xs transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                >
                  <span
                    className="flex items-center justify-center rounded-full shrink-0"
                    style={{
                      width: "16px",
                      height: "16px",
                      border: selected ? "1px solid #465fff" : "1px solid #9ca3af",
                      backgroundColor: selected ? "#465fff" : "#ffffff",
                      color: "#ffffff",
                    }}
                  >
                    {selected && (
                      <FontAwesomeIcon
                        icon={faCheck}
                        style={{ width: "10px", height: "10px" }}
                      />
                    )}
                  </span>
                  <span>{application === "All Applications" ? "All" : application}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-gray-500">
          {formData.type === "Banner"
            ? "Image banner displays only the banner image across the selected applications."
            : "Text banner displays title and description cleanly across the selected applications."}
        </p>
      </div>

      {/* Card 2: Content (Language, Title & Description — Text Notice only) */}
      {formData.type === "Text" && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <div>
              <span className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300">
                Content Language
              </span>
            </div>

            <div className="inline-flex flex-wrap gap-1.5 rounded-lg border border-gray-200 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-800">
              {LANGUAGES.map((item) => {
                const isActive = language === item;
                const isFilled = Boolean(
                  formData.titles[item]?.trim() || formData.descriptions[item]?.trim()
                );
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setLanguage(item)}
                    style={
                      isActive
                        ? {
                          backgroundColor: "#465fff",
                          color: "#ffffff",
                          borderColor: "#465fff",
                        }
                        : isFilled
                          ? {
                            backgroundColor: "#ecfdf3",
                            color: "#027a48",
                            borderColor: "#a6f4c5",
                          }
                          : undefined
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition ${isActive || isFilled
                        ? "shadow-theme-xs"
                        : "border-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-300 dark:hover:bg-gray-900"
                      }`}
                  >
                    <span>{item}</span>
                    {isFilled && (
                      <span
                        style={{
                          width: "6px",
                          height: "6px",
                          borderRadius: "9999px",
                          backgroundColor: isActive ? "#6ce9a6" : "#12b76a",
                          display: "inline-block",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="notice-title"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              <span className="text-error-500">*</span> Title{" "}
              <span className="text-xs font-normal text-gray-400">({language})</span>
            </label>
            <input
              id="notice-title"
              type="text"
              value={currentTitle}
              onChange={(event) => updateLanguageField("titles", event.target.value)}
              maxLength={MAX_TITLE_LENGTH}
              placeholder={`Enter ${language} title (e.g. Weekend Menu Specials)`}
              className={`w-full px-3 py-2.5 text-sm border rounded-lg shadow-theme-xs bg-white text-gray-800 placeholder:text-gray-400 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 focus:border-brand-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90 ${titleOverLimit ? "border-error-500" : "border-gray-300"
                }`}
            />
            <div className="flex items-center justify-between mt-1.5 text-xs text-gray-400">
              <span>
                Supports English, Hindi, and Marathi titles (max {MAX_TITLE_LENGTH}{" "}
                characters).
              </span>
              <span className={titleOverLimit ? "text-error-500 font-medium" : ""}>
                {currentTitle.length} / {MAX_TITLE_LENGTH} chars
              </span>
            </div>
            {titleOverLimit && (
              <p className="mt-1 text-xs text-error-500">
                Title must be {MAX_TITLE_LENGTH} characters or fewer.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="notice-description"
              className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Description{" "}
              <span className="text-xs font-normal text-gray-400">(Optional)</span>
            </label>
            <textarea
              id="notice-description"
              value={currentDescription}
              onChange={(event) => updateLanguageField("descriptions", event.target.value)}
              maxLength={MAX_DESCRIPTION_LENGTH}
              rows={4}
              style={{ height: "auto", minHeight: "100px" }}
              placeholder={`Enter ${language} description (e.g. Explore this weekend's featured dishes and offers across outlets.)`}
              className={`w-full px-3 py-2.5 text-sm border rounded-lg shadow-theme-xs bg-white text-gray-800 placeholder:text-gray-400 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 focus:border-brand-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90 ${descriptionOverLimit ? "border-error-500" : "border-gray-300"
                }`}
            />
            <div className="flex items-center justify-between mt-1.5 text-xs text-gray-400">
              <span>
                Additional details shown below the title (max {MAX_DESCRIPTION_LENGTH}{" "}
                characters).
              </span>
              <span
                className={
                  descriptionOverLimit
                    ? "text-error-500 font-medium"
                    : descriptionAtLimit
                      ? "text-warning-700 font-medium"
                      : ""
                }
              >
                {currentDescription.length} / {MAX_DESCRIPTION_LENGTH} chars
              </span>
            </div>
            {descriptionOverLimit ? (
              <p className="mt-1 text-xs text-error-500">
                Description must be {MAX_DESCRIPTION_LENGTH} characters or fewer.
              </p>
            ) : (
              descriptionAtLimit && (
                <p className="mt-1 text-xs text-warning-700">
                  Maximum {MAX_DESCRIPTION_LENGTH} character limit reached.
                </p>
              )
            )}
          </div>
        </div>
      )}

      {/* Card 3: Expiry Date & Banner Image */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-5 dark:border-gray-800 dark:bg-gray-900">
        {/* Expires At */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label
              htmlFor="notice-expiry-date"
              className="text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-2"
            >
              <FontAwesomeIcon icon={faCalendarDays} className="w-4 h-4 text-gray-500" />
              <span>Expires At</span>
              <span className="text-xs font-normal text-gray-400">(Optional)</span>
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 3, 7, 14].map((days) => {
                const presetDate = getDefaultExpiryDate(days);
                const isActivePreset = formData.expiryDate === presetDate;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setFormData({ ...formData, expiryDate: presetDate })}
                    className="px-2.5 py-1 text-xs font-medium rounded-full border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 transition"
                    style={{
                      borderColor: isActivePreset ? "#465fff" : undefined,
                      backgroundColor: isActivePreset ? "#ecf3ff" : undefined,
                      color: isActivePreset ? "#3641f5" : undefined,
                    }}
                  >
                    +{days}d
                  </button>
                );
              })}
              {formData.expiryDate && (
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, expiryDate: "" })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
                >
                  <FontAwesomeIcon icon={faRotateLeft} className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <input
            id="notice-expiry-date"
            type="date"
            min={todayYmd}
            value={formData.expiryDate}
            onChange={(event) =>
              setFormData({ ...formData, expiryDate: event.target.value })
            }
            className={`w-full px-3 py-2 text-sm border rounded-lg bg-white text-gray-800 shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90 ${expiryError ? "border-error-500" : "border-gray-300"
              }`}
          />

          {expiryError ? (
            <p className="text-xs text-error-500">{expiryError}</p>
          ) : formData.expiryDate ? (
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              <FontAwesomeIcon icon={faClock} className="w-3 h-3 text-gray-400" />
              <span>
                Expires on{" "}
                <span className="font-medium text-gray-700">
                  {formatNoticeDisplayDate(formData.expiryDate)}
                </span>{" "}
                <span className="text-gray-400">({formData.expiryDate})</span>
              </span>
            </p>
          ) : (
            <p className="text-xs text-gray-400">
              Leave blank if this notice does not need an expiry date.
            </p>
          )}
        </div>

        {/* Banner Image Upload */}
        {formData.type === "Banner" && (
          <div className="flex flex-col gap-2">
            <label className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300">
              <span className="text-error-500">*</span> Banner Image
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                processImageFile(event.target.files?.[0]);
                event.target.value = "";
              }}
              className="hidden"
            />

            {!formData.image ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragEnter={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setIsDraggingImage(true);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setIsDraggingImage(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setIsDraggingImage(false);
                }}
                onDrop={handleImageDrop}
                className="rounded-xl p-5 text-center cursor-pointer transition"
                style={{
                  borderWidth: "2px",
                  borderStyle: "dashed",
                  borderColor: isDraggingImage ? "#465fff" : "#d1d5db",
                  backgroundColor: isDraggingImage ? "#ecf3ff" : "#f9fafb",
                }}
              >
                <FontAwesomeIcon
                  icon={faCloudArrowUp}
                  className="w-7 h-7 text-gray-400 mb-2"
                />
                <p className="text-sm font-medium text-gray-700">
                  Click to upload or drag &amp; drop a banner image
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  PNG, JPG, or WebP (max 2 MB) · 1200 × 600 recommended
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-3">
                <div
                  className="rounded-lg border border-gray-200 bg-white overflow-hidden flex items-center justify-center"
                  style={{ maxHeight: "200px" }}
                >
                  <img
                    src={formData.image}
                    alt={formData.imageName || "Banner preview"}
                    style={{
                      maxHeight: "200px",
                      width: "100%",
                      objectFit: "contain",
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <FontAwesomeIcon icon={faImage} className="w-4 h-4 text-brand-500" />
                    <span className="font-medium text-gray-800">
                      {formData.imageName || "Uploaded banner"}
                    </span>
                    {Boolean(formData.imageSize) && (
                      <span className="text-gray-400">
                        ({formatFileSize(formData.imageSize)})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-medium rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          image: "",
                          imageName: "",
                          imageSize: 0,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border border-error-300 bg-error-50 text-error-600"
                    >
                      <FontAwesomeIcon icon={faTrash} className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {imageError && <p className="text-xs text-error-500">{imageError}</p>}
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 transition rounded-full border border-gray-300 bg-white hover:bg-gray-50 shadow-theme-xs dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          Cancel
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={draftDisabled}
            onClick={onSaveDraft}
            style={{ cursor: draftDisabled ? "not-allowed" : "pointer" }}
            className="px-4 py-2 text-sm font-medium text-gray-700 transition rounded-full border border-gray-300 bg-white hover:bg-gray-50 shadow-theme-xs disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={publishDisabled}
            onClick={onPublish}
            style={{ cursor: publishDisabled ? "not-allowed" : "pointer" }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white rounded-full transition shadow-sm ${publishDisabled ? "bg-gray-400" : "bg-success-500 hover:bg-success-600"
              }`}
          >
            <FontAwesomeIcon icon={faPlus} className="w-4 h-4" />
            <span>{submitting ? "Creating..." : editing ? "Update" : "Create"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
