import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LoginForm from "../../components/auth/LoginForm";
import GoogleAuthButton from "../../components/auth/GoogleAuthButton";

export default function LoginPage() {
  const { t } = useTranslation();

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: "#2C2C2C" }}
    >
      <div className="w-full max-w-md">
        {/* Main Card */}
        <div
          className="rounded-3xl shadow-2xl p-8 border border-gray-700/50 backdrop-blur-sm relative overflow-hidden"
          style={{ backgroundColor: "#3C3C3C" }}
        >
          {/* Top Accent Line */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#4A9EFF] via-[#6BB4FF] to-[#4A9EFF]" />

          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-[32px] noto-sans-arabic-extrabold text-white mb-2">
              {t("auth.login.title")}
            </h1>
            <p className="text-gray-400 text-[15px]">{t("auth.login.subtitle")}</p>
          </div>

          {/* Form */}
          <LoginForm />

          {/* Divider */}
          <div className="mt-8 mb-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-600/50" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span
                  className="px-4 text-gray-400 noto-sans-arabic-medium"
                  style={{ backgroundColor: "#3C3C3C" }}
                >
                  {t("auth.login.orContinueWith")}
                </span>
              </div>
            </div>
          </div>

          {/* Social Login */}
          <div className="mb-6">
            <GoogleAuthButton />
          </div>

          {/* Sign Up Link */}
          <div className="text-center pt-6 border-t border-gray-700/50">
            <p className="text-[15px] text-gray-400 noto-sans-arabic-medium">
              {t("auth.login.noAccount")}{" "}
              <Link
                to="/register"
                className="text-[#4A9EFF] hover:text-[#6BB4FF] transition-colors noto-sans-arabic-extrabold"
              >
                {t("auth.login.signUp")}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
