import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faChevronLeft,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import axios from "axios";
import { useAuth } from "../../hooks/useAuth";
import { useAdmin } from "../../hooks/useAdmin";
import { API_CONFIG } from "../../config/appConfig";
import { queryKeys } from "../../lib/react-query/queryKeys";
import { toastController } from "../../utils/toastController";
import { TextInput, SelectInput, Textarea } from "../forms/FormElements";
import Breadcrumb from "../Breadcrumb";
import Modal from "../common/Modal";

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
  const [formData, setFormData] = useState({
    message: "",
    channel: "in_app",
    type: "Info",
    outlet: "all",
    role: "all",
    user: "all",
  });

  const [dropdownStates, setDropdownStates] = useState({
    outlet: false,
    role: false,
    user: false,
    type: false,
    medium: false,
  });

  const outletDropdownRef = useRef(null);
  const roleDropdownRef = useRef(null);
  const userDropdownRef = useRef(null);
  const typeDropdownRef = useRef(null);
  const mediumDropdownRef = useRef(null);
  const outletTriggerRef = useRef(null);

  const [dropdownStyle, setDropdownStyle] = useState({});
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingSubmitEvent, setPendingSubmitEvent] = useState(null);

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
      const maxHeight = Math.min(350, spaceBelow - 20); // Subtract 20px for padding/margin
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
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const isFormValid = () => {
    return formData.message?.trim();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const token = getToken();
      if (!token) {
        throw new Error("No authentication token available");
      }

      const payload = {
        message: formData.message,
        channel: formData.channel,
        outlet_id: formData.outlet === "all" ? "0" : formData.outlet.toString(),
        role: formData.role === "all" ? "0" : formData.role,
        user_id: formData.user === "all" ? "0" : formData.user.toString(),
      };

      // Type sets the in-app card colour. SMS ignores it, so it is omitted.
      if (formData.channel !== "sms") {
        payload.type = formData.type;
      }

      const response = await axios.post(
        `${BASE_URL}/admin/create_notification`,
        payload,
        {
          headers: {
            Authorization: token,
          },
        }
      );

      if (response.data.notification_id) {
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
    e.preventDefault();
    setPendingSubmitEvent(e);
    setShowConfirmModal(true);
  };

  const handleConfirmSend = async () => {
    setShowConfirmModal(false);
    if (pendingSubmitEvent) {
      await handleSubmit(pendingSubmitEvent);
      setPendingSubmitEvent(null);
    }
  };

  const handleCancelSend = () => {
    setShowConfirmModal(false);
    setPendingSubmitEvent(null);
  };

  const mockData = {
    outlets: [
      { id: "all", name: "Select Outlets" },
      { id: "1", name: "Restaurant ABC" },
      { id: "2", name: "Café XYZ" },
      { id: "3", name: "Bistro 123" },
      { id: "4", name: "Food Court Central" },
    ],
    roles: [
      { id: "all", name: "All Roles" },
      { id: "manager", name: "Manager" },
      { id: "chef", name: "Chef" },
      { id: "waiter", name: "Waiter" },
      { id: "captain", name: "Captain" },
    ],
    users: [
      { id: "all", name: "All Users" },
      { id: "1", name: "John Doe", role: "Manager" },
      { id: "2", name: "Jane Smith", role: "Chef" },
      { id: "3", name: "Mike Johnson", role: "Waiter" },
      { id: "4", name: "Sarah Wilson", role: "Captain" },
    ],
  };

  const [searchTerms, setSearchTerms] = useState({
    outlet: "",
    role: "",
    user: "",
  });

  const fetchOutlets = async () => {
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
        throw new Error(
          response.data.message || "Failed to fetch outlets"
        );
      }
    } catch (error) {
      toastController.error(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          error.message ||
          "Failed to fetch outlets"
      );
    }
  };

  useEffect(() => {
    if (adminData?.user_id) {
      fetchOutlets();
    }
  }, [adminData?.user_id]);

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

  const fetchFilterOptions = async (outletValue, roleValue = "all") => {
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
        `${BASE_URL}/common/notification_filter_options`,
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
        `${BASE_URL}/common/notification_filter_options`,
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
  };

  useEffect(() => {
    fetchFilterOptions(formData.outlet, formData.role);
  }, [formData.outlet, formData.role, adminData?.user_id]);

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

  const mediumOptions = [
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

  const notificationTypes = [
    { id: "Info", name: "Info" },
    { id: "Success", name: "Success" },
    { id: "Warning", name: "Warning" },
    { id: "Danger", name: "Danger" },
    { id: "Offer", name: "Offer" },
    { id: "Expiry", name: "Expiry" },
  ];

  const selectedMedium =
    mediumOptions.find((option) => option.id === formData.channel) ||
    mediumOptions[1];
  const typeApplies = formData.channel !== "sms";

  return (
    <>
      <Breadcrumb items={breadcrumbItems} />

      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between">
            <button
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
              onClick={handleCreateClick}
              disabled={isLoading || !isFormValid()}
              className={`
                inline-flex items-center gap-2 px-4 py-2 
                text-sm font-medium text-white rounded-full
                transition shadow-sm
                ${
                  isLoading || !isFormValid()
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-success-500 hover:bg-success-600"
                }
              `}
            >
              <FontAwesomeIcon icon={faPlus} className="w-4 h-4" />
              <span>Create</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="max-w-md">
              <Textarea
                label="Message"
                name="message"
                value={formData.message}
                className="rounded-lg"
                onChange={handleInputChange}
                placeholder="Enter notification message"
                required
                rows={3}
              />
            </div>

            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative w-full md:w-auto" ref={mediumDropdownRef}>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Medium
                </label>
                <div className="relative">
                  <div
                    onClick={() => handleDropdownClick("medium")}
                    className={`
                      w-full md:w-auto inline-flex items-center gap-2 px-4 py-2 
                      text-sm font-medium text-gray-700 transition rounded-3xl 
                      border bg-white hover:bg-gray-50 shadow-sm
                      ${
                        dropdownStates.medium
                          ? "border-error-500"
                          : "border-gray-300"
                      }
                    `}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-gray-900">{selectedMedium.name}</div>
                    </div>
                  </div>

                  {dropdownStates.medium && (
                    <div className="absolute mt-1 bg-white border rounded-lg shadow-xl w-[320px] z-[1000] max-h-[350px] overflow-y-auto">
                      {mediumOptions.map((option) => (
                        <div
                          key={option.id}
                          className={`
                            p-3 cursor-pointer hover:bg-gray-50
                            ${
                              formData.channel === option.id
                                ? "bg-brand-50 border-l-4 border-brand-500"
                                : "border-l-4 border-transparent"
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
                              type: option.id === "sms" ? false : prev.type,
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

              <div className="relative w-full md:w-auto" ref={typeDropdownRef}>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Type
                </label>
                <div className="relative">
                  <div
                    onClick={() => typeApplies && handleDropdownClick("type")}
                    className={`
                      w-full md:w-auto inline-flex items-center gap-2 px-4 py-2 
                      text-sm font-medium transition rounded-3xl 
                      border shadow-sm
                      ${
                        typeApplies
                          ? "text-gray-700 bg-white hover:bg-gray-50 cursor-pointer"
                          : "text-gray-400 bg-gray-100 cursor-not-allowed"
                      }
                      ${
                        dropdownStates.type && typeApplies
                          ? "border-error-500"
                          : "border-gray-300"
                      }
                    `}
                    aria-disabled={!typeApplies}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className={typeApplies ? "text-gray-900" : "text-gray-400"}>
                        {typeApplies ? formData.type || "Select Type" : "Not applicable"}
                      </div>
                    </div>
                  </div>

                  {dropdownStates.type && typeApplies && (
                    <div
                      className="absolute mt-1 bg-white border rounded-lg shadow-xl w-[300px] z-[1000] max-h-[350px] overflow-y-auto"
                    >
                      {notificationTypes.map((type) => (
                        <div
                          key={type.id}
                          className={`
                            p-3 cursor-pointer hover:bg-gray-50
                            ${
                              formData.type === type.id
                                ? "bg-brand-50 border-l-4 border-brand-500"
                                : "border-l-4 border-transparent"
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
                            <div className="flex items-center gap-3">
                              <div>
                                <div className="font-medium text-gray-900">
                                  {type.name}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div
                className="relative w-full md:w-auto"
                ref={outletTriggerRef}
              >
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Outlet
                </label>
                <div className="relative">
                  <div
                    onClick={() => handleDropdownClick("outlet")}
                    className={`
                      w-full md:w-auto inline-flex items-center gap-2 px-4 py-2 
                      text-sm font-medium text-gray-700 transition rounded-3xl 
                      border border-gray-300 bg-white hover:bg-gray-50 shadow-sm
                      ${
                        dropdownStates.outlet
                          ? "border-error-500"
                          : "border-gray-300"
                      }
                    `}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-gray-900">
                        {formData.outlet === "all"
                          ? "All Outlets"
                          : Object.entries(outlets).find(
                              ([name, id]) => id.toString() === formData.outlet
                            )?.[0] || "Select Outlet"}
                      </div>
                    </div>
                  </div>

                  {dropdownStates.outlet && (
                    <div
                      ref={outletDropdownRef}
                      className="absolute top-full left-0 bg-white border rounded-lg shadow-xl w-[300px] z-[1000] overflow-y-auto"
                      style={dropdownStyle}
                    >
                      <div className="sticky top-0 p-2 border-b bg-white">
                        <div className="relative">
                          <input
                            type="text"
                            className="w-full px-4 py-2 pl-10 pr-10 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                              <FontAwesomeIcon icon={faTimes} className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-y-auto">
                        {getFilteredOutlets().map((outlet) => (
                          <div
                            key={outlet.outlet_id}
                            className={`
                              p-3 cursor-pointer hover:bg-gray-50
                              ${
                                formData.outlet === outlet.outlet_id
                                  ? "bg-brand-50 border-l-4 border-brand-500"
                                  : "border-l-4 border-transparent"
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
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {outlet.outlet_name}
                                  </div>
                                </div>
                              </div>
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

              <div className="relative w-full md:w-auto" ref={roleDropdownRef}>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Role
                </label>
                <div className="relative">
                  <div
                    onClick={() => handleDropdownClick("role")}
                    className={`
                      w-full md:w-auto inline-flex items-center gap-2 px-4 py-2 
                      text-sm font-medium text-gray-700 transition rounded-3xl 
                      border border-gray-300 bg-white hover:bg-gray-50 shadow-sm
                      ${
                        dropdownStates.role
                          ? "border-error-500"
                          : "border-gray-300"
                      }
                    `}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-gray-900">
                        {formData.role === "all"
                          ? "All Roles"
                          : formatRoleLabel(formData.role)}
                      </div>
                    </div>
                  </div>

                  {dropdownStates.role && (
                    <div
                      className="absolute mt-1 bg-white border rounded-lg shadow-xl w-[300px] z-[1000] max-h-[350px] overflow-y-auto"
                    >
                      <div className="sticky top-0 p-2 border-b bg-white">
                        <div className="relative">
                          <input
                            type="text"
                            className="w-full px-4 py-2 pl-10 pr-10 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                              <FontAwesomeIcon icon={faTimes} className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-y-auto">
                        {getFilteredRoles().map((role) => (
                          <div
                            key={role.id}
                            className={`
                              p-3 cursor-pointer hover:bg-gray-50
                              ${
                                formData.role === role.id
                                  ? "bg-brand-50 border-l-4 border-brand-500"
                                  : "border-l-4 border-transparent"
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
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {role.name}
                                  </div>
                                </div>
                              </div>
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

              <div className="relative w-full md:w-auto" ref={userDropdownRef}>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  User
                </label>
                <div className="relative">
                  <div
                    onClick={() => handleDropdownClick("user")}
                    className={`
                      w-full md:w-auto inline-flex items-center gap-2 px-4 py-2 
                      text-sm font-medium text-gray-700 transition rounded-3xl 
                      border border-gray-300 bg-white hover:bg-gray-50 shadow-sm
                      ${
                        dropdownStates.user
                          ? "border-error-500"
                          : "border-gray-300"
                      }
                    `}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-gray-900">
                        {formData.user === "all"
                          ? "All Users"
                          : users.find(
                              (u) => u.user_id.toString() === formData.user
                            )?.name || "Select User"}
                      </div>
                    </div>
                  </div>

                  {dropdownStates.user && (
                    <div
                      className="absolute mt-1 bg-white border rounded-lg shadow-xl w-[300px] z-[1000] max-h-[350px] overflow-y-auto"
                    >
                      <div className="sticky top-0 p-2 border-b bg-white">
                        <div className="relative">
                          <input
                            type="text"
                            className="w-full px-4 py-2 pl-10 pr-10 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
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
                              <FontAwesomeIcon icon={faTimes} className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-y-auto">
                        {getFilteredUsers().map((user) => (
                          <div
                            key={user.user_id}
                            className={`
                              p-3 cursor-pointer hover:bg-gray-50
                              ${
                                formData.user === user.user_id.toString()
                                  ? "bg-brand-50 border-l-4 border-brand-500"
                                  : "border-l-4 border-transparent"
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
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {user.name}
                                  </div>
                                  {user.user_id !== "all" && (
                                    <div className="text-sm text-gray-500">
                                      {user.role}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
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
                "SMS sends only the written message. Type is not used."}
              {formData.channel === "in_app" &&
                "In-app notification goes to Mobile App and POS. The card color follows Type."}
              {formData.channel === "both" &&
                "Sends the message by SMS and as an in-app notification. Type color applies only to the in-app card."}
            </p>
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
          <div key="actions" className="flex w-full justify-between">
            <button
              onClick={handleCancelSend}
              className="px-4 py-2 rounded-full border border-gray-400 text-gray-700 bg-white hover:bg-gray-100"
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
        <div className="text-base font-medium text-gray-700 py-2">
          {formData.channel === "sms" &&
            "Send this message by SMS?"}
          {formData.channel === "in_app" &&
            "Send this in-app notification to Mobile App and POS?"}
          {formData.channel === "both" &&
            "Send this message by SMS and as an in-app notification?"}
        </div>
      </Modal>
    </>
  );
}

export default CreateNotification;