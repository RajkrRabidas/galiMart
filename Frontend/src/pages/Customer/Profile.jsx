import { useEffect, useState } from "react";
import {
  LoaderCircle,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";
import api from "../../api/axios";
import BottomNavbar from "../../components/BottomNavbar/BottomNavbar";
import ProfileHeader from "../../components/Profile/ProfileHeader";
import ProfileMenu from "../../components/Profile/ProfileMenu";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";

const getInitialForm = (user, profile) => ({
  fullName: user?.fullName ?? profile?.fullName ?? "",
  email: user?.email ?? profile?.email ?? "",
});

const Profile = () => {
  const { user, profile, authLoading, fetchProfile, completeProfile } = useAuth();
  const { notifications } = useNotifications();
  const reduceMotion = useReducedMotion();
  const [profileLoading, setProfileLoading] = useState(true);
  const [addressCount, setAddressCount] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [form, setForm] = useState(() => getInitialForm(user, profile));
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        await fetchProfile();
      } catch (error) {
        if (active) {
          toast.error(error.response?.data?.message || "Unable to load your profile.");
        }
      } finally {
        if (active) setProfileLoading(false);
      }
    };

    loadProfile();
    api.get("/addresses")
      .then(({ data }) => {
        if (active) setAddressCount(Array.isArray(data.addresses) ? data.addresses.length : 0);
      })
      .catch((error) => {
        if (!active) return;
        setAddressCount(null);
        toast.error(error.response?.data?.message || "Unable to load your saved address count.");
      });

    return () => {
      active = false;
    };
  }, [fetchProfile]);

  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const openEdit = () => {
    setForm(getInitialForm(user, profile));
    setFormError("");
    setIsEditOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.fullName.trim()) {
      setFormError("Please enter your name.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    try {
      const response = await completeProfile({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
      });
      toast.success(response.message || "Profile updated successfully.");
      setIsEditOpen(false);
    } catch (error) {
      const message = error.response?.data?.message || "Unable to update your profile. Please try again.";
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const isLoading = authLoading || profileLoading;

  return (
    <div className="min-h-screen bg-[#FFF9ED] text-[#26352A]">
      <motion.main
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.28, ease: "easeOut" }}
        className="mx-auto max-w-3xl px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-8"
      >
        {isLoading ? (
          <div className="flex min-h-56 items-center justify-center rounded-[28px] border border-[#EAE4D8] bg-white shadow-sm" role="status">
            <LoaderCircle className="animate-spin text-[#009B70]" size={28} />
            <span className="ml-3 text-sm font-medium text-[#778276]">Loading your profile…</span>
          </div>
        ) : (
          <div className="space-y-5 sm:space-y-6">
            <ProfileHeader user={user} profile={profile} onEdit={openEdit} />
            <ProfileMenu addressCount={addressCount} unreadCount={unreadCount} />
          </div>
        )}
      </motion.main>

      <BottomNavbar />

      {isEditOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#102317]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-heading"
            className="w-full max-w-lg rounded-t-[28px] border border-[#EAE4D8] bg-[#FFFDF8] p-5 shadow-2xl sm:rounded-[28px] sm:p-7"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#778276]">Your details</p>
                <h2 id="edit-profile-heading" className="mt-1 text-xl font-black text-[#173B25]">Edit profile</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                aria-label="Close edit profile"
                className="grid h-10 w-10 place-items-center rounded-full text-[#778276] transition hover:bg-[#F0ECE3] hover:text-[#26352A] focus-visible:outline-2 focus-visible:outline-[#009B70]"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#26352A]">Full name</span>
                <input
                  autoFocus
                  autoComplete="name"
                  maxLength={100}
                  value={form.fullName}
                  onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
                  className="min-h-12 w-full rounded-xl border border-[#EAE4D8] bg-white px-4 text-base outline-none transition focus:border-[#009B70] focus:ring-4 focus:ring-[#009B70]/10"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-[#26352A]">Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  className="min-h-12 w-full rounded-xl border border-[#EAE4D8] bg-white px-4 text-base outline-none transition focus:border-[#009B70] focus:ring-4 focus:ring-[#009B70]/10"
                  placeholder="you@example.com"
                />
              </label>

              {formError && <p className="text-sm font-medium text-[#B42318]" role="alert">{formError}</p>}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="min-h-12 rounded-xl border border-[#EAE4D8] px-5 text-sm font-bold text-[#59665B] transition hover:bg-[#F8F5EE] focus-visible:outline-2 focus-visible:outline-[#009B70]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#009B70] px-6 text-sm font-bold text-white transition hover:bg-[#007F5B] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007F5B] disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none"
                >
                  {isSaving && <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />}
                  {isSaving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default Profile;
