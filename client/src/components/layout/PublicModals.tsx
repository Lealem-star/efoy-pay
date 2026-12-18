import {
  CheckCircle2,
  Headphones,
  FileText,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { siteConfig } from "../../config/site";
import { useLanguage } from "../../i18n/LanguageProvider";
import { AppStoreBadges } from "../ui/AppStoreBadges";
import { Button } from "../ui/Button";

export type PublicModalKind =
  | null
  | "becomeMerchant"
  | "contact"
  | "terms"
  | "privacy"
  | "refund";

interface PublicModalsProps {
  modal: PublicModalKind;
  onClose: () => void;
}

export function PublicModals({ modal, onClose }: PublicModalsProps) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [topic, setTopic] = useState("onboarding");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!modal) return null;

  const resetAndClose = () => {
    setFormError(null);
    setSubmitted(false);
    onClose();
  };

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) {
      setFormError(t.dialogs.validationRequired);
      return;
    }
    setFormError(null);
    if (siteConfig.supportEmail) {
      const subject = encodeURIComponent(`[Efoy Pay] ${topic} - ${name.trim()}`);
      const body = encodeURIComponent(
        `Name: ${name.trim()}\nContact: ${contact.trim()}\n\n${message.trim()}`
      );
      window.location.href = `mailto:${siteConfig.supportEmail}?subject=${subject}&body=${body}`;
    }
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101D2C]/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={resetAndClose}
          aria-label={t.dialogs.close}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#17202A]"
        >
          <X className="h-5 w-5" />
        </button>

        {modal === "becomeMerchant" && (
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/efoy-logo.png"
                alt="Efoy Pay"
                className="h-11 w-11 rounded-xl object-cover shadow-xs"
              />
              <div>
                <h3 className="text-lg font-bold text-[#101D2C]">
                  {t.dialogs.merchantLoginTitle}
                </h3>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  {t.dialogs.downloadAppTitle}
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              {t.dialogs.merchantLoginBody}
            </p>

            <div className="mt-5 rounded-xl border border-[#E2E8F0] bg-[#F5F7FA] p-4">
              <AppStoreBadges
                appearance="dark"
                showStatusBadge
                comingSoonLabel={t.dialogs.storeComingSoon}
                className="justify-center sm:justify-start"
              />
            </div>

            <p className="mt-3.5 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] p-3.5 text-xs leading-relaxed text-[#17202A]">
              {t.dialogs.merchantLoginNote}
            </p>
            <div className="mt-5 flex justify-end">
              <Button variant="primary" size="sm" onClick={resetAndClose}>
                {t.dialogs.close}
              </Button>
            </div>
          </div>
        )}

        {modal === "contact" && (
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#101D2C] text-[#F2A900]">
              <Headphones className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#101D2C]">
              {t.dialogs.contactTitle}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
              {t.dialogs.contactBody}
            </p>

            {(siteConfig.supportEmail || siteConfig.supportPhone) && (
              <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-3.5 py-2.5 text-xs text-[#17202A]">
                {siteConfig.supportEmail && (
                  <p>
                    Email: <strong>{siteConfig.supportEmail}</strong>
                  </p>
                )}
                {siteConfig.supportPhone && (
                  <p>
                    Phone: <strong>{siteConfig.supportPhone}</strong>
                  </p>
                )}
              </div>
            )}

            {submitted ? (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {t.dialogs.sentTitle}
                </div>
                <p className="mt-1.5 leading-relaxed">{t.dialogs.sentBody}</p>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="mt-4 space-y-3 text-xs">
                {formError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 font-medium text-rose-700">
                    {formError}
                  </p>
                )}
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {t.dialogs.nameLabel}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-[#17202A]">
                      {t.dialogs.phoneLabel}
                    </label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#17202A]">
                      {t.dialogs.topicLabel}
                    </label>
                    <select
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                    >
                      <option value="onboarding">{t.nav.becomeMerchant}</option>
                      <option value="payment-issue">{t.footer.reportIssue}</option>
                      <option value="general">{t.footer.contact}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#17202A]">
                    {t.dialogs.messageLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm outline-none focus:border-[#101D2C]"
                  />
                </div>
                <Button type="submit" variant="primary" size="md" className="w-full">
                  {t.dialogs.sendBtn}
                </Button>
              </form>
            )}
          </div>
        )}

        {(modal === "terms" || modal === "privacy" || modal === "refund") && (
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#101D2C] text-[#F2A900]">
              <FileText className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#101D2C]">
              {t.dialogs.legalTitles[modal]}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              {t.dialogs.legalNotice}
            </p>
            <div className="mt-6 flex justify-end">
              <Button variant="secondary" size="sm" onClick={resetAndClose}>
                {t.dialogs.close}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
