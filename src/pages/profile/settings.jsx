import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Camera, Loader2, Save, ArrowRight, User, Link as LinkIcon, Lock, Ban, Trash2, Settings } from "lucide-react";
import Cookies from "js-cookie";
import BlockedUsers from "../../components/profile/BlockedUsers";
import { useGetLoggedInUser } from "../../hooks/user/useGetLoggedInUser";
import { useUpdateMe } from "../../hooks/user/useUpdateMe";
import { useUpdatePassword } from "../../hooks/user/useUpdatePassword";
import { toast } from "sonner";
import { TOKEN_KEY } from "../../constants/token-key";
import GuestEmptyState from "../../ui/layout/GuestEmptyState";

// Must match the API's ChangePasswordValidator.
const MIN_NEW_PASSWORD_LENGTH = 8;

const SettingsForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: userData, isPending } = useGetLoggedInUser();
  const { mutateAsync: updateUser, isPending: isUpdating } = useUpdateMe();
  const { mutateAsync: updatePassword, isPending: isUpdatingPassword } = useUpdatePassword();

  // Active section state
  const [activeSection, setActiveSection] = useState("account");

  // Password form state
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // Track only changed fields
  const [changedFields, setChangedFields] = useState({});
  
  // Form state
  const [formData, setFormData] = useState({
    userName: "",
    displayName: "",
    userBio: "",
    facebookUrl: "",
    twitterUrl: "",
    discordUrl: "",
  });

  const [profilePhoto, setProfilePhoto] = useState(null);
  const [profileBanner, setProfileBanner] = useState(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState(null);
  const [profileBannerPreview, setProfileBannerPreview] = useState(null);

  // Focus states for showing validation hints
  const [focusedField, setFocusedField] = useState(null);

  // Validation rules
  const validationRules = {
    userName: { min: 4, max: 20, label: "اسم المستخدم" },
    displayName: { min: 3, max: 20, label: "الاسم المعروض" },
    userBio: { min: 0, max: 150, label: "نبذة عني" },
  };

  // Image validation
  const imageValidation = {
    maxSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: ["image/jpeg", "image/png", "image/webp"],
    allowedTypesLabel: "JPEG, PNG, WebP",
  };

  // Validation helper function
  const getFieldValidation = (field, value) => {
    const rules = validationRules[field];
    if (!rules) return { isValid: true };
    
    const length = value?.length || 0;
    const isValid = length >= rules.min && length <= rules.max;
    const isTooShort = length < rules.min;
    const isTooLong = length > rules.max;
    
    return { isValid, isTooShort, isTooLong, length, min: rules.min, max: rules.max };
  };

  // Image validation helper
  const validateImage = (file) => {
    if (!file) return { isValid: true };
    
    const isValidType = imageValidation.allowedTypes.includes(file.type);
    const isValidSize = file.size <= imageValidation.maxSize;
    
    return {
      isValid: isValidType && isValidSize,
      isValidType,
      isValidSize,
      fileSize: (file.size / (1024 * 1024)).toFixed(2),
      maxSize: 5,
    };
  };

  // Sidebar sections
  const sections = [
    { id: "account", label: "الحساب", icon: User },
    { id: "social", label: "وسائل التواصل", icon: LinkIcon },
    { id: "password", label: "كلمة المرور", icon: Lock },
    { id: "blocked", label: "المحظورون", icon: Ban },
  ];

  // Initialize form data when userData loads
  React.useEffect(() => {
    if (userData) {
      setFormData({
        userName: userData.userName || "",
        displayName: userData.displayName || "",
        userBio: userData.userBio || "",
        facebookUrl: userData.facebookUrl || "",
        twitterUrl: userData.twitterUrl || "",
        discordUrl: userData.discordUrl || "",
      });
      setProfilePhotoPreview(userData.profilePhoto);
      setProfileBannerPreview(userData.profileBanner);
    }
  }, [userData]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    
    // Track that this field has changed
    const originalValue = userData?.[field] || "";
    if (value !== originalValue) {
      setChangedFields((prev) => ({ ...prev, [field]: value }));
    } else {
      // Remove from changed fields if reverted to original
      setChangedFields((prev) => {
        const updated = { ...prev };
        delete updated[field];
        return updated;
      });
    }
  };

  const handleProfilePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const validation = validateImage(file);
      if (!validation.isValid) {
        if (!validation.isValidType) {
          toast.error(`الصيغة غير مدعومة. الصيغ المدعومة: ${imageValidation.allowedTypesLabel}`);
        } else if (!validation.isValidSize) {
          toast.error(`حجم الملف كبير جداً (${validation.fileSize}MB). الحد الأقصى: ${validation.maxSize}MB`);
        }
        e.target.value = "";
        return;
      }
      setProfilePhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePhotoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileBannerChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const validation = validateImage(file);
      if (!validation.isValid) {
        if (!validation.isValidType) {
          toast.error(`الصيغة غير مدعومة. الصيغ المدعومة: ${imageValidation.allowedTypesLabel}`);
        } else if (!validation.isValidSize) {
          toast.error(`حجم الملف كبير جداً (${validation.fileSize}MB). الحد الأقصى: ${validation.maxSize}MB`);
        }
        e.target.value = "";
        return;
      }
      setProfileBanner(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileBannerPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Check if anything changed
    if (Object.keys(changedFields).length === 0 && !profilePhoto && !profileBanner) {
      toast.info("لم يتم تغيير أي شيء");
      return;
    }

    // User names are public (@handle, profile links): never an email address.
    if (changedFields.userName?.includes("@")) {
      toast.error(t("auth.validation.usernameNoAt"));
      return;
    }

    // Validate changed fields
    for (const field of Object.keys(changedFields)) {
      const validation = getFieldValidation(field, changedFields[field]);
      if (!validation.isValid) {
        if (validation.isTooShort) {
          toast.error(`${validationRules[field]?.label || field}: الحد الأدنى ${validation.min} أحرف`);
        } else if (validation.isTooLong) {
          toast.error(`${validationRules[field]?.label || field}: الحد الأقصى ${validation.max} حرف`);
        }
        return;
      }
    }

    try {
      const formDataToSend = new FormData();

      // Only append changed text fields
      Object.keys(changedFields).forEach((key) => {
        formDataToSend.append(key, changedFields[key]);
      });

      // Append files if they exist
      if (profilePhoto) {
        formDataToSend.append("ProfilePhoto", profilePhoto);
      }
      if (profileBanner) {
        formDataToSend.append("ProfileBanner", profileBanner);
      }

      await updateUser(formDataToSend);
      toast.success("تم تحديث الملف الشخصي بنجاح");
      setChangedFields({});
      setProfilePhoto(null);
      setProfileBanner(null);
      
      // Navigate back to profile
      navigate(`/profile/${userData?.userName}`);
    } catch (error) {
      console.error(error);
      toast.error("حدث خطأ أثناء تحديث الملف الشخصي");
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();

    // Validation
    if (!passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword) {
      toast.error("الرجاء ملء جميع الحقول");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("كلمة المرور الجديدة غير متطابقة");
      return;
    }

    if (passwordData.newPassword.length < MIN_NEW_PASSWORD_LENGTH) {
      toast.error(t("auth.validation.newPasswordTooShort"));
      return;
    }

    try {
      await updatePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      
      toast.success("تم تغيير كلمة المرور بنجاح");
      
      // Clear form
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error) {
      console.error(error);
      toast.error(error.message || "حدث خطأ أثناء تغيير كلمة المرور");
    }
  };

  if (isPending) {
    return (
      <>
        <div className="min-h-screen bg-[#1C1C1C] flex justify-center items-center">
          <Loader2 className="h-12 w-12 animate-spin text-white" />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-[#1C1C1C]">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 px-6 py-4 border-b border-gray-800">
            <button aria-label="رجوع"
              onClick={() => navigate(`/profile/${userData?.userName}`)}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <ArrowRight className="w-6 h-6" />
            </button>
            <h1 className="text-2xl text-white noto-sans-arabic-bold">الإعدادات</h1>
          </div>

          <div className="flex flex-col md:flex-row">
            {/* Sidebar Navigation - Horizontal on mobile, vertical on desktop */}
            <aside className="w-full md:w-80 border-b md:border-b-0 md:border-l border-gray-800 md:min-h-screen bg-[#1C1C1C]">
              <nav className="py-2 md:py-4 flex md:flex-col overflow-x-auto">
                {sections.map((section) => {
                  const Icon = section.icon;
                  return (
                    <button
                      key={section.id}
                      onClick={() => setActiveSection(section.id)}
                      className={`flex items-center gap-2 md:gap-4 px-4 md:px-6 py-3 md:py-4 text-right transition-colors whitespace-nowrap md:w-full ${
                        activeSection === section.id
                          ? "bg-[#2C2C2C] text-white md:border-l-4 border-b-2 md:border-b-0 border-[#4A9EFF]"
                          : "text-gray-400 hover:bg-[#2C2C2C] hover:text-white"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="noto-sans-arabic-bold text-sm md:text-lg">{section.label}</span>
                    </button>
                  );
                })}
                {/* Its own page (also for people who aren't signed in; Google Play lists it). */}
                <Link
                  to="/delete-account"
                  className="flex items-center gap-2 md:gap-4 px-4 md:px-6 py-3 md:py-4 text-start transition-colors whitespace-nowrap md:w-full text-red-400 hover:bg-[#2C2C2C] hover:text-red-300"
                >
                  <Trash2 className="w-5 h-5" aria-hidden="true" />
                  <span className="noto-sans-arabic-bold text-sm md:text-lg">حذف الحساب</span>
                </Link>
              </nav>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 px-4 md:px-8 py-6 bg-[#1C1C1C]">
              <div className="max-w-3xl">
                {/* Account Section */}
                {activeSection === "account" && (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Section Header */}
                    <div className="mb-6">
                      <h2 className="text-2xl text-white noto-sans-arabic-bold mb-2">حسابك</h2>
                      <p className="text-gray-400 noto-sans-arabic-medium">قم بإدارة معلومات حسابك وصورك الشخصية</p>
                    </div>

                    {/* Profile Banner */}
                    <div className="space-y-3">
                      <label className="block text-white noto-sans-arabic-bold text-lg">صورة الغلاف</label>
                      <div className="relative">
                        <div
                          className="w-full h-48 bg-[#2C2C2C] rounded-xl bg-cover bg-center relative overflow-hidden border border-gray-700"
                          style={{
                            backgroundImage: profileBannerPreview ? `url(${profileBannerPreview})` : "none",
                          }}
                        >
                          {!profileBannerPreview && (
                            <div className="absolute inset-0 flex items-center justify-center text-gray-500">
                              <Camera className="w-12 h-12" />
                            </div>
                          )}
                        </div>
                        <label
                          htmlFor="banner-upload"
                          className="absolute bottom-4 right-4 bg-[#4A9EFF] hover:bg-[#3A8EEF] text-white px-4 py-2 rounded-lg cursor-pointer transition-colors noto-sans-arabic-bold flex items-center gap-2"
                        >
                          <Camera className="w-4 h-4" />
                          {profileBannerPreview ? "تغيير الغلاف" : "رفع غلاف"}
                        </label>
                        <input
                          id="banner-upload"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleProfileBannerChange}
                          className="hidden"
                        />
                      </div>
                      <p className="text-sm text-gray-400 noto-sans-arabic-medium">
                        الصيغ المدعومة: {imageValidation.allowedTypesLabel} • الحد الأقصى: 5MB
                      </p>
                    </div>

                    {/* Profile Photo */}
                    <div className="space-y-3">
                      <label className="block text-white noto-sans-arabic-bold text-lg">الصورة الشخصية</label>
                      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                        <div className="relative">
                          <div
                            className="w-32 h-32 rounded-full bg-[#2C2C2C] bg-cover bg-center overflow-hidden border-2 border-gray-700"
                            style={{
                              backgroundImage: profilePhotoPreview ? `url(${profilePhotoPreview})` : "none",
                            }}
                          >
                            {!profilePhotoPreview && (
                              <div className="w-full h-full flex items-center justify-center text-gray-500">
                                <Camera className="w-8 h-8" />
                              </div>
                            )}
                          </div>
                          <label
                            htmlFor="photo-upload"
                            className="absolute bottom-0 right-0 bg-[#4A9EFF] hover:bg-[#3A8EEF] text-white p-2 rounded-full cursor-pointer transition-colors"
                          >
                            <Camera className="w-4 h-4" />
                          </label>
                          <input
                            id="photo-upload"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleProfilePhotoChange}
                            className="hidden"
                          />
                        </div>
                        <div className="text-gray-400 noto-sans-arabic-medium text-center sm:text-right">
                          <p className="text-sm sm:text-base">حجم الصورة الموصى به: 400×400 بكسل</p>
                          <p className="text-xs sm:text-sm">الصيغ المدعومة: {imageValidation.allowedTypesLabel} • الحد الأقصى: 5MB</p>
                        </div>
                      </div>
                    </div>

                    {/* Username */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">اسم المستخدم</label>
                      <input
                        type="text"
                        value={formData.userName}
                        onChange={(e) => handleInputChange("userName", e.target.value)}
                        onFocus={() => setFocusedField("userName")}
                        onBlur={() => setFocusedField(null)}
                        className={`w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border ${
                          focusedField === "userName" && !getFieldValidation("userName", formData.userName).isValid
                            ? "border-red-500"
                            : "border-gray-700"
                        }`}
                        dir="ltr"
                      />
                      {focusedField === "userName" && (
                        <div className="flex items-center justify-between text-sm">
                          <p className={`noto-sans-arabic-medium ${
                            getFieldValidation("userName", formData.userName).isValid
                              ? "text-gray-400"
                              : getFieldValidation("userName", formData.userName).isTooShort
                                ? "text-yellow-500"
                                : "text-red-500"
                          }`}>
                            {getFieldValidation("userName", formData.userName).isTooShort
                              ? `الحد الأدنى ${validationRules.userName.min} أحرف`
                              : getFieldValidation("userName", formData.userName).isTooLong
                                ? `الحد الأقصى ${validationRules.userName.max} حرف`
                                : `${validationRules.userName.min}-${validationRules.userName.max} حرف`
                            }
                          </p>
                          <span className={`${
                            getFieldValidation("userName", formData.userName).isValid
                              ? "text-gray-400"
                              : getFieldValidation("userName", formData.userName).isTooLong
                                ? "text-red-500"
                                : "text-yellow-500"
                          }`}>
                            {formData.userName?.length || 0}/{validationRules.userName.max}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Display Name */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">الاسم المعروض</label>
                      <input
                        type="text"
                        value={formData.displayName}
                        onChange={(e) => handleInputChange("displayName", e.target.value)}
                        onFocus={() => setFocusedField("displayName")}
                        onBlur={() => setFocusedField(null)}
                        className={`w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border ${
                          focusedField === "displayName" && !getFieldValidation("displayName", formData.displayName).isValid
                            ? "border-red-500"
                            : "border-gray-700"
                        }`}
                      />
                      {focusedField === "displayName" && (
                        <div className="flex items-center justify-between text-sm">
                          <p className={`noto-sans-arabic-medium ${
                            getFieldValidation("displayName", formData.displayName).isValid
                              ? "text-gray-400"
                              : getFieldValidation("displayName", formData.displayName).isTooShort
                                ? "text-yellow-500"
                                : "text-red-500"
                          }`}>
                            {getFieldValidation("displayName", formData.displayName).isTooShort
                              ? `الحد الأدنى ${validationRules.displayName.min} أحرف`
                              : getFieldValidation("displayName", formData.displayName).isTooLong
                                ? `الحد الأقصى ${validationRules.displayName.max} حرف`
                                : `${validationRules.displayName.min}-${validationRules.displayName.max} حرف`
                            }
                          </p>
                          <span className={`${
                            getFieldValidation("displayName", formData.displayName).isValid
                              ? "text-gray-400"
                              : getFieldValidation("displayName", formData.displayName).isTooLong
                                ? "text-red-500"
                                : "text-yellow-500"
                          }`}>
                            {formData.displayName?.length || 0}/{validationRules.displayName.max}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Bio */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">نبذة عني</label>
                      <textarea
                        value={formData.userBio}
                        onChange={(e) => handleInputChange("userBio", e.target.value)}
                        onFocus={() => setFocusedField("userBio")}
                        onBlur={() => setFocusedField(null)}
                        rows={4}
                        className={`w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] resize-none border ${
                          focusedField === "userBio" && getFieldValidation("userBio", formData.userBio).isTooLong
                            ? "border-red-500"
                            : "border-gray-700"
                        }`}
                        placeholder="أخبرنا عن نفسك..."
                      />
                      {focusedField === "userBio" && (
                        <div className="flex items-center justify-between text-sm">
                          <p className={`noto-sans-arabic-medium ${
                            getFieldValidation("userBio", formData.userBio).isTooLong
                              ? "text-red-500"
                              : "text-gray-400"
                          }`}>
                            {getFieldValidation("userBio", formData.userBio).isTooLong
                              ? `تجاوزت الحد الأقصى (${validationRules.userBio.max} حرف)`
                              : `الحد الأقصى ${validationRules.userBio.max} حرف`
                            }
                          </p>
                          <span className={`${
                            getFieldValidation("userBio", formData.userBio).isTooLong
                              ? "text-red-500"
                              : formData.userBio?.length > validationRules.userBio.max * 0.8
                                ? "text-yellow-500"
                                : "text-gray-400"
                          }`}>
                            {formData.userBio?.length || 0}/{validationRules.userBio.max}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Submit Buttons */}
                    <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 sm:justify-end pt-6 border-t border-gray-800">
                      <button
                        type="button"
                        onClick={() => navigate(`/profile/${userData?.userName}`)}
                        className="px-6 py-3 bg-[#2C2C2C] text-white rounded-lg noto-sans-arabic-bold hover:bg-[#3C3C3C] transition-colors border border-gray-700 w-full sm:w-auto"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={isUpdating || (Object.keys(changedFields).length === 0 && !profilePhoto && !profileBanner)}
                        className="px-6 py-3 bg-[#4A9EFF] text-white rounded-lg noto-sans-arabic-bold hover:bg-[#3A8EEF] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 w-full sm:w-auto"
                      >
                        {isUpdating ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            جاري الحفظ...
                          </>
                        ) : (
                          <>
                            <Save className="w-5 h-5" />
                            حفظ التغييرات
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* Social Media Section */}
                {activeSection === "social" && (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Section Header */}
                    <div className="mb-6">
                      <h2 className="text-2xl text-white noto-sans-arabic-bold mb-2">وسائل التواصل الاجتماعي</h2>
                      <p className="text-gray-400 noto-sans-arabic-medium">اربط حساباتك على وسائل التواصل الاجتماعي</p>
                    </div>

                    {/* Facebook */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">Facebook</label>
                      <input
                        type="url"
                        value={formData.facebookUrl}
                        onChange={(e) => handleInputChange("facebookUrl", e.target.value)}
                        className="w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border border-gray-700"
                        placeholder="https://facebook.com/username"
                        dir="ltr"
                      />
                    </div>

                    {/* Twitter */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">Twitter / X</label>
                      <input
                        type="url"
                        value={formData.twitterUrl}
                        onChange={(e) => handleInputChange("twitterUrl", e.target.value)}
                        className="w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border border-gray-700"
                        placeholder="https://twitter.com/username"
                        dir="ltr"
                      />
                    </div>

                    {/* Discord */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">Discord</label>
                      <input
                        type="text"
                        value={formData.discordUrl}
                        onChange={(e) => handleInputChange("discordUrl", e.target.value)}
                        className="w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border border-gray-700"
                        placeholder="username#1234"
                        dir="ltr"
                      />
                    </div>

                    {/* Submit Buttons */}
                    <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 sm:justify-end pt-6 border-t border-gray-800">
                      <button
                        type="button"
                        onClick={() => navigate(`/profile/${userData?.userName}`)}
                        className="px-6 py-3 bg-[#2C2C2C] text-white rounded-lg noto-sans-arabic-bold hover:bg-[#3C3C3C] transition-colors border border-gray-700 w-full sm:w-auto"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={isUpdating || (Object.keys(changedFields).length === 0 && !profilePhoto && !profileBanner)}
                        className="px-6 py-3 bg-[#4A9EFF] text-white rounded-lg noto-sans-arabic-bold hover:bg-[#3A8EEF] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 w-full sm:w-auto"
                      >
                        {isUpdating ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            جاري الحفظ...
                          </>
                        ) : (
                          <>
                            <Save className="w-5 h-5" />
                            حفظ التغييرات
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* Password Section */}
                {activeSection === "password" && (
                  <form onSubmit={handlePasswordChange} className="space-y-6">
                    {/* Section Header */}
                    <div className="mb-6">
                      <h2 className="text-2xl text-white noto-sans-arabic-bold mb-2">تغيير كلمة المرور</h2>
                      <p className="text-gray-400 noto-sans-arabic-medium">قم بتحديث كلمة المرور الخاصة بك</p>
                    </div>

                    {/* Current Password */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">كلمة المرور الحالية</label>
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={passwordData.currentPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                        className="w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border border-gray-700"
                        placeholder="أدخل كلمة المرور الحالية"
                      />
                    </div>

                    {/* New Password */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">كلمة المرور الجديدة</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                        className="w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border border-gray-700"
                        placeholder="أدخل كلمة المرور الجديدة"
                      />
                      <p className="text-sm text-gray-400 noto-sans-arabic-medium">{t("auth.validation.newPasswordTooShort")}</p>
                    </div>

                    {/* Confirm New Password */}
                    <div className="space-y-2">
                      <label className="block text-white noto-sans-arabic-bold text-lg">تأكيد كلمة المرور الجديدة</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                        className="w-full bg-[#2C2C2C] text-white rounded-lg px-4 py-3 noto-sans-arabic-medium focus:outline-none focus:ring-2 focus:ring-[#4A9EFF] border border-gray-700"
                        placeholder="أعد إدخال كلمة المرور الجديدة"
                      />
                    </div>

                    {/* Submit Buttons */}
                    <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 sm:justify-end pt-6 border-t border-gray-800">
                      <button
                        type="button"
                        onClick={() => {
                          setPasswordData({
                            currentPassword: "",
                            newPassword: "",
                            confirmPassword: "",
                          });
                        }}
                        className="px-6 py-3 bg-[#2C2C2C] text-white rounded-lg noto-sans-arabic-bold hover:bg-[#3C3C3C] transition-colors border border-gray-700 w-full sm:w-auto"
                      >
                        إعادة تعيين
                      </button>
                      <button
                        type="submit"
                        disabled={isUpdatingPassword || !passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword}
                        className="px-6 py-3 bg-[#4A9EFF] text-white rounded-lg noto-sans-arabic-bold hover:bg-[#3A8EEF] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 w-full sm:w-auto"
                      >
                        {isUpdatingPassword ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            جاري التحديث...
                          </>
                        ) : (
                          <>
                            <Lock className="w-5 h-5" />
                            تغيير كلمة المرور
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* Blocked Users Section */}
                {activeSection === "blocked" && <BlockedUsers />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

// A guest has nothing to set: the sign-in state, instead of a spinner that never ends (the member query never runs
// without a token).
const SettingsPage = () => {
  const { t } = useTranslation();
  if (Cookies.get(TOKEN_KEY)) return <SettingsForm />;
  return (
    <GuestEmptyState
      path="/settings"
      icon={Settings}
      title={t("ui.shell.account.settings")}
      message={t("ui.shell.guest.settings.message")}
      description={t("ui.shell.guest.settings.description")}
    />
  );
};

export default SettingsPage;
