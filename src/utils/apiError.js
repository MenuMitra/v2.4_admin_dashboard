const AXIOS_STATUS_MESSAGE = /^Request failed with status code \d+$/i;

function pickMessage(value) {
  if (value == null || value === false) return "";

  if (typeof value === "string") return value.trim();

  if (typeof value === "number") return String(value);

  if (Array.isArray(value)) {
    return value
      .map((item) => pickMessage(item))
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value === "object") {
    return (
      pickMessage(value.message) ||
      pickMessage(value.detail) ||
      pickMessage(value.msg) ||
      ""
    );
  }

  return "";
}

/**
 * Read the human-readable message from an API error body.
 * Supports flat fields and the nested `{ error: { message } }` shape.
 */
export function getApiErrorMessage(error, fallback = "Something went wrong") {
  const data = error?.response?.data;

  const fromBody =
    pickMessage(typeof data === "string" ? data : "") ||
    pickMessage(data?.message) ||
    pickMessage(data?.detail) ||
    pickMessage(data?.error) ||
    pickMessage(data?.errors);

  if (fromBody) return fromBody;

  const axiosMessage = typeof error?.message === "string" ? error.message.trim() : "";
  if (axiosMessage && !AXIOS_STATUS_MESSAGE.test(axiosMessage)) {
    return axiosMessage;
  }

  return fallback;
}
