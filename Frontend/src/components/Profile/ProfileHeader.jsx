import { ArrowLeft, Camera, MoreHorizontal, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";

const getInitials = (name) => {
  const initials = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return initials || "G";
};

const ProfileHeader = ({ user, profile, onEdit }) => {
  const navigate = useNavigate();
  const displayName = user?.fullName ?? profile?.fullName ?? "";
  const phone = user?.phone || user?.mobile || profile?.phoneNumber;
  const email = user?.email ?? profile?.email;
  const phoneLabel = phone
    ? (String(phone).startsWith("+") ? phone : `+91 ${phone}`)
    : "";

  return (
    <header className="space-y-4">
      <div className="grid grid-cols-[44px_1fr_44px] items-center">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="grid h-10 w-10 place-items-center rounded-full text-[#26352A] transition hover:bg-[#F0ECE3] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#009B70] motion-reduce:transition-none"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h1 className="text-center text-base font-bold text-[#26352A]">Profile</h1>
        <button
          type="button"
          onClick={() => navigate("/settings")}
          aria-label="Open settings"
          className="grid h-10 w-10 place-items-center rounded-full text-[#26352A] transition hover:bg-[#F0ECE3] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#009B70] motion-reduce:transition-none"
        >
          <MoreHorizontal size={21} aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-[22px] border border-[#EAE4D8] bg-white p-3 shadow-[0_5px_18px_rgba(38,53,42,0.045)] sm:gap-3.5 sm:p-3.5">
        <div className="relative shrink-0">
          <div
            aria-label={displayName ? `${displayName} profile initials` : "Profile initials"}
            className="grid h-12 w-12 place-items-center rounded-full bg-[#EAF4EA] text-base font-black tracking-wide text-[#173B25] sm:h-14 sm:w-14 sm:text-lg"
          >
            {getInitials(displayName)}
          </div>
          <button
            type="button"
            disabled
            title="Profile photo upload is not available"
            aria-label="Profile photo upload is not available"
            className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 cursor-not-allowed place-items-center rounded-full border border-white bg-[#FFF9ED] text-[#007F5B] shadow-sm"
          >
            <Camera size={11} aria-hidden="true" />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#26352A]">
            {displayName || "Your profile"}
          </p>
          {email && <p className="mt-0.5 truncate text-[11px] text-[#778276]">{email}</p>}
          {phoneLabel && <p className={`${email ? "mt-0.5" : "mt-1"} truncate text-[10px] text-[#778276]`}>{phoneLabel}</p>}
          {!email && !phoneLabel && <p className="mt-0.5 text-[11px] text-[#778276]">Complete your account details</p>}
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#EAE4D8] px-3 text-xs font-semibold text-[#26352A] transition hover:bg-[#F8F5EE] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#009B70] motion-reduce:transition-none sm:px-3.5 sm:text-sm"
        >
          <Pencil size={13} aria-hidden="true" />
          Edit
        </button>
      </div>
    </header>
  );
};

export default ProfileHeader;
