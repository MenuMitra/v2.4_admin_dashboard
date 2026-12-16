import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faChevronLeft,
  faTimes,
  faBullhorn,
  faCalendarDays,
  faClock,
  faCloudArrowUp,
  faTrash,
  faRotateLeft,
  faCircleInfo,
  faCircleCheck,
  faTriangleExclamation,
  faCircleExclamation,
  faTag,
  faHourglassHalf,
  faCommentSms,
  faMobileScreenButton,
  faImage,
} from "@fortawesome/free-solid-svg-icons";
import axios from "axios";
import { useAuth } from "../../hooks/useAuth";
import { useAdmin } from "../../hooks/useAdmin";
import { API_CONFIG } from "../../config/appConfig";
import { queryKeys } from "../../lib/react-query/queryKeys";
import { toastController } from "../../utils/toastController";
import { Textarea } from "../forms/FormElements";
import Breadcrumb from "../Breadcrumb";
import Modal from "../common/Modal";

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const MEDIUM_OPTIONS = [
  {
    id: "sms",
    name: "SMS",
    description: "Send only the written message by SMS",
  },
  {
    id: "in_app",
    name: "In-App Notification",
    description: "Send only to Mobile App and POS",
  },
  {
    id: "both",
    name: "Both",
    description: "Send by SMS and as an in-app notification",
  },
];

const NOTIFICATION_TYPES = [
  { id: "Info", name: "Info" },
  { id: "Success", name: "Success" },
  { id: "Warning", name: "Warning" },
  { id: "Danger", name: "Danger" },
  { id: "Offer", name: "Offer" },
  { id: "Expiry", name: "Expiry" },
];

const TYPE_META = {
  Info: {
    icon: faCircleInfo,
    accent: "#0ba5ec",
    softBg: "#f0f9ff",
    border: "#bae6fd",
    text: "#0369a1",
    badgeBg: "#e0f2fe",
  },
  Success: {
    icon: faCircleCheck,
    accent: "#12b76a",
    softBg: "#ecfdf3",
    border: "#a6f4c5",
    text: "#027a48",
    badgeBg: "#d1fadf",
  },
  Warning: {
    icon: faTriangleExclamation,
    accent: "#f79009",
    softBg: "#fffaeb",
    border: "#fedf89",
    text: "#b54708",
    badgeBg: "#fef0c7",
  },
  Danger: {
    icon: faCircleExclamation,
    accent: "#f04438",
    softBg: "#fef3f2",
    border: "#fecdca",
    text: "#b42318",
    badgeBg: "#fee4e2",
  },
  Offer: {
    icon: faTag,
    accent: "#465fff",
    softBg: "#ecf3ff",
    border: "#c2d6ff",
    text: "#252dae",
    badgeBg: "#dde9ff",
  },
  Expiry: {
    icon: faHourglassHalf,
    accent: "#ec4a0a",
    softBg: "#fff6ed",
    border: "#fddcab",
    text: "#c4320a",
    badgeBg: "#ffead5",
  },
};

