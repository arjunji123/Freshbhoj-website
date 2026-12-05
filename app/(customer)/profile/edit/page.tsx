"use client";

import { prepareImageForUpload } from "../../../../lib/imageUpload";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Camera, Loader2 } from "lucide-react";
import { useCustomerAuth } from "../../../../lib/CustomerAuthProvider";
import { profileApi } from "../../../../lib/accountApi";
import { Avatar, Card, Field, PageHeader, PrimaryBtn, errMsg, inputCls, useToast } from "../../_account/ui";

const MAX_BYTES = 5 * 1024 * 1024;

export default function EditProfilePage() {
  const { user, setUser, refreshUser } = useCustomerAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    let upload: File;
    try {
      upload = await prepareImageForUpload(file);
    } catch (err) {
      return setError(err instanceof Error ? err.message : "Could not read that photo.");
    }
    if (!/^image\/(jpeg|png|webp)$/.test(upload.type)) return setError("Please choose a JPG or PNG photo.");
    if (upload.size > MAX_BYTES) return setError("That photo is over 5 MB. Please choose a smaller one.");
    setPreview(URL.createObjectURL(upload));
    setUploading(true);
    try {
      const { profileImage } = await profileApi.updateImage(upload);
      if (user) setUser({ ...user, profileImage });
      toast.show("Photo updated");
    } catch (err) {
      setPreview(null);
      setError(errMsg(err, "Could not upload your photo. Try again."));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const n = fullName.trim();
    const m = email.trim();
    const nErr = n.length < 2 ? "Enter your full name." : null;
    const mErr = m && !/^\S+@\S+\.\S+$/.test(m) ? "Enter a valid email address." : null;
    setNameErr(nErr);
    setEmailErr(mErr);
    if (nErr || mErr) return;
    setSaving(true);
    try {
      const updated = await profileApi.save({ fullName: n, email: m || undefined });
      setUser(updated);
      void refreshUser();
      toast.show("Profile saved");
    } catch (err) {
      setError(errMsg(err, "Could not save your profile. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fb-rise max-w-2xl mx-auto">
      <PageHeader title="Edit profile" subtitle="Your name and photo show on your reviews and orders." back="/profile" />
      <Card className="p-6 lg:p-8">
        <div className="flex items-center gap-5 mb-8">
          <div className="relative">
            <span className="block rounded-full bg-[#12865F] overflow-hidden">
              <Avatar name={fullName || user?.fullName || null} image={preview ?? user?.profileImage ?? null} size={96} />
            </span>
            {uploading ? <span className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center text-white"><Loader2 className="animate-spin" /></span> : null}
          </div>
          <div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,.heic,.heif" className="sr-only" aria-label="Choose a profile photo" onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#EEFBF4] text-[#0C4A38] font-bold hover:bg-[#dff6ea] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
              <Camera size={17} /> {uploading ? "Uploading…" : "Change photo"}
            </button>
            <p className="text-xs text-slate-400 mt-2">JPG, PNG or iPhone (HEIC) photos, up to 5 MB.</p>
          </div>
        </div>

        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <Field id="pf-name" label="Full name" error={nameErr ?? undefined}>
            <input id="pf-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" maxLength={80} className={inputCls} placeholder="Your name" />
          </Field>
          <Field id="pf-email" label="Email (optional)" error={emailErr ?? undefined}>
            <input id="pf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className={inputCls} placeholder="you@example.com" />
          </Field>
          <Field id="pf-phone" label="Phone number" hint="Your number is your sign-in, so it can't be changed here.">
            <input id="pf-phone" value={user?.phone ?? ""} readOnly disabled className={`${inputCls} !bg-slate-50 text-slate-500`} />
          </Field>
          {error ? <p role="alert" className="text-sm font-semibold text-red-600">{error}</p> : null}
          <PrimaryBtn type="submit" disabled={saving} className="self-start">{saving ? "Saving…" : "Save changes"}</PrimaryBtn>
        </form>
      </Card>
      {toast.node}
    </div>
  );
}
