"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Loader2, Lock, Save } from "lucide-react";
import type { Pet, PetGender } from "@/src/types/database";
import { createClient } from "@/src/utils/supabase/client";
import { normalizePetSlug } from "@/src/lib/slug-utils";
import { uploadFileToDrive } from "@/src/lib/drive-upload-client";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import { CatFaceIcon } from "@/src/components/icons/CatIcons";

interface PetProfileFormProps {
  initialPet: Pet | null;
  currentUserId: string;
}

export function PetProfileForm({ initialPet, currentUserId }: PetProfileFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(initialPet?.name ?? "");
  const [nickname, setNickname] = useState(initialPet?.nickname ?? "");
  const [species, setSpecies] = useState(initialPet?.species ?? "Mèo");
  const [breed, setBreed] = useState(initialPet?.breed ?? "");
  const [furColor, setFurColor] = useState(initialPet?.fur_color ?? "");
  const [gender, setGender] = useState<PetGender>(initialPet?.gender ?? "unknown");
  const [birthDate, setBirthDate] = useState(initialPet?.birth_date ?? "");
  const [adoptedDate, setAdoptedDate] = useState(initialPet?.adopted_date ?? "");
  const [personalityText, setPersonalityText] = useState(
    initialPet?.personality?.join(", ") ?? ""
  );
  const [favoriteFoodsText, setFavoriteFoodsText] = useState(
    initialPet?.favorite_foods?.join(", ") ?? ""
  );
  const [bio, setBio] = useState(initialPet?.bio ?? "");
  const [avatarDriveId, setAvatarDriveId] = useState<string | null>(
    initialPet?.avatar_drive_id ?? null
  );

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setUploadPct(0);
    setMessage(null);

    try {
      const uploaded = await uploadFileToDrive(file, {
        subfolder: "Avatar",
        onProgress: setUploadPct,
      });
      setAvatarDriveId(uploaded.driveFileId);
      setMessage({ type: "ok", text: "Đã tải ảnh đại diện lên Google Drive! Nhớ bấm Lưu hồ sơ nhé." });
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi tải ảnh đại diện.",
      });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setMessage({ type: "err", text: "Vui lòng nhập tên bé thú cưng." });
      return;
    }

    setSaving(true);
    setMessage(null);

    const splitList = (text: string) =>
      text
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

    const payload = {
      name: name.trim(),
      nickname: nickname.trim() || null,
      species: species.trim() || "Mèo",
      breed: breed.trim() || null,
      fur_color: furColor.trim() || null,
      gender,
      birth_date: birthDate || null,
      adopted_date: adoptedDate || null,
      personality: splitList(personalityText),
      favorite_foods: splitList(favoriteFoodsText),
      bio: bio.trim() || null,
      avatar_drive_id: avatarDriveId,
      is_primary: true,
    };

    const supabase = createClient();

    const result = initialPet
      ? await supabase.from("pets").update(payload).eq("id", initialPet.id)
      : await supabase.from("pets").insert({
          ...payload,
          created_by_user_id: currentUserId,
          slug: `${normalizePetSlug(name)}-${Date.now().toString(36).slice(-4)}`,
        });

    if (result.error) {
      setMessage({ type: "err", text: `Không thể lưu hồ sơ: ${result.error.message}` });
      setSaving(false);
      return;
    }

    setSaving(false);
    setMessage({ type: "ok", text: "Đã lưu hồ sơ bé mèo thành công! 🐾" });
    router.refresh();
  }

  const canEdit =
    !initialPet || initialPet.created_by_user_id === currentUserId;

  if (!canEdit && initialPet) {
    return (
      <section className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-6 sm:p-7 shadow-xs flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF0E6] border border-[#F5D6C3] flex items-center justify-center shrink-0 text-[#B57B5A]">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#4A3B32]">
            Hồ sơ của {initialPet.name}
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A] mt-1 leading-relaxed">
            Hồ sơ thú cưng này do một tài khoản gia đình khác tạo nên chỉ tài khoản đó mới có quyền chỉnh sửa. Bạn vẫn có thể quản lý thông tin thành viên của riêng mình ở bên dưới.
          </p>
        </div>
      </section>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-6 sm:p-7 shadow-xs space-y-5"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#4A3B32]">
            {initialPet ? "Chỉnh sửa hồ sơ thú cưng" : "Tạo hồ sơ bé mèo đầu tiên"}
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A] mt-0.5">
            Thông tin này sẽ hiển thị nổi bật trên đầu trang Nhật ký cùng bộ đếm tự động.
          </p>
        </div>
      </div>

      {/* Avatar Upload */}
      <div className="flex items-center gap-4">
        <div className="w-24 h-24 rounded-3xl bg-[#FFE4EC] border-2 border-[#FFB5C2] overflow-hidden flex items-center justify-center shrink-0">
          {avatarDriveId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getDriveThumbnailUrl(avatarDriveId, 400)}
              alt="Ảnh đại diện"
              className="w-full h-full object-cover"
            />
          ) : (
            <CatFaceIcon className="w-14 h-14" />
          )}
        </div>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingAvatar}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FFE4EC] hover:bg-[#FFD1DC] text-sm font-bold text-[#4A3B32] transition-colors cursor-pointer disabled:opacity-60"
          >
            {uploadingAvatar ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang tải lên ({uploadPct}%)
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" />
                Chọn ảnh đại diện
              </>
            )}
          </button>
          <p className="text-xs text-[#9C8275] mt-1.5">
            Ảnh gốc được lưu vào thư mục <code>ChipJournal/Avatars</code> trên Google Drive.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Tên thú cưng *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Chip"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Biệt danh
          </label>
          <input
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Ví dụ: Hoàng Thượng, Bé Mỡ..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Loài
          </label>
          <input
            type="text"
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
            placeholder="Mèo"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Giống loài
          </label>
          <input
            type="text"
            value={breed}
            onChange={(e) => setBreed(e.target.value)}
            placeholder="Ví dụ: Anh lông ngắn (ALN), Mướp ta..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Màu lông
          </label>
          <input
            type="text"
            value={furColor}
            onChange={(e) => setFurColor(e.target.value)}
            placeholder="Ví dụ: Bicolor trắng xám, Vàng cam..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Giới tính
          </label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as PetGender)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          >
            <option value="male">Bé trai ♂️</option>
            <option value="female">Bé gái ♀️</option>
            <option value="unknown">Chưa rõ</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Ngày sinh (đếm ngược sinh nhật)
          </label>
          <input
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
            Ngày đón về nhà (đếm thời gian bên gia đình)
          </label>
          <input
            type="date"
            value={adoptedDate}
            onChange={(e) => setAdoptedDate(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
          Tính cách (cách nhau bằng dấu phẩy)
        </label>
        <input
          type="text"
          value={personalityText}
          onChange={(e) => setPersonalityText(e.target.value)}
          placeholder="Ví dụ: Quấn người, Ham ăn, Thích nằm bụng, Tò mò"
          className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
        />
      </div>

      <div>
        <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
          Món ăn yêu thích (cách nhau bằng dấu phẩy)
        </label>
        <input
          type="text"
          value={favoriteFoodsText}
          onChange={(e) => setFavoriteFoodsText(e.target.value)}
          placeholder="Ví dụ: Pate cá ngừ, Súp thưởng Ciao, Ức gà luộc"
          className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
        />
      </div>

      <div>
        <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1.5">
          Giới thiệu ngắn
        </label>
        <textarea
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Một vài câu dễ thương về bé mèo của gia đình..."
          className="w-full px-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
        />
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 ${
            message.type === "ok"
              ? "bg-[#E8FAF3] border border-[#A8E6CF] text-[#2D6A4F]"
              : "bg-[#FFF0F3] border border-[#FFB5C2] text-[#B53D56]"
          }`}
        >
          {message.type === "ok" && <Check className="w-4 h-4 shrink-0" />}
          {message.text}
        </div>
      )}

      <button
        type="submit"
        disabled={saving || uploadingAvatar}
        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#FFB5C2] hover:bg-[#FFA0B1] disabled:opacity-60 text-[#4A3B32] font-display font-extrabold text-sm shadow-xs transition-colors cursor-pointer"
      >
        {saving ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang lưu...
          </>
        ) : (
          <>
            <Save className="w-4 h-4" />
            Lưu hồ sơ thú cưng
          </>
        )}
      </button>
    </form>
  );
}
