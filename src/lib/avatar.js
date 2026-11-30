// Profile pictures in Supabase Storage (bucket "avatars", see supabase/schema.sql).
// Browser only. Each user's files live in avatars/<user id>/; profiles.avatar_url points at the
// current one. Every upload gets a new file name, so browsers never show a cached old picture.
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const BUCKET = "avatars";
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const AVATAR_ACCEPT = Object.keys(TYPES).join(",");

// Error message for a picture that can't be used, or undefined when it's fine.
export function validateAvatarFile(file) {
    if (!TYPES[file.type]) return "Choose a JPG, PNG or WebP image.";
    if (file.size === 0) return "This file is empty. Choose another image.";
    if (file.size > MAX_AVATAR_BYTES)
        return "The image is larger than 2 MB. Choose a smaller one.";
    return undefined;
}

// Deletes the user's stored pictures, except `keep` (a file path).
async function removeOld(userId, keep) {
    const storage = getSupabaseBrowserClient().storage.from(BUCKET);
    const { data: files } = await storage.list(userId);
    const old = (files ?? [])
        .map((file) => `${userId}/${file.name}`)
        .filter((path) => path !== keep);
    if (old.length) await storage.remove(old);
}

async function saveAvatarUrl(userId, avatarUrl) {
    const { error } = await getSupabaseBrowserClient()
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("id", userId);
    if (error) throw error;
}

// Uploads a new picture and makes it the user's avatar. Returns { avatarUrl } or { error }.
export async function uploadAvatar(userId, file) {
    const problem = validateAvatarFile(file);
    if (problem) return { error: problem };
    const storage = getSupabaseBrowserClient().storage.from(BUCKET);
    const path = `${userId}/avatar-${Date.now()}.${TYPES[file.type]}`;
    try {
        const { error: uploadError } = await storage.upload(path, file, {
            contentType: file.type,
            cacheControl: "31536000",
        });
        if (uploadError) throw uploadError;
        const avatarUrl = storage.getPublicUrl(path).data.publicUrl;
        await saveAvatarUrl(userId, avatarUrl);
        await removeOld(userId, path);
        return { avatarUrl };
    } catch (error) {
        console.error("Uploading profile picture failed", error);
        return {
            error: "We couldn't upload your picture. Check your connection and try again.",
        };
    }
}

// Removes the user's picture; they go back to showing initials.
export async function removeAvatar(userId) {
    try {
        await saveAvatarUrl(userId, "");
        await removeOld(userId);
        return {};
    } catch (error) {
        console.error("Removing profile picture failed", error);
        return { error: "We couldn't remove your picture. Try again." };
    }
}
