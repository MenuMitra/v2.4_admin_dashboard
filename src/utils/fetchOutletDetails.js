import axios from "axios";

function isOutletObject(value) {
  return (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value.outlet_id != null || value.name || value.outlet_name)
  );
}

function findInList(list, outletId) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const id = String(outletId);
  return (
    list.find((item) => String(item?.outlet_id ?? item?.id) === id) || null
  );
}

export function normalizeOutletRecord(raw) {
  if (!isOutletObject(raw)) return null;

  const name = raw.name || raw.outlet_name || "";
  const subscription =
    raw.subscription_details || raw.subscription || null;

  return {
    ...raw,
    name,
    outlet_name: raw.outlet_name || name,
    mobile: raw.mobile || raw.outlet_mobile || "",
    address: raw.address || raw.outlet_address || "",
    total_order: raw.total_order ?? raw.total_order_count,
    subscription_details: subscription,
    subscription_end_date:
      raw.subscription_end_date ||
      subscription?.subscription_end_date ||
      null,
  };
}

export function pickOutlet(payload, outletId) {
  if (!payload || typeof payload !== "object") return null;

  if (Array.isArray(payload.data)) {
    return normalizeOutletRecord(findInList(payload.data, outletId));
  }
  if (isOutletObject(payload.data)) {
    return normalizeOutletRecord(payload.data);
  }
  if (Array.isArray(payload.outlet_list)) {
    return normalizeOutletRecord(findInList(payload.outlet_list, outletId));
  }
  if (
    isOutletObject(payload) &&
    (payload.outlet_id != null || payload.outlet_name)
  ) {
    return normalizeOutletRecord(payload);
  }
  return null;
}

/**
 * UAT 2.4 removed POST /common/view_outlet (404).
 * Full details live on POST /pos/view_outlet.
 * Admin sessions that cannot call that route still get the matching row
 * from POST /admin/listview_outlet, which is the list endpoint that loads.
 */
export async function fetchOutletDetails({
  token,
  outletId,
  userId,
  appSource = "admin_app",
  baseUrl,
}) {
  const headers = {
    Authorization: token,
    "Content-Type": "application/json",
  };
  const body = {
    outlet_id: outletId,
    user_id: userId,
    app_source: appSource,
  };

  const endpoints = [
    `${baseUrl}/pos/view_outlet`,
    `${baseUrl}/admin/listview_outlet`,
  ];

  let lastError;
  for (const url of endpoints) {
    try {
      const response = await axios.post(url, body, { headers });
      const outlet = pickOutlet(response.data, outletId);
      if (!outlet) continue;
      return {
        ...response.data,
        detail:
          response.data?.detail || "Successfully retrieved outlet details",
        data: outlet,
        subscription: response.data?.subscription || outlet.subscription,
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error("Failed to load outlet details");
}
