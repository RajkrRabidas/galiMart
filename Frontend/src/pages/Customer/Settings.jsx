import { useNavigate } from "react-router-dom";
import {
  FileText,
  Globe,
  Info,
  LockKeyhole,
  Moon,
  Shield,
  Sun,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import { useTheme } from "../../context/ThemeContext";

const Settings = () => {
  const navigate = useNavigate();
  const { darkMode, toggleTheme } = useTheme();
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EFFFF6] via-[#FFFDF8] to-[#F3F6F8] text-[#26352A] dark:text-slate-100">
      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.24, ease: "easeOut" }}
        className="mx-auto max-w-xl px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-7 sm:px-6 sm:pt-10"
      >
        <h1 className="mb-6 text-[32px] font-black leading-tight tracking-tight text-[#173B25] dark:text-slate-100 sm:text-4xl">
          Settings
        </h1>

        <section
          aria-label="App settings"
          className="overflow-hidden rounded-[26px] border border-[#EAE4D8] bg-[#ECE4D5] p-2 shadow-[0_12px_28px_rgba(38,53,42,0.09)] dark:border-slate-700 dark:bg-slate-800 sm:rounded-[30px] sm:p-3"
        >
          <button
            type="button"
            role="switch"
            aria-checked={darkMode}
            aria-label="Dark mode"
            onClick={() => {
              toggleTheme();
              toast.success(darkMode ? "Light Mode Enabled" : "Dark Mode Enabled");
            }}
            className="flex min-h-[64px] w-full items-center justify-between gap-4 rounded-2xl px-3 text-left transition-colors hover:bg-[#F8F7F2] active:bg-[#F1EEE5] focus-visible:outline-2 focus-visible:outline-[#009B70] motion-reduce:transition-none dark:hover:bg-slate-700 dark:active:bg-slate-700 sm:px-4"
          >
            <span className="flex min-w-0 items-center gap-4">
              {darkMode ? (
                <Moon size={21} strokeWidth={1.9} className="shrink-0 text-[#173B25] dark:text-emerald-300" aria-hidden="true" />
              ) : (
                <Sun size={21} strokeWidth={1.9} className="shrink-0 text-[#173B25] dark:text-emerald-300" aria-hidden="true" />
              )}
              <span className="text-sm font-medium text-[#26352A] dark:text-slate-100">
                {darkMode ? "Dark Mode" : "Light Mode"}
              </span>
            </span>

            <span
              aria-hidden="true"
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${
                darkMode ? "bg-[#009B70]" : "bg-[#CBD5E1]"
              }`}
            >
              <motion.span
                animate={{ x: darkMode ? 22 : 2 }}
                transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 32 }}
                className="absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm"
              />
            </span>
          </button>

          <SettingsRow
            icon={Globe}
            label="Language"
            trailing="English"
            onClick={() => toast("Language feature coming soon")}
          />
          <SettingsRow
            icon={LockKeyhole}
            label="Change Password"
            onClick={() => toast("Change Password coming soon")}
          />
          <SettingsRow
            icon={Shield}
            label="Privacy Policy"
            onClick={() => navigate("/privacy")}
          />
          <SettingsRow
            icon={FileText}
            label="Terms & Conditions"
            onClick={() => toast("Terms & Conditions")}
          />
          <SettingsRow
            icon={Info}
            label="About App"
            onClick={() => toast("GaliMart v1.0.0")}
            last
          />
        </section>
      </motion.main>

      <BottomNavbar />
    </div>
  );
};

const SettingsRow = ({ icon: Icon, label, onClick, trailing, last = false }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[64px] w-full items-center justify-between gap-4 rounded-2xl px-3 text-left transition-colors hover:bg-[#F8F7F2] active:bg-[#F1EEE5] focus-visible:outline-2 focus-visible:outline-[#009B70] motion-reduce:transition-none dark:hover:bg-slate-700 dark:active:bg-slate-700 sm:px-4 ${
      last ? "" : "border-b border-[#F0ECE3] dark:border-slate-700"
    }`}
  >
    <span className="flex min-w-0 items-center gap-4">
      <Icon
        size={21}
        strokeWidth={1.9}
        className="shrink-0 text-[#173B25] dark:text-emerald-300"
        aria-hidden="true"
      />
      <span className="truncate text-sm font-medium text-[#26352A] dark:text-slate-100">
        {label}
      </span>
    </span>
    {trailing && (
      <span className="shrink-0 text-sm text-[#26352A] dark:text-slate-300">
        {trailing}
      </span>
    )}
  </button>
);

export default Settings;