function getLocalDateYmd(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDefaultExpiryDate(daysAhead = 3) {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return getLocalDateYmd(date);
}

function formatExpiresAt(dateStr, timeStr) {
  if (!dateStr) return "";
  const rawTime = (timeStr || "23:59").trim();
  const [hh = "23", mm = "59", ss = "00"] = rawTime.split(":");
  return `${dateStr} ${hh.padStart(2, "0")}:${mm.padStart(2, "0")}:${ss.padStart(2, "0")}`;
}

function parseLocalExpiresAt(dateStr, timeStr) {
  if (!dateStr) return null;
  const dateParts = dateStr.split("-").map(Number);
  if (dateParts.length !== 3 || dateParts.some(Number.isNaN)) return null;
  const [year, month, day] = dateParts;
  const rawTime = (timeStr || "23:59").trim();
  const [hh = "23", mm = "59", ss = "00"] = rawTime.split(":");
  const parsed = new Date(
    year,
    month - 1,
    day,
    Number(hh) || 0,
    Number(mm) || 0,
    Number(ss) || 0
  );
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isExpiryInPast(dateStr, timeStr) {
  if (!dateStr) return false;
  const parsed = parseLocalExpiresAt(dateStr, timeStr);
  if (!parsed) return true;
  return parsed.getTime() <= Date.now();
}

function formatDisplayExpiry(dateStr, timeStr) {
  const parsed = parseLocalExpiresAt(dateStr, timeStr);
  if (!parsed) return "";
  const dateLabel = parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const timeLabel = parsed.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${dateLabel}, ${timeLabel}`;
}

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function CreateNotification() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { getToken } = useAuth();
  const { adminData } = useAdmin();
  const { BASE_URL } = API_CONFIG;

  const [isLoading, setIsLoading] = useState(false);
  const [outlets, setOutlets] = useState({});
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [isDraggingImage, setIsDraggingImage] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    message: "",
    description: "",
    channel: "in_app",
    type: "Info",
    outlet: "all",
    role: "all",
    user: "all",
    is_update_banner: false,
    expiryDate: "",
    expiryTime: "",
    image: "",
    imageName: "",
    imageSize: 0,
  });

  const [dropdownStates, setDropdownStates] = useState({
    outlet: false,
    role: false,
    user: false,
    type: false,
    medium: false,
  });

  const [searchTerms, setSearchTerms] = useState({
    outlet: "",
    role: "",
    user: "",
  });

  const outletDropdownRef = useRef(null);
  const roleDropdownRef = useRef(null);
  const userDropdownRef = useRef(null);
  const typeDropdownRef = useRef(null);
  const mediumDropdownRef = useRef(null);
  const outletTriggerRef = useRef(null);
  const imageInputRef = useRef(null);
  const autoDefaultsRef = useRef({ title: false, expiry: false });

  const [dropdownStyle, setDropdownStyle] = useState({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const inAppApplies = formData.channel !== "sms";
  const todayYmd = getLocalDateYmd();
  const formattedExpiresAt =
    inAppApplies && formData.expiryDate
      ? formatExpiresAt(formData.expiryDate, formData.expiryTime)
      : "";
  const expiryError =
    inAppApplies &&
    formData.expiryDate &&
    isExpiryInPast(formData.expiryDate, formData.expiryTime)
      ? "Expiry date and time must be in the future."
      : "";

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        outletTriggerRef.current &&
        !outletTriggerRef.current.contains(event.target) &&
        outletDropdownRef.current &&
        !outletDropdownRef.current.contains(event.target)
      ) {
        setDropdownStates((prev) => ({ ...prev, outlet: false }));
      }
      if (
        roleDropdownRef.current &&
        !roleDropdownRef.current.contains(event.target)
      ) {
        setDropdownStates((prev) => ({ ...prev, role: false }));
      }
      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(event.target)
      ) {
        setDropdownStates((prev) => ({ ...prev, user: false }));
      }
      if (
        typeDropdownRef.current &&
        !typeDropdownRef.current.contains(event.target)
      ) {
        setDropdownStates((prev) => ({ ...prev, type: false }));
      }
      if (
        mediumDropdownRef.current &&
        !mediumDropdownRef.current.contains(event.target)
      ) {
        setDropdownStates((prev) => ({ ...prev, medium: false }));
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleDropdownClick = (dropdownName) => {
    setDropdownStates((prev) => ({
      ...prev,
      [dropdownName]: !prev[dropdownName],
    }));
    if (dropdownName === "outlet" && outletTriggerRef.current) {
      const rect = outletTriggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const maxHeight = Math.min(350, Math.max(180, spaceBelow - 20));
      setDropdownStyle({
        maxHeight: `${maxHeight}px`,
      });
    }
  };

  const breadcrumbItems = [
    { label: "Home", path: "/Home" },
    { label: "Notifications", path: "/notifications" },
    { label: "Create Notification", path: "/create-notification" },
  ];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === "title") {
      autoDefaultsRef.current.title = false;
    }
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleExpiryDateChange = (value) => {
    autoDefaultsRef.current.expiry = false;
    setFormData((prev) => ({
      ...prev,
      expiryDate: value,
      expiryTime: value ? prev.expiryTime || "23:59" : "",
    }));
  };

  const handleExpiryTimeChange = (value) => {
    autoDefaultsRef.current.expiry = false;
    setFormData((prev) => ({
      ...prev,
      expiryTime: value,
    }));
  };

  const handleApplyExpiryPreset = (daysAhead) => {
    autoDefaultsRef.current.expiry = false;
    setFormData((prev) => ({
      ...prev,
      expiryDate: getDefaultExpiryDate(daysAhead),
      expiryTime: prev.expiryTime || "23:59",
    }));
  };

  const handleClearExpiry = () => {
    autoDefaultsRef.current.expiry = false;
    setFormData((prev) => ({
      ...prev,
      expiryDate: "",
      expiryTime: "",
    }));
  };

  const handleToggleUpdateBanner = () => {
    if (!inAppApplies) return;

    setFormData((prev) => {
      const nextValue = !prev.is_update_banner;
      let nextTitle = prev.title;
      let nextExpiryDate = prev.expiryDate;
      let nextExpiryTime = prev.expiryTime;

      if (nextValue) {
        if (!prev.title.trim()) {
          nextTitle = "App Update";
          autoDefaultsRef.current.title = true;
        }
        if (!prev.expiryDate) {
          nextExpiryDate = getDefaultExpiryDate(3);
          nextExpiryTime = "23:59";
          autoDefaultsRef.current.expiry = true;
        }
      } else {
        if (autoDefaultsRef.current.title && prev.title === "App Update") {
          nextTitle = "";
        }
        if (autoDefaultsRef.current.expiry) {
          nextExpiryDate = "";
          nextExpiryTime = "";
        }
        autoDefaultsRef.current.title = false;
        autoDefaultsRef.current.expiry = false;
      }

      return {
        ...prev,
        is_update_banner: nextValue,
        title: nextTitle,
        expiryDate: nextExpiryDate,
        expiryTime: nextExpiryTime,
      };
    });
  };

  const processImageFile = (file) => {
    if (!file) return;

    const isAllowedType =
      ALLOWED_IMAGE_TYPES.includes(file.type) ||
      (!file.type && ALLOWED_IMAGE_EXT_RE.test(file.name));

    if (!isAllowedType) {
      toastController.error("Please select a valid PNG, JPG, or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      toastController.error("Image size must be 5 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFormData((prev) => ({
          ...prev,
          image: reader.result,
          imageName: file.name,
          imageSize: file.size,
        }));
      }
    };
    reader.onerror = () => {
      toastController.error("Failed to read the selected image.");
    };
    reader.readAsDataURL(file);
  };

  const handleImageInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
    e.target.value = "";
  };

  const handleImageDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);
    if (!inAppApplies) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleRemoveImage = () => {
    setFormData((prev) => ({
      ...prev,
      image: "",
      imageName: "",
      imageSize: 0,
    }));
  };

  const isFormValid = () => {
    return Boolean(formData.message?.trim()) && !expiryError;
  };

  const buildPayload = () => {
    const payload = {
      message: formData.message.trim(),
      channel: formData.channel,
      outlet_id: formData.outlet === "all" ? "0" : formData.outlet.toString(),
      role: formData.role === "all" ? "0" : formData.role,
      user_id: formData.user === "all" ? "0" : formData.user.toString(),
    };

    // In-app notification attributes do not apply to SMS-only notifications.
    if (formData.channel !== "sms") {
      payload.type = formData.type;

      const trimmedTitle = formData.title.trim();
      if (trimmedTitle) {
        payload.title = trimmedTitle;
      }

      const trimmedDescription = formData.description.trim();
      if (trimmedDescription) {
        payload.description = trimmedDescription;
      }

      if (formData.is_update_banner) {
        payload.is_update_banner = true;
      }

      if (formData.expiryDate) {
        payload.expires_at = formatExpiresAt(
          formData.expiryDate,
          formData.expiryTime
        );
      }

      if (formData.image) {
        payload.image = formData.image;
      }
    }

    return payload;
  };

  const handleSubmit = async () => {
    setIsLoading(true);

    try {
      const token = getToken();
      if (!token) {
        throw new Error("No authentication token available");
      }

      const payload = buildPayload();

      const response = await axios.post(
        `${BASE_URL}/admin/create_notification`,
        payload,
        {
          headers: {
            Authorization: token,
            "Content-Type": "application/json",
          },
        }
      );

      if (
        response.data?.notification_id ||
        response.data?.detail ||
        response.data?.message
      ) {
        toastController.success("Notification created successfully");
        await queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.all,
        });
        navigate("/notifications");
      }
    } catch (error) {
      toastController.error(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          "Failed to create notification"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateClick = (e) => {
    if (e) e.preventDefault();
    if (isLoading || !isFormValid()) return;
    setShowConfirmModal(true);
  };

  const handleConfirmSend = async () => {
    setShowConfirmModal(false);
    await handleSubmit();
  };

  const handleCancelSend = () => {
    setShowConfirmModal(false);
  };

  const fetchOutlets = useCallback(async () => {
    try {
      const token = getToken();
      if (!token) {
        throw new Error("No authentication token available");
      }
      if (!adminData?.user_id) {
        return;
      }

      // Use listview_outlet (same as Outlets page) — get_list/outlets no longer returns outlet_list
      const response = await axios.post(
        `${BASE_URL}/admin/listview_outlet`,
        {
          user_id: adminData.user_id,
          app_source: "admin_app",
        },
        {
          headers: {
            Authorization: token,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data.detail === "Successfully retrieved outlets") {
        const outletMap = {};
        (response.data.data || []).forEach((outlet) => {
          if (outlet?.outlet_name != null && outlet?.outlet_id != null) {
            outletMap[outlet.outlet_name] = outlet.outlet_id;
          }
        });
        setOutlets(outletMap);
      } else {
        throw new Error(response.data.message || "Failed to fetch outlets");
      }
    } catch (error) {
      toastController.error(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          error.message ||
          "Failed to fetch outlets"
      );
    }
  }, [BASE_URL, adminData?.user_id, getToken]);

  useEffect(() => {
    if (adminData?.user_id) {
      fetchOutlets();
    }
  }, [adminData?.user_id, fetchOutlets]);

  const getFilteredOutlets = () => {
    if (!outlets || Object.keys(outlets).length === 0) {
      return [{ outlet_id: "all", outlet_name: "All Outlets" }];
    }

    const outletsArray = Object.entries(outlets).map(([name, id]) => ({
      outlet_id: id.toString(),
      outlet_name: name,
    }));

    const allOutletsOption = { outlet_id: "all", outlet_name: "All Outlets" };
    const allOutlets = [allOutletsOption, ...outletsArray];

    return allOutlets.filter((outlet) =>
      outlet.outlet_name
        .toLowerCase()
        .includes(searchTerms.outlet.toLowerCase())
    );
  };

  const toApiOutletId = (outletValue) =>
    !outletValue || outletValue === "all" ? "0" : String(outletValue);

  const toApiRole = (roleValue) =>
    !roleValue || roleValue === "all" ? "0" : String(roleValue);

  const normalizeRoles = (rawRoles) =>
    (Array.isArray(rawRoles) ? rawRoles : [])
      .map((role) => {
        if (typeof role === "string") {
          return { role, count: 0 };
        }
        const roleKey = role?.role || role?.role_name || role?.id;
        if (!roleKey) return null;
        return { role: String(roleKey), count: role.count ?? 0 };
      })
      .filter(Boolean);

  const normalizeUsers = (rawUsers) =>
    (Array.isArray(rawUsers) ? rawUsers : [])
      .map((user) => ({
        user_id: String(user.user_id ?? user.id ?? ""),
        name: user.name || user.user_name || "-",
        role: user.role || "",
      }))
      .filter((user) => user.user_id);

  const fetchFilterOptions = useCallback(
    async (outletValue, roleValue = "all") => {
      try {
        const token = getToken();
        if (!token) {
          throw new Error("No authentication token available");
        }

        const outlet_id = toApiOutletId(outletValue);
        const commonPayload = {
          outlet_id,
          user_id: adminData?.user_id,
          app_source: "admin_app",
        };

        // Roles: call without role param (API returns roles list)
        const rolesResponse = await axios.post(
          `${BASE_URL}/admin/notification_filter_options`,
          commonPayload,
          {
            headers: {
              Authorization: token,
              "Content-Type": "application/json",
            },
          }
        );
        const rolesPayload =
          rolesResponse.data?.data || rolesResponse.data || {};
        setRoles(normalizeRoles(rolesPayload.roles));

        // Users: role "0" = all users for outlet; specific role filters users
        const usersResponse = await axios.post(
          `${BASE_URL}/admin/notification_filter_options`,
          {
            ...commonPayload,
            role: toApiRole(roleValue),
          },
          {
            headers: {
              Authorization: token,
              "Content-Type": "application/json",
            },
          }
        );
        const usersPayload =
          usersResponse.data?.data || usersResponse.data || {};
        setUsers(normalizeUsers(usersPayload.users));
      } catch (error) {
        toastController.error(
          error.response?.data?.detail ||
            error.response?.data?.message ||
            error.message ||
            "Failed to fetch roles / users"
        );
        setRoles([]);
        setUsers([]);
      }
    },
    [BASE_URL, adminData?.user_id, getToken]
  );

  useEffect(() => {
    fetchFilterOptions(formData.outlet, formData.role);
  }, [formData.outlet, formData.role, fetchFilterOptions]);

  const formatRoleLabel = (roleValue) => {
    if (!roleValue || roleValue === "all") return "All Roles";
    return (
      String(roleValue).charAt(0).toUpperCase() +
      String(roleValue).slice(1).replace(/_/g, " ")
    );
  };

  const getFilteredRoles = () => {
    const allRolesOption = { id: "all", name: "All Roles" };
    const formattedRoles = roles.map((role) => ({
      id: role.role,
      name: formatRoleLabel(role.role),
    }));

    const allRoles = [allRolesOption, ...formattedRoles];

    return allRoles.filter((role) =>
      role.name.toLowerCase().includes(searchTerms.role.toLowerCase())
    );
  };

  const getFilteredUsers = () => {
    const allUsersOption = { user_id: "all", name: "All Users", role: "" };
    const formattedUsers = users.map((user) => ({
      ...user,
      user_id: String(user.user_id),
    }));

    const allUsers = [allUsersOption, ...formattedUsers];

    return allUsers.filter(
      (user) =>
        user.name.toLowerCase().includes(searchTerms.user.toLowerCase()) ||
        user.role?.toLowerCase().includes(searchTerms.user.toLowerCase())
    );
  };

  const handleSearchChange = (type, value) => {
    setSearchTerms((prev) => ({
      ...prev,
      [type]: value,
    }));
  };

  const selectedMedium =
    MEDIUM_OPTIONS.find((option) => option.id === formData.channel) ||
    MEDIUM_OPTIONS[1];
  const activeTypeMeta = TYPE_META[formData.type] || TYPE_META.Info;

  const selectedOutletLabel =
    formData.outlet === "all"
      ? "All Outlets"
      : Object.entries(outlets).find(
          ([, id]) => id.toString() === formData.outlet
        )?.[0] || "Select Outlet";

  const selectedRoleLabel =
    formData.role === "all" ? "All Roles" : formatRoleLabel(formData.role);

  const selectedUserLabel =
    formData.user === "all"
      ? "All Users"
      : users.find((u) => u.user_id.toString() === formData.user)?.name ||
        "Select User";

  const buttonDisabled = isLoading || !isFormValid();

  return (
    <>
      <Breadcrumb items={breadcrumbItems} />

      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 transition rounded-full border border-gray-300 bg-white hover:bg-gray-50 shadow-sm"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-4 h-4" />
              <span>Back</span>
            </button>

            <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">
              Create Notification
            </h1>

            <button
              type="button"
              onClick={handleCreateClick}
              disabled={buttonDisabled}
              style={{
                cursor: buttonDisabled ? "not-allowed" : "pointer",
              }}
              className={`
                inline-flex items-center gap-2 px-4 py-2 
                text-sm font-medium text-white rounded-full
                transition shadow-sm
                ${
                  buttonDisabled
                    ? "bg-gray-400"
                    : "bg-success-500 hover:bg-success-600"
                }
              `}
            >
              <FontAwesomeIcon icon={faPlus} className="w-4 h-4" />
              <span>{isLoading ? "Creating..." : "Create"}</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleCreateClick}>
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left Column: Notification Form */}
              <div className="col-span-12 xl:col-span-7 space-y-6">
                {/* Title, Message & Description */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label
                        htmlFor="notification-title"
                        className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300"
                      >
                        Title{" "}
                        <span className="text-xs font-normal text-gray-400">
                          (Optional)
                        </span>
                      </label>
                      {inAppApplies &&
                        formData.is_update_banner &&
                        !formData.title.trim() && (
                          <button
                            type="button"
                            onClick={() => {
                              autoDefaultsRef.current.title = false;
                              setFormData((prev) => ({
                                ...prev,
                                title: "App Update",
                              }));
                            }}
                            className="text-xs font-medium text-brand-500 hover:text-brand-600"
                          >
                            + Use &ldquo;App Update&rdquo;
                          </button>
                        )}
                    </div>
                    <input
                      id="notification-title"
                      type="text"
                      name="title"
                      value={inAppApplies ? formData.title : ""}
                      onChange={handleInputChange}
                      disabled={!inAppApplies}
                      maxLength={120}
                      placeholder={
                        inAppApplies
                          ? "Enter title (e.g. App Update)"
                          : "Not used for SMS"
                      }
                      style={{
                        cursor: inAppApplies ? "text" : "not-allowed",
                      }}
                      className={`w-full px-3 py-2.5 text-sm border rounded-lg shadow-theme-xs focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 ${
                        inAppApplies
                          ? "border-gray-300 bg-white text-gray-800 placeholder:text-gray-400 focus:border-brand-300"
                          : "border-gray-200 bg-gray-100 text-gray-400 placeholder:text-gray-400"
                      }`}
                    />
                  </div>

                  <div>
                    <Textarea
                      label="Message"
                      name="message"
                      value={formData.message}
                      className="rounded-lg"
                      style={{ height: "auto", minHeight: "100px" }}
                      onChange={handleInputChange}
                      placeholder="Enter notification message (e.g. POS update V2.4.1 releasing in 3 days. Please save your work and update.)"
                      required
                      rows={4}
                    />
                    <div className="flex items-center justify-between mt-1.5 text-xs text-gray-400">
                      <span>
                        Supports plain text for POS, Mobile App, and SMS.
                      </span>
                      <span>{formData.message.length} chars</span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="notification-description"
                      className="block text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Description{" "}
                      <span className="text-xs font-normal text-gray-400">
                        (Optional)
                      </span>
                    </label>
                    <textarea
                      id="notification-description"
                      name="description"
                      value={inAppApplies ? formData.description : ""}
                      onChange={handleInputChange}
                      disabled={!inAppApplies}
                      rows={3}
                      style={{
                        height: "auto",
                        minHeight: "88px",
                        cursor: inAppApplies ? "text" : "not-allowed",
                      }}
                      placeholder={
                        inAppApplies
                          ? "Enter description (e.g. Please settle all active tables and keep your terminal online for 5 minutes.)"
                          : "Not used for SMS"
                      }
                      className={`w-full px-3 py-2.5 text-sm border rounded-lg shadow-theme-xs focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 ${
                        inAppApplies
                          ? "border-gray-300 bg-white text-gray-800 placeholder:text-gray-400 focus:border-brand-300"
                          : "border-gray-200 bg-gray-100 text-gray-400 placeholder:text-gray-400"
                      }`}
                    />
                    <div className="flex items-center justify-between mt-1.5 text-xs text-gray-400">
                      <span>
                        Additional details shown below the message on Mobile App
                        and POS.
                      </span>
                      <span>
                        {inAppApplies ? formData.description.length : 0} chars
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery & Audience */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
                  <div className="flex flex-wrap gap-3">
                    {/* Medium Dropdown */}
                    <div
                      className="relative"
                      style={{ flex: "1 1 155px", minWidth: "145px" }}
                      ref={mediumDropdownRef}
                    >
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        Medium
                      </label>
                      <div className="relative">
                        <div
                          onClick={() => handleDropdownClick("medium")}
                          className={`
                            w-full inline-flex items-center justify-between gap-2 px-4 py-2 
                            text-sm font-medium text-gray-700 transition rounded-3xl 
                            border bg-white hover:bg-gray-50 shadow-theme-xs cursor-pointer
                            ${
                              dropdownStates.medium
                                ? "border-error-500"
                                : "border-gray-300"
                            }
                          `}
                        >
                          <div className="text-gray-900 truncate">
                            {selectedMedium.name}
                          </div>
                        </div>

                        {dropdownStates.medium && (
                          <div
                            className="absolute left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-theme-lg z-50 overflow-y-auto"
                            style={{
                              width: "min(300px, calc(100vw - 3rem))",
                              maxHeight: "320px",
                            }}
                          >
                            {MEDIUM_OPTIONS.map((option) => (
                              <div
                                key={option.id}
                                style={{
                                  borderLeftWidth: "4px",
                                  borderLeftStyle: "solid",
                                  borderLeftColor:
                                    formData.channel === option.id
                                      ? "#465fff"
                                      : "transparent",
                                }}
                                className={`
                                  p-3 cursor-pointer hover:bg-gray-50
                                  ${
                                    formData.channel === option.id
                                      ? "bg-brand-50"
                                      : ""
                                  }
                                `}
                                onClick={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    channel: option.id,
                                  }));
                                  setDropdownStates((prev) => ({
                                    ...prev,
                                    medium: false,
                                    type:
                                      option.id === "sms" ? false : prev.type,
                                  }));
                                }}
                              >
                                <div className="font-medium text-gray-900">
                                  {option.name}
                                </div>
                                <div className="text-sm text-gray-500">
                                  {option.description}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Type Dropdown */}
                    <div
                      className="relative"
                      style={{ flex: "1 1 155px", minWidth: "145px" }}
                      ref={typeDropdownRef}
                    >
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        Type
                      </label>
                      <div className="relative">
                        <div
                          onClick={() =>
                            inAppApplies && handleDropdownClick("type")
                          }
                          style={{
                            cursor: inAppApplies ? "pointer" : "not-allowed",
                          }}
                          className={`
                            w-full inline-flex items-center justify-between gap-2 px-4 py-2 
                            text-sm font-medium transition rounded-3xl 
                            border shadow-theme-xs
                            ${
                              inAppApplies
                                ? "text-gray-700 bg-white hover:bg-gray-50"
                                : "text-gray-400 bg-gray-100"
                            }
                            ${
                              dropdownStates.type && inAppApplies
                                ? "border-error-500"
                                : "border-gray-300"
                            }
                          `}
                          aria-disabled={!inAppApplies}
                        >
                          <div className="flex items-center gap-2 truncate">
                            {inAppApplies && (
                              <span
                                style={{
                                  width: "8px",
                                  height: "8px",
                                  borderRadius: "9999px",
                                  backgroundColor: activeTypeMeta.accent,
                                  display: "inline-block",
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            <div
                              className={
                                inAppApplies ? "text-gray-900" : "text-gray-400"
                              }
                            >
                              {inAppApplies
                                ? formData.type || "Select Type"
                                : "Not applicable"}
                            </div>
                          </div>
                        </div>

                        {dropdownStates.type && inAppApplies && (
                          <div
                            className="absolute left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-theme-lg z-50 overflow-y-auto"
                            style={{
                              width: "min(260px, calc(100vw - 3rem))",
                              maxHeight: "320px",
                            }}
                          >
                            {NOTIFICATION_TYPES.map((type) => {
                              const meta = TYPE_META[type.id] || TYPE_META.Info;
                              return (
                                <div
                                  key={type.id}
                                  style={{
                                    borderLeftWidth: "4px",
                                    borderLeftStyle: "solid",
                                    borderLeftColor:
                                      formData.type === type.id
                                        ? "#465fff"
                                        : "transparent",
                                  }}
                                  className={`
                                    p-3 cursor-pointer hover:bg-gray-50
                                    ${
                                      formData.type === type.id
                                        ? "bg-brand-50"
                                        : ""
                                    }
                                  `}
                                  onClick={() => {
                                    handleInputChange({
                                      target: { name: "type", value: type.id },
                                    });
                                    setDropdownStates((prev) => ({
                                      ...prev,
                                      type: false,
                                    }));
                                  }}
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                      <span
                                        style={{
                                          width: "10px",
                                          height: "10px",
                                          borderRadius: "9999px",
                                          backgroundColor: meta.accent,
                                          display: "inline-block",
                                        }}
                                      />
                                      <div className="font-medium text-gray-900">
                                        {type.name}
                                      </div>
                                    </div>
                                    <FontAwesomeIcon
                                      icon={meta.icon}
                                      style={{ color: meta.accent }}
                                      className="w-4 h-4"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Outlet Dropdown */}
                    <div
                      className="relative"
                      style={{ flex: "1 1 155px", minWidth: "145px" }}
                      ref={outletTriggerRef}
                    >
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        Outlet
                      </label>
                      <div className="relative">
                        <div
                          onClick={() => handleDropdownClick("outlet")}
                          className={`
                            w-full inline-flex items-center justify-between gap-2 px-4 py-2 
                            text-sm font-medium text-gray-700 transition rounded-3xl 
                            border bg-white hover:bg-gray-50 shadow-theme-xs cursor-pointer
                            ${
                              dropdownStates.outlet
                                ? "border-error-500"
                                : "border-gray-300"
                            }
                          `}
                        >
                          <div className="text-gray-900 truncate">
                            {selectedOutletLabel}
                          </div>
                        </div>

                        {dropdownStates.outlet && (
                          <div
                            ref={outletDropdownRef}
                            className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-theme-lg z-50 overflow-y-auto"
                            style={{
                              width: "min(300px, calc(100vw - 3rem))",
                              ...dropdownStyle,
                            }}
                          >
                            <div className="sticky top-0 p-2 border-b border-gray-200 bg-white">
                              <div className="relative">
                                <input
                                  type="text"
                                  className="w-full px-3 py-2 pr-10 text-sm border border-gray-300 rounded-lg focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10"
                                  placeholder="Search outlets..."
                                  value={searchTerms.outlet}
                                  onChange={(e) =>
                                    handleSearchChange("outlet", e.target.value)
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                  autoFocus
                                />
                                {searchTerms.outlet && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSearchChange("outlet", "");
                                      const searchInput = e.target
                                        .closest(".relative")
                                        .querySelector("input");
                                      if (searchInput) searchInput.focus();
                                    }}
                                    className="absolute rounded-3xl right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                  >
                                    <FontAwesomeIcon
                                      icon={faTimes}
                                      className="w-4 h-4"
                                    />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="overflow-y-auto">
                              {getFilteredOutlets().map((outlet) => (
                                <div
                                  key={outlet.outlet_id}
                                  style={{
                                    borderLeftWidth: "4px",
                                    borderLeftStyle: "solid",
                                    borderLeftColor:
                                      formData.outlet === outlet.outlet_id
                                        ? "#465fff"
                                        : "transparent",
                                  }}
                                  className={`
                                    p-3 cursor-pointer hover:bg-gray-50
                                    ${
                                      formData.outlet === outlet.outlet_id
                                        ? "bg-brand-50"
                                        : ""
                                    }
                                  `}
                                  onClick={() => {
                                    setFormData((prev) => ({
                                      ...prev,
                                      outlet: outlet.outlet_id,
                                      role: "all",
                                      user: "all",
                                    }));
                                    setDropdownStates((prev) => ({
                                      ...prev,
                                      outlet: false,
                                    }));
                                  }}
                                >
                                  <div className="font-medium text-gray-900">
                                    {outlet.outlet_name}
                                  </div>
                                </div>
                              ))}
                              {getFilteredOutlets().length === 0 && (
                                <div className="p-4 text-center text-sm text-gray-500">
                                  No outlets found
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Role Dropdown */}
                    <div
                      className="relative"
                      style={{ flex: "1 1 155px", minWidth: "145px" }}
                      ref={roleDropdownRef}
                    >
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        Role
                      </label>
                      <div className="relative">
                        <div
                          onClick={() => handleDropdownClick("role")}
                          className={`
                            w-full inline-flex items-center justify-between gap-2 px-4 py-2 
                            text-sm font-medium text-gray-700 transition rounded-3xl 
                            border bg-white hover:bg-gray-50 shadow-theme-xs cursor-pointer
                            ${
                              dropdownStates.role
                                ? "border-error-500"
                                : "border-gray-300"
                            }
                          `}
                        >
                          <div className="text-gray-900 truncate">
                            {selectedRoleLabel}
                          </div>
                        </div>

                        {dropdownStates.role && (
                          <div
                            className="absolute left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-theme-lg z-50 overflow-y-auto"
                            style={{
                              width: "min(280px, calc(100vw - 3rem))",
                              maxHeight: "320px",
                            }}
                          >
                            <div className="sticky top-0 p-2 border-b border-gray-200 bg-white">
                              <div className="relative">
                                <input
                                  type="text"
                                  className="w-full px-3 py-2 pr-10 text-sm border border-gray-300 rounded-lg focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10"
                                  placeholder="Search roles..."
                                  value={searchTerms.role}
                                  onChange={(e) =>
                                    handleSearchChange("role", e.target.value)
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                  autoFocus
                                />
                                {searchTerms.role && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSearchChange("role", "");
                                      const searchInput = e.target
                                        .closest(".relative")
                                        .querySelector("input");
                                      if (searchInput) searchInput.focus();
                                    }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                  >
                                    <FontAwesomeIcon
                                      icon={faTimes}
                                      className="w-4 h-4"
                                    />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="overflow-y-auto">
                              {getFilteredRoles().map((role) => (
                                <div
                                  key={role.id}
                                  style={{
                                    borderLeftWidth: "4px",
                                    borderLeftStyle: "solid",
                                    borderLeftColor:
                                      formData.role === role.id
                                        ? "#465fff"
                                        : "transparent",
                                  }}
                                  className={`
                                    p-3 cursor-pointer hover:bg-gray-50
                                    ${
                                      formData.role === role.id
                                        ? "bg-brand-50"
                                        : ""
                                    }
                                  `}
                                  onClick={() => {
                                    setFormData((prev) => ({
                                      ...prev,
                                      role: role.id,
                                      user: "all",
                                    }));
                                    setDropdownStates((prev) => ({
                                      ...prev,
                                      role: false,
                                    }));
                                  }}
                                >
                                  <div className="font-medium text-gray-900">
                                    {role.name}
                                  </div>
                                </div>
                              ))}
                              {getFilteredRoles().length === 0 && (
                                <div className="p-4 text-center text-sm text-gray-500">
                                  No roles found
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* User Dropdown */}
                    <div
                      className="relative"
                      style={{ flex: "1 1 155px", minWidth: "145px" }}
                      ref={userDropdownRef}
                    >
                      <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                        User
                      </label>
                      <div className="relative">
                        <div
                          onClick={() => handleDropdownClick("user")}
                          className={`
                            w-full inline-flex items-center justify-between gap-2 px-4 py-2 
                            text-sm font-medium text-gray-700 transition rounded-3xl 
                            border bg-white hover:bg-gray-50 shadow-theme-xs cursor-pointer
                            ${
                              dropdownStates.user
                                ? "border-error-500"
                                : "border-gray-300"
                            }
                          `}
                        >
                          <div className="text-gray-900 truncate">
                            {selectedUserLabel}
                          </div>
                        </div>

                        {dropdownStates.user && (
                          <div
                            className="absolute left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-theme-lg z-50 overflow-y-auto"
                            style={{
                              width: "min(300px, calc(100vw - 3rem))",
                              maxHeight: "320px",
                            }}
                          >
                            <div className="sticky top-0 p-2 border-b border-gray-200 bg-white">
                              <div className="relative">
                                <input
                                  type="text"
                                  className="w-full px-3 py-2 pr-10 text-sm border border-gray-300 rounded-lg focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10"
                                  placeholder="Search users..."
                                  value={searchTerms.user}
                                  onChange={(e) =>
                                    handleSearchChange("user", e.target.value)
                                  }
                                  onClick={(e) => e.stopPropagation()}
                                  autoFocus
                                />
                                {searchTerms.user && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSearchChange("user", "");
                                      const searchInput = e.target
                                        .closest(".relative")
                                        .querySelector("input");
                                      if (searchInput) searchInput.focus();
                                    }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                  >
                                    <FontAwesomeIcon
                                      icon={faTimes}
                                      className="w-4 h-4"
                                    />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="overflow-y-auto">
                              {getFilteredUsers().map((user) => (
                                <div
                                  key={user.user_id}
                                  style={{
                                    borderLeftWidth: "4px",
                                    borderLeftStyle: "solid",
                                    borderLeftColor:
                                      formData.user === user.user_id.toString()
                                        ? "#465fff"
                                        : "transparent",
                                  }}
                                  className={`
                                    p-3 cursor-pointer hover:bg-gray-50
                                    ${
                                      formData.user === user.user_id.toString()
                                        ? "bg-brand-50"
                                        : ""
                                    }
                                  `}
                                  onClick={() => {
                                    handleInputChange({
                                      target: {
                                        name: "user",
                                        value: user.user_id.toString(),
                                      },
                                    });
                                    setDropdownStates((prev) => ({
                                      ...prev,
                                      user: false,
                                    }));
                                  }}
                                >
                                  <div className="font-medium text-gray-900">
                                    {user.name}
                                  </div>
                                  {user.user_id !== "all" && (
                                    <div className="text-sm text-gray-500">
                                      {user.role}
                                    </div>
                                  )}
                                </div>
                              ))}
                              {getFilteredUsers().length === 0 && (
                                <div className="p-4 text-center text-sm text-gray-500">
                                  No users found
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-gray-500">
                    {formData.channel === "sms" &&
                      "SMS sends only the written message. Title, Description, Type, Update Banner, Expiry, and Image are not used."}
                    {formData.channel === "in_app" &&
                      "In-app notification goes to Mobile App and POS. Card color follows Type."}
                    {formData.channel === "both" &&
                      "Sends the message by SMS and as an in-app notification. Title, Description, Type, Update Banner, Expiry, and Image apply only to the in-app card."}
                  </p>
                </div>

                {/* In-App Banner, Expiry & Optional Image */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-5 dark:border-gray-800 dark:bg-gray-900">
                  {!inAppApplies ? (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-xs text-gray-600">
                      Update Banner, Expiry Date, and Image attachment are
                      available when Medium is set to{" "}
                      <span className="font-semibold text-gray-800">
                        In-App Notification
                      </span>{" "}
                      or{" "}
                      <span className="font-semibold text-gray-800">Both</span>.
                    </div>
                  ) : (
                    <>
                      {/* Update Banner Toggle */}
                      <div
                        className="rounded-xl border p-4 transition"
                        style={{
                          borderColor: formData.is_update_banner
                            ? "#465fff"
                            : "#e5e7eb",
                          backgroundColor: formData.is_update_banner
                            ? "#f5f8ff"
                            : "#f9fafb",
                        }}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <div
                              className="flex items-center justify-center rounded-lg shrink-0"
                              style={{
                                width: "36px",
                                height: "36px",
                                backgroundColor: formData.is_update_banner
                                  ? "#dde9ff"
                                  : "#e5e7eb",
                                color: formData.is_update_banner
                                  ? "#3641f5"
                                  : "#6b7280",
                              }}
                            >
                              <FontAwesomeIcon
                                icon={faBullhorn}
                                className="w-4 h-4"
                              />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-gray-800">
                                  Update Banner
                                </span>
                                {formData.is_update_banner && (
                                  <span
                                    className="px-2 py-0.5 text-xs font-medium rounded-full"
                                    style={{
                                      backgroundColor: "#dde9ff",
                                      color: "#252dae",
                                    }}
                                  >
                                    Enabled
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5">
                                Show as a prominent app update banner on Mobile
                                App and POS until it expires.
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={formData.is_update_banner}
                            aria-label="Toggle update banner"
                            onClick={handleToggleUpdateBanner}
                            className="shrink-0 relative inline-flex items-center rounded-full transition"
                            style={{
                              width: "44px",
                              height: "24px",
                              backgroundColor: formData.is_update_banner
                                ? "#465fff"
                                : "#d1d5db",
                              cursor: "pointer",
                              border: "none",
                              padding: 0,
                            }}
                          >
                            <span
                              className="inline-block rounded-full bg-white shadow-sm transition"
                              style={{
                                width: "20px",
                                height: "20px",
                                transform: formData.is_update_banner
                                  ? "translateX(22px)"
                                  : "translateX(2px)",
                              }}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Expires At */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <label className="text-xs sm:text-sm font-medium text-gray-700 flex items-center gap-2">
                            <FontAwesomeIcon
                              icon={faCalendarDays}
                              className="w-4 h-4 text-gray-500"
                            />
                            <span>Expires At</span>
                            <span className="text-xs font-normal text-gray-400">
                              (Optional)
                            </span>
                          </label>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {[1, 3, 7, 14].map((days) => {
                              const presetDate = getDefaultExpiryDate(days);
                              const isActivePreset =
                                formData.expiryDate === presetDate;
                              return (
                                <button
                                  key={days}
                                  type="button"
                                  onClick={() => handleApplyExpiryPreset(days)}
                                  className="px-2.5 py-1 text-xs font-medium rounded-full border transition"
                                  style={{
                                    borderColor: isActivePreset
                                      ? "#465fff"
                                      : "#d1d5dd",
                                    backgroundColor: isActivePreset
                                      ? "#ecf3ff"
                                      : "#ffffff",
                                    color: isActivePreset
                                      ? "#3641f5"
                                      : "#4b5563",
                                  }}
                                >
                                  +{days}d
                                </button>
                              );
                            })}
                            {formData.expiryDate && (
                              <button
                                type="button"
                                onClick={handleClearExpiry}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
                              >
                                <FontAwesomeIcon
                                  icon={faRotateLeft}
                                  className="w-3 h-3"
                                />
                                <span>Clear</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="notification-expiry-date"
                              className="block text-xs text-gray-500 mb-1"
                            >
                              Date
                            </label>
                            <input
                              id="notification-expiry-date"
                              type="date"
                              min={todayYmd}
                              value={formData.expiryDate}
                              onChange={(e) =>
                                handleExpiryDateChange(e.target.value)
                              }
                              className={`w-full px-3 py-2 text-sm border rounded-lg bg-white text-gray-800 shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 ${
                                expiryError
                                  ? "border-error-500"
                                  : "border-gray-300"
                              }`}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="notification-expiry-time"
                              className="block text-xs text-gray-500 mb-1"
                            >
                              Time
                            </label>
                            <div className="relative">
                              <input
                                id="notification-expiry-time"
                                type="time"
                                value={formData.expiryTime}
                                disabled={!formData.expiryDate}
                                onChange={(e) =>
                                  handleExpiryTimeChange(e.target.value)
                                }
                                style={{
                                  cursor: formData.expiryDate
                                    ? "text"
                                    : "not-allowed",
                                }}
                                className={`w-full px-3 py-2 text-sm border rounded-lg shadow-theme-xs focus:outline-hidden focus:ring-3 focus:border-brand-300 focus:ring-brand-500/10 ${
                                  !formData.expiryDate
                                    ? "border-gray-200 bg-gray-100 text-gray-400"
                                    : expiryError
                                    ? "border-error-500 bg-white text-gray-800"
                                    : "border-gray-300 bg-white text-gray-800"
                                }`}
                              />
                            </div>
                          </div>
                        </div>

                        {expiryError ? (
                          <p className="text-xs text-error-500">
                            {expiryError}
                          </p>
                        ) : formattedExpiresAt ? (
                          <p className="text-xs text-gray-500 flex items-center gap-1.5">
                            <FontAwesomeIcon
                              icon={faClock}
                              className="w-3 h-3 text-gray-400"
                            />
                            <span>
                              Expires on{" "}
                              <span className="font-medium text-gray-700">
                                {formatDisplayExpiry(
                                  formData.expiryDate,
                                  formData.expiryTime
                                )}
                              </span>{" "}
                              <span className="text-gray-400">
                                ({formattedExpiresAt})
                              </span>
                            </span>
                          </p>
                        ) : (
                          <p className="text-xs text-gray-400">
                            Leave blank if this notification does not need an
                            expiry time.
                          </p>
                        )}
                      </div>

                      {/* Image (Optional) */}
                      <div className="flex flex-col gap-2">
                        <label className="block text-xs sm:text-sm font-medium text-gray-700">
                          Image{" "}
                          <span className="text-xs font-normal text-gray-400">
                            (Optional)
                          </span>
                        </label>

                        <input
                          ref={imageInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleImageInputChange}
                          className="hidden"
                        />

                        {!formData.image ? (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => imageInputRef.current?.click()}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                imageInputRef.current?.click();
                              }
                            }}
                            onDragEnter={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingImage(true);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingImage(true);
                            }}
                            onDragLeave={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingImage(false);
                            }}
                            onDrop={handleImageDrop}
                            className="rounded-xl p-5 text-center cursor-pointer transition"
                            style={{
                              borderWidth: "2px",
                              borderStyle: "dashed",
                              borderColor: isDraggingImage
                                ? "#465fff"
                                : "#d1d5db",
                              backgroundColor: isDraggingImage
                                ? "#ecf3ff"
                                : "#f9fafb",
                            }}
                          >
                            <FontAwesomeIcon
                              icon={faCloudArrowUp}
                              className="w-7 h-7 text-gray-400 mb-2"
                            />
                            <p className="text-sm font-medium text-gray-700">
                              Click to upload or drag &amp; drop an image
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                              PNG, JPG, or WebP (max 5 MB) · Encoded as base64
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
                                alt={formData.imageName || "Notification image"}
                                style={{
                                  maxHeight: "200px",
                                  width: "100%",
                                  objectFit: "contain",
                                }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <div className="flex items-center gap-2 text-xs text-gray-600">
                                <FontAwesomeIcon
                                  icon={faImage}
                                  className="w-4 h-4 text-brand-500"
                                />
                                <span className="font-medium text-gray-800">
                                  {formData.imageName || "Uploaded image"}
                                </span>
                                {formData.imageSize > 0 && (
                                  <span className="text-gray-400">
                                    ({formatFileSize(formData.imageSize)})
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => imageInputRef.current?.click()}
                                  className="px-3 py-1.5 text-xs font-medium rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                >
                                  Change
                                </button>
                                <button
                                  type="button"
                                  onClick={handleRemoveImage}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full border border-error-300 bg-error-50 text-error-600"
                                >
                                  <FontAwesomeIcon
                                    icon={faTrash}
                                    className="w-3 h-3"
                                  />
                                  <span>Remove</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Right Column: Live Preview & Delivery Summary */}
              <div className="col-span-12 xl:col-span-5 space-y-5">
                <div className="rounded-xl border border-gray-200 bg-white p-5 space-y-4 dark:border-gray-800 dark:bg-gray-900">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">
                      Live Preview
                    </h2>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700">
                      <FontAwesomeIcon
                        icon={
                          formData.channel === "sms"
                            ? faCommentSms
                            : faMobileScreenButton
                        }
                        className="w-3 h-3"
                      />
                      <span>{selectedMedium.name}</span>
                    </span>
                  </div>

                  {!inAppApplies ? (
                    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex flex-col gap-2">
                      <div className="text-xs font-medium text-gray-500">
                        SMS Message Preview
                      </div>
                      <div
                        className="rounded-xl bg-white border border-gray-200 p-4 text-sm text-gray-800 shadow-theme-xs"
                        style={{
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                        }}
                      >
                        {formData.message.trim() ||
                          "Your SMS message preview will appear here..."}
                      </div>
                    </div>
                  ) : (
                    <div
                      className="rounded-xl p-4 space-y-3 transition"
                      style={{
                        backgroundColor: activeTypeMeta.softBg,
                        border: `1px solid ${activeTypeMeta.border}`,
                        borderLeftWidth: "4px",
                        borderLeftColor: activeTypeMeta.accent,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={activeTypeMeta.icon}
                            style={{ color: activeTypeMeta.accent }}
                            className="w-4 h-4"
                          />
                          <span
                            className="px-2 py-0.5 text-xs font-semibold rounded-full"
                            style={{
                              backgroundColor: activeTypeMeta.badgeBg,
                              color: activeTypeMeta.text,
                            }}
                          >
                            {formData.type}
                          </span>
                        </div>

                        {formData.is_update_banner && (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full"
                            style={{
                              backgroundColor: "#dde9ff",
                              color: "#252dae",
                            }}
                          >
                            <FontAwesomeIcon
                              icon={faBullhorn}
                              className="w-3 h-3"
                            />
                            <span>Update Banner</span>
                          </span>
                        )}
                      </div>

                      {(formData.title.trim() || formData.is_update_banner) && (
                        <div className="text-base font-semibold text-gray-900">
                          {formData.title.trim() || "App Update"}
                        </div>
                      )}

                      <p
                        className="text-sm"
                        style={{
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                          color: formData.message.trim()
                            ? "#1f2937"
                            : "#9ca3af",
                        }}
                      >
                        {formData.message.trim() ||
                          "Your notification message will appear here..."}
                      </p>

                      {formData.description.trim() && (
                        <p
                          className="text-xs"
                          style={{
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            color: "#4b5563",
                            lineHeight: "1.55",
                          }}
                        >
                          {formData.description.trim()}
                        </p>
                      )}

                      {formData.image && (
                        <div className="rounded-lg overflow-hidden border border-gray-200 bg-white">
                          <img
                            src={formData.image}
                            alt="Banner preview"
                            style={{
                              maxHeight: "180px",
                              width: "100%",
                              objectFit: "contain",
                            }}
                          />
                        </div>
                      )}

                      {formattedExpiresAt && (
                        <div
                          className="pt-3 flex items-center gap-2 text-xs"
                          style={{
                            borderTop: `1px solid ${activeTypeMeta.border}`,
                            color: activeTypeMeta.text,
                          }}
                        >
                          <FontAwesomeIcon
                            icon={faClock}
                            className="w-3 h-3"
                          />
                          <span>
                            Valid until{" "}
                            {formatDisplayExpiry(
                              formData.expiryDate,
                              formData.expiryTime
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Delivery Summary */}
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    <div className="text-xs font-semibold text-gray-700 uppercase">
                      Delivery Summary
                    </div>
                    <div className="flex flex-col gap-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">Outlet</span>
                        <span className="font-medium text-gray-800">
                          {selectedOutletLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">Role</span>
                        <span className="font-medium text-gray-800">
                          {selectedRoleLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-gray-500">User</span>
                        <span className="font-medium text-gray-800">
                          {selectedUserLabel}
                        </span>
                      </div>
                      {inAppApplies && (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-gray-500">Update Banner</span>
                            <span className="font-medium text-gray-800">
                              {formData.is_update_banner ? "Yes" : "No"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-gray-500">Expires At</span>
                            <span className="font-medium text-gray-800">
                              {formattedExpiresAt || "No expiry"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-gray-500">Image</span>
                            <span className="font-medium text-gray-800">
                              {formData.image ? "Attached" : "None"}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      <Modal
        isOpen={showConfirmModal}
        onClose={handleCancelSend}
        title="Confirm Notification"
        type="info"
        size="small"
        actionButtons={[
          <div key="actions" className="flex w-full justify-between gap-3">
            <button
              onClick={handleCancelSend}
              className="px-4 py-2 rounded-full border border-gray-300 text-gray-700 bg-white hover:bg-gray-100"
              type="button"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmSend}
              className="px-4 py-2 rounded-full bg-success-500 text-white hover:bg-success-600"
              autoFocus
              type="button"
            >
              Confirm
            </button>
          </div>,
        ]}
      >
        <div className="py-2 space-y-3 text-left">
          <div className="text-base font-medium text-gray-700 text-center">
            {formData.channel === "sms" && "Send this message by SMS?"}
            {formData.channel === "in_app" &&
              "Send this in-app notification to Mobile App and POS?"}
            {formData.channel === "both" &&
              "Send this message by SMS and as an in-app notification?"}
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs flex flex-col gap-2 text-gray-600">
            {inAppApplies && formData.title.trim() && (
              <div className="flex justify-between gap-2">
                <span className="text-gray-500">Title:</span>
                <span className="font-medium text-gray-800">
                  {formData.title.trim()}
                </span>
              </div>
            )}
            {inAppApplies && formData.description.trim() && (
              <div className="flex justify-between gap-2">
                <span className="text-gray-500 shrink-0">Description:</span>
                <span
                  className="font-medium text-gray-800 text-right truncate min-w-0"
                  title={formData.description.trim()}
                >
                  {formData.description.trim()}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Target:</span>
              <span className="font-medium text-gray-800">
                {selectedOutletLabel} · {selectedRoleLabel} ·{" "}
                {selectedUserLabel}
              </span>
            </div>
            {inAppApplies && (
              <>
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500">Type:</span>
                  <span className="font-medium text-gray-800">
                    {formData.type}
                    {formData.is_update_banner ? " (Update Banner)" : ""}
                  </span>
                </div>
                {formattedExpiresAt && (
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Expires At:</span>
                    <span className="font-medium text-gray-800">
                      {formattedExpiresAt}
                    </span>
                  </div>
                )}
                {formData.image && (
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500">Image:</span>
                    <span className="font-medium text-gray-800">Attached</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}

export default CreateNotification;
