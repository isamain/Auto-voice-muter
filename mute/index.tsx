import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType } from "@utils/types";
import { ChannelStore, PermissionsBits, PermissionStore, Toasts } from "@webpack/common";
import { findByPropsLazy } from "@webpack";

const Auth: { getToken: () => string } = findByPropsLazy("getToken");

export const settings = definePluginSettings({
    muteUserId: { type: OptionType.STRING, hidden: true, default: "" },
});

async function patchGuildMember(guildId: string, userId: string) {
    const token = Auth?.getToken?.();
    if (!token) return;
    try {
        await fetch(`/api/v9/guilds/${guildId}/members/${userId}`, {
            method: "PATCH",
            headers: { "Authorization": token, "Content-Type": "application/json" },
            body: JSON.stringify({ mute: true })
        });
        Toasts.show({ message: "Kullanıcı susturuldu", type: Toasts.Type.SUCCESS, id: Toasts.genId() });
    } catch {
        Toasts.show({ message: "Susturma işlemi başarısız", type: Toasts.Type.FAILURE, id: Toasts.genId() });
    }
}

export default definePlugin({
    name: "MuteUser",
    description: "Kullanıcıyı otomatik olarak susturur.",
    settings,
    flux: {
        VOICE_STATE_UPDATES({ voiceStates }: { voiceStates: any[] }) {
            for (const { userId, mute, channelId } of voiceStates) {
                if (settings.store.muteUserId === userId && mute === false) {
                    const channel = channelId ? ChannelStore.getChannel(channelId) : null;
                    const guildId = (channel as any)?.guild_id ?? (channel as any)?.guildId;
                    if (!guildId) continue;
                    if (!PermissionStore.can(PermissionsBits.MOVE_MEMBERS, channel)) continue;
                    void patchGuildMember(guildId, userId);
                }
            }
        }
    }
});