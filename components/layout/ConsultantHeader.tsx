"use client";

import { useQuery } from "@apollo/client";
import { MY_PROVIDER_PROFILE_QUERY } from "@/lib/consultant/provider-lifecycle-graphql";
import { NOTIFICATIONS_PREVIEW_QUERY } from "@/lib/consultant/notifications-graphql";
import { UNREAD_MESSAGES_PREVIEW_QUERY } from "@/lib/consultant/messages-graphql";
import { ConsultantTopBar } from "@/components/layout/ConsultantTopBar";

type ConsultantHeaderProps = Readonly<{
  onMenuClick: () => void;
}>;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getInitials(displayName: string | null | undefined) {
  if (!displayName) return "Dr";
  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDate() {
  return new Intl.DateTimeFormat("en-ZM", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date());
}

export function ConsultantHeader({ onMenuClick }: ConsultantHeaderProps) {
  const { data: profileData } = useQuery(MY_PROVIDER_PROFILE_QUERY, {
    fetchPolicy: "cache-first",
  });
  const { data: notificationData } = useQuery(NOTIFICATIONS_PREVIEW_QUERY, {
    variables: { limit: 1 },
    fetchPolicy: "cache-and-network",
  });
  const { data: messageData } = useQuery(UNREAD_MESSAGES_PREVIEW_QUERY, {
    variables: { limit: 1 },
    fetchPolicy: "cache-and-network",
  });

  const profile = profileData?.myProviderProfile;
  const displayName = profile?.displayName
    ? profile.displayName.split(" ").slice(0, 2).join(" ")
    : null;

  return (
    <ConsultantTopBar
      dateLabel={formatDate()}
      greeting={greeting()}
      displayName={displayName}
      initials={getInitials(profile?.displayName)}
      avatarUrl={profile?.profilePictureUrl ?? profile?.avatarUrl ?? null}
      unreadMessages={messageData?.unreadMessagesPreview?.unreadCount ?? 0}
      unreadNotifications={notificationData?.notificationsPreview?.unreadCount ?? 0}
      onMenuClick={onMenuClick}
    />
  );
}
