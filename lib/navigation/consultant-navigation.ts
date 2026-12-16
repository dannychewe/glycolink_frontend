export type ConsultantNavigationItem = {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "appointments"
    | "patients"
    | "consultations"
    | "prescriptions"
    | "labs"
    | "monitoring"
    | "organization"
    | "programmes"
    | "programmes"
    | "billing"
    | "pcq"
    | "clinical-rules"
    | "messages"
    | "notifications"
    | "availability"
    | "profile"
    | "settings";
};

export const consultantMainNavigation: ConsultantNavigationItem[] = [
  {
    label: "Overview",
    href: "/consultant/dashboard",
    icon: "dashboard",
  },
  {
    label: "Consultations",
    href: "/consultant/consultations",
    icon: "consultations",
  },
  {
    label: "Care Programmes",
    href: "/consultant/programmes",
    icon: "programmes",
  },
  {
    label: "Naje Consultants",
    href: "/consultant/consultants",
    icon: "organization",
  },
  {
    label: "Monitoring",
    href: "/consultant/monitoring",
    icon: "monitoring",
  },
  {
    label: "Patient Messages",
    href: "/consultant/messages",
    icon: "messages",
  },
  { label: "Patients", href: "/consultant/patients", icon: "patients" },
];

export const consultantMoreNavigation: ConsultantNavigationItem[] = [
  {
    label: "Appointment bookings",
    href: "/consultant/appointments",
    icon: "appointments",
  },
  {
    label: "Alert work queue",
    href: "/consultant/monitoring/alerts",
    icon: "clinical-rules",
  },
  {
    label: "Consultation payments",
    href: "/consultant/payments",
    icon: "billing",
  },
  { label: "Programme billing", href: "/consultant/billing", icon: "billing" },
  {
    label: "Programme reports",
    href: "/consultant/reports",
    icon: "monitoring",
  },
  { label: "Baseline templates", href: "/consultant/pcq", icon: "pcq" },
  { label: "Labs", href: "/consultant/labs", icon: "labs" },
  {
    label: "Prescriptions",
    href: "/consultant/prescriptions",
    icon: "prescriptions",
  },
  {
    label: "Notifications",
    href: "/consultant/notifications",
    icon: "notifications",
  },
];

export const consultantSecondaryNavigation: ConsultantNavigationItem[] = [
  {
    label: "Availability",
    href: "/consultant/availability",
    icon: "availability",
  },
  {
    label: "Profile",
    href: "/consultant/profile",
    icon: "profile",
  },
  {
    label: "Clinical Rules",
    href: "/consultant/clinical-rules",
    icon: "clinical-rules",
  },
];

const consultantNavigation = [
  ...consultantMainNavigation,
  ...consultantMoreNavigation,
  ...consultantSecondaryNavigation,
];

export function isConsultantRouteActive(pathname: string, href: string) {
  const matches = (candidate: string) =>
    pathname === candidate || pathname.startsWith(`${candidate}/`);
  if (!matches(href)) return false;
  return !consultantNavigation.some(
    (item) =>
      item.href !== href &&
      item.href.length > href.length &&
      matches(item.href),
  );
}

export function getConsultantPageTitle(pathname: string) {
  const matchedItem = consultantNavigation
    .filter(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )
    .sort((left, right) => right.href.length - left.href.length)[0];

  return matchedItem?.label ?? "Consultant";
}
