import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBullhorn, faClock } from "@fortawesome/free-solid-svg-icons";
import {
  formatNoticeModulesSummary,
  getNoticeLanguageLabel,
  type NoticeFormData,
} from "./NoticeAlerts";
import { formatNoticeDisplayDate } from "./NoticeCreate";

interface NoticeOverviewProps {
  formData: NoticeFormData;
}

const PREVIEW_THEME = {
  accent: "#0ba5ec",
  softBg: "#f0f9ff",
  border: "#bae6fd",
  text: "#0369a1",
  badgeBg: "#e0f2fe",
};

export default function NoticeOverview({ formData }: NoticeOverviewProps) {
  const isBanner = formData.type === "Banner";
  const title = isBanner ? "" : formData.title.trim();
  const description = isBanner ? "" : formData.description.trim();
  const overview = isBanner ? "" : formData.overview.trim();
  const formattedExpiry = formatNoticeDisplayDate(formData.expiryDate);
  const languageLabel = getNoticeLanguageLabel(formData.language);
  const applicationsSummary = formatNoticeModulesSummary(formData.modules);

  const noticeTypeLabel = isBanner ? "Image Banner" : "Text Banner";

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">
          Preview
        </h2>
        {!isBanner && (
          <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
            {languageLabel}
          </span>
        )}
      </div>

      {/* Colored Notice Card Preview */}
      <div
        className="rounded-xl p-4 space-y-3 transition"
        style={{
          backgroundColor: PREVIEW_THEME.softBg,
          border: `1px solid ${PREVIEW_THEME.border}`,
          borderLeftWidth: "4px",
          borderLeftColor: PREVIEW_THEME.accent,
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <FontAwesomeIcon
              icon={faBullhorn}
              style={{ color: PREVIEW_THEME.accent }}
              className="w-4 h-4"
            />
            <span
              className="px-2 py-0.5 text-xs font-semibold rounded-full"
              style={{
                backgroundColor: PREVIEW_THEME.badgeBg,
                color: PREVIEW_THEME.text,
              }}
            >
              {noticeTypeLabel}
            </span>
          </div>
        </div>

        {formData.type === "Banner" &&
          (formData.image ? (
            <div className="mx-auto w-fit max-w-full rounded-lg overflow-hidden border border-gray-200 bg-white">
              <img
                src={formData.imagePreview || formData.image}
                alt="Notice banner preview"
                style={{
                  display: "block",
                  width: "auto",
                  height: "auto",
                  maxWidth: "100%",
                  maxHeight: "150px",
                }}
              />
            </div>
          ) : (
            <p className="text-sm" style={{ color: "#9ca3af" }}>
              Your banner image preview will appear here...
            </p>
          ))}

        {!title && !description && !overview ? (
          formData.type === "Text" ? (
            <p className="text-sm" style={{ color: "#9ca3af" }}>
              Your notice preview will appear here...
            </p>
          ) : null
        ) : (
          <div className="space-y-2">
            {title && (
              <div
                className="text-base font-semibold text-gray-900"
                style={{ wordBreak: "break-word" }}
              >
                {title}
              </div>
            )}
            {description && (
              <p
                className="text-sm"
                style={{
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  color: "#4b5563",
                  lineHeight: "1.55",
                }}
              >
                {description}
              </p>
            )}
            {overview && (
              <div
                className="rounded-lg p-3 space-y-1"
                style={{
                  backgroundColor: "#ffffff",
                  border: `1px solid ${PREVIEW_THEME.border}`,
                }}
              >
                <div
                  className="text-[11px] font-semibold uppercase tracking-wide"
                  style={{ color: PREVIEW_THEME.text }}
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
                  {overview}
                </p>
              </div>
            )}
          </div>
        )}

        {formattedExpiry && (
          <div
            className="pt-3 flex items-center gap-2 text-xs"
            style={{
              borderTop: `1px solid ${PREVIEW_THEME.border}`,
              color: PREVIEW_THEME.text,
            }}
          >
            <FontAwesomeIcon icon={faClock} className="w-3 h-3" />
            <span>Valid until {formattedExpiry} (11:59:59 PM)</span>
          </div>
        )}
      </div>

      {/* Delivery Summary */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
        <div className="text-xs font-semibold text-gray-700 uppercase">
          Delivery Summary
        </div>
        <div className="flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-500">Notice Type</span>
            <span className="font-medium text-gray-800">{noticeTypeLabel}</span>
          </div>
          {!isBanner && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500">Language</span>
              <span className="font-medium text-gray-800">{languageLabel}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-500">Applications</span>
            <span className="font-medium text-gray-800 text-right">
              {applicationsSummary}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-gray-500">Expires At</span>
            <span className="font-medium text-gray-800">
              {formattedExpiry
                ? `${formattedExpiry} (11:59:59 PM)`
                : "Not selected"}
            </span>
          </div>
          {formData.type === "Banner" && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500">Image</span>
              <span className="font-medium text-gray-800">
                {formData.image ? "Attached" : "None"}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
